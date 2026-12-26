import { findClothes } from './cutout'

const MAX_SOURCE = 1400
const MAX_WEBP = 900
// Safari cannot write WebP and falls back to PNG, which is much larger, so PNGs are kept smaller.
const MAX_PNG = 640

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! }
}

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Could not save the picture'))), type, quality))

async function readImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    // The decoded image stays usable after its link is gone.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

/** Smallest box around everything that is not see-through, or null if the picture is empty. */
export function visibleBox(pixels: Uint8ClampedArray, width: number, height: number) {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3]! > 12) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 }
}

/** A photo of the clothes as taken, made small enough to store. */
export async function shrink(file: Blob): Promise<Blob> {
  const img = await readImage(file)
  const k = Math.min(1, MAX_SOURCE / Math.max(img.naturalWidth, img.naturalHeight))
  const { canvas, ctx } = canvasOf(img.naturalWidth * k, img.naturalHeight * k)
  // JPEG has no transparency, so a see-through picture gets a white ground instead of a black one.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/jpeg', 0.85)
}

/** Shop pictures are sometimes cut out already. */
async function isCutOut(file: Blob): Promise<boolean> {
  if (!/png|webp/.test(file.type)) return false
  const img = await readImage(file)
  const { canvas, ctx } = canvasOf(64, 64)
  ctx.drawImage(img, 0, 0, 64, 64)
  const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  let clear = 0
  for (let i = 3; i < px.length; i += 4) if (px[i]! < 12) clear++
  return clear > 64 * 64 * 0.05
}

async function toCanvas(file: Blob) {
  const img = await readImage(file)
  const k = Math.min(1, MAX_SOURCE / Math.max(img.naturalWidth, img.naturalHeight))
  const { canvas, ctx } = canvasOf(img.naturalWidth * k, img.naturalHeight * k)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

async function trim(full: HTMLCanvasElement): Promise<Blob> {
  const { width, height } = full
  const box = visibleBox(full.getContext('2d')!.getImageData(0, 0, width, height).data, width, height)
  if (!box) throw new Error('No clothes were found in the picture')
  const draw = (max: number) => {
    const k = Math.min(1, max / Math.max(box.width, box.height))
    const out = canvasOf(box.width * k, box.height * k)
    out.ctx.drawImage(full, box.left, box.top, box.width, box.height, 0, 0, out.canvas.width, out.canvas.height)
    return out.canvas
  }
  const webp = await toBlob(draw(MAX_WEBP), 'image/webp', 0.85)
  return webp.type === 'image/webp' ? webp : toBlob(draw(MAX_PNG), 'image/png')
}

const SIDE = 320

/** Removes what the model finds unlikely, and keeps soft edges only where it is in doubt. */
export const certainty = (v: number) => Math.min(255, Math.max(0, ((v - 50) / 90) * 255))

async function removeBackground(photo: Blob, onProgress: (share: number) => void): Promise<HTMLCanvasElement> {
  const img = await readImage(photo)
  const small = canvasOf(SIDE, SIDE)
  small.ctx.drawImage(img, 0, 0, SIDE, SIDE)
  const pixels = small.ctx.getImageData(0, 0, SIDE, SIDE)
  const mask = await findClothes(pixels.data, onProgress)

  for (let i = 0; i < mask.length; i++) pixels.data[i * 4 + 3] = mask[i]!
  small.ctx.putImageData(pixels, 0, 0)
  const full = canvasOf(img.naturalWidth, img.naturalHeight)
  const { width, height } = full.canvas
  full.ctx.imageSmoothingQuality = 'high'
  full.ctx.drawImage(small.canvas, 0, 0, width, height)
  const soft = full.ctx.getImageData(0, 0, width, height).data
  full.ctx.clearRect(0, 0, width, height)
  full.ctx.drawImage(img, 0, 0)
  const out = full.ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < soft.length; i += 4) out.data[i] = certainty(soft[i]!)
  full.ctx.putImageData(out, 0, 0)
  return full.canvas
}

/** Cuts the background away. It all happens on this device, and the photo is not sent anywhere. `small` is the photo after `shrink`. */
export async function cutOut(file: Blob, small: Blob, onProgress: (share: number) => void): Promise<Blob> {
  if (await isCutOut(file)) return trim(await toCanvas(file))
  return trim(await removeBackground(small, onProgress))
}
