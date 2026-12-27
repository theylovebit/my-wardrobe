import { isCold, isRare, isWarm } from './catalog'
import { dateOf } from './calendar'
import type { Event } from './events'
import type { Outfit } from './outfit'
import { moodOf, seasonNow, seasonsOf } from './style'
import { type ClothingType, findType, type Item, partsOf, type Slot } from './wardrobe'
import type { Worn } from './worn'

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter']
export const OCCASIONS = ['Everyday', 'Work', 'Date', 'Party', 'Formal', 'Sport', 'Vacation']
export const FIT_TAGS = [...SEASONS, ...OCCASIONS]

const BIG: Slot[] = ['outer', 'full', 'base', 'bottom', 'shoes']
const average = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length

/** The seasons and occasions that the pieces of a fit are for. */
export function suggestedTags(pieces: Item[], types: ClothingType[]): string[] {
  const big = pieces.filter((i) => BIG.includes(findType(types, i.kind).slot))
  if (!big.length) return []
  // What someone wrote about a piece comes before what its type says. A piece that fits any season has no say.
  const told = big.map((i) => seasonsOf(i) as string[]).filter((s) => s.length)
  const seasons = told.length ? told : big.flatMap((i) => (isCold(i.kind) ? [['Fall', 'Winter']] : isWarm(i.kind) ? [['Summer']] : []))
  const inSeason = SEASONS.filter((s) => seasons.filter((of) => of.includes(s)).length * 2 > seasons.length)
  const uses = big.map((i) => partsOf(i.details.Occasion ?? '')).filter((o) => o.length)
  const shared = OCCASIONS.filter((o) => uses.filter((of) => of.includes(o)).length * 2 > uses.length)
  // One piece that says "party" does not make a party of the whole fit.
  if (shared.length && uses.length * 2 >= big.length) return [...inSeason, ...shared]
  const mood = average(big.map(moodOf))
  return [...inSeason, big.some((i) => isRare(i.kind)) ? 'Vacation' : mood >= 1.1 ? 'Formal' : mood >= 0.6 ? 'Work' : 'Everyday']
}

const piecesOf = (o: Outfit, items: Item[]) => items.filter((i) => o.pieces.includes(i.id))
export const tagsOf = (o: Outfit, items: Item[], types: ClothingType[]) => o.tags ?? suggestedTags(piecesOf(o, items), types)

/** Fits for any of the picked seasons and any of the picked occasions. */
export function withTags(fits: Outfit[], items: Item[], types: ClothingType[], picked: string[]): Outfit[] {
  const groups = [SEASONS, OCCASIONS].map((g) => g.filter((t) => picked.includes(t))).filter((g) => g.length)
  if (!groups.length) return fits
  return fits.filter((o) => {
    const tags = tagsOf(o, items, types)
    return groups.every((g) => g.some((t) => tags.includes(t)))
  })
}

/** Words in the name of an event, and what to wear to it. The first line that matches counts. */
const EVENTS: [RegExp, string][] = [
  [/\b(wedding|gala|ball|funeral|graduation|ceremony|opera|theat(er|re)|baptism|christening|formal|black tie)\b/, 'Formal'],
  [/\b(gym|run|running|race|marathon|match|game|training|football|soccer|tennis|padel|basketball|hike|hiking|yoga|ski|skiing|swim|swimming|workout|sports?|climbing|cycling)\b/, 'Sport'],
  [/\b(work|office|meeting|interview|presentation|conference|client|exam|business)\b/, 'Work'],
  [/\b(date|anniversary|valentine\S*|dinner|romantic|restaurant)\b/, 'Date'],
  [/\b(party|birthday|club|concert|festival|disco|new year\S*|christmas|halloween|celebration|drinks|bar)\b/, 'Party'],
  [/\b(trip|vacation|holidays?|beach|flight|travel|city break|pool|camping)\b/, 'Vacation'],
  [/\b(lunch|brunch|coffee|breakfast|shopping|school|class|cinema|movie|movies|walk|picnic)\b/, 'Everyday'],
]
export const occasionOf = ({ name, kind }: Pick<Event, 'name' | 'kind'>): string | undefined => (kind === 'birthday' ? 'Party' : EVENTS.find(([words]) => words.test(name.toLowerCase()))?.[1])

/** What also works when nothing is made for the occasion, and how dressed up each one is. */
export const NEAR: Record<string, string[]> = { Formal: ['Party', 'Date', 'Work'], Party: ['Date', 'Formal'], Date: ['Party', 'Formal'], Work: ['Formal'], Everyday: ['Work', 'Date'], Vacation: ['Everyday'] }
export const OCCASION_MOOD: Record<string, number> = { Formal: 2, Party: 1, Date: 0.8, Work: 0.8, Everyday: -0.2, Vacation: -0.5, Sport: -1.5 }

/** The person's own fits that suit an occasion on a day, best first. Without an occasion, the season decides. */
export function fitIdeas(fits: Outfit[], items: Item[], types: ClothingType[], { day, occasion, worn }: { day: string; occasion?: string; worn?: Map<string, Worn> }, most = 6): Outfit[] {
  const season = seasonNow(dateOf(day))
  const scored = fits.flatMap((o) => {
    const pieces = piecesOf(o, items)
    if (!pieces.length) return []
    const tags = tagsOf(o, items, types)
    const suits = !occasion ? 0 : tags.includes(occasion) ? 4 : NEAR[occasion]?.some((t) => tags.includes(t)) ? 1.5 : undefined
    if (suits === undefined) return []
    const seasons = tags.filter((t) => SEASONS.includes(t))
    const wrong = seasons.length > 0 && !seasons.includes(season)
    // For any other day, a fit for another season is no idea. For a rare occasion it can still be the only one.
    if (wrong && !occasion) return []
    const mood = occasion ? Math.abs(OCCASION_MOOD[occasion]! - average(pieces.map(moodOf))) : 0
    const last = worn?.get(o.id)?.last
    const lately = last ? (dateOf(day).getTime() - dateOf(last).getTime()) / 86_400_000 < 14 : false
    return [{ o, score: suits + (wrong ? -2 : seasons.length ? 1 : 0) - mood / 2 + (o.favorite ? 0.3 : 0) - (lately ? 0.4 : 0) }]
  })
  return scored.sort((a, b) => b.score - a.score).slice(0, most).map((s) => s.o)
}
