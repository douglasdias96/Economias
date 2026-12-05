import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDays, addMonths, monthEnd, today } from '../lib/format'

const HORIZON_MONTHS = 24

function parseLocalDate(dateIso) {
  const [y, m, d] = dateIso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function buildDailyMonthDates(startDate) {
  const lastDay = monthEnd(startDate.slice(0, 7))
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
  const limitDate = addMonths(startDate, HORIZON_MONTHS)
  const dates = []
  let i = 0
  while (true) {
    const d = addDays(startDate, i * 14)
    if (d > limitDate) break
    dates.push(d)
    i += 1
  }
  return dates
}

function buildWeekdayOrWeekendDates(startDate, mode) {
  const limitDate = addMonths(startDate, HORIZON_MONTHS)
  const dates = []
  let i = 0
  while (true) {
    const d = addDays(startDate, i)
    if (d > limitDate) break
    const dayOfWeek = parseLocalDate(d).getDay() // 0 = dom, 6 = sáb
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6
    if ((mode === 'weekends' && isWeekend) || (mode === 'weekdays' && !isWeekend)) {
      dates.push(d)
    }
    i += 1
  }
  return dates
}

function buildMonthlyDates(startDate) {
  return Array.from({ length: HORIZON_MONTHS }, (_, i) => addMonths(startDate, i))
}

function getRecurrenceDates(rec, startDate, count) {
  if (rec === 'daily_month') return buildDailyMonthDates(startDate)
  if (rec === 'biweekly') return buildBiweeklyDates(startDate)
  if (rec === 'weekends' || rec === 'weekdays') return buildWeekdayOrWeekendDates(startDate, rec)
  if (rec === 'monthly') return buildMonthlyDates(startDate)
  if (rec === 'installments') {
    const n = Math.max(2, Number(count) || 2)
    return Array.from({ length: n }, (_, i) => addMonths(startDate, i))
  }
  return [startDate]
}

export default function TransactionForm({ initial, categories, accounts, onDone }) {
  const editing = Boolean(initial?.id)
  const hasGroup = Boolean(initial?.group_id)

  const [f, setF] = useState({
    description: initial?.description || '',
    amount: initial?.amount ?? '',
    type: initial?.type || 'expense',
    category_id: initial?.category_id || '',
    account_id: initial?.account_id || accounts[0]?.id || '',
    due_date: initial?.due_date || today(),
    paid: initial?.paid || false,
    rec: 'none',
    count: 2,
    scope: 'single' // 'single' | 'future'
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const set = (k) => (e) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErr('')

    const cleanDescription = f.description.trim()
    const base = {
      description: cleanDescription,
      amount: Number(f.amount),
      type: f.type,
      category_id: f.category_id || null,
      account_id: f.account_id || null
    }

    let error = null

    if (editing) {
      const targetGroupId = f.rec !== 'none' ? (initial.group_id || crypto.randomUUID()) : initial.group_id

      ;({ error } = await supabase
        .from('transactions')
        .update({
          ...base,
          group_id: targetGroupId,
          due_date: f.due_date,
          paid: f.paid,
          paid_at: f.paid ? initial.paid_at || today() : null
        })
        .eq('id', initial.id))

      if (!error && hasGroup && f.scope === 'future') {
        ;({ error } = await supabase
          .from('transactions')
          .update(base)
          .eq('group_id', initial.group_id)
          .gt('due_date', initial.due_date))
      }

      if (!error && f.rec !== 'none') {
        const dates = getRecurrenceDates(f.rec, f.due_date, f.count).filter((d) => d > f.due_date)
        if (dates.length > 0) {
          const rows = dates.map((due_date, idx) => ({
            ...base,
            group_id: targetGroupId,
            description:
              f.rec === 'installments'
                ? `${cleanDescription} (${idx + 2}/${dates.length + 1})`
                : cleanDescription,
            due_date,
            paid: false,
            paid_at: null
          }))
          ;({ error } = await supabase.from('transactions').insert(rows))
        }
      }
    } else {
      const dates = getRecurrenceDates(f.rec, f.due_date, f.count)
      const group_id = dates.length > 1 ? crypto.randomUUID() : null
      const rows = dates.map((due_date, i) => ({
        ...base,
        group_id,
        description:
          f.rec === 'installments'
            ? `${cleanDescription} (${i + 1}/${dates.length})`
            : cleanDescription,
        due_date,
        paid: i === 0 && f.paid,
        paid_at: i === 0 && f.paid ? due_date : null
      }))
      ;({ error } = await supabase.from('transactions').insert(rows))
    }

    setBusy(false)
    if (error) return setErr(error.message)
    onDone(true)
  }

  const cats = categories.filter((c) => c.type === f.type)
  const previewDates = f.rec !== 'none' ? getRecurrenceDates(f.rec, f.due_date, f.count) : []
  const previewCount = editing ? Math.max(0, previewDates.length - 1) : previewDates.length

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{editing ? 'Editar lançamento' : 'Novo lançamento'}</h3>

      <div className="seg">
        <button
          type="button"
          className={f.type === 'expense' ? 'on exp' : ''}
          onClick={() => setF({ ...f, type: 'expense', category_id: '' })}
        >
          Despesa
        </button>
        <button
          type="button"
          className={f.type === 'income' ? 'on inc' : ''}
          onClick={() => setF({ ...f, type: 'income', category_id: '' })}
        >
          Receita
        </button>
      </div>

      <label>
        Descrição
        <input value={f.description} onChange={set('description')} required />
      </label>

      <div className="row">
        <label>
          {f.rec === 'installments' ? 'Valor da parcela' : 'Valor'}
          <input
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            value={f.amount}
            onChange={set('amount')}
            required
          />
        </label>
        <label>
          {editing ? 'Vencimento' : 'Data inicial'}
          <input type="date" value={f.due_date} onChange={set('due_date')} required />
        </label>
      </div>

      <div className="row">
        <label>
          Categoria
          <select value={f.category_id} onChange={set('category_id')}>
            <option value="">Sem categoria</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Conta
          <select value={f.account_id} onChange={set('account_id')}>
            <option value="">Sem conta</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </label>
      </div>

      {editing && hasGroup && (
        <label>
          Aplicar alterações em
          <select value={f.scope} onChange={set('scope')}>
            <option value="single">Somente este lançamento</option>
            <option value="future">Este e todos os lançamentos futuros</option>
          </select>
        </label>
      )}

      <div className="row">
        <label>
          {editing ? 'Gerar repetições a partir desta data' : 'Repetir'}
          <select value={f.rec} onChange={set('rec')}>
            <option value="none">{editing ? 'Não gerar novas repetições' : 'Não repetir'}</option>
            <option value="daily_month">Todo dia até o fim do mês</option>
            <option value="biweekly">Quinzenalmente (24 meses)</option>
            <option value="weekends">Fins de semana (24 meses)</option>
            <option value="weekdays">Dias de semana (24 meses)</option>
            <option value="monthly">Todo mês (24 meses)</option>
            <option value="installments">Parcelado</option>
          </select>
        </label>
        {f.rec === 'installments' && (
          <label>
            Nº de parcelas
            <input type="number" min="2" max="60" value={f.count} onChange={set('count')} />
          </label>
        )}
      </div>

      {f.rec !== 'none' && (
        <small className="mut">
          {editing
            ? `Serão criados ${previewCount} lançamento(s) futuro(s) a partir de ${f.due_date.split('-').reverse().join('/')}.`
            : `Serão gerados ${previewCount} lançamento(s) a partir de ${f.due_date.split('-').reverse().join('/')}.`}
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