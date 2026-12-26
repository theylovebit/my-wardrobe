import { expect, test } from 'vitest'
import { searchFits } from '../src/outfit'
import { shuffled } from '../src/shuffle'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const item = (id: string, kind: string): Item => ({ id, name: id, kind, owned: true, details: {}, photo: null })
const ITEMS = [item('tee', 'tee'), item('hoodie', 'hoodie'), item('coat', 'coat'), item('jeans', 'pants'), item('shorts', 'shorts'), item('boots', 'boots'), item('cap', 'cap'), item('watch', 'watch')]
const go = (keep: string[], before: string[], random: () => number, items = ITEMS) => shuffled(items, BUILT_IN_TYPES, keep, before, random)

test('a random fit always has a top, bottoms and shoes, and sometimes more', () => {
  expect(go([], [], () => 0.99)).toEqual(['hoodie', 'shorts', 'boots'])
  expect(go([], [], () => 0)).toEqual(['tee', 'coat', 'jeans', 'boots', 'cap', 'watch'])
  expect(go([], [], () => 0.5, [])).toEqual([])
})

test('it keeps what was picked by hand, and changes the rest', () => {
  expect(go(['shorts'], ['shorts', 'tee', 'boots'], () => 0.99)).toEqual(['shorts', 'hoodie', 'boots'])
  expect(go(['tee', 'hoodie'], [], () => 0)).toEqual(['tee', 'hoodie', 'jeans', 'boots', 'cap', 'watch'])
})

test('a dress takes the place of top and bottoms, now and then or when it is all there is', () => {
  const all = [...ITEMS, item('dress', 'dress')]
  expect(go([], [], () => 0, all)).toEqual(['dress', 'coat', 'boots', 'cap', 'watch'])
  expect(go([], [], () => 0.99, all)).toEqual(['hoodie', 'shorts', 'boots'])
  expect(go(['shorts'], [], () => 0, all)).toEqual(['shorts', 'tee', 'coat', 'boots', 'cap', 'watch'])
  expect(go(['dress'], [], () => 0.99, all)).toEqual(['dress', 'boots'])
  expect(go([], [], () => 0.99, all.filter((i) => i.kind !== 'tee' && i.kind !== 'hoodie'))).toEqual(['dress', 'boots'])
})

test('fits are found by name and by what is in them', () => {
  const fits = [{ id: '1', name: 'Friday', future: false, pieces: ['jeans', 'coat'] }, { id: '2', name: 'Gym', future: false, pieces: ['shorts'] }]
  const find = (text: string) => searchFits(fits, ITEMS, BUILT_IN_TYPES, text).map((o) => o.name)
  expect([find('fri'), find('pants coat'), find('shorts'), find('boots'), find(' ')]).toEqual([['Friday'], ['Friday'], ['Gym'], [], ['Friday', 'Gym']])
})
