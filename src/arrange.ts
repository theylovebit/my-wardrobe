import type { Point } from './zoom'

/** Where a piece lies when the person arranged a fit, on the scale of the preview. The last one in a list lies on top. */
export interface Arranged {
  id: string
  x: number
  y: number
  w: number
  h: number
  /** In degrees, clockwise. */
  turn: number
}

const SMALLEST = 26
const LARGEST = 560
/** Close to upright counts as upright, because that is hard to hit with a finger. */
const SNAP = 4

const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const tidy = (n: number) => Math.round(n * 10) / 10
export const middleOf = (p: Arranged): Point => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 })

/** Moves, resizes and turns a piece around its middle, which always stays on the stage. */
export function change(p: Arranged, stage: { width: number; height: number }, { by = { x: 0, y: 0 }, scale = 1, turn = 0 }: { by?: Point; scale?: number; turn?: number }): Arranged {
  const long = Math.max(p.w, p.h)
  const k = between(long * scale, SMALLEST, LARGEST) / long
  const [w, h] = [p.w * k, p.h * k]
  const middle = middleOf(p)
  const angle = ((((p.turn + turn + 180) % 360) + 360) % 360) - 180
  const upright = Math.round(angle / 90) * 90
  return {
    id: p.id,
    x: tidy(between(middle.x + by.x, 0, stage.width) - w / 2),
    y: tidy(between(middle.y + by.y, 0, stage.height) - h / 2),
    w: tidy(w),
    h: tidy(h),
    turn: tidy(turn && Math.abs(angle - upright) < SNAP ? upright : angle),
  }
}

/** Whether a point of the stage is on a piece, also when that is turned. */
export function covers(p: Arranged, at: Point): boolean {
  const m = middleOf(p)
  const a = (-p.turn * Math.PI) / 180
  const [dx, dy] = [at.x - m.x, at.y - m.y]
  return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= p.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= p.h / 2
}

/** Which piece a tap chooses: the one on top, or the next one below it when the top one was chosen already. */
export function pickAt(list: Arranged[], at: Point, chosen?: string): string | undefined {
  const hits = list.filter((p) => covers(p, at)).reverse()
  return hits[(hits.findIndex((p) => p.id === chosen) + 1) % hits.length]?.id
}

const touching = (a: Arranged, b: Arranged) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** Lays a piece over (1) or under (-1) the next one that it touches, so that every tap changes something. */
export function restack(list: Arranged[], id: string, way: 1 | -1): Arranged[] {
  const from = list.findIndex((p) => p.id === id)
  const piece = list[from]!
  let to = from + way
  while (list[to] && !touching(piece, list[to]!)) to += way
  if (!list[to]) return list
  const rest = list.filter((p) => p !== piece)
  rest.splice(to, 0, piece)
  return rest
}
