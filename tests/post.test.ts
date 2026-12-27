import { expect, test } from 'vitest'
import { framed, isCut, toUsername, turned, USERNAME } from '../src/post'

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

test('a fit that passes the edge gets smaller until every piece is complete', () => {
  const inside = [{ x: 10, y: 10, w: 200, h: 300, turn: 0 }]
  expect(framed(inside)).toBe(inside)
  const over = [
    { x: -80, y: 60, w: 200, h: 300, turn: 0 },
    { x: 300, y: 500, w: 180, h: 90, turn: 30 },
  ]
  expect(isCut(over)).toBe(true)
  const [a, b] = framed(over)
  expect(isCut([a!, b!])).toBe(false)
  // Nothing moves compared to the rest.
  const k = a!.w / 200
  expect(k).toBeLessThan(1)
  expect(b!.x - a!.x).toBeCloseTo(k * 380)
  expect(b!.y - a!.y).toBeCloseTo(k * 440)
  // Turning alone can take a corner over the edge.
  expect(isCut([{ x: 0, y: 300, w: 430, h: 100, turn: 0 }])).toBe(false)
  expect(isCut([{ x: 0, y: 300, w: 430, h: 100, turn: 20 }])).toBe(true)
  // A fit that only lies too far to one side keeps its size.
  expect(framed([{ x: -50, y: 10, w: 200, h: 300, turn: 0 }])[0]).toMatchObject({ x: 12, w: 200 })
})
