import type { Plans } from './calendar'

/** Ids of the pieces worn on each day. */
export type Wears = Record<string, string[]>
export interface Worn {
  times: number
  /** The last day it was worn. */
  last: string
}

export function wornPieces(wears: Wears): Map<string, Worn> {
  const out = new Map<string, Worn>()
  for (const day of Object.keys(wears).sort())
    for (const id of new Set(wears[day])) out.set(id, { times: (out.get(id)?.times ?? 0) + 1, last: day })
  return out
}

/** The same for outfits, from the days they were planned for and worn. */
export function wornFits(plans: Plans, wears: Wears): Map<string, Worn> {
  return wornPieces(Object.fromEntries(Object.entries(plans).filter(([day]) => wears[day]?.length).map(([day, id]) => [day, [id]])))
}

export const timesText = (w?: Worn) => (!w ? 'Not worn yet' : w.times === 1 ? 'Worn once' : `Worn ${w.times} times`)
