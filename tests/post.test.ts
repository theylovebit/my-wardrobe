import { expect, test } from 'vitest'
import { toUsername, turned, USERNAME } from '../src/post'

test('a username is tidied, and refused when others could not type it', () => {
  expect(toUsername(' @Sam_Fits ')).toBe('sam_fits')
  for (const good of ['sam', 'old.shirts_90']) expect(good).toMatch(USERNAME)
  for (const bad of ['', 'ab', 'são', 'a b c', 'x'.repeat(21)]) expect(bad).not.toMatch(USERNAME)
})

test('a picture turns around the middle of its box', () => {
  const box = { x: 0, y: 0, w: 100, h: 100 }
  const top = { x: 25, y: 0, w: 50, h: 20 }
  expect(turned(box, top, 0)).toEqual(top)
  const right = turned(box, top, 90)
  expect(right.x + right.w / 2).toBeCloseTo(90)
  expect(right.y + right.h / 2).toBeCloseTo(50)
})
