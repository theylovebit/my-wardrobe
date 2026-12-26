import { type Sort, SORTS } from '../sort'
import { Choice } from './Menu'

export const SortSelect = ({ value, options = SORTS, onChange }: { value: Sort; options?: typeof SORTS; onChange: (s: Sort) => void }) => <Choice label="Sort by" value={value} options={options} onChange={onChange} />
