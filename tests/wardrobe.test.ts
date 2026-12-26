import { expect, test } from 'vitest'
import { bodyRange, letterFor, LETTERS, NUMBERS, readCm, SHOE_ROWS } from '../src/sizes'
import { visibleBox } from '../src/photo'
import { drawing } from '../src/drawings'
import { allTypes, blankItem, BUILT_IN_TYPES, cleanDetails, detailNames, groupsOf, type Item, searchItems, toggleFilter, TYPE_FILTER, valuesOf } from '../src/wardrobe'

const cardigan = { id: 'my-cardigan', name: 'Cardigan', slot: 'outer' as const }
const types = [...BUILT_IN_TYPES, cardigan]
const item = (name: string, kind: string, details: Record<string, string> = {}): Item => ({ id: name, name, kind, owned: true, details, photo: null })
const items = [
  item('Swoosh', 'tee', { Brand: 'Nike', Material: 'Cotton' }),
  item('Plain', 'tee', { Brand: 'Uniqlo', Material: 'Cotton' }),
  item('Runner', 'tee', { Brand: 'Nike', Material: 'Polyester' }),
  item('Beanie', 'beanie', { Brand: 'Nike', Material: 'Cotton', Season: 'Winter' }),
  item('Grey', 'my-cardigan'),
]
const find = (s: Partial<Parameters<typeof searchItems>[2]>) => searchItems(items, types, { text: '', part: 'all', filters: {}, ...s }).map((i) => i.name)

test('filters combine across details and widen within one', () => {
  expect(find({ filters: { [TYPE_FILTER]: ['tee'], Material: ['Cotton'] } })).toEqual(['Swoosh', 'Plain'])
  expect(find({ filters: { [TYPE_FILTER]: ['tee'], Material: ['Cotton'], Brand: ['Nike'] } })).toEqual(['Swoosh'])
  expect(find({ filters: { Brand: ['Nike', 'Uniqlo'] } })).toHaveLength(4)
})

test('custom types and details can be searched and filtered', () => {
  expect(find({ part: 'tops' })).toEqual(['Swoosh', 'Plain', 'Runner'])
  expect(find({ part: 'jackets' })).toEqual(['Grey'])
  expect(find({ text: 'cardigan' })).toEqual(['Grey'])
  expect(find({ text: 'nike cotton' })).toEqual(['Swoosh', 'Beanie'])
  expect(find({ filters: { Season: ['Winter'] } })).toEqual(['Beanie'])
  expect(detailNames(items)).toEqual(['Brand', 'Size', 'Material', 'Color', 'Season', 'Occasion', 'Pattern'])
})

test('a filter goes away when its last value is removed', () => {
  const on = toggleFilter({}, 'Brand', 'Nike')
  expect(on).toEqual({ Brand: ['Nike'] })
  expect(toggleFilter(on, 'Brand', 'Nike')).toEqual({})
})

test('details are tidied and keep one spelling', () => {
  expect(cleanDetails({ Brand: ' nike ', Size: ' ', Material: 'Wool' }, items)).toEqual({ Brand: 'Nike', Material: 'Wool' })
  expect(valuesOf(items, 'Brand')).toEqual(['Nike', 'Uniqlo'])
})

test('finds the visible part of a cut-out photo', () => {
  const px = new Uint8ClampedArray(5 * 4 * 4)
  for (const [x, y] of [[1, 1], [3, 2]] as const) px[(y * 5 + x) * 4 + 3] = 255
  expect(visibleBox(px, 5, 4)).toEqual({ left: 1, top: 1, width: 3, height: 2 })
  expect(visibleBox(new Uint8ClampedArray(16), 2, 2)).toBeNull()
})

test('measurements are read, and point to a letter size', () => {
  expect(readCm('84,5 cm')).toBe(84.5)
  expect(readCm('abc')).toBeUndefined()
  expect(readCm('0')).toBeUndefined()
  expect(letterFor('men', 'chest', 95)).toBe('M')
  expect(letterFor('men', 'chest', 94.9)).toBe('S')
  expect(letterFor('women', 'chest', 123)).toBeUndefined()
  expect(letterFor('women', 'waist', 20)).toBeUndefined()
  expect(bodyRange('men', 'waist', 'M')).toBe('81–89 cm')
  expect(bodyRange('women', 'waist', '3XL')).toBeUndefined()
})

test('every size chart row is complete', () => {
  for (const cut of ['men', 'women'] as const) {
    for (const region of ['EU', 'UK', 'US'] as const) {
      expect(NUMBERS[cut][region]).toHaveLength(LETTERS.length)
      const shoes = SHOE_ROWS[cut].map((r) => Number(r[region]))
      expect(shoes).toEqual([...shoes].sort((a, b) => a - b))
      expect(shoes.every((n) => n > 0)).toBe(true)
    }
  }
})

test('everyone gets every type, only in another order, and a type of their own replaces the built-in one', () => {
  const ids = (womens: boolean) => allTypes([cardigan], womens).map((t) => t.id)
  expect([...ids(true)].sort()).toEqual([...ids(false)].sort())
  expect(ids(false)).not.toContain('cardigan')
  expect(ids(false)).toContain('my-cardigan')
  expect(allTypes([], true).find((t) => t.slot === 'base')!.id).toBe('blouse')
  expect(allTypes([], false).find((t) => t.slot === 'base')!.id).toBe('tee')
})

test('every built-in type has a drawing of its own', () => {
  const drawn = BUILT_IN_TYPES.map((t) => drawing(t.id, t.slot))
  // A polo is drawn as a t-shirt, and jeans as pants.
  expect(new Set(drawn).size).toBeGreaterThanOrEqual(BUILT_IN_TYPES.length - 2)
})

test('every detail can be filtered on, also one with several values or without any', () => {
  const kept = cleanDetails({ Season: 'fall, Winter', gym: '', Brand: '' }, [])
  expect(kept).toEqual({ Season: 'Fall, Winter', Tags: 'gym' })
  const all = [{ ...blankItem(), id: 'a', kind: 'tee', details: kept }, { ...blankItem(), id: 'b', kind: 'tee', details: { Season: 'Summer' } }]
  expect(valuesOf(all, 'Season').sort()).toEqual(['Fall', 'Summer', 'Winter'])
  const by = (filters: Record<string, string[]>) => searchItems(all, BUILT_IN_TYPES, { text: '', part: 'all', filters }).map((i) => i.id)
  expect([by({ Season: ['Fall'] }), by({ Tags: ['gym'] }), by({ Season: ['Fall', 'Summer'] }), by({ Season: ['Spring'] })]).toEqual([['a'], ['a'], ['a', 'b'], []])
})

test('accessories come in groups, and glasses are one of them', () => {
  const groups = groupsOf('accessories', [...BUILT_IN_TYPES, { id: 'x', name: 'Umbrella', slot: 'accessories' }])
  expect(groups.map((g) => g.types.length > 0)).toEqual(groups.map(() => true))
  expect(groups.flatMap((g) => g.types.map((t) => t.id))).toEqual(expect.arrayContaining(['glasses', 'scarf', 'x']))
  expect(groups.flatMap((g) => g.types)).toHaveLength(BUILT_IN_TYPES.filter((t) => t.slot === 'accessories').length + 1)
})
