import { expect, test } from 'vitest'
import { FIT, MOST_ZOOM, zoomTo } from '../src/zoom'

const SIZE = { w: 300, h: 400 }
const MIDDLE = { x: 0, y: 0 }

test('the point under the fingers stays under them', () => {
  const v = zoomTo(FIT, 2, { x: 50, y: 20 }, { x: 50, y: 20 }, SIZE)
  expect(v).toEqual({ k: 2, x: -50, y: -20 })
  expect(zoomTo(v, 2, { x: 0, y: 0 }, { x: 10, y: 5 }, SIZE)).toEqual({ k: 2, x: -40, y: -15 })
})

test('the picture never leaves its window', () => {
  expect(zoomTo({ k: 2, x: 0, y: 0 }, 2, MIDDLE, { x: 900, y: -900 }, SIZE)).toEqual({ k: 2, x: 150, y: -200 })
  expect(zoomTo({ k: 3, x: 300, y: 0 }, 0.2, MIDDLE, MIDDLE, SIZE)).toEqual(FIT)
  expect(zoomTo(FIT, 99, MIDDLE, MIDDLE, SIZE).k).toBe(MOST_ZOOM)
})
