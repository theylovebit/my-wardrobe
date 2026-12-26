import type { Outfit } from '../outfit'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { hue, Picture, pictureOf } from './bits'
import { Flat } from './Flat'

const RATIOS = ['1/1', '4/5', '1/1.12', '5/6']
const TINTS = 6
export const tint = (id: string) => `var(--t${hue(id) % TINTS})`

/** A color for each tile, so that it differs from the five before it. The oldest gets its color first, so a new one changes nothing. */
function tintsFor(ids: string[]): string[] {
  const used: number[] = []
  for (const id of [...ids].reverse()) {
    let n = hue(id) % TINTS
    while (used.slice(-TINTS + 1).includes(n)) n = (n + 1) % TINTS
    used.push(n)
  }
  return used.reverse().map((n) => `var(--t${n})`)
}

interface Pieces {
  shown: Item[]
  types: ClothingType[]
  /** Shows the pieces row by row, so that their order is clear. */
  inOrder?: boolean
  note?: (i: Item) => string
  onOpen: (id: string) => void
}
export function PieceGrid({ shown, types, inOrder, note, onOpen }: Pieces) {
  const tints = tintsFor(shown.map((i) => i.id))
  return (
    <div className={inOrder ? 'grid rows' : 'grid'}>
      {shown.map((i, n) => {
        const type = findType(types, i.kind)
        return (
          <button key={i.id} className="card" onClick={() => onOpen(i.id)}>
            <span className="pic" style={{ background: tints[n], aspectRatio: inOrder ? '1/1' : RATIOS[hue(i.id + 'r') % 4] }}>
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
  const tints = tintsFor(fits.map((o) => o.id))
  return (
    <div className="grid rows">
      {fits.map((o, n) => (
        <button key={o.id} className="card" onClick={() => onOpen(o.id)}>
          <span className="pic fit" style={{ background: tints[n] }}>
            <Flat pieces={o.pieces} layout={o.layout} items={items} types={types} />
          </span>
          <strong>{o.name}</strong>
          {note && <span className="soft small">{note(o)}</span>}
        </button>
      ))}
    </div>
  )
}
