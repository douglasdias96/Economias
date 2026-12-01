import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useData } from '../lib/useData'
import { brl } from '../lib/format'

export default function Cadastros() {
  const { categories, accounts, loading, reload } = useData()
  const [acc, setAcc] = useState({ name: '', initial_balance: '' })
  const [cat, setCat] = useState({ name: '', type: 'expense' })
  const [err, setErr] = useState('')

  async function run(promise) {
    const { error } = await promise
    setErr(error ? error.message : '')
    reload()
  }
  const addAccount = (e) => {
    e.preventDefault()
    run(supabase.from('accounts').insert({ name: acc.name.trim(), initial_balance: Number(acc.initial_balance || 0) }))
    setAcc({ name: '', initial_balance: '' })
  }
  const addCategory = (e) => {
    e.preventDefault()
    run(supabase.from('categories').insert({ name: cat.name.trim(), type: cat.type }))
    setCat({ ...cat, name: '' })
  }
  const del = (table, row) =>
    confirm(`Excluir "${row.name}"? Os lançamentos ficam, mas sem esse vínculo.`) &&
    run(supabase.from(table).delete().eq('id', row.id))

  if (loading) return <p className="center">Carregando…</p>

  return (
    <>
      {err && <p className="err">{err}</p>}

      <h3>Contas</h3>
      <div className="card">
        {accounts.map((a) => (
          <div key={a.id} className="between item">
            <span>{a.name}<small className="mut"> saldo inicial {brl(a.initial_balance)}</small></span>
            <button className="link" onClick={() => del('accounts', a)}>Excluir</button>
          </div>
        ))}
        <form className="row add" onSubmit={addAccount}>
          <input placeholder="Nome da conta" value={acc.name}
            onChange={(e) => setAcc({ ...acc, name: e.target.value })} required />
          <input type="number" step="0.01" placeholder="Saldo inicial" value={acc.initial_balance}
            onChange={(e) => setAcc({ ...acc, initial_balance: e.target.value })} />
          <button className="btn">Adicionar</button>
        </form>
      </div>

      <h3>Categorias</h3>
      <div className="card">
        {categories.map((c) => (
          <div key={c.id} className="between item">
            <span>{c.name}<small className="mut"> {c.type === 'income' ? 'receita' : 'despesa'}</small></span>
            <button className="link" onClick={() => del('categories', c)}>Excluir</button>
          </div>
        ))}
        <form className="row add" onSubmit={addCategory}>
          <input placeholder="Nome da categoria" value={cat.name}
            onChange={(e) => setCat({ ...cat, name: e.target.value })} required />
          <select value={cat.type} onChange={(e) => setCat({ ...cat, type: e.target.value })}>
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </select>
          <button className="btn">Adicionar</button>
        </form>
      </div>
    </>
  )
}
