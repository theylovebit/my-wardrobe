import { dateOf } from './calendar'
import type { Event } from './events'
import { colorOfPiece } from './names'
import { QUIET } from './shuffle'
import type { Region } from './sizes'
import { fitsWeather, isRainproof, seasonNow, seasonsOf } from './style'
import { occasionOf } from './tags'
import { type ClothingType, findType, type Item, type Slot } from './wardrobe'
import { degrees, type Weather } from './weather'
import type { Worn } from './worn'

interface Day {
  now: Date
  region: Region
  /** What is on today, birthdays first. */
  events: Event[]
  /** Whether each event of today has a fit. */
  ready: boolean
  /** The first thing tomorrow. */
  tomorrow?: Event
  weather?: Weather
}

/** A line under the greeting that fits the day. What someone planned matters more than the weather, and the weather more than the weekday. */
export function lineFor({ now, region, events, ready, tomorrow, weather }: Day): string {
  const [first] = events
  if (first?.kind === 'birthday') return first.id === 'own-birthday' ? 'Happy birthday! Wear something you love today.' : `Don’t forget the birthday: ${first.name}.`
  if (first) return ready ? `${first.name} is today, and your fit is ready.` : `${first.name} is today. Shall we find you a fit?`
  if (weather) {
    const at = degrees(weather.high, region)
    if (weather.sky === 'storm') return 'It’s stormy out there. Wear something that can take it.'
    if (weather.sky === 'snow') return 'Snow today! Time for your warmest pieces.'
    if (weather.wet) return 'Rain is coming. Take something that keeps you dry.'
    if (weather.feels < 6) return `Only ${at} today. Layers are your friends.`
    if (weather.feels >= 27) return `${at} today. Keep it light.`
    if (weather.sky === 'sun') return `Sunshine and ${at}. Show off a favorite.`
  }
  if (tomorrow) return tomorrow.kind === 'birthday' ? `A birthday tomorrow: ${tomorrow.name}.` : `${tomorrow.name} is tomorrow.`
  const day = now.getDay()
  return day === 1 ? 'A new week, a fresh start.' : day === 5 ? 'It’s Friday. Dress like it.' : day === 0 || day === 6 ? 'It’s the weekend. Anything goes.' : 'What are we wearing today?'
}

interface Known {
  now: Date
  region: Region
  types: ClothingType[]
  weather?: Weather
  /** What the fit was chosen for. */
  event?: Event
  /** What the fit is made for. */
  tags?: string[]
  colors?: Record<string, string[]>
  worn?: Map<string, Worn>
}
/** After this many days, a piece has had a rest. */
const RESTED = 21
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Why a fit suits today, the most telling first. It only says what is true, so there can be nothing to say. */
export function whyToday(pieces: Item[], { now, region, types, weather, event, tags = [], colors = {}, worn }: Known, most = 3): string[] {
  const why: string[] = []
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const nameOf = (i: Item) => lower(findType(types, i.kind).name)
  const of = (...slots: Slot[]) => pieces.filter((i) => slots.includes(slotOf(i)))
  const big = of('base', 'outer', 'full', 'bottom', 'shoes')

  if (event) {
    const occasion = occasionOf(event)
    why.push(`Chosen for ${event.name}${occasion && tags.includes(occasion) ? ', and made for it' : ''}.`)
  }
  if (weather) {
    const at = degrees(weather.feels, region)
    const dry = weather.wet && big.find(isRainproof)
    const jacket = of('outer')[0]
    if (dry) why.push(`The ${nameOf(dry)} keeps you dry.`)
    else if (jacket && weather.feels < 17 && fitsWeather(jacket, weather)) why.push(`The ${nameOf(jacket)} keeps you warm, because it feels like ${at}.`)
    else if (!weather.wet && weather.feels >= 17 && big.length && big.every((i) => fitsWeather(i, weather))) why.push(weather.feels >= 24 ? `Light enough for ${at}.` : `Just right for ${at}.`)
  }
  const season = seasonNow(now)
  const inSeason = big.find((i) => seasonsOf(i).length === 1 && seasonsOf(i)[0] === season)
  if (inSeason && !why.some((w) => w.includes(nameOf(inSeason)))) why.push(`The ${nameOf(inSeason)} is made for ${lower(season)}.`)

  const colored = big.map((i) => colorOfPiece(i, colors[i.id]))
  const shades = [...new Set(colored.filter((c) => c !== undefined))]
  const strong = shades.filter((c) => !QUIET.includes(c))
  if (colored.length > 1 && !colored.includes(undefined)) {
    if (shades.length === 1) why.push(`All in ${lower(shades[0]!)}, which always looks thought out.`)
    else if (strong.length === 1) why.push(`${strong[0]} stands out between calm colors.`)
    else if (!strong.length) why.push('Calm colors that go with everything.')
  }

  if (worn?.size) {
    const daysSince = (day: string) => Math.round((now.getTime() - dateOf(day).getTime()) / 86_400_000)
    const rested = big.map((i) => ({ i, last: worn.get(i.id)?.last })).filter(({ last }) => last && daysSince(last) >= RESTED).sort((a, b) => a.last!.localeCompare(b.last!))[0]
    const fresh = big.find((i) => !worn.has(i.id))
    if (rested) why.push(`You haven’t worn ${rested.i.name} for ${Math.floor(daysSince(rested.last!) / 7)} weeks.`)
    else if (fresh) why.push(`A first outing for ${fresh.name}.`)
  }
  const loved = pieces.find((i) => i.favorite)
  if (loved) why.push(`${loved.name} is one of your favorites.`)
  return why.slice(0, most)
}
