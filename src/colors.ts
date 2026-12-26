/** Names for the main colors of a picture, the same ones that the Color detail offers. */
type Hue = 'Red' | 'Orange' | 'Yellow' | 'Green' | 'Blue' | 'Purple' | 'Pink'
export type ColorName = 'Black' | 'White' | 'Grey' | 'Beige' | 'Brown' | 'Navy' | 'Olive' | Hue

/** Shades that one piece shows because of light and folds, so they don't count as two colors. */
const NEAR: [ColorName, ColorName][] = [
  ['Black', 'Grey'], ['White', 'Grey'], ['White', 'Beige'], ['Grey', 'Beige'], ['Black', 'Navy'], ['Navy', 'Blue'], ['Black', 'Brown'], ['Brown', 'Beige'], ['Brown', 'Orange'],
  ['Brown', 'Red'], ['Red', 'Orange'], ['Red', 'Pink'], ['Olive', 'Green'], ['Olive', 'Brown'], ['Olive', 'Yellow'], ['Yellow', 'Orange'], ['Black', 'Olive'], ['Grey', 'Olive'], ['Purple', 'Pink'], ['Purple', 'Red'], ['Green', 'Grey'], ['Black', 'Green'], ['Grey', 'Blue'],
]
const near = (a: ColorName, b: ColorName) => NEAR.some((p) => p.includes(a) && p.includes(b))

const linear = (v: number) => (v <= 10.31 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)

/** Red, green and blue run from 0 to 255. Compares lightness, strength and hue as the eye sees them (OKLCH). */
export function colorOf(red: number, green: number, blue: number): ColorName {
  const [r, g, b] = [linear(red), linear(green), linear(blue)]
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b)
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b)
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b)
  const light = 0.2105 * l + 0.7936 * m - 0.0041 * s
  const x = 1.978 * l - 2.4286 * m + 0.4506 * s
  const y = 0.0259 * l + 0.7828 * m - 0.8087 * s
  const strength = Math.hypot(x, y)
  const hue = (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360

  // Daylight is a little blue, so a weak blue is still grey, while a weak green is seen as green.
  if (strength < (hue > 100 && hue < 190 ? 0.018 : 0.03) || (light < 0.3 && strength < 0.05)) return light < 0.38 ? 'Black' : light > 0.82 ? 'White' : 'Grey'
  const warm = hue > 45 && hue < 110
  if (warm && light > 0.68 && strength < 0.09) return light > 0.93 ? 'White' : 'Beige'
  if (hue < 15 || hue >= 345) return light > 0.66 ? 'Pink' : 'Red'
  if (hue < 38) return light > 0.74 ? 'Pink' : strength < 0.09 ? 'Brown' : 'Red'
  if (hue < 78) return light < (strength > 0.12 ? 0.5 : 0.6) ? 'Brown' : 'Orange'
  if (hue < 112) return light < 0.5 ? (hue < 92 ? 'Brown' : 'Olive') : light < 0.66 && strength < 0.11 ? 'Olive' : 'Yellow'
  if (hue < 130 && light < 0.62) return 'Olive'
  if (hue < 190) return 'Green'
  if (hue < 285) return light < 0.4 ? 'Navy' : 'Blue'
  return hue < 325 ? 'Purple' : light > 0.6 ? 'Pink' : 'Purple'
}

/**
 * The one or two main colors of a cut out piece, from its RGBA pixels. Empty if it has many colors, or if
 * nothing is see-through, because then the background would count too.
 */
export function mainColors(pixels: ArrayLike<number>): ColorName[] {
  const counts = new Map<ColorName, number>()
  let solid = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 200) continue
    solid++
    const name = colorOf(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  if (!solid || solid > (pixels.length / 4) * 0.98) return []
  const [first, ...rest] = [...counts].sort((a, b) => b[1] - a[1])
  const second = rest.find(([name]) => !near(name, first![0]))
  const share = (c?: [ColorName, number]) => (c ? c[1] / solid : 0)
  const whole = share(first) + rest.filter(([name]) => near(name, first![0])).reduce((n, c) => n + share(c), 0)
  if (share(first) >= 0.3 && share(second) > 0.25) return [first![0], second![0]]
  return share(first) < 0.36 || whole < 0.45 ? [] : [first![0]]
}
