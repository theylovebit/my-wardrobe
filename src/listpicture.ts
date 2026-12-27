import { canvasOf, toBlob } from './photo'
import { imageOf } from './post'
import { type Region } from './sizes'
import { money, type Wanted } from './tobuy'
import { type ClothingType, findType } from './wardrobe'

const WIDTH = 1080
const EDGE = 60
const GAP = 30
/** More would make the picture too long for a chat. */
export const MOST_SHOWN = 24

export interface Paint {
  ground: string
  tiles: string[]
  ink: string
  soft: string
}

/** Cuts a text that is too long for its place. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text
  let short = text
  while (short && ctx.measureText(`${short}…`).width > width) short = short.slice(0, -1)
  return `${short.trimEnd()}…`
}

/** Draws the to-buy list as one picture. Notes, links and the budget never go along, and prices only when asked. */
export async function pictureOfList(list: Wanted[], types: ClothingType[], open: (path: string) => Promise<Blob>, paint: Paint, region?: Region): Promise<Blob> {
  const shown = list.slice(0, MOST_SHOWN)
  const columns = Math.min(3, Math.max(2, shown.length))
  const side = (WIDTH - 2 * EDGE - (columns - 1) * GAP) / columns
  const row = side + 122
  const more = list.length - shown.length
  const { canvas, ctx } = canvasOf(WIDTH, 190 + Math.ceil(shown.length / columns) * row + (more ? 60 : 0) + 20)
  const write = (text: string, x: number, y: number, font: string, color: string, width: number) => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.fillText(fit(ctx, text, width), x, y)
  }
  ctx.fillStyle = paint.ground
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  write('My to-buy list', EDGE, 122, "600 64px 'Outfit Variable', sans-serif", paint.ink, WIDTH - 2 * EDGE)
  for (const [n, i] of shown.entries()) {
    const x = EDGE + (n % columns) * (side + GAP)
    const y = 180 + Math.floor(n / columns) * row
    ctx.fillStyle = paint.tiles[n % paint.tiles.length]!
    ctx.beginPath()
    ctx.roundRect(x, y, side, side, 36)
    ctx.fill()
    const type = findType(types, i.kind)
    const img = await imageOf(i, type, open)
    const room = side - 44
    const k = Math.min(room / img.naturalWidth, room / img.naturalHeight)
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k]
    ctx.drawImage(img, x + (side - w) / 2, y + (side - h) / 2, w, h)
    const { amount, price } = i.to_buy
    const facts = [amount > 1 && `${amount} pieces`, i.details.Brand, i.details.Size, region && price !== undefined && money(price, region)].filter(Boolean).join(', ')
    write(i.name, x + 4, y + side + 42, "600 30px 'Figtree Variable', sans-serif", paint.ink, side - 8)
    write(facts || type.name, x + 4, y + side + 80, "400 26px 'Figtree Variable', sans-serif", paint.soft, side - 8)
  }
  if (more) write(`and ${more} more`, EDGE, canvas.height - 40, "400 30px 'Figtree Variable', sans-serif", paint.soft, WIDTH)
  return toBlob(canvas, 'image/png')
}
