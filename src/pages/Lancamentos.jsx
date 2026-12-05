import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../lib/useData'
import MonthPicker from '../components/MonthPicker'
import TransactionForm from '../components/TransactionForm'
import { brl, dmy, monthKey, monthStart, signed, today } from '../lib/format'

const FILTERS = [['all', 'Todos'], ['income', 'Receitas'], ['expense', 'Despesas'], ['pending', 'Pendentes']]

export default function Lancamentos() {
  const { transactions, categories, accounts, loading, reload } = useData()
  const [month, setMonth] = useState(monthKey())
  const [filter, setFilter] = useState('all')
  const [accountId, setAccountId] = useState(null)
  const [includePrevBalance, setIncludePrevBalance] = useState(true)
  const [editing, setEditing] = useState(null)
  const [showTop, setShowTop] = useState(false)
  const [showBottom, setShowBottom] = useState(false)
  const formWrapRef = useRef(null)

  useEffect(() => {
    if (accountId !== null || accounts.length === 0) return
    const casa = accounts.find((a) => a.name.trim().toLowerCase() === 'conta casa')
    setAccountId(casa ? casa.id : 'all')
  }, [accounts, accountId])

  useEffect(() => {
    if (!editing) return
    window.scrollTo({ top: 0, behavior: 'smooth' })
    requestAnimationFrame(() => {
      formWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }, [editing])

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const maxBottom = document.documentElement.scrollHeight - (y + window.innerHeight)
      setShowTop(y > 300)
      setShowBottom(maxBottom > 300)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [loading, month, filter, accountId, includePrevBalance])

  const activeAccountId = accountId ?? 'all'
  const catName = (id) => categories.find((c) => c.id === id)?.name
  const accName = (id) => accounts.find((a) => a.id === id)?.name

  const ledger = useMemo(() => {
    const start = monthStart(month)
    const byAcc = transactions.filter((t) => activeAccountId === 'all' || t.account_id === activeAccountId)
    const initialAcc = accounts
      .filter((a) => activeAccountId === 'all' || a.id === activeAccountId)
      .reduce((s, a) => s + Number(a.initial_balance), 0)

    const previousBalance = includePrevBalance
      ? initialAcc + byAcc.filter((t) => t.due_date < start).reduce((s, t) => s + signed(t), 0)
      : 0

    const monthTxs = byAcc
      .filter((t) => t.due_date.startsWith(month))
      .sort((a, b) =>
        a.due_date.localeCompare(b.due_date) ||
        (a.created_at || '').localeCompare(b.created_at || '')
      )

    let running = previousBalance
    const daysMap = new Map()

    for (const t of monthTxs) {
      running += signed(t)
      const enriched = { ...t, balanceAfter: running }

      if (!daysMap.has(t.due_date)) {
        daysMap.set(t.due_date, { date: t.due_date, items: [], endBalance: running })
      }
      const group = daysMap.get(t.due_date)
      group.endBalance = running

      const matchesFilter =
        filter === 'all' || (filter === 'pending' ? !t.paid : t.type === filter)
      if (matchesFilter) group.items.push(enriched)
    }

    const days = Array.from(daysMap.values()).filter((d) => d.items.length > 0)
    return { previousBalance, endBalance: running, days }
  }, [transactions, accounts, month, filter, activeAccountId, includePrevBalance])

  async function toggle(t) {
    await supabase.from('transactions')
      .update({ paid: !t.paid, paid_at: !t.paid ? today() : null }).eq('id', t.id)
    reload()
  }

  async function remove(t) {
    if (!confirm(`Excluir "${t.description}"?`)) return
    await supabase.from('transactions').delete().eq('id', t.id)
    reload()
  }

  if (loading) return <p className="center">Carregando…</p>

  return (
    <>
      <MonthPicker value={month} onChange={setMonth} />

      <div ref={formWrapRef}>
        {editing ? (
          <TransactionForm
            key={editing.id || 'new'}
            initial={editing}
            categories={categories}
            accounts={accounts}
            onDone={(saved) => { setEditing(null); if (saved) reload() }}
          />
        ) : (
          <button className="btn full" onClick={() => setEditing({})}>Novo lançamento</button>
        )}
      </div>

      <div className="row" style={{ marginBottom: 12, alignItems: 'center' }}>
        <select value={activeAccountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="all">Todas as contas</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>

      <div className="chips">
        {FILTERS.map(([k, label]) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      <div className="card between" style={{ gap: 12 }}>
        <div>
          <div className="mut">Saldo anterior ao mês</div>
          <small className="mut">
            {includePrevBalance ? 'Considerando meses anteriores' : 'Ignorado (apenas lançamentos do mês)'}
          </small>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <b className={ledger.previousBalance < 0 ? 'neg' : ''}>{brl(ledger.previousBalance)}</b>
          <button
            type="button"
            onClick={() => setIncludePrevBalance((v) => !v)}
          >
            {includePrevBalance ? 'Desconsiderar' : 'Considerar'}
          </button>
        </div>
      </div>

      {ledger.days.length === 0 ? (
        <div className="card">
          <p className="mut">Nenhum lançamento aqui. Toque em “Novo lançamento”.</p>
        </div>
      ) : (
        ledger.days.map((day) => (
          <div key={day.date} className="card day-card">
            <div className="day-head">
              <strong>{dmy(day.date)}</strong>
              {day.date === today() && <span className="badge-today">Hoje</span>}
            </div>

            {day.items.map((t) => (
              <div key={t.id} className={`tx ${t.paid ? '' : 'pending'}`}>
                <div>
                  <div>{t.description}</div>
                  <small className="mut">
                    {catName(t.category_id) || 'Sem categoria'}
                    {activeAccountId === 'all' && accName(t.account_id) ? ` · ${accName(t.account_id)}` : ''}
                    {!t.paid && t.due_date < today() ? ' · vencido' : ''}
                  </small>
                </div>

                <div className="right">
                  <b className={t.type === 'income' ? 'inc' : 'exp'}>
                    {t.type === 'income' ? '+' : '-'}{brl(t.amount)}
                  </b>
                  <div className="running-bal">
                    <small className="mut">após: </small>
                    <small className={t.balanceAfter < 0 ? 'neg' : ''}>{brl(t.balanceAfter)}</small>
                  </div>
                  <div className="acts">
                    <button onClick={() => toggle(t)}>
                      {t.paid ? 'Desfazer' : t.type === 'income' ? 'Recebi' : 'Paguei'}
                    </button>
                    <button onClick={() => setEditing(t)}>Editar</button>
                    <button onClick={() => remove(t)}>Excluir</button>
                  </div>
                </div>
              </div>
            ))}

            <div className="day-foot between">
              <span className="mut">Saldo do dia</span>
              <b className={day.endBalance < 0 ? 'neg' : ''}>{brl(day.endBalance)}</b>
            </div>
          </div>
        ))
      )}

      {(showTop || showBottom) && (
        <div className="scroll-nav">
          {showTop && (
            <button
              type="button"
              className="scroll-btn"
              aria-label="Voltar ao topo"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            >
              ↑ Topo
            </button>
          )}
          {showBottom && (
            <button
              type="button"
              className="scroll-btn ghost-btn"
              aria-label="Ir para o fim da página"
              onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' })}
            >
              ↓ Fim
            </button>
          )}
        </div>
      )}
    </>
  )
}