import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../lib/useData'
import MonthPicker from '../components/MonthPicker'
import TransactionForm from '../components/TransactionForm'
import { brl, dmy, monthKey, today } from '../lib/format'

const FILTERS = [['all', 'Todos'], ['income', 'Receitas'], ['expense', 'Despesas'], ['pending', 'Pendentes']]

export default function Lancamentos() {
  const { transactions, categories, accounts, loading, reload } = useData()
  const [month, setMonth] = useState(monthKey())
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null) // null = fechado, {} = novo

  const list = transactions
    .filter((t) => t.due_date.startsWith(month))
    .filter((t) => filter === 'all' || (filter === 'pending' ? !t.paid : t.type === filter))
  const catName = (id) => categories.find((c) => c.id === id)?.name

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

      {editing ? (
        <TransactionForm initial={editing} categories={categories} accounts={accounts}
          onDone={(saved) => { setEditing(null); if (saved) reload() }} />
      ) : (
        <button className="btn full" onClick={() => setEditing({})}>Novo lançamento</button>
      )}

      <div className="chips">
        {FILTERS.map(([k, label]) => (
          <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      <div className="card">
        {list.length === 0 && <p className="mut">Nenhum lançamento aqui. Toque em “Novo lançamento”.</p>}
        {list.map((t) => (
          <div key={t.id} className={`tx ${t.paid ? '' : 'pending'}`}>
            <div>
              <div>{t.description}</div>
              <small className="mut">
                {dmy(t.due_date)}{catName(t.category_id) ? ` · ${catName(t.category_id)}` : ''}
                {!t.paid && t.due_date < today() ? ' · vencido' : ''}
              </small>
            </div>
            <div className="right">
              <b className={t.type === 'income' ? 'inc' : 'exp'}>
                {t.type === 'income' ? '+' : '-'}{brl(t.amount)}
              </b>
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
      </div>
    </>
  )
}
