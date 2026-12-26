import { type Sort, SORTS } from '../sort'
import { Choice } from './Menu'

export const SortSelect = ({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) => <Choice label="Sort by" value={value} options={SORTS} onChange={onChange} />
