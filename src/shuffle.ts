import { familyOf, isCold, isRare, isUnder, isWarm } from './catalog'
import { fitsSeason, fitsWeather, isRainproof, moodOf, seasonNow, seasonsOf } from './style'
import { layersWell } from './layering'
import { colorOfPiece } from './names'
import { type ClothingType, findType, type Item, partsOf, type Slot } from './wardrobe'
import type { Weather } from './weather'
import type { Worn } from './worn'

export interface ShuffleOptions {
  /** Ids of the pieces that stay. */
  keep?: string[]
  /** What the last shuffles gave, newest first, so that the other pieces get a turn. */
  recent?: string[][]
  /** What the photo of each piece shows. */
  colors?: Record<string, string[]>
  worn?: Map<string, Worn>
  now?: Date
  /** What it is like outside. Without it, the time of year decides. */
  weather?: Weather
  /** Gives a number from 0 to 1, like Math.random. */
  random?: () => number
}

const TRIES = 90
/** Colors that go with everything. */
export const QUIET = ['Black', 'White', 'Grey', 'Beige', 'Navy', 'Brown', 'Denim']
/** Colors that look good together, besides the ones that go with everything. */
const FRIENDS = ['Blue Green', 'Olive Orange', 'Pink Red', 'Pink Purple', 'Blue Yellow', 'Blue Pink', 'Green Olive', 'Orange Yellow', 'Blue Orange', 'Green Pink', 'Blue Purple']
const BARE_SHOES = ['sandals', 'heels', 'flats', 'clogs']
const BIG: Slot[] = ['base', 'outer', 'full', 'bottom', 'shoes']

/** How well two colors go together, false if they don't, and undefined if one is not known. */
export function colorsGo(a?: string, b?: string): number | false | undefined {
  if (!a || !b) return
  const strong = [a, b].filter((c) => !QUIET.includes(c))
  if (strong.length < 2) return strong.length ? 1.5 : 1
  return a === b ? 1 : FRIENDS.includes([a, b].sort().join(' ')) ? 1.2 : false
}

/** Remembers the answer for each piece. */
function once<T>(ask: (i: Item) => T) {
  const known = new Map<Item, T>()
  return (i: Item): T => {
    if (!known.has(i)) known.set(i, ask(i))
    return known.get(i)!
  }
}

/** Puts pieces together that make sense: it tries many fits that follow the rules, and takes one of the good ones. */
export function shuffled(items: Item[], types: ClothingType[], { keep = [], recent = [], colors = {}, worn, now = new Date(), weather, random = Math.random }: ShuffleOptions = {}): string[] {
  // Every try looks at the same pieces, so what is known about them is worked out once.
  const slotOf = once((i) => findType(types, i.kind).slot)
  const seasons = once(seasonsOf)
  const mood = once(moodOf)
  const suits = once((i) => (weather ? fitsWeather(i, weather) : fitsSeason(i, season)))
  const colorOf = once((i) => colorOfPiece(i, colors[i.id]))
  const kept = items.filter((i) => keep.includes(i.id))
  const season = seasonNow(now)
  const cold = weather ? weather.feels < 15 : season === 'Winter' || season === 'Fall'
  const hot = !!weather && weather.feels >= 24
  /** How often something goes over a top or a dress. */
  const layer = !weather ? (cold ? 0.65 : 0.25) : hot ? 0.03 : weather.wet || weather.feels < 10 ? 0.95 : cold ? 0.8 : 0.3
  // Swimwear is for the beach, so it only comes when it was picked.
  const pool = items.filter((i) => !keep.includes(i.id) && (!isRare(i.kind) || (weather?.wet && i.kind === 'rain-boots')))
  const chance = (n: number) => random() < n

  // How often a full body piece comes depends on how many there are, and not twice in a row.
  const count = (slot: Slot) => pool.filter((i) => slotOf(i) === slot).length
  const [fulls, bottoms] = [count('full'), count('bottom')]
  const justFull = recent.slice(0, 2).some((f) => items.some((i) => slotOf(i) === 'full' && f.includes(i.id)))
  const wantFull = fulls > 0 && (!count('base') || !bottoms || chance(Math.min(0.4, fulls / (fulls + bottoms * 1.5)) * (justFull ? 0.15 : 1)))
  /** How lately a piece came up, from 1 for the last shuffle down to 0. */
  const lateness = once((i) => {
    const n = recent.findIndex((f) => f.includes(i.id))
    return n < 0 ? 0 : 0.8 ** n
  })

  function attempt(): Item[] {
    const fit = [...kept]
    const has = (slot: Slot) => fit.some((i) => slotOf(i) === slot)
    const add = (slot: Slot, ok: (i: Item) => boolean = () => true) => {
      const all = pool.filter((i) => slotOf(i) === slot && ok(i) && !fit.includes(i))
      const one = all[Math.floor(random() * all.length)]
      if (one) fit.push(one)
      return one
    }
    const tops = () => fit.filter((i) => ['base', 'outer'].includes(slotOf(i))).length

    if (!has('full') && !has('base') && !has('bottom') && wantFull) add('full')
    const full = fit.find((i) => slotOf(i) === 'full')
    if (full) {
      // Overalls need something under them. A jacket goes over a dress, and the rest is complete by itself.
      if (familyOf(full.kind) === 'overalls' && !tops()) add('base', (i) => familyOf(i.kind) !== 'corset' && familyOf(i.kind) !== 'bodysuit')
      if (familyOf(full.kind) === 'dress' && !tops() && chance(weather ? layer : cold ? 0.5 : 0.2)) add('outer', (i) => familyOf(i.kind) !== 'vest')
    } else {
      if (!has('base') && tops() < 2) add('base')
      if (!has('outer') && tops() < 2 && (!tops() || chance(layer))) add('outer')
      if (!has('bottom')) add('bottom', (i) => !isUnder(i.kind))
      const short = fit.find((i) => familyOf(i.kind) === 'skirt' || familyOf(i.kind) === 'miniskirt')
      if (short && cold && chance(0.4) && !fit.some((i) => familyOf(i.kind) === 'leggings')) add('bottom', (i) => familyOf(i.kind) === 'leggings')
    }
    if (!has('shoes')) add('shoes')
    if (!has('socks') && !fit.some((i) => BARE_SHOES.includes(familyOf(i.kind))) && chance(0.3)) add('socks')
    if (!has('head') && chance(0.35)) add('head')
    if (!has('accessories'))
      for (const n of [0.55, 0.35]) {
        if (!chance(n)) break
        add('accessories', (i) => {
          if (fit.some((f) => familyOf(f.kind) === familyOf(i.kind))) return false
          if (familyOf(i.kind) === 'tie') return !full && fit.some((f) => familyOf(f.kind) === 'shirt')
          if (familyOf(i.kind) === 'belt') return fit.some((f) => ['pants', 'jeans', 'shorts'].includes(familyOf(f.kind)))
          return true
        })
      }
    return fit
  }

  const daysAgo = (days: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - days)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const [lately, thisWeek] = [daysAgo(3), daysAgo(7)]

  function score(fit: Item[]): number {
    let points = 0
    const big = fit.filter((i) => BIG.includes(slotOf(i)))

    // Seasons: nothing for the snow next to something for the beach, and rather what suits this time of year.
    const warmth = fit.map((i) => (seasons(i).length ? (seasons(i).every((s) => s === 'Summer') ? 1 : seasons(i).every((s) => s === 'Winter') ? -1 : 0) : isWarm(i.kind) ? 1 : isCold(i.kind) ? -1 : 0))
    if (warmth.includes(1) && warmth.includes(-1)) points -= 12
    for (const i of fit) if (!suits(i)) points -= 12
    const told = fit.map(seasons).filter((s) => s.length)
    if (told.some((a) => told.some((b) => !a.some((s) => b.includes(s))))) points -= 8

    if (weather) {
      const jacket = fit.some((i) => slotOf(i) === 'outer')
      if (!jacket && (weather.feels < 10 || (weather.wet && !hot))) points -= 9
      if (weather.wet) {
        points += Math.min(2, fit.filter((i) => BIG.includes(slotOf(i)) && isRainproof(i)).length) * 2.5
        if (fit.some((i) => BARE_SHOES.includes(familyOf(i.kind)))) points -= 5
        else if (fit.some((i) => familyOf(i.kind) === 'boots')) points += 1.5
      }
    }

    // Occasion: running tights don't go with a blazer.
    const moods = fit.map(mood)
    points -= Math.max(0, Math.max(...moods) - Math.min(...moods) - 2) * 3
    const occasions = fit.map((i) => partsOf(i.details.Occasion ?? '')).filter((o) => o.length)
    if (occasions.length > 1) points += occasions.some((a) => occasions.some((b) => !a.some((o) => b.includes(o)))) ? -4 : 1.5

    // Two tops or bottoms that people rarely wear over each other.
    for (const slots of [['base', 'outer'], ['bottom']]) {
      const [a, b] = fit.filter((i) => slots.includes(slotOf(i)))
      if (a && b && layersWell(a.kind, b.kind) === false) points -= 3
    }

    // Colors: quiet ones with one or two strong ones.
    const shades = [...new Set(big.flatMap((i) => colorOf(i) ?? (familyOf(i.kind) === 'jeans' ? 'Denim' : [])))]
    const denim = big.some((i) => familyOf(i.kind) === 'jeans' && colorOf(i) === 'Blue')
    const strong = shades.filter((c) => !QUIET.includes(c) && !(c === 'Blue' && denim))
    if (strong.length === 1) points += 1
    if (strong.length === 2) points += FRIENDS.includes([...strong].sort().join(' ')) ? 1 : -2.5
    if (strong.length > 2) points -= 3 * strong.length
    if (shades.length === 1 && big.length > 2) points += 0.5
    if (big.filter((i) => i.details.Pattern && i.details.Pattern !== 'Plain').length > 1) points -= 3

    for (const i of fit) {
      if (keep.includes(i.id)) continue
      if (i.favorite) points += 0.5
      const last = worn?.get(i.id)?.last
      if (last && BIG.includes(slotOf(i)) && slotOf(i) !== 'shoes') points -= last >= lately ? 2 : last >= thisWeek ? 1 : 0
      points -= lateness(i) * (slotOf(i) === 'bottom' ? 5 : BIG.includes(slotOf(i)) ? 4 : 1.5)
    }
    return points
  }

  const tries = Array.from({ length: TRIES }, attempt).map((fit) => ({ fit, points: score(fit) }))
  const most = Math.max(...tries.map((t) => t.points))
  // Any good fit can come. The better it is, the more likely.
  const good = tries.filter((t) => t.points > most - 3.5).map((t) => ({ ...t, weight: Math.exp((t.points - most) / 1.2) }))
  let left = random() * good.reduce((sum, t) => sum + t.weight, 0)
  const best = (good.find((t) => (left -= t.weight) < 0) ?? good[0]!).fit
  return [...keep, ...best.filter((i) => !keep.includes(i.id)).map((i) => i.id)]
}
