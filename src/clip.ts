import type { Point } from './zoom'

/**
 * A photo pinned somewhere on the page. size is its share of the largest size that fits, and x and y say
 * how far along the free space it is, from 0 to 1. So it stays inside on a screen of any size.
 */
export interface Clip {
  size: number
  x: number
  y: number
}
export interface Area {
  w: number
  h: number
}
export interface Box extends Area {
  left: number
  top: number
}
export const SMALLEST = 0.18

const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))

/** The largest width that fits, for a photo that is `ratio` times as wide as it is high. */
const widest = (area: Area, ratio: number) => Math.min(area.w, area.h * ratio)

export function boxOf(clip: Clip, area: Area, ratio: number): Box {
  const w = widest(area, ratio) * clip.size
  const h = w / ratio
  return { w, h, left: (area.w - w) * clip.x, top: (area.h - h) * clip.y }
}

/** Pins the photo as close to the wanted place and width as the area allows. */
export function pinAt(left: number, top: number, width: number, area: Area, ratio: number): Clip {
  const size = between(width / widest(area, ratio), SMALLEST, 1)
  const { w, h } = boxOf({ size, x: 0, y: 0 }, area, ratio)
  const along = (at: number, free: number) => (free > 0.5 ? between(at / free, 0, 1) : 0)
  return { size, x: along(left, area.w - w), y: along(top, area.h - h) }
}

/** Makes the photo bigger or smaller around its middle, and moves that middle. */
export function growBy(box: Box, by: number, area: Area, ratio: number, move: Point = { x: 0, y: 0 }): Clip {
  const { size } = pinAt(0, 0, box.w * by, area, ratio)
  const next = boxOf({ size, x: 0, y: 0 }, area, ratio)
  return pinAt(box.left + move.x + (box.w - next.w) / 2, box.top + move.y + (box.h - next.h) / 2, next.w, area, ratio)
}
