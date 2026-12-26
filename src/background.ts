import { STAGE } from './outfit'
import { readImage } from './photo'

export type Pattern = 'dots' | 'stripes' | 'checks' | 'grid' | 'waves' | 'hearts' | 'stars' | 'flowers'
/** What lies behind a fit. Without one, it has a color of the theme. */
export interface Background {
  kind: 'plain' | 'gradient' | 'pattern' | 'photo'
  /** Colors as #rrggbb: the ground, and the second one of a gradient or pattern. */
  a?: string
  b?: string
  /** The direction of a gradient, in degrees. */
  turn?: number
  pattern?: Pattern
  /** How large a pattern is. 1 is normal. */
  size?: number
  /** Where the person's own photo is stored. */
  photo?: string
  /** A link to it that can be shown right now. It is never stored. */
  photoUrl?: string
  /** Fades a photo, so that the pieces stand out. */
  soft?: boolean
}

export const PATTERNS: { id: Pattern; name: string }[] = [
  { id: 'dots', name: 'Dots' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'checks', name: 'Checks' },
  { id: 'grid', name: 'Grid' },
  { id: 'waves', name: 'Waves' },
  { id: 'hearts', name: 'Hearts' },
  { id: 'stars', name: 'Stars' },
  { id: 'flowers', name: 'Flowers' },
]
export const PLAIN = ['#fffaf5', '#ece4da', '#cfc6bd', '#f6c9d3', '#f3a6a0', '#f5c98b', '#f4e08f', '#c5d8a4', '#9fcbb8', '#a9cfe8', '#a9b5ea', '#c9b2e6', '#8a5a44', '#4b5d43', '#2f4270', '#241a20']
export const PAIRS: [string, string][] = [
  ['#ffd3b6', '#ff8fa3'], ['#fbd786', '#f7797d'], ['#fde2e4', '#cdb4db'], ['#a8edea', '#fed6e3'], ['#c2e9fb', '#a1c4fd'], ['#d4fc79', '#96e6a1'],
  ['#f6ecd9', '#d9b99b'], ['#e0c3fc', '#8ec5fc'], ['#5f4b8b', '#e69a8d'], ['#355c7d', '#c06c84'], ['#134e5e', '#71b280'], ['#232526', '#5c5f66'],
]

/** Anything else would end up inside a picture as it is. */
const color = (c: string | undefined, other: string) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c! : other)

const TILES: Record<Pattern, (b: string) => string> = {
  dots: (b) => `<circle cx="10" cy="10" r="5" fill="${b}"/><circle cx="30" cy="30" r="5" fill="${b}"/>`,
  stripes: (b) => `<path d="M0 0H20V40H0Z" fill="${b}"/>`,
  checks: (b) => `<path d="M0 0H20V40H0ZM0 0H40V20H0Z" fill="${b}" opacity=".5"/><path d="M0 0H20V20H0Z" fill="${b}"/>`,
  grid: (b) => `<path d="M0 0H40M0 0V40" stroke="${b}" stroke-width="3"/>`,
  waves: (b) => `<path d="M0 10Q10 0 20 10T40 10M0 30Q10 20 20 30T40 30" fill="none" stroke="${b}" stroke-width="4"/>`,
  hearts: (b) => `<path d="M12 21L4 13A4.6 4.6 0 0 1 12 7A4.6 4.6 0 0 1 20 13ZM32 41L24 33A4.6 4.6 0 0 1 32 27A4.6 4.6 0 0 1 40 33Z" fill="${b}" transform="translate(-1 -4)"/>`,
  stars: (b) => `<path d="M10 1L12.6 7.4 19 10 12.6 12.6 10 19 7.4 12.6 1 10 7.4 7.4Z" fill="${b}"/><path d="M30 21L32.6 27.4 39 30 32.6 32.6 30 39 27.4 32.6 21 30 27.4 27.4Z" fill="${b}"/>`,
  flowers: (b) => [[10, 10], [30, 30]].map(([x, y]) => `<g transform="translate(${x} ${y})" fill="${b}"><circle cy="-4.6" r="3.6"/><circle cy="4.6" r="3.6"/><circle cx="-4.6" r="3.6"/><circle cx="4.6" r="3.6"/><circle r="2.6" fill="#fff" opacity=".7"/></g>`).join(''),
}

/** The background as a picture, so that it looks the same on the page and in a post. */
export function backgroundSvg(bg: Background, scale = 1): string {
  const { width, height } = STAGE
  const a = color(bg.a, '#ece4da')
  const b = color(bg.b, '#cfc6bd')
  let inside = `<rect width="${width}" height="${height}" fill="${a}"/>`
  if (bg.kind === 'gradient') inside = `<linearGradient id="g" gradientTransform="rotate(${Number(bg.turn ?? 90)} .5 .5)"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect width="${width}" height="${height}" fill="url(#g)"/>`
  if (bg.kind === 'pattern') {
    const pattern = PATTERNS.find((p) => p.id === bg.pattern)?.id ?? 'dots'
    inside += `<pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="scale(${Number(bg.size ?? 1)})${pattern === 'stripes' ? ' rotate(45)' : ''}">${TILES[pattern](b)}</pattern><rect width="${width}" height="${height}" fill="url(#p)"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * scale}" height="${height * scale}">${inside}</svg>`
}

const FADE = 0.45
/** For the style of anything that a fit lies on. */
export function backgroundCss(bg: Background, size = 'cover'): string {
  if (bg.kind === 'plain') return color(bg.a, '#ece4da')
  if (bg.kind !== 'photo') return `url("data:image/svg+xml,${encodeURIComponent(backgroundSvg(bg))}") center / ${size}`
  if (!bg.photoUrl) return '#ece4da'
  const fade = `rgb(255 255 255 / ${bg.soft ? FADE : 0})`
  return `linear-gradient(${fade}, ${fade}), url("${bg.photoUrl}") center / cover`
}

/** Draws the background over a whole canvas. */
export async function paintBackground(ctx: CanvasRenderingContext2D, bg: Background, open: (path: string) => Promise<Blob>) {
  const { width, height } = ctx.canvas
  const own = bg.kind === 'photo' && bg.photo
  const img = await readImage(own ? await open(bg.photo!) : new Blob([backgroundSvg(bg, width / STAGE.width)], { type: 'image/svg+xml' }))
  const k = Math.max(width / img.naturalWidth, height / img.naturalHeight)
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k]
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h)
  if (own && bg.soft) {
    ctx.fillStyle = `rgb(255 255 255 / ${FADE})`
    ctx.fillRect(0, 0, width, height)
  }
}

export const withoutLink = ({ photoUrl: _url, ...bg }: Background): Background => bg
