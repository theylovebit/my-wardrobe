import type { Arranged } from '../arrange'
import { besideOf, bottomsOf, frontOf, HEAD_SPOTS, layOut, SPOTS, STAGE, topsOf } from '../outfit'
import { type ClothingType, findType, type Item, type Slot } from '../wardrobe'
import { Picture, pictureOf } from './bits'

export const place = (b: { x: number; y: number; w: number; h: number; turn?: number }) => ({
  left: `${(b.x / STAGE.width) * 100}%`,
  top: `${(b.y / STAGE.height) * 100}%`,
  width: `${(b.w / STAGE.width) * 100}%`,
  height: `${(b.h / STAGE.height) * 100}%`,
  rotate: b.turn ? `${b.turn}deg` : undefined,
})

const HINTS = (big: Parameters<typeof besideOf>[0], heads: number) => {
  const { head, tops, rest } = besideOf(big, heads, true)
  return [
    { name: 'Head', slot: 'head' as Slot, at: { ...head, h: Math.min(head.h, 100) } },
    { name: 'Top', slot: 'base' as Slot, at: tops[0] ?? { ...SPOTS.base, h: 232 } },
    ...(big.full ? [] : [{ name: 'Bottoms', slot: 'bottom' as Slot, at: SPOTS.bottom }]),
    { name: 'Shoes', slot: 'shoes' as Slot, at: { ...SPOTS.shoes, x: 274, w: 150, y: 584, h: 114 } },
    { name: 'Accessories', slot: 'accessories' as Slot, at: { ...rest, y: rest.y + 6, h: Math.min(rest.h - 6, 240) } },
  ]
}

interface Props {
  pieces: string[]
  items: Item[]
  types: ClothingType[]
  layout?: Arranged[] | null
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

/** The outfit laid out flat, the big pieces on the left and everything else beside them. */
export function Flat({ pieces, items, types, layout, frontOff, hints, onPart, part, onShow, shownId }: Props) {
  const placed = layOut(pieces, items, types, { frontOff, layout, reserve: hints })
  // A hidden piece stays on the page, so that it can slide out of sight and back.
  const away = frontOff ? layOut(pieces, items, types, { layout, reserve: hints }).find((p) => !placed.some((q) => q.item.id === p.item.id)) : undefined
  const all = away ? [...placed, away] : placed
  const taken = new Set(items.filter((i) => pieces.includes(i.id)).map((i) => findType(types, i.kind).slot as string))
  const tops = topsOf(pieces, items, types)
  const heads = placed.filter((p) => HEAD_SPOTS.includes(p.spot))
  if (heads.length) taken.add('head')
  // Glasses lie by the head, so the space for other accessories is still free.
  if (placed.filter((p) => p.type.slot === 'accessories').every((p) => heads.includes(p))) taken.delete('accessories')
  return (
    <div className="flat" role={onShow || onPart ? 'group' : 'img'} aria-label={`Outfit: ${placed.map((p) => p.item.name).join(', ') || (hints ? 'nothing picked yet' : 'no pieces left')}`}>
      {!hints && !pieces.length && <span className="none"><span>No pieces left</span></span>}
      {hints && HINTS({ two: !!frontOf(tops, types), full: taken.has('full'), tops: tops.length, legs: bottomsOf(pieces, items, types).length }, heads.length).filter((h) => !taken.has(h.slot) && !(h.slot === 'base' && taken.has('outer'))).map((h) => (
        <button key={h.name} type="button" className="hint" aria-label={`Choose ${h.name.toLowerCase()}`} aria-pressed={h.name === part} style={place(h.at)} onClick={() => onPart?.({ slot: h.slot })}><span>{h.name}</span></button>
      ))}
      {all.map((p) => {
        const gone = p === away
        const picture = <Picture {...pictureOf(p.item, p.type)} align={p.align} />
        return onShow || onPart ? (
          <button
            key={p.item.id}
            type="button"
            className={['piece', gone && 'gone', onShow && !p.item.owned && 'wanted'].filter(Boolean).join(' ')}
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
