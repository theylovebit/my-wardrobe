import { dressiness, familyOf, isCold, isWarm } from './catalog'
import { type Item, partsOf } from './wardrobe'
import type { Weather } from './weather'

export type Season = 'Spring' | 'Summer' | 'Fall' | 'Winter'
export const SEASONS: Season[] = ['Spring', 'Summer', 'Fall', 'Winter']
/** The season in the north, where the size regions of the app are. */
export const seasonNow = (now: Date): Season => SEASONS[Math.floor(((now.getMonth() + 10) % 12) / 3)]!

/** Everything that a person wrote about a piece. */
export const textOf = (i: Item) => [i.name, ...Object.entries(i.details).flatMap(([k, v]) => (k === 'Size' || k === 'Brand' ? [] : [v]))].join(' ')

/** The seasons that a piece is for, from its details or its own words. Empty if nothing says so. */
export function seasonsOf(i: Item): Season[] {
  const told = partsOf(i.details.Season ?? '').join(' ') || textOf(i)
  const text = told.toLowerCase().replace(/\bautumn\b/g, 'fall').replace(/\bwintry\b/g, 'winter')
  return SEASONS.filter((s) => new RegExp(`\\b${s.toLowerCase()}\\b`).test(text))
}

export function fitsSeason(i: Item, now: Season): boolean {
  const told = seasonsOf(i)
  if (told.length) return told.includes(now)
  return !(now === 'Winter' && isWarm(i.kind)) && !(now === 'Summer' && isCold(i.kind))
}

/** The same for the real weather of a day, which matters more than the date. */
export function fitsWeather(i: Item, { feels }: Weather): boolean {
  const told = seasonsOf(i)
  const now: Season[] = feels < 6 ? ['Winter', 'Fall'] : feels < 14 ? ['Winter', 'Fall', 'Spring'] : feels < 19 ? ['Spring', 'Fall'] : feels < 26 ? ['Spring', 'Summer'] : ['Summer']
  if (told.length) return told.some((s) => now.includes(s))
  return !(feels < 19 && isWarm(i.kind)) && !(feels > 17 && isCold(i.kind))
}
/** Whether a piece keeps the rain out. */
export const isRainproof = (i: Item) => ['raincoat', 'windbreaker', 'parka', 'trench-coat', 'poncho', 'softshell-jacket', 'rain-boots'].includes(i.kind) || /\b(rain|waterproof|water-resistant)\b/i.test(textOf(i))

/** From -2 for sports to 2 for a wedding. Anything else is 0. */
const MOODS: Record<string, number> = {
  tie: 2, blazer: 2, heels: 2, loafers: 1.5, blouse: 1, shirt: 0.5, corset: 1, dress: 1, flats: 0.7, handbag: 1, coat: 0.7, skirt: 0.5, jumpsuit: 0.5, earrings: 0.3, necklace: 0.3,
  tee: -0.3, sneakers: -0.5, beanie: -0.5, overalls: -0.5, backpack: -0.8, shorts: -1, cap: -1, tank: -1, hoodie: -1, headphones: -1, leggings: -1.2, clogs: -1.5,
}
const OCCASIONS: Record<string, number> = { Formal: 2, Work: 1, Party: 1, Everyday: 0, Vacation: -0.5, Sport: -2 }
export function moodOf(i: Item): number {
  const told = partsOf(i.details.Occasion ?? '').flatMap((o) => OCCASIONS[o] ?? [])
  return told.length ? told.reduce((a, b) => a + b, 0) / told.length : (dressiness(i.kind) ?? MOODS[familyOf(i.kind)] ?? 0)
}
