import { dayKey } from './calendar'
import type { Region } from './sizes'

/** Where someone wants the weather for. The position is rounded to about 10 km, so it says no more than the city does. */
export interface Place {
  name: string
  lat: number
  lon: number
}
export type Sky = 'sun' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm'
/** What today is like, in degrees Celsius. */
export interface Weather {
  low: number
  high: number
  /** What the warmest part of the day feels like. */
  feels: number
  sky: Sky
  /** Whether rain or snow is likely enough to dress for. */
  wet: boolean
}

const rough = (n: number) => Math.round(n * 10) / 10

async function ask(url: string, params: Record<string, string | number>) {
  const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
  const res = await fetch(`${url}?${query}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error('The weather service did not answer. Try again later.')
  return res.json()
}

interface Found {
  id: number
  name: string
  latitude: number
  longitude: number
  country?: string
  admin1?: string
}
/** Cities with this name. The region tells apart two that are called the same. */
export function placesFrom(json: { results?: Found[] }): Place[] {
  const seen = new Set<string>()
  return (json.results ?? []).flatMap((f) => {
    const name = [f.name, f.admin1 !== f.name && f.admin1, f.country].filter(Boolean).join(', ')
    if (seen.has(name)) return []
    seen.add(name)
    return [{ name, lat: rough(f.latitude), lon: rough(f.longitude) }]
  })
}
export const findPlaces = async (name: string) => placesFrom(await ask('https://geocoding-api.open-meteo.com/v1/search', { name, count: 6, language: 'en' }))

type Daily = Record<string, (number | null)[] | undefined>
export function weatherFrom({ daily }: { daily: Daily }): Weather {
  const first = (name: string) => daily[name]?.[0] ?? undefined
  const [high, low] = [first('temperature_2m_max'), first('temperature_2m_min')]
  if (high === undefined || low === undefined) throw new Error('The weather service has nothing for this place.')
  // https://open-meteo.com/en/docs lists what these numbers mean. The one of a day is its worst weather.
  const code = first('weather_code') ?? 3
  const falls = code >= 51
  const wet = falls && (first('precipitation_probability_max') ?? 100) >= 40
  const sky: Sky = !wet ? (code < 2 ? 'sun' : code === 45 || code === 48 ? 'fog' : 'cloud') : code >= 95 ? 'storm' : [71, 73, 75, 77, 85, 86].includes(code) ? 'snow' : 'rain'
  return { low, high, feels: first('apparent_temperature_max') ?? high, sky, wet }
}

const KEPT = 'weather'
const FRESH = 2 * 60 * 60_000
interface Kept {
  day: string
  at: number
  place: Place
  weather: Weather
}
const samePlace = (a: Place, b: Place) => a.lat === b.lat && a.lon === b.lon

/** Today's weather. It is asked for every two hours at most, and an older answer of today is better than none. */
export async function weatherAt(place: Place): Promise<Weather> {
  let kept: Kept | null = null
  try {
    kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null')
  } catch {}
  if (kept?.day !== dayKey(new Date()) || !samePlace(kept.place, place)) kept = null
  if (kept && Date.now() - kept.at < FRESH) return kept.weather
  try {
    const weather = weatherFrom(await ask('https://api.open-meteo.com/v1/forecast', { latitude: place.lat, longitude: place.lon, daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max', timezone: 'auto', forecast_days: 1 }))
    localStorage.setItem(KEPT, JSON.stringify({ day: dayKey(new Date()), at: Date.now(), place, weather } satisfies Kept))
    return weather
  } catch (e) {
    if (kept) return kept.weather
    throw e
  }
}
export const forgetWeather = () => localStorage.removeItem(KEPT)

/** People in the US read Fahrenheit. */
export const degrees = (celsius: number, region: Region) => `${Math.round(region === 'US' ? celsius * 1.8 + 32 : celsius)}°`

const SKIES: Record<Sky, string> = { sun: 'Sunny', cloud: 'Cloudy', fog: 'Foggy', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorms' }
export const skyName = (w: Weather) => SKIES[w.sky]

/** One line about what to wear. */
export function advice(w: Weather): string {
  if (w.sky === 'snow') return 'Warm boots and a warm coat.'
  if (w.wet) return w.feels >= 22 ? 'Something light, and something against the rain.' : w.feels < 8 ? 'Something warm that can take rain.' : 'A jacket that can take rain.'
  if (w.feels < 6) return 'Dress warm.'
  if (w.feels < 14) return 'A jacket is a good idea.'
  if (w.feels < 21) return 'A light layer is enough.'
  return w.feels < 27 ? 'Light pieces are fine.' : 'It gets hot, so keep it light.'
}
