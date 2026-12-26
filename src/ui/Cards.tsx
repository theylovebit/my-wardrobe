import type { Outfit } from '../outfit'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { hue, Picture, pictureOf } from './bits'
import { Flat } from './Flat'

const RATIOS = ['1/1', '4/5', '1/1.12', '5/6']
export const tint = (id: string) => `var(--t${hue(id) % 6})`

interface Pieces {
  shown: Item[]
  types: ClothingType[]
  /** Shows the pieces row by row, so that their order is clear. */
  inOrder?: boolean
  note?: (i: Item) => string
  onOpen: (id: string) => void
}
export function PieceGrid({ shown, types, inOrder, note, onOpen }: Pieces) {
  return (
    <div className={inOrder ? 'grid rows' : 'grid'}>
      {shown.map((i) => {
        const type = findType(types, i.kind)
        return (
          <button key={i.id} className="card" onClick={() => onOpen(i.id)}>
            <span className="pic" style={{ background: tint(i.id), aspectRatio: inOrder ? '1/1' : RATIOS[hue(i.id + 'r') % 4] }}>
              <Picture {...pictureOf(i, type)} />
            </span>
            <strong>{i.name}</strong>
            <span className="soft small">{note?.(i) ?? [i.details.Brand ?? type.name, i.details.Size, i.to_buy && 'on your list'].filter(Boolean).join(', ')}</span>
          </button>
        )
      })}
    </div>
  )
}

interface Fits {
  fits: Outfit[]
  items: Item[]
  types: ClothingType[]
  note?: (o: Outfit) => string
  onOpen: (id: string) => void
}
export function FitGrid({ fits, items, types, note, onOpen }: Fits) {
  return (
    <div className="grid rows">
      {fits.map((o) => (
        <button key={o.id} className="card" onClick={() => onOpen(o.id)}>
          <span className="pic fit" style={{ background: tint(o.id) }}>
            <Flat pieces={o.pieces} items={items} types={types} />
          </span>
          <strong>{o.name}</strong>
          {note && <span className="soft small">{note(o)}</span>}
        </button>
      ))}
    </div>
  )
}
