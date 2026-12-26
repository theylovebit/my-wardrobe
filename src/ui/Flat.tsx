import { layOut, SPOTS, STAGE } from '../outfit'
import { type ClothingType, findType, type Item, type Slot } from '../wardrobe'
import { Picture, pictureOf } from './bits'

const place = (b: { x: number; y: number; w: number; h: number }) => ({
  left: `${(b.x / STAGE.width) * 100}%`,
  top: `${(b.y / STAGE.height) * 100}%`,
  width: `${(b.w / STAGE.width) * 100}%`,
  height: `${(b.h / STAGE.height) * 100}%`,
})

const HINTS = [
  { name: 'Head', slot: 'head' as Slot, spots: ['hat', 'glasses', 'scarf'], at: SPOTS.hat! },
  { name: 'Top', slot: 'base' as Slot, spots: ['base', 'outer'], at: { ...SPOTS.base!, h: 200 } },
  { name: 'Bottoms', slot: 'bottom' as Slot, spots: ['bottom'], at: { ...SPOTS.bottom!, h: 262 } },
  { name: 'Shoes', slot: 'shoes' as Slot, spots: ['shoes'], at: { ...SPOTS.shoes!, x: 22, w: 182, y: 582, h: 116 } },
  { name: 'Accessories', slot: 'accessories' as Slot, spots: ['accessories'], at: { x: 226, y: 582, w: 182, h: 116 } },
]

interface Props {
  pieces: string[]
  items: Item[]
  types: ClothingType[]
  frontOff?: boolean
  /** Shows dashed boxes where nothing has been picked yet. */
  hints?: boolean
  /** Makes every part a button, with the piece in it if there is one. For the builder. */
  onPart?: (part: { slot: Slot; id?: string }) => void
  /** The part that is being chosen now. */
  part?: string
  /** Makes every piece a button that shows what it is, by tap or by hovering with a mouse. */
  onShow?: (id: string) => void
  shownId?: string
}

/** The outfit laid out flat, head at the top and accessories next to the shoes. */
export function Flat({ pieces, items, types, frontOff, hints, onPart, part, onShow, shownId }: Props) {
  const placed = layOut(pieces, items, types, frontOff)
  // A hidden piece stays on the page, so that it can slide out of sight and back.
  const away = frontOff ? layOut(pieces, items, types).find((p) => p.spot === 'front' || !placed.some((q) => q.item.id === p.item.id)) : undefined
  const all = away ? [...placed, away] : placed
  const taken = new Set(items.filter((i) => pieces.includes(i.id)).map((i) => findType(types, i.kind).slot as string))
  return (
    <div className="flat" role={onShow || onPart ? 'group' : 'img'} aria-label={`Outfit: ${placed.map((p) => p.item.name).join(', ') || 'nothing picked yet'}`}>
      {hints && HINTS.filter((h) => !taken.has(h.spots[0] === 'hat' ? 'head' : h.spots[0]!) && !h.spots.some((s) => taken.has(s))).map((h) => (
        <button key={h.name} type="button" className="hint" aria-label={`Choose ${h.name.toLowerCase()}`} aria-pressed={h.name === part} style={place(h.at)} onClick={() => onPart?.({ slot: h.slot })}>{h.name}</button>
      ))}
      {all.map((p) => {
        const gone = p === away
        const picture = <Picture {...pictureOf(p.item, p.type)} align={p.align} />
        return onShow || onPart ? (
          <button
            key={p.item.id}
            type="button"
            className={gone ? 'piece gone' : 'piece'}
            aria-hidden={gone || undefined}
            tabIndex={gone ? -1 : undefined}
            style={place(p)}
            aria-label={onPart ? `Change ${p.item.name}` : p.item.name}
            aria-pressed={onShow && p.item.id === shownId}
            onClick={() => (onPart ? onPart({ slot: p.type.slot, id: p.item.id }) : onShow!(p.item.id))}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onShow?.(p.item.id)}
          >
            {picture}
          </button>
        ) : (
          <span key={p.item.id} className="piece" style={place(p)}>{picture}</span>
        )
      })}
    </div>
  )
}
