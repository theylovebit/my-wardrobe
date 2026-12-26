import { expect, test } from 'vitest'
import { aimAt, planScan, shownPart } from '../src/scan'

const stage = { w: 484, h: 480 }
const size = { w: 184, h: 175 }
// A pullover on the left with a jacket over its right side, and pants below.
const pullover = { x: 135, y: 75, w: 110, h: 145 }
const jacket = { x: 208, y: 80, w: 150, h: 150 }
const pants = { x: 184, y: 220, w: 96, h: 160 }

test('the details open on the side of the piece, not over its neighbour', () => {
  expect(planScan(stage, size, [pants, pullover, jacket], 2).panel.x).toBe(484 - 184 - 8)
  expect(planScan(stage, size, [pants, pullover, jacket], 1).panel.x).toBe(8)
})

test('the line leaves the piece at a slant, then runs straight to the panel', () => {
  // A computer and a narrow phone.
  for (const [k, w, panelSize] of [[1, 484, size], [0.8, 324, { w: 158, h: 130 }]] as const) {
    const pieces = [pants, pullover, jacket].map((r) => ({ x: (r.x - 242) * k + w / 2, y: r.y * k, w: r.w * k, h: r.h * k }))
    for (const i of [0, 1, 2]) {
      const { panel, line: [aim, bend, end] } = planScan({ w, h: 480 * k }, panelSize, pieces, i)
      expect(Math.abs(bend.x - aim.x)).toBeGreaterThan(5)
      expect(Math.abs(bend.y - aim.y)).toBeGreaterThan(5)
      expect(bend.x === end.x || bend.y === end.y).toBe(true)
      expect(aim.x > panel.x && aim.x < panel.x + panelSize.w && aim.y > panel.y && aim.y < panel.y + panelSize.h).toBe(false)
      expect(panel.y + panelSize.h).toBeLessThanOrEqual(480 * k - 8)
    }
  }
})

test('the line starts where the piece can be seen', () => {
  const aim = aimAt(pullover, [jacket])
  expect(aim.x).toBeLessThanOrEqual(jacket.x)
  expect(shownPart({ x: 0, y: 0, w: 100, h: 200 }, 1, 'bottom')).toEqual({ x: 0, y: 100, w: 100, h: 100 })
})
