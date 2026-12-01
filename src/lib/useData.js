import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

// Carrega tudo de uma vez (uso pessoal: poucos milhares de lançamentos no máximo).
export function useData() {
  const [data, setData] = useState({ transactions: [], categories: [], accounts: [] })
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    const [t, c, a] = await Promise.all([
      supabase.from('transactions').select('*').order('due_date').limit(5000),
      supabase.from('categories').select('*').order('name'),
      supabase.from('accounts').select('*').order('name')
    ])
    setData({
      transactions: t.data || [],
      categories: c.data || [],
      accounts: a.data || []
    })
    setLoading(false)
  }, [])

  useEffect(() => { reload() }, [reload])
  return { ...data, loading, reload }
}
