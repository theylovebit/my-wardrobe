import { type ClothingType, findType, type Item, type Slot } from './wardrobe'

export interface Outfit {
  id: string
  name: string
  /** A future fit may hold pieces that are not owned. */
  future: boolean
  /** Ids of the pieces. Where each one goes follows from its type. */
  pieces: string[]
  favorite?: boolean
  /** Only while building: the idea that this follows, by its id. */
  idea?: string
}

interface Choice {
  name: string
  slots: Slot[]
  /** For the second of two tops. */
  second?: boolean
}
const TOPS: Slot[] = ['base', 'outer']

/** The steps of the builder, in order. Some have a second choice next to the main one. */
export const STEPS: { name: string; choices: Choice[] }[] = [
  { name: 'Head', choices: [{ name: 'Head', slots: ['head'] }] },
  { name: 'Top', choices: [{ name: 'First piece', slots: TOPS }, { name: 'Second piece', slots: TOPS, second: true }] },
  { name: 'Bottoms', choices: [{ name: 'Bottoms', slots: ['bottom'] }] },
  { name: 'Shoes', choices: [{ name: 'Shoes', slots: ['shoes'] }, { name: 'Socks', slots: ['socks'] }] },
  { name: 'Accessories', choices: [{ name: 'Accessories', slots: ['accessories'] }] },
]

/** The pieces of an outfit that are not owned yet. */
export const missingFrom = (o: Outfit, items: Item[]) => items.filter((i) => !i.owned && o.pieces.includes(i.id))

/** Finds fits by their name, or by the name or type of a piece in them. */
export function searchFits(fits: Outfit[], items: Item[], types: ClothingType[], text: string): Outfit[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return fits.filter((o) => {
    const pieces = items.filter((i) => o.pieces.includes(i.id))
    const hay = [o.name, ...pieces.flatMap((i) => [i.name, findType(types, i.kind).name])].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/** The spot a piece takes on the outfit. One piece fits in each, but two for the top and any number of accessories. */
export function spotOf(type: ClothingType): string {
  if (TOPS.includes(type.slot)) return 'top'
  if (type.slot !== 'head') return type.slot
  return type.id === 'glasses' || type.id === 'scarf' ? type.id : 'hat'
}

/** The shirts and jackets of an outfit: the first piece, and the second one if there is one. */
export const topsOf = (pieces: string[], items: Item[], types: ClothingType[]): Item[] =>
  pieces.flatMap((id) => items.find((i) => i.id === id && TOPS.includes(findType(types, i.kind).slot)) ?? []).slice(0, 2)

/** Puts a piece on, or takes it off if it is already there. It replaces whatever had the same spot. */
export function togglePiece(pieces: string[], item: Item, items: Item[], types: ClothingType[], second = false): string[] {
  if (pieces.includes(item.id)) return pieces.filter((id) => id !== item.id)
  if (TOPS.includes(findType(types, item.kind).slot)) {
    const old = topsOf(pieces, items, types)[second ? 1 : 0]
    return old ? pieces.map((id) => (id === old.id ? item.id : id)) : [...pieces, item.id]
  }
  const spot = spotOf(findType(types, item.kind))
  const stay = pieces.filter((id) => {
    const other = items.find((i) => i.id === id)
    return other && (spot === 'accessories' || spotOf(findType(types, other.kind)) !== spot)
  })
  return [...stay, item.id]
}

/** Size of the preview. All boxes below use this scale. */
export const STAGE = { width: 430, height: 706 }

export interface Box {
  x: number
  y: number
  w: number
  h: number
  /** Which edge of the box the picture rests against. */
  align: 'top' | 'center' | 'bottom'
}
export interface Placed extends Box {
  item: Item
  type: ClothingType
  spot: string
}

const box = (x: number, y: number, w: number, h: number, align: Box['align'] = 'center'): Box => ({ x, y, w, h, align })

export const SPOTS: Record<string, Box> = {
  bottom: box(117, 304, 166, 262, 'top'),
  base: box(87, 94, 226, 226, 'top'),
  outer: box(71, 88, 258, 310, 'top'),
  hat: box(144, 6, 112, 84, 'bottom'),
  glasses: box(14, 36, 100, 56),
  scarf: box(318, 12, 72, 124, 'top'),
  socks: box(22, 440, 78, 96),
  shoes: box(6, 546, 204, 156, 'bottom'),
}

function accessoryBox(index: number, count: number): Box {
  const rows = count > 3 ? 2 : 1
  const columns = Math.max(2, Math.ceil(count / rows))
  const w = 206 / columns
  const h = rows === 1 ? 122 : 64
  return box(220 + (index % columns) * w, 702 - (rows - Math.floor(index / columns)) * h, w - 4, h - 4, 'bottom')
}

/** The piece that lies in front when there are two tops: the jacket, or else the first piece. */
export function frontOf(tops: Item[], types: ClothingType[]): Item | undefined {
  if (tops.length < 2) return undefined
  return tops.find((t) => findType(types, t.kind).slot === 'outer') ?? tops[0]
}

/** Lays an outfit out flat, from the piece at the bottom of the pile to the one on top. */
export function layOut(pieces: string[], items: Item[], types: ClothingType[], frontOff = false): Placed[] {
  const all = pieces.flatMap((id) => {
    const item = items.find((i) => i.id === id)
    if (!item) return []
    const type = findType(types, item.kind)
    return { item, type, spot: spotOf(type) }
  })
  const tops = topsOf(pieces, items, types)
  const front = frontOf(tops, types)
  const back = front && !frontOff ? tops.find((t) => t !== front) : undefined

  const place = (item: Item, spot: string, box: Box): Placed => ({ item, type: findType(types, item.kind), spot, ...box })
  const boxOf = (item: Item) => SPOTS[findType(types, item.kind).slot]!
  // The drawn jacket is open, so a shirt shows under it. Anything else would hide it, so the two lie side by side, half over each other.
  const open = back && front && !front.photo && findType(types, front.kind).slot === 'outer' && findType(types, back.kind).slot === 'base'
  const top = !back
    ? tops.filter((t) => t !== front || !frontOff).map((t) => place(t, 'top', boxOf(t)))
    : [place(back, 'top', open ? boxOf(back) : { ...boxOf(back), x: 24 }), place(front!, 'front', open ? boxOf(front!) : { ...boxOf(front!), x: 400 - boxOf(front!).w, y: 100 })]

  // Changing the type of a piece can leave two in one spot. The one added last wins.
  const at = (spot: string) => all.filter((p) => p.spot === spot).slice(-1).map((p) => ({ ...p, ...SPOTS[spot]! }))
  const extras = all.filter((p) => p.spot === 'accessories')
  return [...at('bottom'), ...top, ...['hat', 'glasses', 'scarf', 'socks', 'shoes'].flatMap(at), ...extras.map((p, i) => ({ ...p, ...accessoryBox(i, extras.length) }))]
}
