import { expect, test } from 'vitest'
import { fillColumns } from '../src/board'

test('the first tiles are at the top, and the next go where there is room', () => {
  const { spots, height } = fillColumns([100, 200, 150, 50], 3, 10)
  expect(spots.map((s) => [s.column, s.top])).toEqual([[0, 0], [1, 0], [2, 0], [0, 110]])
  expect(height).toBe(200)
  expect(fillColumns([], 2, 10)).toEqual({ spots: [], height: 0 })
})

test('no column ends more than one tile before another', () => {
  for (let count = 1; count < 60; count++) {
    const heights = Array.from({ length: count }, (_, n) => 230 + ((n * 37) % 90))
    const { spots } = fillColumns(heights, 6, 22)
    const ends = Array<number>(6).fill(0)
    spots.forEach((s, n) => (ends[s.column] = s.top + heights[n]! + 22))
    expect(Math.max(...ends) - Math.min(...ends)).toBeLessThanOrEqual(320 + 22)
  }
})
