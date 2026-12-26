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
  outerOff?: boolean
  /** Shows dashed boxes where nothing has been picked yet. */
  hints?: boolean
  onTapOuter?: () => void
}

/** The outfit laid out flat, head at the top and accessories next to the shoes. */
export function Flat({ pieces, items, types, outerOff, hints, onTapOuter }: Props) {
  const placed = layOut(pieces, items, types, outerOff)
  const taken = new Set(items.filter((i) => pieces.includes(i.id)).map((i) => findType(types, i.kind).slot as string))
  return (
    <div className="flat" role="img" aria-label={`Outfit: ${placed.map((p) => p.item.name).join(', ') || 'nothing picked yet'}`}>
      {hints && HINTS.filter((h) => !taken.has(h.spots[0] === 'hat' ? 'head' : h.spots[0]!) && !h.spots.some((s) => taken.has(s))).map((h) => (
        <span key={h.name} className="hint" style={place(h.at)}>{h.name}</span>
      ))}
      {placed.map((p) => (
        <span key={p.item.id} className="piece" style={place(p)} onClick={p.spot === 'outer' ? onTapOuter : undefined}>
          <Picture {...pictureOf(p.item, p.type)} align={p.align} />
        </span>
      ))}
    </div>
  )
}
