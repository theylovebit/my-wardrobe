import type { Item } from './wardrobe'

export interface ToBuy {
  /** How many are wanted. */
  amount: number
  /** How many of those are bought but not in the wardrobe yet. */
  got: number
  note: string
}
export type Wanted = Item & { to_buy: ToBuy }

export const MOST = 99
export const isWanted = (i: Item): i is Wanted => !i.owned && !!i.to_buy
export const piecesLeft = (list: Wanted[]) => list.reduce((n, { to_buy: b }) => n + b.amount - b.got, 0)

/** Ticks off one more. Once all are bought, the next tap starts over. */
export const tick = (i: Wanted): Wanted => ({ ...i, to_buy: { ...i.to_buy, got: i.to_buy.got < i.to_buy.amount ? i.to_buy.got + 1 : 0 } })

/** One bought piece for the wardrobe, and what stays on the list when more are wanted. */
export function moveOne(i: Wanted, newId: string): { piece: Item; rest?: Wanted } {
  const { amount, got } = i.to_buy
  const owned = { ...i, owned: true, to_buy: null, details: { Brand: '', Size: '', ...i.details } }
  if (amount === 1) return { piece: owned }
  return {
    piece: { ...owned, id: newId, photo: null, photoUrl: undefined },
    rest: { ...i, to_buy: { ...i.to_buy, amount: amount - 1, got: Math.max(0, got - 1) } },
  }
}

/** Splits the first web link out of a note. */
export function splitNote(note: string): { text: string; link?: string } {
  const link = note.match(/https?:\/\/\S+/i)?.[0]
  return link ? { text: note.replace(link, '').trim(), link } : { text: note.trim() }
}
