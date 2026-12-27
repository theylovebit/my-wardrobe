import { tagsOf } from './tags'
import { familyOf, searchable } from './catalog'
import type { Arranged } from './arrange'
import type { Background } from './background'
import { type ClothingType, findType, type Item, type Slot } from './wardrobe'

export interface Outfit {
  id: string
  name: string
  /** A future fit may hold pieces that are not owned. */
  future: boolean
  /** Ids of the pieces. Where each one goes follows from its type. */
  pieces: string[]
  favorite?: boolean
  /** A few words about it, only for the person themselves. */
  note?: string
  /** Seasons and occasions it is for. Without any chosen, they follow from its pieces. */
  tags?: string[] | null
  /** Where the person put the pieces. Without it, they are laid out automatically. */
  layout?: Arranged[] | null
  /** What lies behind it. Without it, that is a color of the theme. */
  background?: Background | null
  /** Only while building: whether the pieces are being arranged. */
  arranging?: boolean
  /** Only on the way to a post: whether the person wants to post this fit. */
  posting?: boolean
  /** Only on the way to a sheet: sends the picture to a chat, or asks friends about it. */
  then?: 'share' | 'ask'
  /** Only while building: the idea that this follows, by its id. */
  idea?: string
  /** The idea that it was made from, by its id. */
  madeFrom?: string | null
  /** Only while building: the fit that this is another version of, by its id. */
  from?: string
}

interface Choice {
  name: string
  slots: Slot[]
  /** For the second of two pieces, such as leggings under a skirt. */
  second?: boolean
}
const TOPS: Slot[] = ['base', 'outer']

/** The steps of the builder, in order. Some have a second choice next to the main one. */
export const STEPS: { name: string; choices: Choice[] }[] = [
  { name: 'Head', choices: [{ name: 'Head', slots: ['head'] }] },
  { name: 'Top', choices: [{ name: 'First piece', slots: TOPS }, { name: 'Second piece', slots: TOPS, second: true }] },
  { name: 'Bottoms', choices: [{ name: 'First piece', slots: ['bottom'] }, { name: 'Second piece', slots: ['bottom'], second: true }] },
  { name: 'Full body', choices: [{ name: 'Full body', slots: ['full'] }] },
  { name: 'Shoes', choices: [{ name: 'Shoes', slots: ['shoes'] }, { name: 'Socks', slots: ['socks'] }] },
  { name: 'Accessories', choices: [{ name: 'Accessories', slots: ['accessories'] }] },
]

/** The pieces of an outfit that are not owned yet. */
export const missingFrom = (o: Outfit, items: Item[]) => items.filter((i) => !i.owned && o.pieces.includes(i.id))

/** Finds fits by their name, description or tags, or by the name or type of a piece in them. */
export function searchFits(fits: Outfit[], items: Item[], types: ClothingType[], text: string): Outfit[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return fits.filter((o) => {
    const pieces = items.filter((i) => o.pieces.includes(i.id))
    const hay = searchable([o.name, o.note ?? '', ...tagsOf(o, items, types), ...pieces.flatMap((i) => [i.name, findType(types, i.kind).name])].join(' '))
    return words.every((w) => hay.includes(w))
  })
}

/** The spot a piece takes on the outfit. One piece fits in each, but two for the top and the bottoms, and any number of accessories. */
export function spotOf(type: ClothingType): string {
  if (TOPS.includes(type.slot)) return 'top'
  // These are accessories, but they are worn by the head and lie there.
  const family = familyOf(type.id)
  if (family === 'glasses' || family === 'scarf') return family
  return type.slot === 'head' ? 'hat' : type.slot
}
/** The spots at the top of the picture. */
export const HEAD_SPOTS = ['hat', 'glasses', 'scarf']

/** The shirts and jackets of an outfit: the first piece, and the second one if there is one. */
export const topsOf = (pieces: string[], items: Item[], types: ClothingType[]): Item[] =>
  pieces.flatMap((id) => items.find((i) => i.id === id && TOPS.includes(findType(types, i.kind).slot)) ?? []).slice(0, 2)

/** The bottoms of an outfit: the first piece, and the second one if there is one. */
export const bottomsOf = (pieces: string[], items: Item[], types: ClothingType[]): Item[] =>
  pieces.flatMap((id) => items.find((i) => i.id === id && findType(types, i.kind).slot === 'bottom') ?? []).slice(0, 2)

/** A dress or overalls take the place of the bottoms, and the other way round. */
const LEGS = ['full', 'bottom']

/** Puts a piece on, or takes it off if it is already there. It replaces whatever had the same spot. */
export function togglePiece(pieces: string[], item: Item, items: Item[], types: ClothingType[], second = false): string[] {
  if (pieces.includes(item.id)) return pieces.filter((id) => id !== item.id)
  const slot = findType(types, item.kind).slot
  if (slot === 'bottom' || TOPS.includes(slot)) {
    const old = (slot === 'bottom' ? bottomsOf : topsOf)(pieces, items, types)[second ? 1 : 0]
    const rest = slot === 'bottom' ? pieces.filter((id) => !items.some((i) => i.id === id && findType(types, i.kind).slot === 'full')) : pieces
    return old ? rest.map((id) => (id === old.id ? item.id : id)) : [...rest, item.id]
  }
  const spot = spotOf(findType(types, item.kind))
  const stay = pieces.filter((id) => {
    const other = items.find((i) => i.id === id)
    if (!other) return false
    const taken = spotOf(findType(types, other.kind))
    return spot === 'accessories' || !(taken === spot || (LEGS.includes(taken) && LEGS.includes(spot)))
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
  /** In degrees, clockwise. */
  turn?: number
}

const box = (x: number, y: number, w: number, h: number, align: Box['align'] = 'center'): Box => ({ x, y, w, h, align })

/** The big pieces lie down the left side, half over each other, with the shoes over the hem. */
export const SPOTS = {
  base: box(6, 14, 274, 274, 'top'),
  outer: box(2, 8, 284, 326, 'top'),
  full: box(6, 14, 262, 640, 'top'),
  bottom: box(26, 254, 238, 392, 'top'),
  shoes: box(196, 548, 230, 154, 'bottom'),
} satisfies Record<string, Box>
/** Two bottoms lie beside each other, the first or shorter one half over the other. */
const PAIR = { over: box(4, 254, 222, 392, 'top'), under: box(158, 292, 184, 330, 'top') }
/** These end higher, and the shoes follow them. The number is how high the piece is. */
const SHORT: Record<string, number> = { shorts: 212, miniskirt: 212, romper: 440, swimsuit: 440 }

/** How large the small things are next to each other. Everything else is 1. */
const SCALE: Record<string, number> = { glasses: 0.6, ring: 0.5, pin: 0.5, bracelet: 0.55, belt: 0.6, keychain: 0.75, watch: 0.85, wallet: 0.7, bag: 1.3, handbag: 1.3, shoulderbag: 1.3, earrings: 0.6, backpack: 1.35, headphones: 1.2 }

/** The free space beside the big pieces: what is worn on the head at the top, and everything else below it. */
export function besideOf({ two = false, full = false, tops = 0, legs = 0 }: { two?: boolean; full?: boolean; tops?: number; legs?: number }, heads: number, reserve = false): { head: Box; tops: Box[]; rest: Box } {
  if (full) {
    // Tops lie beside a full-body piece, with the first or only one half over it.
    const y = heads || reserve ? 116 : 30
    const beside = tops > 1 ? [box(206, y, 218, 190, 'top'), box(192, y + 112, 232, 206, 'top')] : tops || reserve ? [box(200, y, 226, 216, 'top')] : []
    const top = [y, y + 224, y + 326][beside.length]!
    return { head: box(286, 6, 138, 108), tops: beside, rest: beside.length ? box(262, top, 162, 544 - top) : box(276, top, 150, 540 - top) }
  }
  if (legs > 1) {
    // The second bottoms take the lower part, so the rest lies above them, or in a narrow column if a second top is there too.
    const h = heads ? Math.min(two ? 100 : 250, heads * 122) : reserve ? 100 : 0
    const top = two ? (heads || reserve ? 350 : 290) : h ? 24 + h : 30
    const above = PAIR.under.y - top - 8
    return { head: box(290, 10, 136, h), tops: [], rest: !two && above > 110 ? box(290, top, 136, above) : box(348, Math.max(top, 300), 78, 240) }
  }
  if (two) {
    const top = heads || reserve ? 350 : 290
    return { head: box(286, 6, 138, 108), tops: [], rest: box(262, top, 162, 540 - top) }
  }
  const h = heads ? Math.min(250, heads * 122) : reserve ? 100 : 0
  const top = h ? 24 + h : 30
  return { head: box(290, 10, 136, h), tops: [], rest: box(290, top, 136, 540 - top) }
}

/** Spreads small things over an area, in as many columns as keeps them largest. */
function spread(all: Placed[], area: Box): Placed[] {
  if (!all.length) return []
  const cell = (columns: number) => Math.min(area.w / columns, area.h / Math.ceil(all.length / columns))
  const columns = all.map((_, i) => i + 1).reduce((a, b) => (cell(b) > cell(a) + 1 ? b : a), 1)
  const rows = Array.from({ length: Math.ceil(all.length / columns) }, (_, r) => all.slice(r * columns, (r + 1) * columns))
  const shares = rows.map((r) => Math.max(...r.map((p) => SCALE[familyOf(p.type.id)] ?? 1)))
  const unit = Math.min(130, area.h / shares.reduce((a, b) => a + b))
  const gap = (area.h - unit * shares.reduce((a, b) => a + b)) / rows.length
  let y = area.y + gap / 2
  return rows.flatMap((row, r) => {
    const h = unit * shares[r]!
    const at = y
    y += h + gap
    // One below the other, they step from side to side, so that it looks laid out by hand.
    if (columns === 1) return [{ ...row[0]!, ...box(area.x + (r % 2 ? 12 : 0), at + 2, area.w - 12, h - 4) }]
    const w = area.w / columns
    const start = area.x + (area.w - w * row.length) / 2
    return row.map((p, i) => ({ ...p, ...box(start + i * w + 2, at + 2, w - 4, h - 4) }))
  })
}

/** The piece that lies in front when there are two tops: the jacket, or else the first piece. */
export function frontOf(tops: Item[], types: ClothingType[]): Item | undefined {
  if (tops.length < 2) return undefined
  return tops.find((t) => findType(types, t.kind).slot === 'outer') ?? tops[0]
}

interface LayOutOptions {
  /** Leaves out the piece in front, to see the one behind it. */
  frontOff?: boolean
  /** Where the person put the pieces. */
  layout?: Arranged[] | null
  /** Keeps room for everything that can still be added, for the builder. */
  reserve?: boolean
}

/** Lays an outfit out flat, from the piece at the bottom of the pile to the one on top. */
export function layOut(pieces: string[], items: Item[], types: ClothingType[], { frontOff, layout, reserve }: LayOutOptions = {}): Placed[] {
  const all = pieces.flatMap((id) => {
    const item = items.find((i) => i.id === id)
    if (!item) return []
    const type = findType(types, item.kind)
    return { item, type, spot: spotOf(type) }
  })
  const tops = topsOf(pieces, items, types)
  const front = frontOf(tops, types)
  const back = front && tops.find((t) => t !== front)

  // Changing the type of a piece can leave two in one spot. The one added last wins.
  const at = (spot: string) => all.filter((p) => p.spot === spot).slice(-1).map((p): Placed => ({ ...p, ...box(0, 0, 0, 0) }))
  const heads = HEAD_SPOTS.flatMap(at)
  const extras = [...all.filter((p) => p.spot === 'accessories').map((p): Placed => ({ ...p, ...box(0, 0, 0, 0) })), ...at('socks')]

  const place = (item: Item, spot: string, b: Box, turn?: number): Placed => ({ item, type: findType(types, item.kind), spot, ...b, turn })
  const boxOf = (item: Item) => SPOTS[findType(types, item.kind).slot === 'outer' ? 'outer' : 'base']
  // The front piece would hide the other one, so that lies beside it, half behind.
  const two = !!back
  const bottoms = bottomsOf(pieces, items, types)
  // A skirt or shorts lie over something longer, whichever was picked first. Otherwise the first piece is in front.
  const over = bottoms.length > 1 ? (bottoms.find((b) => familyOf(b.kind) !== 'leggings' && SHORT[familyOf(b.kind)]) ?? bottoms.find((b) => familyOf(b.kind) === 'skirt') ?? bottoms.find((b) => familyOf(b.kind) !== 'leggings') ?? bottoms[0]) : undefined
  const under = over && bottoms.find((b) => b !== over)
  const legs = all.filter((p) => p.spot === 'full').at(-1) ?? all.find((p) => p.item === (over ?? bottoms[0]))
  const full = legs?.spot === 'full'
  const { head, tops: beside, rest } = besideOf({ two, full, tops: tops.length, legs: full ? 0 : bottoms.length }, heads.length, reserve)
  const top = full
    ? [back, front ?? tops[0]].flatMap((t, n) => (t && !(frontOff && t === front) ? place(t, t === front ? 'front' : 'top', beside[back ? n : 0]!) : []))
    : !back
    ? tops.map((t) => place(t, 'top', boxOf(t)))
    : [
        frontOff ? place(back, 'top', boxOf(back)) : place(back, 'top', box(196, heads.length || reserve ? 116 : 44, 230, 240, 'top'), 6),
        ...(frontOff ? [] : [place(front!, 'front', { ...boxOf(front!), x: 0, w: 262 })]),
      ]

  const long = full ? SPOTS.full : under ? PAIR.over : SPOTS.bottom
  const short = legs && SHORT[familyOf(legs.type.id)]
  // The shoes lie over the end of a short piece.
  const shoes = short && !(under && !SHORT[familyOf(under.kind)]) ? box(170, long.y + short - 46, 230, 154, 'bottom') : SPOTS.shoes
  const placed = [...(under && !full ? [place(under, 'bottom', { ...PAIR.under, h: SHORT[familyOf(under.kind)] ?? PAIR.under.h }, 4)] : []), ...(legs ? [{ ...legs, ...long, h: short ?? long.h }] : []), ...top, ...at('shoes').map((p) => ({ ...p, ...shoes })), ...spread(heads, head), ...spread(extras, rest)]
  if (layout) {
    const order = new Map(layout.map((a, n) => [a.id, { ...a, n }]))
    return placed
      .map((p): Placed => {
        const { id: _id, n: _n, ...where } = order.get(p.item.id) ?? { id: '', n: 0 }
        return { ...p, ...where, ...('x' in where && { align: 'center' }) }
      })
      .sort((a, b) => (order.get(a.item.id)?.n ?? Infinity) - (order.get(b.item.id)?.n ?? Infinity) || 0)
  }
  if (reserve || !placed.length) return placed
  // With parts missing, what is there moves to the middle.
  const middle = (low: number, high: number, size: number) => (size - low - high) / 2
  const dx = middle(Math.min(...placed.map((p) => p.x)), Math.max(...placed.map((p) => p.x + p.w)), STAGE.width)
  const dy = middle(Math.min(...placed.map((p) => p.y)), Math.max(...placed.map((p) => p.y + p.h)), STAGE.height)
  return placed.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy }))
}
