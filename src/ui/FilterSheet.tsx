import { type ClothingType, detailNames, type Filters, type Item, toggleFilter, TYPE_FILTER, valuesOf } from '../wardrobe'
import { Chip, Sheet } from './bits'

interface Props {
  items: Item[]
  types: ClothingType[]
  filters: Filters
  shown: number
  onChange: (f: Filters) => void
  onClose: () => void
}

export function FilterSheet({ items, types, filters, shown, onChange, onClose }: Props) {
  const used = types.filter((t) => items.some((i) => i.kind === t.id))
  const groups = [
    { key: TYPE_FILTER, title: 'Type', values: used.map((t) => ({ value: t.id, name: t.name })) },
    ...detailNames(items).map((d) => ({ key: d, title: d, values: valuesOf(items, d).map((v) => ({ value: v, name: v })) })),
  ].filter((g) => g.values.length)

  return (
    <Sheet title="Filter clothes" onClose={onClose}>
      {groups.map((g) => (
        <section key={g.key}>
          <h3>{g.title}</h3>
          <div className="wrap">
            {g.values.map((v) => (
              <Chip key={v.value} on={!!filters[g.key]?.includes(v.value)} onClick={() => onChange(toggleFilter(filters, g.key, v.value))}>{v.name}</Chip>
            ))}
          </div>
        </section>
      ))}
      <div className="btns stick">
        <button className="quiet" onClick={() => onChange({})}>Clear all</button>
        <button className="main" onClick={onClose}>Show {shown} {shown === 1 ? 'piece' : 'pieces'}</button>
      </div>
    </Sheet>
  )
}
