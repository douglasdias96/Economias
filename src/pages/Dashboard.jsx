import { useMemo, useState } from 'react'
import { useData } from '../lib/useData'
import MonthPicker from '../components/MonthPicker'
import { brl, dmy, monthEnd, monthKey, signed, today } from '../lib/format'

function normText(v = '') {
  return String(v)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export default function Dashboard() {
  const { transactions, categories, accounts, loading } = useData()
  const [month, setMonth] = useState(monthKey())
  const [descSelect, setDescSelect] = useState('all')
  const [descQuery, setDescQuery] = useState('')

  const r = useMemo(() => {
    const inMonth = transactions.filter((t) => t.due_date.startsWith(month))
    const total = (type, onlyPaid) =>
      inMonth.filter((t) => t.type === type && (!onlyPaid || t.paid))
        .reduce((s, t) => s + Number(t.amount), 0)
    const initial = accounts.reduce((s, a) => s + Number(a.initial_balance), 0)
    const atual = initial + transactions.filter((t) => t.paid).reduce((s, t) => s + signed(t), 0)
    const previsto = initial + transactions
      .filter((t) => t.due_date <= monthEnd(month)).reduce((s, t) => s + signed(t), 0)

    const allIncomes = inMonth.filter((t) => t.type === 'income')

    // Descrições únicas de receitas do mês para seleção rápida
    const descMap = new Map()
    allIncomes.forEach((t) => {
      const raw = (t.description || '').trim()
      const key = normText(raw)
      if (key && !descMap.has(key)) descMap.set(key, raw)
    })
    const incomeDescriptions = Array.from(descMap.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))

    const queryNorm = normText(descQuery)
    const filteredIncomes = allIncomes.filter((t) => {
      const tNorm = normText(t.description)
      const matchesSelect = descSelect === 'all' || tNorm === descSelect
      const matchesQuery = !queryNorm || tNorm.includes(queryNorm)
      return matchesSelect && matchesQuery
    })

    const billingTotal = filteredIncomes.reduce((s, t) => s + Number(t.amount), 0)
    const billingPaid = filteredIncomes
      .filter((t) => t.paid)
      .reduce((s, t) => s + Number(t.amount), 0)
    const workedDays = new Set(filteredIncomes.map((t) => t.due_date)).size
    const incomeAvgPerDay = workedDays > 0 ? billingTotal / workedDays : 0

    const byIncomeCat = {}
    allIncomes.forEach((t) => {
      const k = t.category_id || 'none'
      byIncomeCat[k] = (byIncomeCat[k] || 0) + Number(t.amount)
    })
    const incomeCats = Object.entries(byIncomeCat)
      .map(([id, v]) => ({
        id,
        name: categories.find((c) => c.id === id)?.name || 'Sem categoria',
        v
      }))
      .sort((a, b) => b.v - a.v)

    const byCat = {}
    inMonth.filter((t) => t.type === 'expense').forEach((t) => {
      const k = t.category_id || 'none'
      byCat[k] = (byCat[k] || 0) + Number(t.amount)
    })
    const cats = Object.entries(byCat)
      .map(([id, v]) => ({ name: categories.find((c) => c.id === id)?.name || 'Sem categoria', v }))
      .sort((a, b) => b.v - a.v)

    return {
      atual, previsto, cats, incomeCats, incomeDescriptions,
      billingTotal, billingPaid, workedDays, incomeAvgPerDay,
      inc: total('income'), incPaid: total('income', true),
      exp: total('expense'), expPaid: total('expense', true),
      overdue: transactions.filter((t) => !t.paid && t.due_date < today()),
      next: transactions.filter((t) => !t.paid && t.due_date >= today()).slice(0, 5)
    }
  }, [transactions, categories, accounts, month, descSelect, descQuery])

  if (loading) return <p className="center">Carregando…</p>
  const max = r.cats[0]?.v || 1
  const maxIncome = r.incomeCats[0]?.v || 1

  const selectedDescLabel =
    r.incomeDescriptions.find((d) => d.key === descSelect)?.label || 'Todas as descrições'
  const filterSummary = descQuery.trim()
    ? descSelect === 'all'
      ? `contendo "${descQuery.trim()}"`
      : `${selectedDescLabel} · "${descQuery.trim()}"`
    : selectedDescLabel

  return (
    <>
      <section className="hero">
        <span className="mut">Saldo hoje</span>
        <strong className={r.atual < 0 ? 'neg' : ''}>{brl(r.atual)}</strong>
      </section>

      <MonthPicker value={month} onChange={setMonth} />

      <div className="grid">
        <div className="card wide">
          <div className="between" style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <span className="mut">Faturamento do mês</span>
            <select
              aria-label="Filtrar faturamento por descrição"
              value={descSelect}
              onChange={(e) => setDescSelect(e.target.value)}
              style={{ maxWidth: 230, padding: '6px 8px', fontSize: '.85rem' }}
            >
              <option value="all">Todas as descrições</option>
              {r.incomeDescriptions.map((d) => (
                <option key={d.key} value={d.key}>{d.label}</option>
              ))}
            </select>
          </div>

          <input
            type="search"
            placeholder="Buscar na descrição (ex.: Uber, 99, nome...)"
            value={descQuery}
            onChange={(e) => setDescQuery(e.target.value)}
            style={{ marginBottom: 8, padding: '8px 10px', fontSize: '.88rem' }}
          />

          <b className="inc">{brl(r.billingTotal)}</b>
          <small className="mut">
            {filterSummary} · recebido {brl(r.billingPaid)}
            {r.workedDays > 0
              ? ` · ${r.workedDays} dia(s) · média ${brl(r.incomeAvgPerDay)}/dia`
              : ' · nenhum ganho no mês'}
          </small>
        </div>
        <div className="card">
          <span className="mut">Receitas</span>
          <b className="inc">{brl(r.inc)}</b>
          <small className="mut">recebido {brl(r.incPaid)}</small>
        </div>
        <div className="card">
          <span className="mut">Despesas</span>
          <b className="exp">{brl(r.exp)}</b>
          <small className="mut">pago {brl(r.expPaid)}</small>
        </div>
        <div className="card wide">
          <span className="mut">Saldo previsto no fim do mês</span>
          <b className={r.previsto < 0 ? 'neg' : ''}>{brl(r.previsto)}</b>
        </div>
      </div>

      {r.overdue.length > 0 && (
        <div className="card warn">
          {r.overdue.length} lançamento(s) vencido(s) sem baixa, somando{' '}
          {brl(r.overdue.reduce((s, t) => s + Math.abs(signed(t)), 0))}.
        </div>
      )}

      <h3>Ganhos por categoria</h3>
      <div className="card">
        {r.incomeCats.length === 0 && <p className="mut">Nenhuma receita neste mês.</p>}
        {r.incomeCats.map((c) => (
          <div key={c.id} className="bar">
            <div className="between"><span>{c.name}</span><span>{brl(c.v)}</span></div>
            <i style={{ width: `${(c.v / maxIncome) * 100}%`, background: 'var(--inc)' }} />
          </div>
        ))}
      </div>

      <h3>Despesas por categoria</h3>
      <div className="card">
        {r.cats.length === 0 && <p className="mut">Nenhuma despesa neste mês.</p>}
        {r.cats.map((c) => (
          <div key={c.name} className="bar">
            <div className="between"><span>{c.name}</span><span>{brl(c.v)}</span></div>
            <i style={{ width: `${(c.v / max) * 100}%` }} />
          </div>
        ))}
      </div>

      <h3>Próximos vencimentos</h3>
      <div className="card">
        {r.next.length === 0 && <p className="mut">Nada pendente pela frente.</p>}
        {r.next.map((t) => (
          <div key={t.id} className="between item">
            <span>{t.description}<small className="mut"> {dmy(t.due_date)}</small></span>
            <b className={t.type === 'income' ? 'inc' : 'exp'}>
              {t.type === 'income' ? '+' : '-'}{brl(t.amount)}
            </b>
          </div>
        ))}
      </div>
    </>
  )
}