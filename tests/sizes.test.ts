import { expect, test } from 'vitest'
import { DEFAULT_SETTINGS, sizeRows, tapSize } from '../src/sizes'
import { BUILT_IN_TYPES, findType } from '../src/wardrobe'

const rows = (kind: string, settings = {}) => sizeRows(findType(BUILT_IN_TYPES, kind), { ...DEFAULT_SETTINGS, ...settings })

test('pants have a waist and a length, numbers of their own, and plain letters', () => {
  const pants = rows('pants', { cut: 'men' })
  expect(pants.map((r) => r.title)).toEqual(['Waist, as on jeans', 'Length, as on jeans', 'EU trouser size', 'Letter, as on joggers'])
  expect(pants[2]!.options[0]).toEqual({ value: 'EU 44', label: '44' })
  expect(rows('shorts', { cut: 'men', region: 'US' }).map((r) => r.title)).toEqual(['Waist, as on jeans', 'Letter, as on joggers'])
  expect(rows('tee')).toHaveLength(1)
})

test('waist and length are tapped one by one, and anything else replaces them', () => {
  const [waist, length, number, letter] = rows('pants') as [never, never, never, never]
  expect(tapSize('', 'L32', length)).toBe('L32')
  expect(tapSize('L32', 'W31', waist)).toBe('W31 L32')
  expect(tapSize('W31 L32', 'W33', waist)).toBe('W33 L32')
  expect(tapSize('W33 L32', 'L32', length)).toBe('W33')
  expect(tapSize('W33 L32', 'EU 48', number)).toBe('EU 48')
  expect(tapSize('EU 48', 'W32', waist)).toBe('W32')
  expect(tapSize('L', 'W32', waist)).toBe('W32')
  expect(tapSize('M', 'M', letter)).toBe('')
})
