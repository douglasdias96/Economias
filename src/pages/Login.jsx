import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState('in')
  const [msg, setMsg] = useState('')

  async function submit(e) {
    e.preventDefault()
    setMsg('')
    const fn = mode === 'in' ? 'signInWithPassword' : 'signUp'
    const { data, error } = await supabase.auth[fn]({ email, password })
    if (error) return setMsg(error.message)
    if (mode === 'up' && !data.session) setMsg('Conta criada. Confirme o e-mail e entre.')
  }

  return (
    <form className="card login" onSubmit={submit}>
      <h1>Meu Financeiro</h1>
      <p className="mut">Entre para ver suas contas, presentes e futuras.</p>
      <label>E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>Senha
        <input type="password" minLength={6} value={password}
          onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {msg && <p className="err">{msg}</p>}
      <button className="btn">{mode === 'in' ? 'Entrar' : 'Criar conta'}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? 'Criar uma conta' : 'Já tenho conta'}
      </button>
    </form>
  )
}
