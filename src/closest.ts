import { dateOf } from './calendar'
import { colorOfPiece } from './names'
import type { Outfit } from './outfit'
import { QUIET } from './shuffle'
import { fitsWeather, moodOf, SEASONS, seasonNow } from './style'
import { NEAR, OCCASION_MOOD, tagsOf } from './tags'
import { type ClothingType, findType, type Item, type Slot } from './wardrobe'
import type { Weather } from './weather'

interface About {
  day: string
  occasion?: string
  /** Only known for today. */
  weather?: Weather
  /** What the photo of each piece shows. */
  colors?: Record<string, string[]>
}
export interface Closest {
  fit: Outfit
  /** What speaks for it. It only says what is true. */
  why: string[]
}

const BIG: Slot[] = ['outer', 'full', 'base', 'bottom', 'shoes']
/** Occasions that calm colors suit. */
const CALM = ['Formal', 'Work', 'Date']

/** When no fit is made for an occasion: the fits that come closest in other ways, best first, and why. */
export function closestFits(fits: Outfit[], items: Item[], types: ClothingType[], { day, occasion, weather, colors = {} }: About, most = 4): Closest[] {
  const season = seasonNow(dateOf(day))
  /** How far a fit is from being dressed up just right. */
  const gapOf = (fit: Outfit) => {
    const pieces = items.filter((i) => fit.pieces.includes(i.id))
    return pieces.length && occasion ? Math.abs(OCCASION_MOOD[occasion]! - pieces.reduce((n, i) => n + moodOf(i), 0) / pieces.length) : 0
  }
  const gaps = fits.filter((o) => o.pieces.length).map(gapOf)
  const usual = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length)
  return fits
    .flatMap((fit) => {
      const pieces = items.filter((i) => fit.pieces.includes(i.id))
      if (!pieces.length) return []
      const tags = tagsOf(fit, items, types)
      const big = pieces.filter((i) => BIG.includes(findType(types, i.kind).slot))
      const why: string[] = []
      let score = 0

      const near = occasion && NEAR[occasion]?.find((t) => tags.includes(t))
      if (near) {
        score += 2
        why.push(`Tagged ${near}, which is close`)
      }
      if (occasion) {
        const gap = gapOf(fit)
        score -= gap
        if (!near && gap < 0.6) why.push('About as dressed up as you need')
        else if (!near && gap < usual - 0.05) why.push(OCCASION_MOOD[occasion]! < 0 ? 'One of your more relaxed fits' : 'One of your dressier fits')
      }
      const seasons = tags.filter((t) => SEASONS.some((s) => s === t))
      if (seasons.includes(season)) {
        score += 1
        why.push(`Made for ${season.toLowerCase()}`)
      } else if (seasons.length) score -= 1.5
      else why.push('Works in any season')
      if (weather && big.length) {
        const suits = big.every((i) => fitsWeather(i, weather))
        score += suits ? 1 : -1
        if (suits) why.push('Right for today’s weather')
      }
      const shades = big.map((i) => colorOfPiece(i, colors[i.id]))
      if ((!occasion || CALM.includes(occasion)) && shades.length > 1 && shades.every((c) => c && QUIET.includes(c))) {
        score += 0.5
        why.push('Calm colors')
      }
      if (fit.favorite) {
        score += 0.3
        why.push('One of your favorites')
      }
      return [{ fit, why: why.slice(0, 2), score }]
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map(({ fit, why }) => ({ fit, why }))
}
