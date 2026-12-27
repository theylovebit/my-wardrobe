import { isRare } from './catalog'
import { dateOf, dayKey } from './calendar'
import { colorOfPiece } from './names'
import { fitsSeason, seasonNow } from './style'
import type { Item } from './wardrobe'
import type { Wears, Worn } from './worn'

/** After this many days, a piece deserves another turn. */
export const LONG_AGO = 60

const daysBefore = (today: string, days: number) => {
  const d = dateOf(today)
  d.setDate(d.getDate() - days)
  return dayKey(d)
}

/** The pieces that were worn most, and the latest first among equals. */
export const mostWorn = (items: Item[], worn: Map<string, Worn>, count: number) =>
  items
    .filter((i) => worn.has(i.id))
    .sort((a, b) => worn.get(b.id)!.times - worn.get(a.id)!.times || worn.get(b.id)!.last.localeCompare(worn.get(a.id)!.last))
    .slice(0, count)

/** Pieces for this time of year that were not worn for long or never, longest first. Items come newest first, so the oldest of the unworn ones lead. */
export function waiting(items: Item[], worn: Map<string, Worn>, today: string, count: number): Item[] {
  const season = seasonNow(dateOf(today))
  const before = daysBefore(today, LONG_AGO)
  const right = items.filter((i) => !isRare(i.kind) && fitsSeason(i, season))
  const longAgo = right.filter((i) => worn.has(i.id) && worn.get(i.id)!.last < before).sort((a, b) => worn.get(a.id)!.last.localeCompare(worn.get(b.id)!.last))
  return [...longAgo, ...right.filter((i) => !worn.has(i.id)).reverse()].slice(0, count)
}

/** How many of these pieces were worn in the last 30 days. */
export function wornLately(items: Item[], wears: Wears, today: string): number {
  const from = daysBefore(today, 30)
  const ids = new Set(Object.entries(wears).flatMap(([day, pieces]) => (day > from && day <= today ? pieces : [])))
  return items.filter((i) => ids.has(i.id)).length
}

export interface ColorGroup {
  color: string
  items: Item[]
}
/** The pieces of each main color, the largest group first. Pieces without a known color are left out. */
export function byColor(items: Item[], colors: Record<string, string[]>): ColorGroup[] {
  const groups = new Map<string, Item[]>()
  for (const i of items) {
    const color = colorOfPiece(i, colors[i.id])
    if (color) groups.set(color, [...(groups.get(color) ?? []), i])
  }
  return [...groups].map(([color, items]) => ({ color, items })).sort((a, b) => b.items.length - a.items.length || a.color.localeCompare(b.color))
}
