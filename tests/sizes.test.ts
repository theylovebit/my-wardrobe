import { expect, test } from 'vitest'
import { covers, DEFAULT_SETTINGS, DRESS_ROWS, type SizeRow, sizeRows, tapSize, tidySize } from '../src/sizes'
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
