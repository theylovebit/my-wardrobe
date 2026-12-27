import { expect, test } from 'vitest'
import { cleanEdges } from '../src/edges'
import { rimColor } from '../src/photo'

const SIZE = 200
type Rgb = [number, number, number]
/** A square from 60 to 140 on a plain background, with a mask that goes `extra` pixels too far to the left. */
function scene(piece: (x: number, y: number) => Rgb, back: Rgb, extra: number, more: (x: number, y: number) => boolean = () => false) {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const on = x >= 60 && x < 140 && y >= 60 && y < 140
      const kept = (x >= 60 - extra && x < 140 && y >= 60 && y < 140) || more(x, y)
      px.set([...(on ? piece(x, y) : back), kept ? 255 : 0], (y * SIZE + x) * 4)
    }
  cleanEdges(px, SIZE, SIZE)
  return { px, alpha: (x: number, y: number) => px[(y * SIZE + x) * 4 + 3]! }
}
const DARK: Rgb = [30, 30, 34]
const WHITE: Rgb = [250, 250, 250]

test('a strip of background beside a dark piece goes, and the piece stays', () => {
  for (const extra of [1, 2, 6]) {
    const { alpha } = scene(() => DARK, WHITE, extra)
    for (let x = 60 - extra; x < 59; x++) expect([extra, x, alpha(x, 100) < 30]).toEqual([extra, x, true])
    for (const [x, y] of [[62, 100], [100, 62], [137, 137], [100, 100]] as const) expect(alpha(x, y)).toBeGreaterThan(225)
  }
})

test('a white piece on white ground, and white stripes, are left alone', () => {
  for (const { alpha } of [scene(() => [246, 246, 246], WHITE, 0), scene((_, y) => (Math.floor(y / 8) % 2 ? DARK : WHITE), WHITE, 0)])
    for (let y = 61; y < 139; y++) expect(alpha(62, y)).toBeGreaterThan(170)
})

test('small leftover bits go, and the second shoe stays', () => {
  const { alpha } = scene(() => DARK, WHITE, 0, (x, y) => (x > 20 && x < 26 && y > 20 && y < 26) || (x > 150 && x < 195 && y > 60 && y < 140))
  expect(alpha(23, 23)).toBe(0)
  expect(alpha(170, 100)).toBeGreaterThan(200)
})

test('the color that was left around an old cutout is found', () => {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 60; y < 140; y++) for (let x = 54; x < 140; x++) px.set([...(x < 60 ? WHITE : DARK), 255], (y * SIZE + x) * 4)
  expect(rimColor(px, SIZE, SIZE)).toEqual(WHITE)
})

test('a thin straight line that sticks out goes, and a strap stays', () => {
  const line = scene(() => DARK, WHITE, 0, (x, y) => x === 100 && y >= 140 && y < 170)
  expect([line.alpha(100, 145), line.alpha(100, 165)]).toEqual([0, 0])
  expect(line.alpha(100, 130)).toBeGreaterThan(225)
  // Both ends of a strap are at the piece, and a string isn't straight.
  const px = new Uint8ClampedArray(SIZE * SIZE * 4)
  const paint = (x: number, y: number) => px.set([30, 30, 34, 255], (y * SIZE + x) * 4)
  for (let x = 60; x < 140; x++) for (let y = 0; y < 30; y++) for (const top of [20, 150]) paint(x, top + y)
  for (let y = 50; y < 150; y++) paint(100, y)
  for (let y = 50; y < 120; y++) paint(70 + Math.round(Math.sin(y / 8) * 6), y)
  expect(cleanEdges(px, SIZE, SIZE)).toBe(false)
  expect(px[(100 * SIZE + 100) * 4 + 3]).toBeGreaterThan(0)
})
