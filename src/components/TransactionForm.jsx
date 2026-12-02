import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDays, addMonths, monthEnd, today } from '../lib/format'

function buildDailyDates(startDate) {
  const endKey = startDate.slice(0, 7)
  const lastDay = monthEnd(endKey)
  const dates = []
  let i = 0
  while (true) {
    const d = addDays(startDate, i)
    if (d > lastDay) break
    dates.push(d)
    i += 1
  }
  return dates
}

function buildBiweeklyDates(startDate) {
  const endKey = startDate.slice(0, 7)
  const lastDay = monthEnd(endKey)
  const dates = []
  let i = 0
  while (true) {
    const d = addDays(startDate, i * 14)
    if (d > lastDay) break
    dates.push(d)
    i += 1
  }
  return dates
}

export default function TransactionForm({ initial, categories, accounts, onDone }) {
  const editing = Boolean(initial?.id)
  const [f, setF] = useState({
    description: initial?.description || '',
    amount: initial?.amount ?? '',
    type: initial?.type || 'expense',
    category_id: initial?.category_id || '',
    account_id: initial?.account_id || accounts[0]?.id || '',
    due_date: initial?.due_date || today(),
    paid: initial?.paid || false,
    rec: 'none',
    count: 2
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const base = {
      description: f.description.trim(),
      amount: Number(f.amount),
      type: f.type,
      category_id: f.category_id || null,
      account_id: f.account_id || null
    }
    let error
    if (editing) {
      ;({ error } = await supabase.from('transactions').update({
        ...base, due_date: f.due_date, paid: f.paid,
        paid_at: f.paid ? initial.paid_at || today() : null
      }).eq('id', initial.id))
    } else if (f.rec === 'daily_month' || f.rec === 'biweekly_month') {
      const dates = f.rec === 'biweekly_month'
        ? buildBiweeklyDates(f.due_date)
        : buildDailyDates(f.due_date)
      const group_id = dates.length > 1 ? crypto.randomUUID() : null
      const rows = dates.map((due_date, i) => ({
        ...base,
        group_id,
        due_date,
        paid: i === 0 && f.paid,
        paid_at: i === 0 && f.paid ? due_date : null
      }))
      ;({ error } = await supabase.from('transactions').insert(rows))
    } else {
      const n = f.rec === 'monthly' ? 12 : f.rec === 'installments' ? Math.max(2, Number(f.count)) : 1
      const group_id = n > 1 ? crypto.randomUUID() : null
      const rows = Array.from({ length: n }, (_, i) => ({
        ...base,
        group_id,
        description: f.rec === 'installments' ? `${base.description} (${i + 1}/${n})` : base.description,
        due_date: addMonths(f.due_date, i),
        paid: i === 0 && f.paid,
        paid_at: i === 0 && f.paid ? f.due_date : null
      }))
      ;({ error } = await supabase.from('transactions').insert(rows))
    }
    setBusy(false)
    if (error) return setErr(error.message)
    onDone(true)
  }

  const cats = categories.filter((c) => c.type === f.type)
  const repeatedDates =
    f.rec === 'biweekly_month'
      ? buildBiweeklyDates(f.due_date)
      : f.rec === 'daily_month'
        ? buildDailyDates(f.due_date)
        : []

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{editing ? 'Editar lançamento' : 'Novo lançamento'}</h3>
      <div className="seg">
        <button type="button" className={f.type === 'expense' ? 'on exp' : ''}
          onClick={() => setF({ ...f, type: 'expense', category_id: '' })}>Despesa</button>
        <button type="button" className={f.type === 'income' ? 'on inc' : ''}
          onClick={() => setF({ ...f, type: 'income', category_id: '' })}>Receita</button>
      </div>
      <label>Descrição
        <input value={f.description} onChange={set('description')} required />
      </label>
      <div className="row">
        <label>{f.rec === 'installments' ? 'Valor da parcela' : 'Valor'}
          <input type="number" step="0.01" min="0.01" inputMode="decimal"
            value={f.amount} onChange={set('amount')} required />
        </label>
        <label>{editing ? 'Vencimento' : 'Data inicial'}
          <input type="date" value={f.due_date} onChange={set('due_date')} required />
        </label>
      </div>
      <div className="row">
        <label>Categoria
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">Sem categoria</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Conta
          <select value={f.account_id} onChange={set('account_id')}>
            <option value="">Sem conta</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
      </div>
      {!editing && (
        <div className="row">
          <label>Repetir
            <select value={f.rec} onChange={set('rec')}>
              <option value="none">Não repetir</option>
              <option value="daily_month">Todo dia até o fim do mês</option>
              <option value="biweekly_month">Quinzenalmente (a cada 14 dias)</option>
              <option value="monthly">Todo mês (12 meses)</option>
              <option value="installments">Parcelado</option>
            </select>
          </label>
          {f.rec === 'installments' && (
            <label>Nº de parcelas
              <input type="number" min="2" max="60" value={f.count} onChange={set('count')} />
            </label>
          )}
        </div>
      )}
      {!editing && (f.rec === 'daily_month' || f.rec === 'biweekly_month') && (
        <small className="mut">
          Serão gerados {repeatedDates.length} lançamento(s) até{' '}
          {monthEnd(f.due_date.slice(0, 7)).split('-').reverse().join('/')}.
        </small>
      )}
      <label className="check">
        <input type="checkbox" checked={f.paid} onChange={set('paid')} />
        {f.type === 'income' ? 'Já recebi' : 'Já paguei'}
      </label>
      {err && <p className="err">{err}</p>}
      <div className="row">
        <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        <button type="button" className="btn ghost" onClick={() => onDone(false)}>Cancelar</button>
      </div>
    </form>
  )
}