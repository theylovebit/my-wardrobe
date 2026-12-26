import { expect, test } from 'vitest'
import { type Arranged, change, middleOf, pickAt, restack } from '../src/arrange'

const stage = { width: 430, height: 706 }
const at = (id: string, x: number, y: number, w = 100, h = 100, turn = 0): Arranged => ({ id, x, y, w, h, turn })

test('a piece grows around its middle, and its middle stays on the stage', () => {
  expect(change(at('a', 100, 100), stage, { scale: 2 })).toMatchObject({ x: 50, y: 50, w: 200, h: 200 })
  expect(middleOf(change(at('a', 100, 100), stage, { by: { x: -900, y: 9000 } }))).toEqual({ x: 0, y: 706 })
  expect(change(at('a', 100, 100, 100, 50), stage, { scale: 0.001 })).toMatchObject({ w: 26, h: 13 })
})

test('turning snaps to upright, but moving leaves the angle alone', () => {
  expect(change(at('a', 0, 0, 10, 10, 20), stage, { turn: -18 }).turn).toBe(0)
  expect(change(at('a', 0, 0, 10, 10, 170), stage, { turn: 30 }).turn).toBe(-160)
  expect(change(at('a', 0, 0, 10, 10, 2), stage, { by: { x: 5, y: 5 } }).turn).toBe(2)
})

test('a tap takes the piece on top, and the next tap the one below', () => {
  const list = [at('jeans', 0, 0), at('tee', 50, 50), at('ring', 300, 300)]
  expect(pickAt(list, { x: 75, y: 75 })).toBe('tee')
  expect(pickAt(list, { x: 75, y: 75 }, 'tee')).toBe('jeans')
  expect(pickAt(list, { x: 75, y: 75 }, 'jeans')).toBe('tee')
  expect(pickAt(list, { x: 200, y: 200 }, 'tee')).toBeUndefined()
  expect(pickAt([at('belt', 100, 100, 200, 20, 90)], { x: 200, y: 190 })).toBe('belt')
})

test('forward and backward skip what is not touched', () => {
  const list = [at('jeans', 0, 0), at('ring', 300, 300), at('tee', 50, 50)]
  expect(restack(list, 'jeans', 1).map((p) => p.id)).toEqual(['ring', 'tee', 'jeans'])
  expect(restack(list, 'tee', -1).map((p) => p.id)).toEqual(['tee', 'jeans', 'ring'])
  expect(restack(list, 'tee', 1)).toBe(list)
})
