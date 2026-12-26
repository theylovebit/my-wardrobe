import { expect, test } from 'vitest'
import { clearGaps } from '../src/photo'

/** Draws a picture from letters: . is removed background, w is white that was kept, # is black and s a light grey. */
function draw(...rows: string[]) {
  const [k, width, height] = [6, rows[0]!.length * 6, rows.length * 6]
  const px = new Uint8ClampedArray(width * height * 4)
  const at = (x: number, y: number) => rows[Math.floor(y / k)]![Math.floor(x / k)]!
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = at(x, y)
      const v = c === '#' ? 20 : c === 's' ? 225 : 255
      px.set([v, v, v, c === '.' ? 0 : 255], (y * width + x) * 4)
    }
  clearGaps(px, width, height)
  return { left: (x: number, y: number) => px[((y * k + 3) * width + x * k + 3) * 4 + 3]! > 0 }
}

test('white between two legs goes, and a white label stays', () => {
  const p = draw('.........', '.#######.', '.##w####.', '.#######.', '.##www##.', '.##www##.', '.##www##.', '.........')
  expect(p.left(4, 5)).toBe(false)
  expect(p.left(4, 6)).toBe(false)
  expect(p.left(3, 2)).toBe(true)
  expect(p.left(1, 5)).toBe(true)
  expect(p.left(7, 6)).toBe(true)
})

test('a white sole, a shaded shirt under a jacket and mostly white clothes stay', () => {
  expect(draw('.........', '.#######.', '.#######.', '.#######.', '.wwwwwww.', '.........').left(4, 4)).toBe(true)
  expect(draw('.........', '.#######.', '.###s###.', '.###s###.', '.###s###.', '.........').left(4, 4)).toBe(true)
  expect(draw('.........', '.#wwwww#.', '.#wwwww#.', '.#wwwww#.', '.#wwwww#.', '.........').left(4, 3)).toBe(true)
})

test('nothing changes when the background is not plain', () => {
  expect(draw('#.#.#.#.#', '.#######.', '#######..', '.##www##.', '#.#.#.#.#').left(4, 3)).toBe(true)
})
