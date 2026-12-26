/** Where the details of a tapped piece go, so that they hide as little of the fit as possible. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
export interface Point {
  x: number
  y: number
}
export interface Plan {
  panel: Point
  /** From the piece, slanted to a bend, then straight to the panel. */
  line: [Point, Point, Point]
}

const MARGIN = 8
/** How far below the top of the panel the line arrives. */
const ARRIVE = 24

const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const inside = (p: Point, r: Rect) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h

/** The part of a box that a picture fills when it keeps its shape. */
export function shownPart(box: Rect, ratio: number, align: 'top' | 'center' | 'bottom'): Rect {
  const w = Math.min(box.w, box.h * ratio)
  const h = w / ratio
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) * { top: 0, center: 0.5, bottom: 1 }[align], w, h }
}

/** A point on the piece that nothing lying over it hides, as near to its middle as possible. `lean` moves the middle sideways, as a share of the width. */
export function aimAt(piece: Rect, above: Rect[], lean = 0): Point {
  const middle = { x: piece.x + piece.w * (0.5 + lean), y: piece.y + piece.h / 2 }
  const points = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].flatMap((fy) => [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((fx) => ({ x: piece.x + piece.w * fx, y: piece.y + piece.h * fy })))
  const far = (p: Point) => Math.hypot(p.x - middle.x, p.y - middle.y)
  return points.filter((p) => !above.some((r) => inside(p, r))).sort((a, b) => far(a) - far(b))[0] ?? middle
}

type Line = Plan['line']

/** A slanted line and then a level one, into the side of the panel. */
function intoSide(aim: Point, panel: Rect, side: number): Line | undefined {
  const end = { x: side > 0 ? panel.x : panel.x + panel.w, y: panel.y + ARRIVE }
  const across = (end.x - aim.x) * side
  const down = Math.abs(end.y - aim.y)
  if (across < 24 || down < 14) return undefined
  return [aim, { x: aim.x + Math.min(down, across - 10) * side, y: end.y }, end]
}

/** A slanted line and then an upright one, into the top or bottom of the panel. */
function intoEdge(aim: Point, panel: Rect, side: number): Line | undefined {
  const below = panel.y > aim.y
  const end = { x: Math.min(panel.x + panel.w - 18, Math.max(panel.x + 18, aim.x + 18 * side)), y: below ? panel.y : panel.y + panel.h }
  const down = Math.abs(end.y - aim.y)
  const across = Math.abs(end.x - aim.x)
  if (inside(aim, panel) || across < 10 || down < across + 10) return undefined
  return [aim, { x: end.x, y: aim.y + across * (below ? 1 : -1) }, end]
}

/** `pieces` are in the order they lie, the last one on top. */
export function planScan(stage: { w: number; h: number }, size: { w: number; h: number }, pieces: Rect[], index: number): Plan {
  const piece = pieces[index]!
  let best: Plan | undefined
  let least = Infinity
  for (const side of [1, -1]) {
    // Away from the panel, which leaves more room for the line.
    const aim = aimAt(piece, pieces.slice(index + 1), -0.12 * side)
    const x = side > 0 ? stage.w - size.w - MARGIN : MARGIN
    // A piece left of the middle is easier to follow with its panel on the left, and the other way round.
    const wrongWay = Math.min(1, Math.max(0, (stage.w / 2 - piece.x - piece.w / 2) * side) / 30) * 3500
    const last = Math.max(MARGIN, stage.h - size.h - MARGIN)
    for (let y = MARGIN; y <= last; y += 4) {
      const panel = { x, y, ...size }
      const hidden = pieces.reduce((sum, r, i) => sum + overlap(panel, r) * (i === index ? 0.8 : 1.5), 0)
      for (const line of [intoSide(aim, panel, side), intoEdge(aim, panel, side)]) {
        const [from, , end] = line ?? [aim, aim, { x: panel.x + (side > 0 ? 0 : size.w), y: panel.y + ARRIVE }]
        const cost = hidden + wrongWay + Math.hypot(end.x - from.x, end.y - from.y) * 22 + (line ? 0 : 1e6) + (inside(aim, panel) ? 1e6 : 0)
        if (cost < least) {
          least = cost
          best = { panel: { x, y }, line: line ?? [from, end, end] }
        }
      }
    }
  }
  return best!
}
