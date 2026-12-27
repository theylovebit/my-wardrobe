import { familyOf, isCold, isRare, isUnder, isWarm } from './catalog'
import { layersWell } from './layering'
import { colorOfPiece } from './names'
import { colorsGo } from './shuffle'
import { fitsSeason, moodOf, seasonNow, seasonsOf } from './style'
import { type ClothingType, findType, type Item, partsOf, type Slot } from './wardrobe'

const TOPS: Slot[] = ['base', 'outer', 'full']
const LEGS: Slot[] = ['bottom', 'full']
const BARE_SHOES = ['sandals', 'heels', 'flats', 'clogs']
/** Fewer of one kind, so that shoes and bags are offered too and not only trousers. */
const PER_SLOT = 2

interface Known {
  /** What the photo of each piece shows. */
  colors?: Record<string, string[]>
  now?: Date
}

/** Whether two pieces can be worn together at all. */
function together(a: Item, b: Item, types: ClothingType[]): boolean {
  const [x, y] = [findType(types, a.kind).slot, findType(types, b.kind).slot]
  const has = (one: Slot, family: string[]) => (x === one && family.includes(familyOf(b.kind))) || (y === one && family.includes(familyOf(a.kind)))
  if (familyOf(a.kind) === 'tie' || familyOf(b.kind) === 'tie') return ['shirt', 'blazer'].some((f) => familyOf(a.kind) === f || familyOf(b.kind) === f)
  if (has('socks', BARE_SHOES)) return false
  if (TOPS.includes(x) && TOPS.includes(y)) return x === y || x === 'full' || y === 'full' ? layersWell(a.kind, b.kind) === true : layersWell(a.kind, b.kind) !== false
  if (LEGS.includes(x) && LEGS.includes(y)) return x === y && layersWell(a.kind, b.kind) === true
  return x !== y || (x === 'accessories' && familyOf(a.kind) !== familyOf(b.kind))
}

/** Shades that look alike in a wardrobe. */
const ALIKE = [['White', 'Cream', 'Beige'], ['Black', 'Charcoal'], ['Blue', 'Navy', 'Denim', 'Light blue'], ['Brown', 'Tan', 'Camel'], ['Red', 'Burgundy']]

/** Own pieces that are nearly the same as this one: the same kind, in the same or a very close color. */
export function similarTo(piece: Item, items: Item[], colors: Record<string, string[]> = {}, most = 4): Item[] {
  const color = colorOfPiece(piece, colors[piece.id])
  const alike = (other?: string) => !color || !other || color === other || ALIKE.some((group) => group.includes(color) && group.includes(other))
  const points = (i: Item) => (colorOfPiece(i, colors[i.id]) === color && color ? 2 : 0) + (i.kind === piece.kind ? 1 : 0)
  return items
    .filter((i) => i.owned && i.id !== piece.id && familyOf(i.kind) === familyOf(piece.kind) && alike(colorOfPiece(i, colors[i.id])))
    .sort((a, b) => points(b) - points(a))
    .slice(0, most)
}

/** How far below the best one of its kind a piece can be and still be offered. */
const CLOSE = 1.05

/** A number from 0 to 1 that is always the same for the same two pieces, whichever comes first. */
function chanceOf(a: string, b: string): number {
  let n = 2166136261
  for (const c of [a, b].sort().join()) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  n = Math.imul(n ^ (n >>> 15), 2246822507)
  return ((n ^ (n >>> 13)) >>> 0) / 2 ** 32
}

/**
 * Own pieces that suit a piece by type, color, season and occasion. Black jeans suit nearly everything, so by points
 * alone they would be on every list. Where several pieces suit about equally well, those that suit fewer others come first.
 */
export function goesWith(piece: Item, items: Item[], types: ClothingType[], { colors = {}, now = new Date() }: Known = {}, most = 8): Item[] {
  const season = seasonNow(now)
  // Every pair is compared, so what is known about a piece is worked out once.
  const facts = new Map(
    [piece, ...items].map((i) => [
      i.id,
      {
        i,
        slot: findType(types, i.kind).slot,
        color: colorOfPiece(i, colors[i.id]) ?? (familyOf(i.kind) === 'jeans' ? 'Denim' : undefined),
        patterned: !!i.details.Pattern && i.details.Pattern !== 'Plain',
        occasions: partsOf(i.details.Occasion ?? ''),
        seasons: seasonsOf(i),
        inSeason: fitsSeason(i, season),
        mood: moodOf(i),
        warm: isWarm(i.kind),
        cold: isCold(i.kind),
      },
    ]),
  )
  type Facts = typeof facts extends Map<string, infer F> ? F : never

  /** How well b suits a, or undefined when it doesn't. */
  function points(a: Facts, b: Facts): number | undefined {
    if ((a.warm && b.cold) || (a.cold && b.warm) || !together(a.i, b.i, types)) return
    let sum = 0
    if (a.seasons.length && b.seasons.length) {
      if (!b.seasons.some((s) => a.seasons.includes(s))) return
      sum += 1
    } else if (!a.seasons.length && !b.inSeason) sum -= 1
    const go = colorsGo(a.color, b.color)
    if (go === false) return
    if (go) sum += go
    const gap = Math.abs(a.mood - b.mood)
    if (gap > 2) return
    sum -= gap * 0.5
    if (a.occasions.length && b.occasions.length) sum += b.occasions.some((o) => a.occasions.includes(o)) ? 1 : -2
    if (layersWell(a.i.kind, b.i.kind)) sum += 0.5
    if (a.patterned && b.patterned) sum -= 2
    if (b.i.favorite) sum += 0.3
    return sum < -1 ? undefined : sum
  }

  const mine = facts.get(piece.id)!
  const owned = items.filter((i) => i.owned && i.id !== piece.id).map((i) => facts.get(i.id)!)
  /** For how large a part of the other pieces this one is a good match. */
  const fame = (f: Facts) => {
    const others = owned.filter((o) => o !== f)
    return others.filter((o) => (points(o, f) ?? 0) >= 1).length / Math.max(1, others.length)
  }
  const good = new Map<Slot, { f: Facts; p: number }[]>()
  for (const f of owned) {
    const p = isRare(f.i.kind) || isUnder(f.i.kind) ? undefined : points(mine, f)
    if (p !== undefined) good.set(f.slot, [...(good.get(f.slot) ?? []), { f, p }])
  }
  return [...good.values()]
    .flatMap((all) => {
      const best = Math.max(...all.map(({ p }) => p))
      return all
        .filter(({ p }) => p >= best - CLOSE)
        .map(({ f, p }) => ({ f, p, rank: p - fame(f) + chanceOf(piece.id, f.i.id) * 1.5 }))
        .sort((a, b) => b.rank - a.rank)
        // With two pairs of trousers, one of them is offered, so that not every list has both.
        .slice(0, Math.min(PER_SLOT, Math.ceil(all.length / 2)))
    })
    .sort((a, b) => b.p - a.p)
    .slice(0, most)
    .map(({ f }) => f.i)
}
