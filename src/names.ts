import { COMMON_VALUES, findType, type ClothingType, type Item } from './wardrobe'

const MOST = 4
/** Shorter words for types whose name covers two things. */
const SHORT: Record<string, string> = { cap: 'cap', clogs: 'slippers' }
const COLORS = COMMON_VALUES.Color!
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const words = (...all: (string | undefined)[]) => capital(all.map((w) => w?.trim()).filter(Boolean).join(' '))

/** Without repeats, and without names that something else already has. */
function pick(all: (string | false | undefined)[], taken: string[]) {
  const names: string[] = []
  for (const n of all) if (n && n.length <= 60 && ![...names, ...taken].some((o) => same(o, n))) names.push(n)
  return names.slice(0, MOST)
}

/** Names to tap for a piece, from what is known about it. `colors` are what its photo shows. */
export function pieceNames(piece: Pick<Item, 'kind' | 'details'>, types: ClothingType[], colors: string[], taken: string[] = []): string[] {
  if (!piece.kind) return []
  const type = SHORT[piece.kind] ?? findType(types, piece.kind).name.toLowerCase()
  const { Brand: brand, Material, Color } = piece.details
  const material = Material?.toLowerCase()
  const seen = Color?.trim() ? [Color] : colors
  const color = seen[0]?.toLowerCase()
  return pick(
    [
      color && brand && words(color, brand, type),
      seen[1] && words(color, 'and', seen[1].toLowerCase(), type),
      color && material && words(color, material, type),
      color && words(color, type),
      brand && words(brand, type),
      material && words(material, type),
    ],
    taken,
  )
}

/** The color of a piece: what the person wrote comes before what the photo shows. */
export function colorOfPiece(piece: Item, colors: string[] = []): string | undefined {
  const inText = (text = '') => COLORS.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(text.replace(/\bgray\b/i, 'grey')))
  return inText(piece.details.Color) ?? inText(piece.name) ?? colors[0]
}

const COLD = ['coat', 'scarf', 'beanie']
const WARM = ['shorts', 'clogs', 'sandals', 'swimsuit']

/** Names to tap for a fit, from the pieces in it. `colors` holds what the photo of each piece shows. */
export function fitNames(pieces: Item[], types: ClothingType[], colors: Record<string, string[]>, taken: string[] = []): string[] {
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const big = ['outer', 'full', 'base', 'bottom', 'shoes'].flatMap((s) => pieces.filter((i) => slotOf(i) === s))
  const shades = big.map((i) => colorOfPiece(i, colors[i.id]))
  const known = shades.every(Boolean) ? [...new Set(shades as string[])] : []
  const brand = pieces.map((i) => i.details.Brand).find((b) => b && pieces.filter((i) => i.details.Brand && same(i.details.Brand, b)).length > 1)
  const [first, second] = big.filter((i) => slotOf(i) !== 'shoes')
  /** In the middle of a name, "Blue jeans" becomes "blue jeans", but "Nike jacket" stays. */
  const inside = (name: string) => {
    const start = name.split(' ')[0]!
    return [...COLORS, ...COMMON_VALUES.Material!, ...types.map((t) => t.name)].some((w) => same(w, start) || same(w, name)) ? name.charAt(0).toLowerCase() + name.slice(1) : name
  }
  return pick(
    [
      known.length === 1 && big.length > 1 && `All ${known[0]!.toLowerCase()}`,
      brand && `All ${brand}`,
      known.length === 2 && `${known[0]} and ${known[1]!.toLowerCase()}`,
      first && second && `${capital(first.name)} and ${inside(second.name)}`,
      first && `${capital(first.name)} fit`,
      pieces.some((i) => COLD.includes(i.kind)) ? 'Cold day' : pieces.some((i) => WARM.includes(i.kind)) && 'Warm day',
    ],
    taken,
  )
}
