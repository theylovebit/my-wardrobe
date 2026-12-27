import { expect, test } from 'vitest'
import { bodyRange, letterFor, LETTERS, NUMBERS, readCm, SHOE_ROWS } from '../src/sizes'
import { visibleBox } from '../src/photo'
import { drawing } from '../src/drawings'
import { familyOf, type Wearer } from '../src/catalog'
import { allTypes, blankItem, BUILT_IN_TYPES, cleanDetails, commonTypes, detailNames, findTypes, inGroups, type Item, type Part, searchItems, toggleFilter, TYPE_FILTER, valuesOf } from '../src/wardrobe'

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

test('the common types come first, and those made for others only with "Show all types"', () => {
  const sight = (part: Part, who: Wearer, used: string[] = []) => commonTypes(part, allTypes([cardigan], who), who, used).flatMap((g) => g.types.map((t) => t.id))
  expect(sight('full', 'men')).not.toContain('dress')
  expect(sight('full', 'women')[0]).toBe('dress')
  expect(sight('full', undefined)).toContain('dress')
  expect(sight('bottoms', 'men')).not.toContain('skirt')
  expect(sight('tops', 'women')).toEqual(expect.arrayContaining(['tee', 'blouse', 'tank']))
  expect(sight('accessories', 'men')).not.toContain('handbag')
  // What someone has already, or added, never disappears.
  expect(sight('full', 'men', ['dress'])).toContain('dress')
  expect(sight('tops', 'men').concat(sight('jackets', 'men'))).toContain('my-cardigan')
  // Nothing is out of reach.
  expect(findTypes('full', allTypes([], 'men'), '').map((t) => t.id)).toContain('dress')
  expect(findTypes('tops', allTypes([], 'men'), 'heels').length).toBeGreaterThan(5)
  for (const text of ['tshirt', 'T-shirt', 't shirt', 'tee']) expect(findTypes('tops', allTypes([], 'men'), text)[0]!.name).toBe('T-shirt')
  expect(findTypes('tops', allTypes([], 'men'), 'hoody')[0]!.name).toBe('Hoodie')
  expect(findTypes('tops', allTypes([], 'women'), 'pantyhose').map((t) => t.name)).toEqual(['Tights'])
  // A type of their own replaces the built-in one with that name.
  expect(allTypes([cardigan], 'men').map((t) => t.id)).not.toContain('cardigan')
})

test('every type has its own id and name, and is drawn as something', () => {
  for (const key of ['id', 'name'] as const) expect(new Set(BUILT_IN_TYPES.map((t) => t[key])).size).toBe(BUILT_IN_TYPES.length)
  const odd = drawing('nothing like it', 'base')
  expect(BUILT_IN_TYPES.filter((t) => t.slot !== 'accessories' && drawing(t.id, t.slot) === odd && !['tee', 'polo'].includes(familyOf(t.id))).map((t) => t.id)).toEqual([])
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
  const groups = inGroups([...BUILT_IN_TYPES.filter((t) => t.slot === 'accessories'), { id: 'x', name: 'Umbrella', slot: 'accessories' }])
  expect(groups.map((g) => g.types.length > 0)).toEqual(groups.map(() => true))
  expect(groups.flatMap((g) => g.types.map((t) => t.id))).toEqual(expect.arrayContaining(['glasses', 'scarf', 'x']))
  expect(groups.flatMap((g) => g.types)).toHaveLength(BUILT_IN_TYPES.filter((t) => t.slot === 'accessories').length + 1)
})
