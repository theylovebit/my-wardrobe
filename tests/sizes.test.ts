import { expect, test } from 'vitest'
import { covers, MEASURES, USUAL, usualSize, DEFAULT_SETTINGS, DRESS_ROWS, type SizeRow, sizeRows, sizesFor, tapSize, tidySize } from '../src/sizes'
import { BUILT_IN_TYPES, findType } from '../src/wardrobe'

const rows = (kind: string, settings = {}) => sizeRows(findType(BUILT_IN_TYPES, kind), { ...DEFAULT_SETTINGS, ...settings })

const titles = (list: SizeRow[], extra: boolean) => list.filter((r) => !!r.extra === extra).map((r) => r.title)

test('only the most common sizes show first, and the rest is extra', () => {
  expect(titles(rows('jeans', { cut: 'men' }), false)).toEqual(['Waist', 'Length'])
  expect(titles(rows('jeans', { cut: 'men' }), true)).toEqual(['More waists', 'More lengths', 'EU trouser size', 'Letter, with EU number'])
  const pants = rows('pants', { cut: 'men' })
  expect(titles(pants, false)).toEqual(['Letter, with EU number'])
  expect(pants[0]!.options[3]).toEqual({ value: 'M', label: 'M (48)' })
  expect(titles(pants, true)).toEqual(['EU trouser size', 'Waist, as on jeans', 'Length, as on jeans'])
  expect(titles(rows('shorts', { cut: 'men', region: 'US' }), true)).toEqual(['Waist, as on jeans'])
  expect(rows('sneakers', { cut: 'men' })[0]!.options.every((o) => !o.value.includes('.'))).toBe(true)
  expect(titles(sizeRows({ id: 'x', name: 'Baggy jeans', slot: 'bottom' }, DEFAULT_SETTINGS), false)).toEqual(['Waist', 'Length'])
})

test('dresses and skirts have women’s sizes for everyone', () => {
  const dress = rows('dress', { cut: 'men' })
  expect(titles(dress, false)).toEqual(['EU dress size', 'Letter, with EU number'])
  expect(dress[0]!.options.map((o) => o.label)).toEqual(DRESS_ROWS.map((r) => r.EU))
  expect(rows('dress', { region: 'UK' })[0]!.options.map((o) => o.label)).toEqual(DRESS_ROWS.map((r) => r.UK))
  expect(rows('dress', { region: 'US' })[0]!.options.map((o) => o.label)).toEqual(DRESS_ROWS.map((r) => r.US))
  expect(dress[1]!.options[3]!.label).toBe('M (40–42)')
  expect(titles(rows('skirt'), true)).toEqual(['EU skirt size'])
  expect(titles(rows('blouse', { cut: 'women' }), true)).toEqual(['EU number'])
  expect(titles(rows('hoodie', { cut: 'men' }), true)).toEqual([])
})

test('a typed size becomes the tag that means the same', () => {
  expect(['m', ' xl ', '2xl', 'w32 l34', 'eu 43', '32', 'One size', 'Large kids'].map(tidySize)).toEqual(['M', 'XL', 'XXL', 'W32 L34', 'EU 43', '32', 'One size', 'Large kids'])
})

test('a size counts as shown only if every half of it is', () => {
  const main = rows('jeans').filter((r) => !r.extra)
  expect(['W32 L32', 'W32', 'W40 L32', 'M', ''].map((v) => covers(main, v))).toEqual([true, true, false, false, false])
})

test('waist and length are tapped one by one, and anything else replaces them', () => {
  const [waist, length, , , number, letter] = rows('jeans') as SizeRow[] as [SizeRow, SizeRow, SizeRow, SizeRow, SizeRow, SizeRow]
  expect(tapSize('', 'L32', length)).toBe('L32')
  expect(tapSize('L32', 'W31', waist)).toBe('W31 L32')
  expect(tapSize('W31 L32', 'W33', waist)).toBe('W33 L32')
  expect(tapSize('W33 L32', 'L32', length)).toBe('W33')
  expect(tapSize('W33 L32', 'EU 48', number)).toBe('EU 48')
  expect(tapSize('EU 48', 'W32', waist)).toBe('W32')
  expect(tapSize('L', 'W32', waist)).toBe('W32')
  expect(tapSize('M', 'M', letter)).toBe('')
})

test('sizes that fit the person come first, and all others stay within reach', () => {
  const mine = (kind: string, body: Record<string, string>, cut: 'men' | 'women' = 'men') => sizesFor(findType(BUILT_IN_TYPES, kind), { region: 'EU', cut, body })
  const first = (list: SizeRow[]) => list.filter((r) => !r.extra).map((r) => r.options.map((o) => o.value))
  expect(first(mine('hoodie', { chest: '100' }))).toEqual([['S', 'M', 'L']])
  expect(first(mine('hoodie', { chest: '103.5' }))).toEqual([['M', 'L']])
  expect(first(mine('hoodie', { chest: '100', usualTop: 'l' }))).toEqual([['M', 'L', 'XL']])
  expect(first(mine('jeans', { waist: '82', leg: '81' }))).toEqual([['W32', 'W33'], ['L30', 'L32', 'L34']])
  expect(first(mine('jeans', { usualBottom: 'W31 L32' }))).toEqual([['W30', 'W31', 'W32'], ['L30', 'L32', 'L34']])
  // Without a leg length, all lengths stay in sight.
  expect(mine('jeans', { waist: '82' }).filter((r) => !r.extra).map((r) => r.title)).toEqual(['Your waist', 'Length'])
  expect(first(mine('sneakers', { usualShoe: '43' }))).toEqual([['EU 42', 'EU 42.5', 'EU 43', 'EU 43.5', 'EU 44']])
  expect(first(mine('ring', { usualRing: 'EU 56' }))).toEqual([['EU 54', 'EU 56', 'EU 58']])
  expect(first(mine('belt', { usualBelt: '75 cm' }))).toEqual([['75 cm', '80 cm']])
  expect(first(mine('cap', { usualHat: 'One size' }))).toEqual([['One size']])
  expect(first(mine('sneakers', { foot: '27.5' })).flat()).toContain('EU 43')
  expect(first(mine('dress', { chest: '88', waist: '70', hips: '94' }, 'women'))[0]).toEqual(['EU 36', 'EU 38', 'EU 40'])
  const all = (list: SizeRow[]) => list.flatMap((r) => r.options.map((o) => o.value)).sort()
  for (const kind of ['hoodie', 'jeans', 'pants', 'sneakers', 'dress']) expect(all(mine(kind, { chest: '100', waist: '82', leg: '81', foot: '27.5' }))).toEqual(all(sizeRows(findType(BUILT_IN_TYPES, kind), { region: 'EU', cut: 'men' })))
  expect(mine('hoodie', {})).toEqual(sizeRows(findType(BUILT_IN_TYPES, 'hoodie'), { region: 'EU', cut: 'men' }))
})

test('a usual size is one of the tags, and typed nonsense from before is not kept', () => {
  const size = (id: string, text: string, settings = {}) => usualSize(text, USUAL.find((u) => u.id === id)!.type, { ...DEFAULT_SETTINGS, cut: 'men', ...settings })
  expect([size('usualTop', 'm'), size('usualTop', 'rr'), size('usualBottom', 'w32 l34'), size('usualBottom', 'rrr'), size('usualShoe', '43'), size('usualShoe', 'EU 43', { region: 'US' })]).toEqual(['M', '', 'W32 L34', '', 'EU 43', 'US 9.5'])
  expect(MEASURES.every((m) => m.from > 0 && m.from < m.to)).toBe(true)
})
