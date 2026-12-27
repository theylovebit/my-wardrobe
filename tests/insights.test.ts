import { expect, test } from 'vitest'
import { byColor, mostWorn, waiting, wornLately } from '../src/insights'
import type { Item } from '../src/wardrobe'
import { wornPieces } from '../src/worn'

const item = (id: string, kind = 'tee', details = {}): Item => ({ id, name: id, kind, owned: true, details, photo: null })
const TODAY = '2026-12-27'

test('what is worn most, lately, and not for long', () => {
  const items = [item('new'), item('old'), item('often'), item('once'), item('spring-only'), item('shorts', 'shorts'), item('bikini', 'swimsuit')]
  items[4]!.details = { Season: 'Spring' }
  const wears = { '2026-05-01': ['spring-only', 'gone'], '2026-09-01': ['new'], '2026-12-01': ['often'], '2026-12-20': ['often', 'once'], '2026-12-31': ['old'] }
  const worn = wornPieces({ ...wears, '2026-12-31': [] })
  expect(mostWorn(items, worn, 2).map((i) => i.id)).toEqual(['often', 'once'])
  // Shorts are for summer, and a bikini is for a holiday.
  expect(waiting(items, worn, TODAY, 5).map((i) => i.id)).toEqual(['new', 'old'])
  expect(wornLately(items, wears, TODAY)).toBe(2)
})

test('groups pieces by color, and what someone wrote counts more than the photo', () => {
  const groups = byColor([item('a', 'tee', { Color: 'Black' }), item('b'), item('red scarf', 'scarf'), item('unknown')], { a: ['Pink'], b: ['Black', 'White'] })
  expect(groups.map((g) => [g.color, g.items.length])).toEqual([['Black', 2], ['Red', 1]])
})
