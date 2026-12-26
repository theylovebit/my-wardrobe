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
const pick = (...ids: string[]) => ids.reduce<string[]>((all, id) => togglePiece(all, items.find((i) => i.id === id)!, items, BUILT_IN_TYPES), [])
const lay = (ids: string[], off = false) => layOut(ids, items, BUILT_IN_TYPES, off)

test('one piece per spot, and picking it again takes it off', () => {
  expect(pick('tee', 'shirt')).toEqual(['shirt'])
  expect(pick('tee', 'denim')).toEqual(['tee', 'denim'])
  expect(pick('cap', 'shades', 'beanie')).toEqual(['shades', 'beanie'])
  expect(pick('boots', 'socks')).toEqual(['boots', 'socks'])
  expect(pick('ring 1', 'ring 2')).toEqual(['ring 1', 'ring 2'])
  expect(pick('tee', 'tee')).toEqual([])
})

test('the jacket lies on top of the shirt and can be hidden', () => {
  const ids = pick('denim', 'tee', 'jeans')
  expect(lay(ids).map((p) => p.item.id)).toEqual(['jeans', 'tee', 'denim'])
  expect(lay(ids, true).map((p) => p.item.id)).toEqual(['jeans', 'tee'])
})

test('a jacket with a photo leaves part of the shirt in view', () => {
  const [tee, jacket] = lay(pick('tee', 'photo jacket'))
  expect(jacket!.x - tee!.x).toBeGreaterThan(60)
})

test('everything stays inside the preview, with any number of accessories', () => {
  for (let n = 1; n <= 9; n++) {
    const all = lay(pick('cap', 'shades', 'tee', 'photo jacket', 'jeans', 'belt', 'boots', 'socks', ...items.slice(-n).map((i) => i.id)))
    expect(all).toHaveLength(8 + n)
    for (const p of all) {
      expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0)
      expect(p.x + p.w).toBeLessThanOrEqual(STAGE.width)
      expect(p.y + p.h).toBeLessThanOrEqual(STAGE.height)
    }
  }
})
