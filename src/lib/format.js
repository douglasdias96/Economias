const p2 = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
const parts = (s) => s.split('-').map(Number)

export const brl = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}`
export const today = () => iso(new Date())

export const shiftMonth = (key, n) => {
  const [y, m] = parts(key)
  return monthKey(new Date(y, m - 1 + n, 1))
}
export const monthLabel = (key) => {
  const [y, m] = parts(key)
  return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}
export const monthStart = (key) => `${key}-01`
export const monthEnd = (key) => {
  const [y, m] = parts(key)
  return `${key}-${p2(new Date(y, m, 0).getDate())}`
}
export const addDays = (dateIso, n) => {
  const [y, m, d] = parts(dateIso)
  return iso(new Date(y, m - 1, d + n))
}
export const addMonths = (dateIso, n) => {
  const [y, m, d] = parts(dateIso)
  const last = new Date(y, m + n, 0).getDate()
  return iso(new Date(y, m - 1 + n, Math.min(d, last)))
}
export const dmy = (dateIso) => dateIso.split('-').reverse().join('/')
export const signed = (t) => (t.type === 'income' ? 1 : -1) * Number(t.amount)