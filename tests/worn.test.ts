import { expect, test } from 'vitest'
import { sorted } from '../src/sort'
import { notWearing, timesText, wearing, wornFits, wornPieces } from '../src/worn'

const WEARS = { '2026-12-03': ['tee', 'jeans'], '2026-12-01': ['tee', 'boots'], '2026-12-05': ['jeans'] }

test('pieces are counted once a day, with the last day', () => {
  const worn = wornPieces(WEARS)
  expect(worn.get('tee')).toEqual({ times: 2, last: '2026-12-03' })
  expect(worn.get('boots')).toEqual({ times: 1, last: '2026-12-01' })
  expect([timesText(worn.get('tee')), timesText(worn.get('boots')), timesText(worn.get('hat'))]).toEqual(['Worn 2 times', 'Worn once', 'Not worn yet'])
})

test('a planned day only counts for a fit once it was worn', () => {
  const plans = { '2026-12-03': [{ outfit: 'friday', worn: true }, { outfit: 'office' }], '2026-12-05': [{ outfit: 'gym', worn: true }], '2026-12-24': [{ outfit: 'friday' }] }
  expect(wornFits(plans)).toEqual(new Map([['friday', { times: 1, last: '2026-12-03' }], ['gym', { times: 1, last: '2026-12-05' }]]))
})

test('sorting by wear starts with what was never worn, then with what was not worn for longest', () => {
  const list = ['jeans', 'hat', 'tee', 'boots'].map((id) => ({ id, name: id }))
  const ids = (by: 'new' | 'name' | 'most' | 'least') => sorted(list, by, wornPieces(WEARS)).map((x) => x.id)
  expect(ids('least')).toEqual(['hat', 'boots', 'tee', 'jeans'])
  expect(ids('most')).toEqual(['jeans', 'tee', 'boots', 'hat'])
  expect(ids('name')).toEqual(['boots', 'hat', 'jeans', 'tee'])
  expect(ids('new')).toEqual(['jeans', 'hat', 'tee', 'boots'])
})

test('posted fits can come first, and each group keeps its order', () => {
  const fits = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }))
  expect(sorted(fits, 'posted', new Map(), new Set(['b', 'd'])).map((f) => f.id)).toEqual(['b', 'd', 'a', 'c'])
})

test('two fits on one day share what was worn, and taking one back keeps the pieces of the other', () => {
  const both = wearing(['tee', 'jeans'], ['tee', 'skirt'])
  expect(both).toEqual(['tee', 'jeans', 'skirt'])
  expect(notWearing(both, ['tee', 'jeans'], [['tee', 'skirt']])).toEqual(['tee', 'skirt'])
  expect(notWearing(both, ['tee', 'skirt'], [])).toEqual([])
})
