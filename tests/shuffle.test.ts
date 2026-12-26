import { expect, test } from 'vitest'
import { searchFits } from '../src/outfit'
import { shuffled, type ShuffleOptions } from '../src/shuffle'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const item = (id: string, kind: string): Item => ({ id, name: id, kind, owned: true, details: {}, photo: null })
const ITEMS = [item('tee', 'tee'), item('hoodie', 'hoodie'), item('coat', 'coat'), item('jeans', 'pants'), item('shorts', 'shorts'), item('boots', 'boots'), item('cap', 'cap'), item('watch', 'watch')]
const JANUARY = new Date(2026, 0, 15)
const JULY = new Date(2026, 6, 15)
/** Always the same numbers, so that a failure comes back. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
/** Many shuffles in a row. */
const many = (items: Item[], options: ShuffleOptions = {}) => Array.from({ length: 150 }, (_, n) => shuffled(items, BUILT_IN_TYPES, { now: JANUARY, random: dice(n + 7), ...options }))
const all = [...ITEMS, item('overalls', 'overalls'), item('dress', 'dress'), item('jumpsuit', 'jumpsuit'), item('blazer', 'blazer'), item('leggings', 'leggings'), item('tie', 'tie'), item('sandals', 'sandals'), item('socks', 'socks'), item('bikini', 'swimsuit')]
const share = (fits: string[][], ok: (f: string[]) => boolean) => fits.filter(ok).length / fits.length

test('every shuffle is a whole fit', () => {
  for (const f of many(all)) {
    const full = f.some((id) => ['overalls', 'dress', 'jumpsuit'].includes(id))
    expect(full || (f.some((id) => ['tee', 'hoodie'].includes(id)) && f.some((id) => ['jeans', 'shorts', 'leggings'].includes(id)))).toBe(true)
    expect(f.some((id) => ['boots', 'sandals'].includes(id))).toBe(true)
    expect(new Set(f).size).toBe(f.length)
  }
  expect(shuffled([], BUILT_IN_TYPES)).toEqual([])
})

test('pieces that make no sense together stay apart', () => {
  for (const f of [...many(all), ...many(all, { now: JULY })]) {
    if (f.includes('overalls')) expect(f.includes('tee') || f.includes('hoodie')).toBe(true)
    for (const id of ['overalls', 'jumpsuit']) if (f.includes(id)) expect(f.some((x) => ['coat', 'blazer'].includes(x))).toBe(false)
    expect(f.includes('coat') && (f.includes('shorts') || f.includes('sandals'))).toBe(false)
    expect(f.includes('leggings') && f.includes('blazer')).toBe(false)
    expect(f.includes('sandals') && f.includes('socks')).toBe(false)
    expect(f.includes('tie') || f.includes('bikini')).toBe(false)
  }
  expect(share(many(all), (f) => f.includes('shorts') || f.includes('sandals'))).toBe(0)
  expect(share(many(all, { now: JULY }), (f) => f.includes('shorts') || f.includes('sandals'))).toBeGreaterThan(0.3)
})

test('it keeps what was picked by hand, and changes the rest', () => {
  for (const f of many(all, { keep: ['shorts'], before: ['shorts', 'tee', 'boots'] })) expect([f[0], f.includes('hoodie')]).toEqual(['shorts', true])
  for (const f of many(all, { keep: ['tee', 'hoodie'] })) expect(f.slice(0, 2).concat(f.filter((id) => ['coat', 'blazer', 'overalls', 'dress'].includes(id)))).toEqual(['tee', 'hoodie'])
  for (const f of many(all, { keep: ['bikini'] })) expect(f).toContain('bikini')
})

test('colors, the season, the occasion and what was worn count', () => {
  const colored = (id: string, kind: string, details: Record<string, string>) => ({ ...item(id, kind), details })
  const loud = [colored('red', 'tee', { Color: 'Red' }), colored('white', 'tee', { Color: 'White' }), colored('green', 'pants', { Color: 'Green' }), colored('boots', 'boots', { Color: 'Purple' })]
  expect(share(many(loud), (f) => f.includes('white'))).toBeGreaterThan(0.9)
  const seasons = [colored('linen', 'tee', { Season: 'Summer' }), item('winter wool top', 'tee'), item('pants', 'pants')]
  expect(share(many(seasons), (f) => f.includes('linen'))).toBe(0)
  expect(share(many(seasons, { now: JULY }), (f) => f.includes('linen'))).toBe(1)
  const worn = new Map([['tee', { times: 1, last: '2026-01-14' }]])
  expect(share(many([item('tee', 'tee'), item('other', 'tee'), item('jeans', 'jeans')], { worn }), (f) => f.includes('other'))).toBeGreaterThan(0.85)
})

test('fits are found by name and by what is in them', () => {
  const fits = [{ id: '1', name: 'Friday', future: false, pieces: ['jeans', 'coat'] }, { id: '2', name: 'Gym', future: false, pieces: ['shorts'] }]
  const find = (text: string) => searchFits(fits, ITEMS, BUILT_IN_TYPES, text).map((o) => o.name)
  expect([find('fri'), find('pants coat'), find('shorts'), find('boots'), find(' ')]).toEqual([['Friday'], ['Friday'], ['Gym'], [], ['Friday', 'Gym']])
})
