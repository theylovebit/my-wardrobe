import { type ClothingType, findType, type Item, type Part, type Slot } from './wardrobe'

export interface Outfit {
  id: string
  name: string
  /** A future fit may hold pieces that are not owned. */
  future: boolean
  /** Ids of the pieces. Where each one goes follows from its type. */
  pieces: string[]
}

/** The steps of the builder, in order. Some have a second choice next to the main one. */
export const STEPS: { part: Part; name: string; choices: { slot: Slot; name: string }[] }[] = [
  { part: 'head', name: 'Head', choices: [{ slot: 'head', name: 'Head' }] },
  { part: 'top', name: 'Top', choices: [{ slot: 'base', name: 'First layer' }, { slot: 'outer', name: 'Over it' }] },
  { part: 'bottoms', name: 'Bottoms', choices: [{ slot: 'bottom', name: 'Pants or shorts' }, { slot: 'extra', name: 'One extra' }] },
  { part: 'shoes', name: 'Shoes', choices: [{ slot: 'shoes', name: 'Shoes' }, { slot: 'socks', name: 'Socks' }] },
  { part: 'accessories', name: 'Accessories', choices: [{ slot: 'accessories', name: 'Accessories' }] },
]

/** The spot a piece takes on the outfit. Two pieces cannot share a spot, except for accessories. */
export function spotOf(type: ClothingType): string {
  if (type.slot !== 'head') return type.slot
  return type.id === 'glasses' || type.id === 'scarf' ? type.id : 'hat'
}

/** Puts a piece on, or takes it off if it is already there. It replaces whatever had the same spot. */
export function togglePiece(pieces: string[], item: Item, items: Item[], types: ClothingType[]): string[] {
  if (pieces.includes(item.id)) return pieces.filter((id) => id !== item.id)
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
  bottom: box(117, 304, 166, 272, 'top'),
  extra: box(300, 336, 92, 92),
  base: box(87, 94, 226, 226, 'top'),
  outer: box(71, 88, 258, 310, 'top'),
  hat: box(144, 6, 112, 84, 'bottom'),
  glasses: box(14, 36, 100, 56),
  scarf: box(318, 12, 72, 124, 'top'),
  socks: box(30, 498, 70, 88),
  shoes: box(22, 592, 186, 110, 'bottom'),
}

function accessoryBox(index: number, count: number): Box {
  const rows = count > 4 ? 2 : 1
  const columns = Math.max(4, Math.ceil(count / rows))
  const w = 200 / columns
  const h = rows === 1 ? 78 : 50
  return box(222 + (index % columns) * w, 702 - (rows - Math.floor(index / columns)) * h, w - 4, h - 4, 'bottom')
}

/** Lays an outfit out flat, from the piece at the bottom of the pile to the one on top. */
export function layOut(pieces: string[], items: Item[], types: ClothingType[], outerOff = false): Placed[] {
  const all = pieces.flatMap((id) => {
    const item = items.find((i) => i.id === id)
    if (!item) return []
    const type = findType(types, item.kind)
    return { item, type, spot: spotOf(type) }
  })
  // Changing the type of a piece can leave two in one spot. The one added last wins.
  const inSpot = (spot: string) => all.findLast((p) => p.spot === spot)
  const base = inSpot('base')
  const outer = outerOff ? undefined : inSpot('outer')

  const placed = Object.entries(SPOTS).flatMap(([spot, place]): Placed[] => {
    const p = spot === 'outer' ? outer : inSpot(spot)
    if (!p) return []
    if (spot === 'extra' && !p.item.photo) {
      // The drawn belt and keychain are made to sit on the pants.
      if (p.type.id === 'belt') return [{ ...p, ...box(148, 303, 104, 26) }]
      if (p.type.id === 'keychain') return [{ ...p, ...box(124, 330, 44, 50) }]
    }
    // A photo of a closed jacket would hide the shirt, so the two are laid side by side, half over each other.
    if (outer?.item.photo && base) {
      if (spot === 'base') return [{ ...p, ...place, x: 38 }]
      if (spot === 'outer') return [{ ...p, ...place, x: 128, y: 100 }]
    }
    return [{ ...p, ...place }]
  })
  const extras = all.filter((p) => p.spot === 'accessories')
  return [...placed, ...extras.map((p, i) => ({ ...p, ...accessoryBox(i, extras.length) }))]
}
