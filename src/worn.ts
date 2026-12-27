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
export const wornFits = (plans: Plans): Map<string, Worn> =>
  wornPieces(Object.fromEntries(Object.entries(plans).map(([day, fits]) => [day, fits.flatMap((p) => (p.worn ? p.outfit : []))])))

/** What was worn on a day once a fit is marked as worn. */
export const wearing = (before: string[], pieces: string[]) => [...new Set([...before, ...pieces])]
/** And once that is taken back. `others` holds the pieces of each fit that was worn besides it. */
export const notWearing = (before: string[], pieces: string[], others: string[][]) => (others.length ? before.filter((id) => !pieces.includes(id) || others.some((o) => o.includes(id))) : [])

export const timesText = (w?: Worn) => (!w ? 'Not worn yet' : w.times === 1 ? 'Worn once' : `Worn ${w.times} times`)
