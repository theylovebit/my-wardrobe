import type { Outfit } from './outfit'
import type { Region } from './sizes'
import type { Item } from './wardrobe'

export interface ToBuy {
  /** How many are wanted. */
  amount: number
  /** How many of those are bought but not in the wardrobe yet. */
  got: number
  note: string
  /** For one piece, in the currency of the person's region. */
  price?: number
  /** It came from future fits, and goes back there when it is taken off the list. */
  idea?: boolean
}
export type Wanted = Item & { to_buy: ToBuy }

/** Puts a piece from future fits on the to-buy list. */
export const wish = (i: Item): Item => ({ ...i, to_buy: { amount: 1, got: 0, note: '', idea: true } })

/** Not owned, and more than just a line on the to-buy list. */
export const isIdea = (i: Item, futureFits: Outfit[]) => !i.owned && (!i.to_buy || !!i.to_buy.idea || futureFits.some((o) => o.pieces.includes(i.id)))

export const MOST = 99
export const isWanted = (i: Item): i is Wanted => !i.owned && !!i.to_buy
export const piecesLeft = (list: Wanted[]) => list.reduce((n, { to_buy: b }) => n + b.amount - b.got, 0)

/** What is left to pay, and how many of those pieces have no price. */
export const costLeft = (list: Wanted[]) => ({
  total: list.reduce((n, { to_buy: b }) => n + (b.price ?? 0) * (b.amount - b.got), 0),
  unknown: piecesLeft(list.filter((i) => i.to_buy.price === undefined)),
})

const CURRENCY: Record<Region, string> = { EU: 'EUR', UK: 'GBP', US: 'USD' }
export const money = (n: number, region: Region) =>
  n.toLocaleString('en-GB', { style: 'currency', currency: CURRENCY[region], currencyDisplay: 'narrowSymbol', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })

/** Reads "59,90", "€ 59.90", "1200", "1.299,00" or "1,299". Gives undefined for anything else. */
export function readPrice(text: string): number | undefined {
  const m = /^[^\d]*(\d[\d.,'’\s]*)[^\d]*$/.exec(text)
  // One or two digits at the end are cents, and groups of three are thousands.
  const parts = /^(\d{1,6}|\d{1,3}(?:[.,'’\s]\d{3})+)(?:[.,](\d{1,2}))?$/.exec(m?.[1]!.replace(/[.,'’\s]+$/, '') ?? '')
  const price = parts ? Number(`${parts[1]!.replace(/\D/g, '')}.${parts[2] ?? 0}`) : Infinity
  return price < 1_000_000 ? price : undefined
}

/** Ticks off one more. Once all are bought, the next tap starts over. */
export const tick = (i: Wanted): Wanted => ({ ...i, to_buy: { ...i.to_buy, got: i.to_buy.got < i.to_buy.amount ? i.to_buy.got + 1 : 0 } })

/** One bought piece for the wardrobe, and what stays on the list when more are wanted. */
export function moveOne(i: Wanted, newId: string, today: string): { piece: Item; rest?: Wanted } {
  const { amount, got, price } = i.to_buy
  const owned = { ...i, owned: true, to_buy: null, favorite: false, bought: { on: today, ...(price !== undefined && { price }) } }
  if (amount === 1) return { piece: owned }
  return {
    piece: { ...owned, id: newId, photo: null, photoUrl: undefined, source: null },
    rest: { ...i, to_buy: { ...i.to_buy, amount: amount - 1, got: Math.max(0, got - 1) } },
  }
}

/** What came from the list, the newest first, and what that cost together. */
export function history(items: Item[]) {
  const list = items.flatMap((i) => (i.owned && i.bought ? [{ ...i, bought: i.bought }] : [])).sort((a, b) => b.bought.on.localeCompare(a.bought.on))
  return { list, spent: list.reduce((n, i) => n + (i.bought.price ?? 0), 0) }
}

/** Splits the first web link out of a note. */
export function splitNote(note: string): { text: string; link?: string } {
  const link = note.match(/https?:\/\/\S+/i)?.[0]
  return link ? { text: note.replace(link, '').trim(), link } : { text: note.trim() }
}
