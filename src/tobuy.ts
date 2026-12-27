import { missingFrom, type Outfit } from './outfit'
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

/** The piece as part of the wardrobe, and what stays on the list when more are wanted. The piece itself moves, so that its future fits know it is owned. */
export function gotOne(i: Item, newId: string, today: string): { piece: Item; rest?: Wanted } {
  const { amount, got, price, note, idea } = i.to_buy ?? { amount: 1, got: 0 }
  // On the list the heart means "want most", and that is over now.
  const piece = { ...i, owned: true, to_buy: null, favorite: !i.to_buy && i.favorite, bought: { on: today, ...(price !== undefined && { price }), ...(note && { note }), ...(i.to_buy && i.favorite && { most: true }), ...(idea && { idea }) } }
  if (amount === 1) return { piece }
  return { piece, rest: { ...i, id: newId, photo: null, photoUrl: undefined, source: null, to_buy: { ...i.to_buy!, amount: amount - 1, got: Math.max(0, got - 1), idea: undefined } } }
}

/** A piece that was marked as bought by mistake, as it goes back on the list. */
export const backOnList = ({ bought, ...i }: Item): Item => ({
  ...i,
  owned: false,
  bought: null,
  favorite: !!bought?.most,
  to_buy: { amount: 1, got: 0, note: bought?.note ?? '', ...(bought?.price !== undefined && { price: bought.price }), ...(bought?.idea && { idea: true }) },
})

/** The future fits that only miss this piece. */
export const completes = (i: Item, fits: Outfit[], items: Item[]) =>
  fits.filter((o) => {
    const missing = o.future ? missingFrom(o, items) : []
    return missing.length === 1 && missing[0]!.id === i.id
  })

/** What one of each of these pieces costs together, and how many have no price. */
export const costOf = (pieces: Item[]) => ({
  total: pieces.reduce((n, i) => n + (i.to_buy?.price ?? 0), 0),
  unknown: pieces.filter((i) => i.to_buy?.price === undefined).length,
})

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
