import { expect, test } from 'vitest'
import { layOut, STAGE, togglePiece } from '../src/outfit'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const item = (id: string, kind: string, photo: string | null = null): Item => ({ id, name: id, kind, owned: true, details: {}, photo })
const items = [
  item('cap', 'cap'), item('beanie', 'beanie'), item('shades', 'glasses'),
  item('tee', 'tee'), item('shirt', 'shirt'), item('denim', 'jacket'), item('photo jacket', 'jacket', 'x.webp'),
  item('jeans', 'pants'), item('belt', 'belt'), item('boots', 'boots'), item('socks', 'socks'),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => item(`ring ${n}`, 'ring')),
]
const find = (id: string) => items.find((i) => i.id === id)!
const pick = (...ids: string[]) => ids.reduce<string[]>((all, id) => togglePiece(all, find(id), items, BUILT_IN_TYPES), [])
const second = (pieces: string[], id: string) => togglePiece(pieces, find(id), items, BUILT_IN_TYPES, true)
const lay = (ids: string[], off = false) => layOut(ids, items, BUILT_IN_TYPES, off)

test('one piece per spot, and picking it again takes it off', () => {
  expect(pick('tee', 'shirt')).toEqual(['shirt'])
  expect(pick('tee', 'denim')).toEqual(['denim'])
  expect(pick('cap', 'shades', 'beanie')).toEqual(['shades', 'beanie'])
  expect(pick('boots', 'socks')).toEqual(['boots', 'socks'])
  expect(pick('ring 1', 'ring 2')).toEqual(['ring 1', 'ring 2'])
  expect(pick('tee', 'tee')).toEqual([])
})

test('a second top goes next to the first, and each can be swapped on its own', () => {
  const both = second(pick('jeans', 'tee'), 'denim')
  expect(both).toEqual(['jeans', 'tee', 'denim'])
  expect(second(both, 'shirt')).toEqual(['jeans', 'tee', 'shirt'])
  expect(togglePiece(both, find('shirt'), items, BUILT_IN_TYPES)).toEqual(['jeans', 'shirt', 'denim'])
})

test('a jacket can be worn alone, and lies in front of a shirt in any order', () => {
  expect(lay(pick('denim', 'jeans')).map((p) => p.item.id)).toEqual(['jeans', 'denim'])
  for (const ids of [second(pick('tee'), 'denim'), second(pick('denim'), 'tee')]) {
    expect(lay(ids).map((p) => p.item.id)).toEqual(['tee', 'denim'])
    expect(lay(ids, true).map((p) => p.item.id)).toEqual(['tee'])
  }
  // Two shirts: the first piece is in front.
  expect(lay(second(pick('shirt'), 'tee')).map((p) => p.item.id)).toEqual(['tee', 'shirt'])
})

test('a front piece that would hide the other one is laid beside it', () => {
  for (const [first, other] of [['tee', 'photo jacket'], ['shirt', 'tee']] as const) {
    const [back, front] = lay(second(pick(first), other))
    expect(front!.x - back!.x).toBeGreaterThan(60)
  }
})

test('everything stays inside the preview, with any number of accessories', () => {
  for (let n = 1; n <= 9; n++) {
    const all = lay(second(pick('cap', 'shades', 'tee', 'jeans', 'boots', 'socks', ...items.slice(-n).map((i) => i.id)), 'photo jacket'))
    expect(all).toHaveLength(7 + n)
    for (const p of all) {
      expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0)
      expect(p.x + p.w).toBeLessThanOrEqual(STAGE.width)
      expect(p.y + p.h).toBeLessThanOrEqual(STAGE.height)
    }
  }
})
