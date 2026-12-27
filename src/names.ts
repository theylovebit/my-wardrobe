import { isCold, isWarm } from './catalog'
import { seasonsOf, textOf } from './style'
import { COMMON_VALUES, DEFAULT_DETAILS, findType, OWN_TAGS, partsOf, type ClothingType, type Item } from './wardrobe'

const MOST = 4
/** Shorter words for types whose name does not work inside another one. */
const SHORT: Record<string, string> = { cap: 'cap', clogs: 'slippers' }
/** Words that keep their capital letter. */
const PROPER = /^(Breton|Chelsea|Cuban|D’Orsay|Fair|Harrington|Hawaiian|Henley|Mary|Oxford|Panama)\b/
const shortOf = (type: ClothingType) => {
  const name = SHORT[type.id] ?? type.name.split(' or ')[0]!
  return PROPER.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1)
}
const COLORS = COMMON_VALUES.Color!
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Puts words together, without those that the last one says already. A type can be "black jeans". */
function words(...all: (string | undefined)[]) {
  const kept = all.map((w) => w?.trim()).filter((w): w is string => !!w)
  const last = kept.at(-1)?.toLowerCase().split(' ') ?? []
  return capital(kept.filter((w, n) => n === kept.length - 1 || !last.includes(w.toLowerCase())).join(' '))
}

/** Without repeats, and without names that something else already has. */
function pick(all: (string | false | undefined)[], taken: string[]) {
  const names: string[] = []
  for (const n of all) if (n && n.length <= 60 && ![...names, ...taken].some((o) => same(o, n))) names.push(n)
  return names.slice(0, MOST)
}

/** Names to tap for a piece, from what is known about it. `colors` are what its photo shows. */
export function pieceNames(piece: Pick<Item, 'kind' | 'details'>, types: ClothingType[], colors: string[], taken: string[] = []): string[] {
  if (!piece.kind) return []
  const type = shortOf(findType(types, piece.kind))
  const { Brand: brand, Material, Color, Pattern, Season, Occasion } = piece.details
  const material = Material?.trim().toLowerCase()
  const seen = Color?.trim() ? [Color] : colors
  const color = seen[0]?.toLowerCase()
  const pattern = Pattern && !same(Pattern, 'Plain') && !same(Pattern, 'Print') ? Pattern.toLowerCase() : undefined
  // One season or occasion says something about a piece, but "spring, summer and fall" does not.
  const only = (value = '') => (partsOf(value).length === 1 ? partsOf(value)[0]!.toLowerCase() : undefined)
  const occasion = only(Occasion)
  const use = only(Season) ?? (occasion === 'everyday' ? undefined : occasion)
  const own = ownWords(piece.details)
  return pick(
    [
      own && words(own, color, type),
      pattern && words(pattern, color, brand, type),
      color && brand && words(color, brand, type),
      seen[1] && words(color, 'and', seen[1].toLowerCase(), type),
      color && material && words(color, material, type),
      use && words(color, use, type),
      color && words(color, type),
      brand && words(brand, type),
      material && words(material, type),
      pattern && words(pattern, type),
    ],
    taken,
  )
}

/** One or two words that the person came up with, such as "oversized" or "gym". */
function ownWords(details: Record<string, string>): string | undefined {
  const own = Object.entries(details).filter(([k]) => k !== OWN_TAGS && !DEFAULT_DETAILS.includes(k)).map(([, v]) => v)
  return [...own, ...partsOf(details[OWN_TAGS] ?? '')].map((v) => v.trim().toLowerCase()).find((v) => /^\p{L}{3,}( \p{L}+)?$/u.test(v) && v.length <= 20)
}

/** The color of a piece: what the person wrote comes before what the photo shows. */
export function colorOfPiece(piece: Item, colors: string[] = []): string | undefined {
  const inText = (text = '') => COLORS.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(text.replace(/\bgray\b/i, 'grey')))
  return inText(piece.details.Color) ?? inText(piece.name) ?? colors[0]
}


/** What more than half of the pieces have in common, and at least two of them. */
function shared(all: string[][]): string | undefined {
  const count = new Map<string, number>()
  for (const values of all) for (const v of new Set(values)) count.set(v, (count.get(v) ?? 0) + 1)
  const [first, , third] = [...count].sort((a, b) => b[1] - a[1])
  if (!first || first[1] < 2 || first[1] * 2 <= all.length) return
  // Pieces that go with three seasons or more stand for none of them.
  return third?.[1] === first[1] ? undefined : first[0]
}

/** Names to tap for a fit, from the pieces in it. `colors` holds what the photo of each piece shows. */
export function fitNames(pieces: Item[], types: ClothingType[], colors: Record<string, string[]>, taken: string[] = []): string[] {
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const big = ['outer', 'full', 'base', 'bottom', 'shoes'].flatMap((s) => pieces.filter((i) => slotOf(i) === s))
  const shades = big.map((i) => colorOfPiece(i, colors[i.id]))
  const known = shades.every(Boolean) ? [...new Set(shades as string[])] : []
  const most = shared(shades.map((c) => (c ? [c] : [])))
  const look =
    known.length === 1 && big.length > 1 ? `All ${known[0]!.toLowerCase()}`
    : known.length === 2 && !(most && big.length > 3) ? `${known[0]} and ${known[1]!.toLowerCase()}`
    : most && big.length > 2 ? `Mostly ${most.toLowerCase()}`
    : undefined
  const brand = pieces.map((i) => i.details.Brand).find((b) => b && pieces.filter((i) => i.details.Brand && same(i.details.Brand, b)).length > 1)
  const season = shared(big.map(seasonsOf))?.toLowerCase()
  const occasion = shared(big.map((i) => partsOf(i.details.Occasion ?? '')))?.toLowerCase()
  const event = occasion === 'everyday' ? undefined : occasion
  const tag = shared(pieces.map((i) => partsOf(i.details[OWN_TAGS] ?? '').map((t) => t.toLowerCase())))
  const material = shared(big.map((i) => COMMON_VALUES.Material!.filter((m) => new RegExp(`\\b${m}\\b`, 'i').test(textOf(i)))))
  const [first, second] = big.filter((i) => slotOf(i) !== 'shoes')
  /** In the middle of a name, "Blue jeans" becomes "blue jeans", but "Nike jacket" stays. */
  const inside = (name: string) => {
    const start = name.split(' ')[0]!
    return [...COLORS, ...COMMON_VALUES.Material!, ...types.map((t) => t.name)].some((w) => same(w, start) || same(w, name)) ? name.charAt(0).toLowerCase() + name.slice(1) : name
  }
  return pick(
    [
      look && (season || event) && `${look} for ${season ?? (event === 'party' ? 'a party' : event === 'formal' ? 'a formal day' : event)}`,
      (season || event) && words(season, event, 'fit'),
      known.length === 1 && look,
      brand && `All ${brand}`,
      tag && words(tag, 'fit'),
      look,
      material && words(material, 'fit'),
      first && second && `${capital(first.name)} and ${inside(second.name)}`,
      first && `${capital(first.name)} fit`,
      pieces.some((i) => isCold(i.kind)) ? 'Cold day' : pieces.some((i) => isWarm(i.kind)) && 'Warm day',
    ],
    taken,
  )
}

/** The name of another version: "Friday dinner" becomes "Friday dinner 2". */
export function nextName(name: string, taken: string[]): string {
  const [, start, number] = /^(.*?)(?: (\d{1,2}))?$/.exec(name)!
  for (let n = Number(number ?? 1) + 1; ; n++) {
    const next = `${start!.slice(0, 116)} ${n}`
    if (!taken.some((t) => same(t, next))) return next
  }
}
