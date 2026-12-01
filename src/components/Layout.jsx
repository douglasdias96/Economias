import { NavLink, Outlet } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Layout() {
  return (
    <>
      <header className="top">
        <span className="brand">Meu Financeiro</span>
        <button className="link" onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <main><Outlet /></main>
      <nav className="tabs">
        <NavLink to="/" end>Resumo</NavLink>
        <NavLink to="/lancamentos">Lançamentos</NavLink>
        <NavLink to="/cadastros">Cadastros</NavLink>
      </nav>
    </>
  )
}
