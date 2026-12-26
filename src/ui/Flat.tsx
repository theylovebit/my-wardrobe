import type { ReactNode } from 'react'
import { layOut, SPOTS, STAGE } from '../outfit'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { Picture, pictureOf } from './bits'

const place = (b: { x: number; y: number; w: number; h: number }) => ({
  left: `${(b.x / STAGE.width) * 100}%`,
  top: `${(b.y / STAGE.height) * 100}%`,
  width: `${(b.w / STAGE.width) * 100}%`,
  height: `${(b.h / STAGE.height) * 100}%`,
})

const HINTS = [
  { name: 'Head', spots: ['hat', 'glasses', 'scarf'], at: SPOTS.hat! },
  { name: 'Top', spots: ['base', 'outer'], at: { ...SPOTS.base!, h: 200 } },
  { name: 'Bottoms', spots: ['bottom'], at: { ...SPOTS.bottom!, h: 258 } },
  { name: 'Shoes', spots: ['shoes'], at: { ...SPOTS.shoes!, y: 612, h: 86 } },
  { name: 'Accessories', spots: ['accessories'], at: { x: 226, y: 622, w: 180, h: 76 } },
]

interface Props {
  pieces: string[]
  items: Item[]
  types: ClothingType[]
  frontOff?: boolean
  /** Shows dashed boxes where nothing has been picked yet. */
  hints?: boolean
  onTapFront?: () => void
  /** Makes every piece a button that shows what it is, by tap or by hovering with a mouse. */
  onShow?: (id: string) => void
  shownId?: string
  children?: ReactNode
}

/** The outfit laid out flat, head at the top and accessories next to the shoes. */
export function Flat({ pieces, items, types, frontOff, hints, onTapFront, onShow, shownId, children }: Props) {
  const placed = layOut(pieces, items, types, frontOff)
  const taken = new Set(items.filter((i) => pieces.includes(i.id)).map((i) => findType(types, i.kind).slot as string))
  return (
    <div className="flat" role={onShow ? 'group' : 'img'} aria-label={`Outfit: ${placed.map((p) => p.item.name).join(', ') || 'nothing picked yet'}`}>
      {hints && HINTS.filter((h) => !taken.has(h.spots[0] === 'hat' ? 'head' : h.spots[0]!) && !h.spots.some((s) => taken.has(s))).map((h) => (
        <span key={h.name} className="hint" style={place(h.at)}>{h.name}</span>
      ))}
      {placed.map((p) => {
        const picture = <Picture {...pictureOf(p.item, p.type)} align={p.align} />
        return onShow ? (
          <button
            key={p.item.id}
            type="button"
            className="piece"
            style={place(p)}
            aria-label={p.item.name}
            aria-pressed={p.item.id === shownId}
            onClick={() => onShow(p.item.id)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onShow(p.item.id)}
          >
            {picture}
          </button>
        ) : (
          <span key={p.item.id} className="piece" style={place(p)} onClick={p.spot === 'front' ? onTapFront : undefined}>{picture}</span>
        )
      })}
      {children}
    </div>
  )
}
