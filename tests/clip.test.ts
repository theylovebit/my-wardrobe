import { expect, test } from 'vitest'
import { boxOf, growBy, pinAt, SMALLEST } from '../src/clip'

const AREA = { w: 1000, h: 800 }
const RATIO = 0.75

test('a photo is put where it is dropped, and never leaves the area', () => {
  const box = boxOf(pinAt(120, 90, 300, AREA, RATIO), AREA, RATIO)
  for (const [key, value] of Object.entries({ left: 120, top: 90, w: 300, h: 400 })) expect(box[key as 'w']).toBeCloseTo(value)
  expect(pinAt(-50, 9999, 300, AREA, RATIO)).toEqual({ size: 0.5, x: 0, y: 1 })
  expect(pinAt(0, 0, 5000, AREA, RATIO)).toEqual({ size: 1, x: 0, y: 0 })
  expect(pinAt(0, 0, 1, AREA, RATIO).size).toBe(SMALLEST)
})

test('growing keeps the middle in place', () => {
  const box = boxOf(pinAt(300, 200, 200, AREA, RATIO), AREA, RATIO)
  const next = boxOf(growBy(box, 1.5, AREA, RATIO), AREA, RATIO)
  expect(next.w).toBeCloseTo(300)
  expect(next.left + next.w / 2).toBeCloseTo(box.left + box.w / 2)
  expect(next.top + next.h / 2).toBeCloseTo(box.top + box.h / 2)
})

test('it also fits another screen', () => {
  const box = boxOf(pinAt(700, 200, 300, AREA, RATIO), { w: 350, h: 500 }, 2)
  expect(box.left + box.w).toBeLessThanOrEqual(350)
  expect(box.top + box.h).toBeLessThanOrEqual(500)
})
