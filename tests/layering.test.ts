import { expect, test } from 'vitest'
import { byLayering, layersWell, partnerOf } from '../src/layering'
import { layOut, STAGE } from '../src/outfit'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const item = (kind: string): Item => ({ id: kind, name: kind, kind, owned: true, details: {}, photo: null })
const WINTER = new Date(2026, 11, 26)
const order = (first: string, ...kinds: string[]) => byLayering(kinds.map(item), item(first), WINTER).map((i) => i.kind)

test('what goes over or under the first piece comes first, and nothing is left out', () => {
  expect(order('shirt', 'shirt', 'tee', 'custom', 'hoodie', 'jacket', 'pullover')).toEqual(['jacket', 'pullover', 'hoodie', 'tee', 'custom', 'shirt'])
  expect(order('skirt', 'shorts', 'jeans', 'skirt', 'leggings')).toEqual(['leggings', 'jeans', 'shorts', 'skirt'])
  expect(order('jeans', 'shorts', 'jeans', 'skirt')).toEqual(['skirt', 'shorts', 'jeans'])
  expect([layersWell('jeans', 'shorts'), layersWell('shorts', 'leggings'), layersWell('tee', 'mine')]).toEqual([false, true, undefined])
})

test('the order follows the other piece, or a dress if there is no other top', () => {
  const items = ['dress', 'blazer', 'tee', 'skirt', 'leggings'].map(item)
  const partner = (pieces: string[], part: 'tops' | 'bottoms', second: boolean) => partnerOf(pieces, items, BUILT_IN_TYPES, part, second)?.id
  expect(partner(['dress'], 'tops', false)).toBe('dress')
  expect(partner(['dress', 'blazer'], 'tops', true)).toBe('blazer')
  expect(partner(['skirt'], 'bottoms', true)).toBe('skirt')
  expect(partner(['skirt', 'leggings'], 'bottoms', false)).toBe('leggings')
  expect(partner(['skirt'], 'bottoms', false)).toBeUndefined()
})

test('two bottoms both show, and nothing lies over the second one but the first', () => {
  const all = ['jeans', 'shorts', 'skirt', 'leggings', 'tee', 'jacket', 'cap', 'watch', 'bag', 'ring', 'boots'].map(item)
  for (const pair of [['jeans', 'shorts'], ['skirt', 'leggings'], ['jeans', 'skirt']])
    for (const tops of [['tee'], ['tee', 'jacket']])
      for (const more of [[], ['cap', 'watch', 'bag', 'ring']]) {
        const placed = layOut([...pair, ...tops, 'boots', ...more], all, BUILT_IN_TYPES)
        const [under, over] = placed.filter((p) => p.type.slot === 'bottom')
        expect(under!.x - over!.x).toBeGreaterThan(120)
        expect(over!.item.id).not.toBe(pair.includes('skirt') ? (pair[0] === 'skirt' ? 'leggings' : 'jeans') : 'jeans')
        for (const p of placed) {
          expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(-1)
          expect(p.x + p.w).toBeLessThanOrEqual(STAGE.width + 1)
          expect(p.y + p.h).toBeLessThanOrEqual(STAGE.height + 1)
        }
        for (const p of placed.filter((p) => p.type.slot === 'accessories')) expect(p.x >= under!.x + under!.w || p.y + p.h <= under!.y).toBe(true)
      }
})
