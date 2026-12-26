import { COLD, fitsSeason, moodOf, seasonNow, seasonsOf, WARM } from './style'
import { colorOfPiece } from './names'
import { type ClothingType, findType, type Item, partsOf, type Slot } from './wardrobe'
import type { Worn } from './worn'

export interface ShuffleOptions {
  /** Ids of the pieces that stay. */
  keep?: string[]
  /** What was there before, so that something else comes. */
  before?: string[]
  /** What the photo of each piece shows. */
  colors?: Record<string, string[]>
  worn?: Map<string, Worn>
  now?: Date
  /** Gives a number from 0 to 1, like Math.random. */
  random?: () => number
}

const TRIES = 90
/** Colors that go with everything. */
const QUIET = ['Black', 'White', 'Grey', 'Beige', 'Navy', 'Brown', 'Denim']
/** Colors that look good together, besides the ones that go with everything. */
const FRIENDS = ['Blue Green', 'Olive Orange', 'Pink Red', 'Pink Purple', 'Blue Yellow', 'Blue Pink', 'Green Olive', 'Orange Yellow', 'Blue Orange', 'Green Pink', 'Blue Purple']
const BARE_SHOES = ['sandals', 'heels', 'flats', 'clogs']
const BIG: Slot[] = ['base', 'outer', 'full', 'bottom', 'shoes']

/** Remembers the answer for each piece. */
function once<T>(ask: (i: Item) => T) {
  const known = new Map<Item, T>()
  return (i: Item): T => {
    if (!known.has(i)) known.set(i, ask(i))
    return known.get(i)!
  }
}

/** Puts pieces together that make sense: it tries many fits that follow the rules, and takes one of the best. */
export function shuffled(items: Item[], types: ClothingType[], { keep = [], before = [], colors = {}, worn, now = new Date(), random = Math.random }: ShuffleOptions = {}): string[] {
  // Every try looks at the same pieces, so what is known about them is worked out once.
  const slotOf = once((i) => findType(types, i.kind).slot)
  const seasons = once(seasonsOf)
  const mood = once(moodOf)
  const suits = once((i) => fitsSeason(i, season))
  const colorOf = once((i) => colorOfPiece(i, colors[i.id]))
  const kept = items.filter((i) => keep.includes(i.id))
  const season = seasonNow(now)
  const cold = season === 'Winter' || season === 'Fall'
  // Swimwear is for the beach, so it only comes when it was picked.
  const pool = items.filter((i) => !keep.includes(i.id) && i.kind !== 'swimsuit')
  const chance = (n: number) => random() < n

  function attempt(): Item[] {
    const fit = [...kept]
    const has = (slot: Slot) => fit.some((i) => slotOf(i) === slot)
    const add = (slot: Slot, ok: (i: Item) => boolean = () => true) => {
      const all = pool.filter((i) => slotOf(i) === slot && ok(i) && !fit.includes(i))
      const one = all[Math.floor(random() * all.length)]
      if (one) fit.push(one)
      return one
    }
    const any = (slot: Slot) => pool.some((i) => slotOf(i) === slot)
    const tops = () => fit.filter((i) => ['base', 'outer'].includes(slotOf(i))).length

    if (!has('full') && !has('base') && !has('bottom') && any('full') && (!any('base') || !any('bottom') || chance(0.35))) add('full')
    const full = fit.find((i) => slotOf(i) === 'full')
    if (full) {
      // Overalls need something under them. A jacket goes over a dress, and the rest is complete by itself.
      if (full.kind === 'overalls' && !tops()) add('base', (i) => i.kind !== 'corset' && i.kind !== 'bodysuit')
      if (full.kind === 'dress' && !tops() && chance(cold ? 0.5 : 0.2)) add('outer', (i) => i.kind !== 'vest')
    } else {
      if (!has('base') && tops() < 2) add('base')
      if (!has('outer') && tops() < 2 && (!tops() || chance(cold ? 0.65 : 0.25))) add('outer')
      if (!has('bottom')) add('bottom')
      const short = fit.find((i) => i.kind === 'skirt' || i.kind === 'miniskirt')
      if (short && cold && chance(0.4) && !fit.some((i) => i.kind === 'leggings')) add('bottom', (i) => i.kind === 'leggings')
    }
    if (!has('shoes')) add('shoes')
    if (!has('socks') && !fit.some((i) => BARE_SHOES.includes(i.kind)) && chance(0.3)) add('socks')
    if (!has('head') && chance(0.35)) add('head')
    if (!has('accessories'))
      for (const n of [0.55, 0.35]) {
        if (!chance(n)) break
        add('accessories', (i) => {
          if (fit.some((f) => f.kind === i.kind)) return false
          if (i.kind === 'tie') return !full && fit.some((f) => f.kind === 'shirt')
          if (i.kind === 'belt') return fit.some((f) => ['pants', 'jeans', 'shorts'].includes(f.kind))
          return true
        })
      }
    return fit
  }

  const recent = (days: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - days)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const [lately, thisWeek] = [recent(3), recent(7)]

  function score(fit: Item[]): number {
    let points = 0
    const big = fit.filter((i) => BIG.includes(slotOf(i)))

    // Weather: nothing for the snow next to something for the beach, and rather what suits this time of year.
    const warmth = fit.map((i) => (seasons(i).length ? (seasons(i).every((s) => s === 'Summer') ? 1 : seasons(i).every((s) => s === 'Winter') ? -1 : 0) : WARM.includes(i.kind) ? 1 : COLD.includes(i.kind) ? -1 : 0))
    if (warmth.includes(1) && warmth.includes(-1)) points -= 12
    for (const i of fit) if (!suits(i)) points -= 3
    const told = fit.map(seasons).filter((s) => s.length)
    if (told.some((a) => told.some((b) => !a.some((s) => b.includes(s))))) points -= 8

    // Occasion: running tights don't go with a blazer.
    const moods = fit.map(mood)
    points -= Math.max(0, Math.max(...moods) - Math.min(...moods) - 2) * 3
    const occasions = fit.map((i) => partsOf(i.details.Occasion ?? '')).filter((o) => o.length)
    if (occasions.length > 1) points += occasions.some((a) => occasions.some((b) => !a.some((o) => b.includes(o)))) ? -4 : 1.5

    // Colors: quiet ones with one or two strong ones.
    const shades = [...new Set(big.flatMap((i) => colorOf(i) ?? (i.kind === 'jeans' ? 'Denim' : [])))]
    const denim = big.some((i) => i.kind === 'jeans' && colorOf(i) === 'Blue')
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
      if (before.includes(i.id)) points -= BIG.includes(slotOf(i)) ? 2.5 : 1
    }
    return points + random() * 1.5
  }

  let best: Item[] = kept
  let most = -Infinity
  for (let n = 0; n < TRIES; n++) {
    const fit = attempt()
    if (!fit.length) break
    const points = score(fit)
    if (points > most) [best, most] = [fit, points]
  }
  return [...keep, ...best.filter((i) => !keep.includes(i.id)).map((i) => i.id)]
}
