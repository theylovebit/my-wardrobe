import { type Sort, SORTS } from '../sort'

export function SortSelect({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  return (
    <select className="sort" aria-label="Sort by" value={value} onChange={(e) => onChange(e.target.value as Sort)}>
      {SORTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )
}
