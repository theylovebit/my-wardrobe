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

/** Own pieces that suit a piece by type, color, season and occasion, the best first. */
export function goesWith(piece: Item, items: Item[], types: ClothingType[], { colors = {}, now = new Date() }: Known = {}, most = 8): Item[] {
  const color = (i: Item) => colorOfPiece(i, colors[i.id]) ?? (familyOf(i.kind) === 'jeans' ? 'Denim' : undefined)
  const patterned = (i: Item) => !!i.details.Pattern && i.details.Pattern !== 'Plain'
  const occasions = (i: Item) => partsOf(i.details.Occasion ?? '')
  const mine = { color: color(piece), seasons: seasonsOf(piece), mood: moodOf(piece), occasions: occasions(piece) }

  function points(i: Item): number | undefined {
    if (!together(piece, i, types) || (isWarm(piece.kind) && isCold(i.kind)) || (isCold(piece.kind) && isWarm(i.kind))) return
    let sum = 0
    const seasons = seasonsOf(i)
    if (mine.seasons.length && seasons.length) {
      if (!seasons.some((s) => mine.seasons.includes(s))) return
      sum += 1
    } else if (!mine.seasons.length && !fitsSeason(i, seasonNow(now))) sum -= 1
    const go = colorsGo(mine.color, color(i))
    if (go === false) return
    if (go) sum += go
    const gap = Math.abs(mine.mood - moodOf(i))
    if (gap > 2) return
    sum -= gap * 0.5
    const theirs = occasions(i)
    if (mine.occasions.length && theirs.length) sum += theirs.some((o) => mine.occasions.includes(o)) ? 1 : -2
    if (layersWell(piece.kind, i.kind)) sum += 0.5
    if (patterned(piece) && patterned(i)) sum -= 2
    if (i.favorite) sum += 0.3
    return sum
  }

  const taken = new Map<Slot, number>()
  return items
    .filter((i) => i.owned && i.id !== piece.id && !isRare(i.kind) && !isUnder(i.kind))
    .flatMap((i) => {
      const p = points(i)
      return p === undefined || p < -1 ? [] : [{ i, p }]
    })
    .sort((a, b) => b.p - a.p)
    .filter(({ i }) => {
      const { slot } = findType(types, i.kind)
      taken.set(slot, (taken.get(slot) ?? 0) + 1)
      return taken.get(slot)! <= PER_SLOT
    })
    .slice(0, most)
    .map(({ i }) => i)
}
