import { type ClothingType, findType, type Item, type Slot } from './wardrobe'

/** How often each kind of piece is part of a random fit. */
const CHANCES: [Slot, number][] = [
  ['base', 1],
  ['outer', 0.5],
  ['bottom', 1],
  ['shoes', 1],
  ['socks', 0.3],
  ['head', 0.4],
  ['accessories', 0.4],
]

/** How often a fit is built around a dress or overalls when there is a choice. */
const FULL = 0.4

/**
 * Puts a random fit together around the pieces to keep. It takes a different piece than before wherever there is a choice.
 * `random` gives a number from 0 to 1, like Math.random.
 */
export function shuffled(items: Item[], types: ClothingType[], keep: string[] = [], before: string[] = [], random = Math.random): string[] {
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const kept = items.filter((i) => keep.includes(i.id))
  const taken = new Set(kept.map(slotOf))
  const pick = (slot: Slot) => {
    const all = items.filter((i) => slotOf(i) === slot)
    const fresh = all.filter((i) => !before.includes(i.id))
    const from = fresh.length ? fresh : all
    return from[Math.floor(random() * from.length)]?.id ?? []
  }
  /** Whether a full-body piece takes the place of a top and bottoms. */
  const slots = new Set(items.map(slotOf))
  const full = slots.has('full') && !['base', 'bottom'].some((s) => taken.has(s as Slot)) && (taken.has('full') || !slots.has('base') || !slots.has('bottom') || random() < FULL)
  const tops = items.some((i) => slotOf(i) === 'base')
  return [
    ...keep,
    ...(full && !taken.has('full') ? [pick('full')].flat() : []),
    ...CHANCES.flatMap(([slot, chance]) => {
      if (taken.has(slot) || (full && (slot === 'base' || slot === 'bottom'))) return []
      // Two kept tops leave no room for a third.
      if ((slot === 'base' || slot === 'outer') && kept.filter((i) => ['base', 'outer'].includes(slotOf(i))).length > 1) return []
      return random() < (slot === 'outer' && !tops && !full ? 1 : chance) ? pick(slot) : []
    }),
  ]
}
