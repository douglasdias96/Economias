import { monthLabel, shiftMonth } from '../lib/format'

export default function MonthPicker({ value, onChange }) {
  return (
    <div className="mp">
      <button aria-label="Mês anterior" onClick={() => onChange(shiftMonth(value, -1))}>‹</button>
      <strong>{monthLabel(value)}</strong>
      <button aria-label="Próximo mês" onClick={() => onChange(shiftMonth(value, 1))}>›</button>
    </div>
  )
}
