import { expect, test } from 'vitest'
import { colorOf, mainColors } from '../src/colors'
import { fitNames, pieceNames } from '../src/names'
import { blankItem, BUILT_IN_TYPES as TYPES, type Item } from '../src/wardrobe'

const piece = (kind: string, name: string, details = {}): Item => ({ ...blankItem(), kind, name, details })
/** A picture with this many pixels of each color, and as many see-through ones. */
const picture = (...parts: [number, number, number, number][]) => [...parts.flatMap(([n, ...rgb]) => Array.from({ length: n }, () => [...rgb, 255]).flat()), ...Array(40).fill(0)]

test('colors get everyday names', () => {
  const names = { Black: [25, 24, 28], White: [240, 240, 238], Grey: [130, 132, 135], Navy: [28, 38, 78], Blue: [70, 110, 180], Red: [190, 35, 40], Green: [40, 130, 70], Olive: [90, 92, 50], Brown: [100, 65, 40], Beige: [215, 195, 160], Pink: [240, 150, 175], Yellow: [240, 200, 50], Orange: [235, 125, 40], Purple: [110, 60, 150] }
  for (const [name, [r, g, b]] of Object.entries(names)) expect(colorOf(r!, g!, b!), name).toBe(name)
})

test('a piece has one or two main colors, and none if its background is still there', () => {
  expect(mainColors(picture([90, 25, 24, 28], [10, 240, 240, 240]))).toEqual(['Black'])
  expect(mainColors(picture([60, 240, 240, 240], [40, 190, 35, 40]))).toEqual(['White', 'Red'])
  expect(mainColors(picture([25, 25, 24, 28], [25, 190, 35, 40], [25, 40, 130, 70], [25, 240, 200, 50]))).toEqual([])
  expect(mainColors(picture([99, 25, 24, 28]).slice(0, 99 * 4))).toEqual([])
})

test('names for a piece use its color, brand and material', () => {
  const adidas = piece('jacket', '', { Brand: 'Adidas' })
  expect(pieceNames(adidas, TYPES, ['Black'])).toEqual(['Black Adidas jacket', 'Black jacket', 'Adidas jacket'])
  expect(pieceNames(adidas, TYPES, ['Black'], ['black jacket'])).toEqual(['Black Adidas jacket', 'Adidas jacket'])
  expect(pieceNames(piece('jacket', '', { Color: 'Red' }), TYPES, ['Black', 'White'])).toEqual(['Red jacket'])
  expect(pieceNames(piece('jacket', ''), TYPES, [])).toEqual([])
})

test('names for a fit come from its pieces', () => {
  const tee = piece('tee', 'Batman tee')
  const jacket = piece('jacket', 'Nike jacket')
  const jeans = piece('pants', 'Blue jeans')
  expect(fitNames([tee, jacket], TYPES, { [tee.id]: ['Black'], [jacket.id]: ['Black'] })).toEqual(['All black', 'Nike jacket and Batman tee', 'Nike jacket fit'])
  expect(fitNames([tee, jeans], TYPES, {})).toEqual(['Batman tee and blue jeans', 'Batman tee fit'])
  expect(fitNames([tee, jeans], TYPES, { [tee.id]: ['Black'] })[0]).toBe('Black and blue')
  expect(fitNames([piece('cap', 'Cap')], TYPES, {})).toEqual([])
})

test('names for a piece use what the person wrote about it', () => {
  const names = (kind: string, details: Record<string, string>) => pieceNames(piece(kind, '', details), TYPES, ['Black'])
  expect(names('tee', { Fit: 'Oversized' })[0]).toBe('Oversized black t-shirt')
  expect(names('shorts', { Tags: 'gym' })[0]).toBe('Gym black shorts')
  expect(names('shirt', { Pattern: 'Striped' })[0]).toBe('Striped black shirt')
  expect(names('jacket', { Season: 'Fall' })).toContain('Black fall jacket')
  expect(names('jacket', { Season: 'Fall, Winter, Spring' })).toEqual(['Black jacket'])
  // The type says it already, and measurements are no names.
  expect(names('black-jeans', { Length: '80 cm' })).toEqual(['Black jeans'])
  expect(names('chelsea-boots', {})).toEqual(['Black Chelsea boots'])
})

test('names for a fit say what most of its pieces share', () => {
  const black = (kind: string, details = {}) => piece(kind, `My ${kind}`, { Color: 'Black', ...details })
  const names = (...pieces: Item[]) => fitNames(pieces, TYPES, {})
  expect(names(black('jacket', { Season: 'Fall' }), black('jeans', { Season: 'Fall, Winter' }), black('boots')).slice(0, 3)).toEqual(['All black for fall', 'Fall fit', 'All black'])
  expect(names(black('jacket'), black('tee'), black('jeans'), piece('sneakers', 'Shoes', { Color: 'White' }))[0]).toBe('Mostly black')
  expect(names(piece('tee', 'One', { Tags: 'gym' }), piece('shorts', 'Two', { Tags: 'gym' }))[0]).toBe('Gym fit')
  expect(names(piece('dress', 'One', { Occasion: 'Party' }), piece('heels', 'Two', { Occasion: 'Party' }))[0]).toBe('Party fit')
  // One piece for summer does not make a summer fit, and all seasons are none.
  expect(names(piece('tee', 'One', { Season: 'Summer' }), piece('jeans', 'Two'), piece('boots', 'Three')).join()).not.toContain('ummer')
  const always = { Season: 'Spring, Summer, Fall, Winter' }
  expect(names(piece('tee', 'One', always), piece('jeans', 'Two', always)).join()).not.toMatch(/spring|summer|fall|winter/i)
})
