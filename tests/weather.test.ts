import { expect, test } from 'vitest'
import { shuffled } from '../src/shuffle'
import { fitsWeather } from '../src/style'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'
import { advice, degrees, placesFrom, type Weather, weatherFrom } from '../src/weather'

const day = (code: number, high: number, chance: number | null, feels: number | null = high) => weatherFrom({ daily: { weather_code: [code], temperature_2m_max: [high], temperature_2m_min: [high - 6], apparent_temperature_max: [feels], precipitation_probability_max: [chance] } })

test('reads the forecast, and only counts rain that is likely', () => {
  expect(day(0, 20, 0)).toEqual({ low: 14, high: 20, feels: 20, sky: 'sun', wet: false })
  expect(day(61, 12, 80)).toMatchObject({ sky: 'rain', wet: true })
  expect(day(61, 12, 10)).toMatchObject({ sky: 'cloud', wet: false })
  expect(day(75, -2, 90)).toMatchObject({ sky: 'snow', wet: true })
  expect(day(95, 25, null, null)).toMatchObject({ sky: 'storm', wet: true, feels: 25 })
  expect(() => weatherFrom({ daily: {} })).toThrow()
  expect(degrees(20, 'EU')).toBe('20°')
  expect(degrees(20, 'US')).toBe('68°')
  expect(degrees(-0.3, 'EU')).toBe('0°')
  expect(advice(day(61, 12, 80))).toContain('rain')
})

test('places are rounded, and two with one name can be told apart', () => {
  const at = { latitude: 52.09083, longitude: 5.12222 }
  expect(placesFrom({ results: [{ id: 1, name: 'Utrecht', admin1: 'Utrecht', country: 'Netherlands', ...at }, { id: 2, name: 'Utrecht', admin1: 'KwaZulu-Natal', country: 'South Africa', ...at }] })).toEqual([
    { name: 'Utrecht, Netherlands', lat: 52.1, lon: 5.1 },
    { name: 'Utrecht, KwaZulu-Natal, South Africa', lat: 52.1, lon: 5.1 },
  ])
  expect(placesFrom({})).toEqual([])
})

const item = (id: string, kind = id, details = {}): Item => ({ id, name: id, kind, owned: true, details, photo: null })
const ITEMS = [item('tee'), item('pullover'), item('raincoat'), item('denim', 'denim-jacket'), item('winter-coat'), item('jeans'), item('shorts'), item('boots'), item('sandals'), item('sneakers'), item('rain-boots'), item('beach', 'tee', { Season: 'Summer' })]
const share = (weather: Weather, ok: (f: string[]) => boolean) => {
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // The date says winter, and the weather wins.
  const fits = Array.from({ length: 150 }, () => shuffled(ITEMS, BUILT_IN_TYPES, { now: new Date(2026, 0, 15), weather, random }))
  return fits.filter(ok).length / fits.length
}
const has = (...ids: string[]) => (f: string[]) => ids.some((id) => f.includes(id))

test('a fit suits the weather', () => {
  const rain = day(63, 11, 90)
  expect(share(rain, has('raincoat', 'denim', 'winter-coat'))).toBeGreaterThan(0.95)
  expect(share(rain, has('raincoat'))).toBeGreaterThan(0.7)
  expect(share(rain, has('sandals', 'shorts', 'beach'))).toBeLessThan(0.02)
  const hot = day(0, 31, 0)
  expect(share(hot, has('raincoat', 'denim', 'winter-coat', 'rain-boots'))).toBeLessThan(0.05)
  expect(share(hot, has('sandals', 'shorts'))).toBeGreaterThan(0.5)
  const cold = day(3, 2, 0)
  expect(share(cold, has('denim', 'winter-coat', 'raincoat'))).toBeGreaterThan(0.9)
  expect(share(cold, has('sandals', 'shorts', 'beach', 'rain-boots'))).toBeLessThan(0.02)
  expect(fitsWeather(item('beach', 'tee', { Season: 'Summer' }), hot)).toBe(true)
})

test('the only jacket comes back every time when it is cold and wet', () => {
  const few = [item('tee'), item('jeans'), item('jacket')]
  let recent: string[][] = []
  for (let n = 0; n < 100; n++) {
    const fit = shuffled(few, BUILT_IN_TYPES, { weather: day(63, 7, 85), recent })
    expect(fit).toContain('jacket')
    recent = [fit, ...recent].slice(0, 12)
  }
})
