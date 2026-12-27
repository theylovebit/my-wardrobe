// Finds the exact edge of a piece. The model only sees a small copy of the photo, so its edge is a few pixels off.

/** Side of the small copy that the colors are compared on. */
const SMALL = 360
/** How far from the edge to look, as a share of the picture. */
const BAND = 0.01
/** The darkest shadow that still counts as background. */
const SHADOW = 0.96

/** Average of the values around each pixel, in a square that reaches `r` pixels to every side. */
function blur(from: Float32Array, w: number, h: number, r: number): Float32Array {
  const pass = (src: Float32Array, n: number, lines: number, step: number, jump: number) => {
    const out = new Float32Array(src.length)
    for (let l = 0; l < lines; l++) {
      const at = l * jump
      let sum = 0
      for (let i = 0; i <= Math.min(r, n - 1); i++) sum += src[at + i * step]!
      for (let i = 0; i < n; i++) {
        out[at + i * step] = sum
        if (i + r + 1 < n) sum += src[at + (i + r + 1) * step]!
        if (i - r >= 0) sum -= src[at + (i - r) * step]!
      }
    }
    return out
  }
  return pass(pass(from, w, h, 1, w), h, w, w, 1)
}

/** The average color of an area around each pixel, and how much it varies. `n` is 0 where the area is out of reach. */
function colorsNear(rgb: Float32Array[], inside: Float32Array, w: number, h: number, r: number) {
  const n = blur(inside, w, h, r)
  const near = rgb.map((c) => blur(c.map((v, i) => v * inside[i]!), w, h, r))
  const squares = blur(inside.map((on, i) => on * (rgb[0]![i]! ** 2 + rgb[1]![i]! ** 2 + rgb[2]![i]! ** 2)), w, h, r)
  const spread = new Float32Array(n.length)
  for (let i = 0; i < n.length; i++) {
    if (n[i]! < 0.5) {
      n[i] = 0
      continue
    }
    for (const c of near) c[i]! /= n[i]!
    spread[i] = Math.max(0, squares[i]! / n[i]! - near[0]![i]! ** 2 - near[1]![i]! ** 2 - near[2]![i]! ** 2)
  }
  return { n, rgb: near, spread }
}

/** Removes every part that is tiny next to the largest one. */
function dropSpecks(pixels: Uint8ClampedArray, w: number, h: number) {
  const part = new Int32Array(w * h)
  const sizes = [0]
  const todo: number[] = []
  for (let start = 0; start < part.length; start++) {
    if (part[start] || pixels[start * 4 + 3]! < 40) continue
    const id = sizes.length
    sizes.push(0)
    part[start] = id
    todo.push(start)
    while (todo.length) {
      const i = todo.pop()!
      sizes[id]!++
      const x = i % w
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < part.length && !part[j] && pixels[j * 4 + 3]! >= 40) {
          part[j] = id
          todo.push(j)
        }
    }
  }
  const least = Math.max(...sizes) * 0.012
  for (let i = 0; i < part.length; i++) if (sizes[part[i]!]! < least) pixels[i * 4 + 3] = 0
}

/** A small copy of a picture. `at` gives the place in it for a pixel of the picture. */
function shrunk(pixels: Uint8ClampedArray, width: number, height: number) {
  const k = Math.min(1, SMALL / Math.max(width, height))
  const w = Math.max(1, Math.round(width * k))
  const h = Math.max(1, Math.round(height * k))
  const cols = Int32Array.from({ length: width }, (_, x) => Math.min(w - 1, Math.floor((x * w) / width)))
  const rows = Int32Array.from({ length: height }, (_, y) => Math.min(h - 1, Math.floor((y * h) / height)) * w)
  const [r, g, b, a, count] = [0, 1, 2, 3, 4].map(() => new Float32Array(w * h)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array]
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const s = rows[y]! + cols[x]!
      r[s]! += pixels[i]!
      g[s]! += pixels[i + 1]!
      b[s]! += pixels[i + 2]!
      a[s]! += pixels[i + 3]! / 255
      count[s]!++
    }
  for (const v of [r, g, b, a]) for (let s = 0; s < v.length; s++) v[s]! /= count[s]!
  return { w, h, rgb: [r, g, b], alpha: a, at: (x: number, y: number) => rows[y]! + cols[x]! }
}

/** What is surely the piece and surely the background, `reach` away from the edge. */
function sides({ w, h, alpha }: ReturnType<typeof shrunk>, reach: number) {
  const around = blur(alpha.map((v) => (v > 0.5 ? 1 : 0)), w, h, reach)
  const whole = blur(alpha.map(() => 1), w, h, reach)
  return { inside: around.map((v, s) => (v >= whole[s]! - 0.5 ? 1 : 0)), outside: around.map((v) => (v < 0.5 ? 1 : 0)) }
}

/**
 * Clears strips of a plain background that were left along the piece. It starts outside and only goes on through
 * exactly the color of the background, so it stops at the piece, and it leaves pieces alone that have that color themselves.
 */
function clearStrips(pixels: Uint8ClampedArray, width: number, height: number) {
  const small = shrunk(pixels, width, height)
  const { w, h, rgb, alpha } = small
  const reach = (share: number) => Math.max(2, Math.round(Math.max(w, h) * share))
  const { outside } = sides(small, reach(BAND))
  const back = colorsNear(rgb, outside, w, h, reach(0.05))
  // Further into the piece, to see whether it has that color all over.
  const deep = colorsNear(rgb, outside, w, h, reach(0.12))
  const isBack = (r: number, g: number, b: number, s: number, back: typeof deep) =>
    back.n[s]! > 0 && back.spread[s]! < 300 && (r - back.rgb[0]![s]!) ** 2 + (g - back.rgb[1]![s]!) ** 2 + (b - back.rgb[2]![s]!) ** 2 < 100 + back.spread[s]! * 2
  const kept = alpha.map((v) => (v > 0.5 ? 1 : 0))
  const near = blur(kept, w, h, reach(0.1))
  const alike = blur(kept.map((on, s) => (on && isBack(rgb[0]![s]!, rgb[1]![s]!, rgb[2]![s]!, s, deep) ? 1 : 0)), w, h, reach(0.1))

  const seen = new Uint8Array(width * height)
  const todo: number[] = []
  const look = (x: number, y: number) => {
    const n = y * width + x
    if (x < 0 || y < 0 || x >= width || y >= height || seen[n]) return
    seen[n] = 1
    const s = small.at(x, y)
    if (pixels[n * 4 + 3]! > 127 && alike[s]! < near[s]! * 0.4 && isBack(pixels[n * 4]!, pixels[n * 4 + 1]!, pixels[n * 4 + 2]!, s, back)) todo.push(n)
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3]! < 128 && ((x && pixels[(y * width + x) * 4 - 1]! > 127) || (x < width - 1 && pixels[(y * width + x) * 4 + 7]! > 127) || (y && pixels[((y - 1) * width + x) * 4 + 3]! > 127) || (y < height - 1 && pixels[((y + 1) * width + x) * 4 + 3]! > 127)))
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) look(x + a, y + b)
  // Cleared only now, so that a pixel is never taken for the outside before its turn.
  for (let k = 0; k < todo.length; k++) {
    const n = todo[k]!
    const x = n % width
    const y = (n - x) / width
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) look(x + a, y + b)
  }
  for (const n of todo) pixels[n * 4 + 3] = 0
}

/** Makes the edge exact: compares each pixel around it with the background just outside and the piece just inside. */
function sharpen(pixels: Uint8ClampedArray, width: number, height: number) {
  const small = shrunk(pixels, width, height)
  const { w, h, rgb } = small
  const reach = Math.max(2, Math.round(Math.max(w, h) * BAND))
  const { inside, outside } = sides(small, reach)
  const piece = colorsNear(rgb, inside, w, h, reach * 3)
  const back = colorsNear(rgb, outside, w, h, reach * 3)
  /** How far a color is from the background here. A light shadow on the background counts as background. */
  const fromBack = (r: number, g: number, b: number, s: number) => {
    const [x, y, z] = [back.rgb[0]![s]!, back.rgb[1]![s]!, back.rgb[2]![s]!]
    const light = Math.min(1, Math.max(SHADOW, (r * x + g * y + b * z) / (x * x + y * y + z * z + 1)))
    return (r - light * x) ** 2 + (g - light * y) ** 2 + (b - light * z) ** 2
  }
  // How much of the piece near here has the color of the background, like the white stripes of a shirt on a white wall.
  const alike = blur(inside.map((on, s) => (on && back.n[s] && fromBack(rgb[0]![s]!, rgb[1]![s]!, rgb[2]![s]!, s) < 500 + back.spread[s]! * 2 ? 1 : 0)), w, h, reach * 3)

  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const s = small.at(x, y)
      const was = pixels[i + 3]! / 255
      if (inside[s] || !was || !piece.n[s] || !back.n[s]) continue
      const trust = Math.min(1, Math.max(0, 1.3 - (alike[s]! / piece.n[s]!) * 5))
      if (!trust) continue
      const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]
      const [pr, pg, pb] = [piece.rgb[0]![s]!, piece.rgb[1]![s]!, piece.rgb[2]![s]!]
      const noise = 40 + 0.03 * fromBack(pr, pg, pb, s)
      const far = Math.sqrt(fromBack(r, g, b, s) / (back.spread[s]! + noise))
      const near = Math.sqrt(((r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2) / (piece.spread[s]! + noise))
      // 0 is the background, 1 is the piece, and a blend of both lies between.
      const mix = far / (far + near + 1e-6)
      const share = Math.min(1, Math.max(0, (mix + (was - 0.7) * 0.3 - 0.22) / 0.35))
      const now = Math.min(1, was * 1.5) * share
      pixels[i + 3] = (was + (now - was) * trust) * 255
      // The background's share of the color goes too.
      const pure = Math.max(0.4, Math.min(1, mix + 0.15))
      for (let c = 0; c < 3; c++) pixels[i + c] = pixels[i + c]! + (pixels[i + c]! - back.rgb[c]![s]!) * (1 / pure - 1) * trust
    }
}

/** How long a line needs to be as a part of the picture, and how wide it can be. */
const HAIR = { long: 0.04, wide: 0.004 }

/**
 * Removes dead straight lines, thin as a hair, that stick out of a piece, such as the edge of another picture next to it.
 * Straps and strings bend, or end at the piece again. Tells whether there were any.
 */
function dropHairs(pixels: Uint8ClampedArray, width: number, height: number): boolean {
  const wide = Math.max(3, Math.round(Math.max(width, height) * HAIR.wide))
  let found = false
  const look = (across: number, along: number, stepAcross: number, stepAlong: number) => {
    interface Line { from: number; last: number; low: number; high: number }
    const alphaAt = (x: number, y: number) => (x * stepAcross + y * stepAlong) * 4 + 3
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < across && y < along && pixels[alphaAt(x, y)]! >= 24
    const anyNear = (l: Line, y: number) => {
      for (let x = l.low - wide; x <= l.high + wide; x++) if (on(x, y)) return true
      return false
    }
    const end = (l: Line) => {
      if (l.last - l.from + 1 < Math.max(8, along * HAIR.long) || l.high - l.low + 1 > wide + 2) return
      if (anyNear(l, l.from - 2) && anyNear(l, l.last + 2)) return
      found = true
      for (let y = l.from; y <= l.last; y++) for (let x = Math.max(0, l.low - 1); x <= Math.min(across - 1, l.high + 1); x++) pixels[alphaAt(x, y)] = 0
    }
    let open: Line[] = []
    for (let y = 0; y < along; y++) {
      const next: Line[] = []
      for (let x = 0; x < across; x++) {
        if (!on(x, y)) continue
        const from = x
        while (on(x + 1, y)) x++
        if (x - from + 1 > wide) continue
        const at = open.findIndex((l) => from <= l.high + 1 && x >= l.low - 1)
        const l = at < 0 ? { from: y, low: from, high: x } : open.splice(at, 1)[0]!
        next.push({ from: l.from, last: y, low: Math.min(l.low, from), high: Math.max(l.high, x) })
      }
      open.forEach(end)
      open = next
    }
    open.forEach(end)
  }
  look(width, height, 1, width)
  look(height, width, width, 1)
  return found
}

/**
 * Moves the edge of a cut out picture to where the colors change, and clears bits that were left over.
 * Where the piece and the background look alike, such as a white shirt on a white wall, the edge stays where the model put it.
 * Tells whether there were thin lines, which are too small to notice by how much was cleared.
 */
export function cleanEdges(pixels: Uint8ClampedArray, width: number, height: number): boolean {
  clearStrips(pixels, width, height)
  sharpen(pixels, width, height)
  const lines = dropHairs(pixels, width, height)
  dropSpecks(pixels, width, height)
  return lines
}
