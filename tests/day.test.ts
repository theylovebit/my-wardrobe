import { expect, test } from 'vitest'
import { lineFor, whyToday } from '../src/day'
import type { Event } from '../src/events'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'
import type { Weather } from '../src/weather'

const now = new Date('2026-12-28T10:00') // a Monday in winter
const event = (name: string, kind: Event['kind'] = 'event', id = name): Event => ({ id, day: '2026-12-28', name, kind, yearly: false })
const cold: Weather = { low: 1, high: 8, feels: 5, sky: 'cloud', wet: false }
const line = (more: object) => lineFor({ now, region: 'EU', events: [], ready: false, ...more })

test('the line follows plans first, then the weather, then the weekday', () => {
  expect(line({ events: [event('You', 'birthday', 'own-birthday')], weather: cold })).toContain('Happy birthday')
  expect(line({ events: [event('Wedding')], weather: cold })).toBe('Wedding is today. Shall we find you a fit?')
  expect(line({ events: [event('Wedding')], ready: true })).toContain('your fit is ready')
  expect(line({ weather: cold, tomorrow: event('Wedding') })).toBe('Only 8° today. Layers are your friends.')
  expect(line({ weather: cold, region: 'US' })).toContain('46°')
  expect(line({ weather: { ...cold, wet: true, sky: 'rain' } })).toContain('Rain')
  expect(line({ tomorrow: event('Wedding') })).toBe('Wedding is tomorrow.')
  expect(line({})).toContain('new week')
})

const piece = (kind: string, Color?: string, more: Partial<Item> = {}): Item => ({ id: kind, name: `My ${kind}`, kind, owned: true, photo: null, details: Color ? { Color } : {}, ...more })
const why = (pieces: Item[], more: object = {}) => whyToday(pieces, { now, region: 'EU', types: BUILT_IN_TYPES, ...more })

test('the reasons are only what is true of the fit', () => {
  expect(why([piece('coat', 'Black'), piece('jeans', 'Red')], { weather: cold })).toEqual(['The coat keeps you warm, because it feels like 5°.', 'Red stands out between calm colors.'])
  // Nothing is claimed about a warm day for a fit without a jacket in the cold.
  expect(why([piece('tee'), piece('jeans')], { weather: cold })).toEqual([])
  expect(why([piece('raincoat')], { weather: { ...cold, wet: true } })[0]).toBe('The raincoat keeps you dry.')
  expect(why([piece('tee')], { event: event('Wedding'), tags: ['Formal'] })).toEqual(['Chosen for Wedding, and made for it.'])
  expect(why([piece('tee')], { worn: new Map([['tee', { times: 1, last: '2026-11-30' }]]) })).toEqual(['You haven’t worn My tee for 4 weeks.'])
  expect(why([piece('tee', 'White', { favorite: true }), piece('jeans', 'Navy')])).toEqual(['Calm colors that go with everything.', 'My tee is one of your favorites.'])
})
