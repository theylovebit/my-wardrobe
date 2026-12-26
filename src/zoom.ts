/** How a picture is moved and enlarged. x and y are in pixels from the middle of its window. */
export interface View {
  k: number
  x: number
  y: number
}
export interface Point {
  x: number
  y: number
}
export const FIT: View = { k: 1, x: 0, y: 0 }
export const MOST_ZOOM = 8

/** Enlarges to k, so that what was at one point ends up at another. The picture never leaves its window. */
export function zoomTo(v: View, k: number, from: Point, to: Point, size: { w: number; h: number }): View {
  const next = Math.min(MOST_ZOOM, Math.max(1, k))
  const keep = (at: number, reach: number) => Math.min(reach, Math.max(-reach, at)) || 0
  return {
    k: next,
    x: keep(to.x - ((from.x - v.x) * next) / v.k, ((next - 1) * size.w) / 2),
    y: keep(to.y - ((from.y - v.y) * next) / v.k, ((next - 1) * size.h) / 2),
  }
}
