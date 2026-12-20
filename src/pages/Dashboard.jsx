import { useMemo, useState } from 'react'
import { useData } from '../lib/useData'
import MonthPicker from '../components/MonthPicker'
import { brl, dmy, monthEnd, monthKey, signed, today } from '../lib/format'

export default function Dashboard() {
  const { transactions, categories, accounts, loading } = useData()
  const [month, setMonth] = useState(monthKey())

  const r = useMemo(() => {
    const inMonth = transactions.filter((t) => t.due_date.startsWith(month))
    const total = (type, onlyPaid) =>
      inMonth.filter((t) => t.type === type && (!onlyPaid || t.paid))
        .reduce((s, t) => s + Number(t.amount), 0)
    const initial = accounts.reduce((s, a) => s + Number(a.initial_balance), 0)
    const atual = initial + transactions.filter((t) => t.paid).reduce((s, t) => s + signed(t), 0)
    const previsto = initial + transactions
      .filter((t) => t.due_date <= monthEnd(month)).reduce((s, t) => s + signed(t), 0)

    const incomes = inMonth.filter((t) => t.type === 'income')
    const workedDays = new Set(incomes.map((t) => t.due_date)).size
    const incomeAvgPerDay = workedDays > 0 ? total('income') / workedDays : 0

    const byIncomeCat = {}
    incomes.forEach((t) => {
      const k = t.category_id || 'none'
      byIncomeCat[k] = (byIncomeCat[k] || 0) + Number(t.amount)
    })
    const incomeCats = Object.entries(byIncomeCat)
      .map(([id, v]) => ({ name: categories.find((c) => c.id === id)?.name || 'Sem categoria', v }))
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
      atual, previsto, cats, incomeCats, workedDays, incomeAvgPerDay,
      inc: total('income'), incPaid: total('income', true),
      exp: total('expense'), expPaid: total('expense', true),
      overdue: transactions.filter((t) => !t.paid && t.due_date < today()),
      next: transactions.filter((t) => !t.paid && t.due_date >= today()).slice(0, 5)
    }
  }, [transactions, categories, accounts, month])

  if (loading) return <p className="center">Carregando…</p>
  const max = r.cats[0]?.v || 1
  const maxIncome = r.incomeCats[0]?.v || 1

  return (
    <>
      <section className="hero">
        <span className="mut">Saldo hoje</span>
        <strong className={r.atual < 0 ? 'neg' : ''}>{brl(r.atual)}</strong>
      </section>

      <MonthPicker value={month} onChange={setMonth} />

      <div className="grid">
        <div className="card wide">
          <span className="mut">Faturamento do mês</span>
          <b className="inc">{brl(r.inc)}</b>
          <small className="mut">
            {r.workedDays > 0
              ? `${r.workedDays} dia(s) com ganhos · média de ${brl(r.incomeAvgPerDay)}/dia`
              : 'Nenhum ganho lançado neste mês'}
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
          <div key={c.name} className="bar">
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