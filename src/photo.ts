import { findClothes } from './cutout'

/** A part of a picture. The numbers run from 0 to 1 across it. */
export interface Frame {
  x: number
  y: number
  w: number
  h: number
}
export const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }
/** A cut out picture, and where it lies in the photo it was made from. */
export interface Cut {
  picture: Blob
  box: Frame
}

const MAX_SOURCE = 1400
const MAX_WEBP = 900
// Safari cannot write WebP and falls back to PNG, which is much larger, so PNGs are kept smaller.
const MAX_PNG = 640

export function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true })! }
}

const toBlob = (c: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Could not save the picture'))), type, quality))

export async function readImage(file: Blob): Promise<HTMLImageElement> {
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

/** The middle of a picture, for a profile. */
export async function squarePhoto(file: Blob): Promise<Blob> {
  const img = await readImage(file)
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const { canvas, ctx } = canvasOf(Math.min(512, side), Math.min(512, side))
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/jpeg', 0.88)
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

/** Saves a see-through picture. Safari gets a smaller PNG. */
export async function savePicture(full: HTMLCanvasElement): Promise<Blob> {
  const webp = await toBlob(full, 'image/webp', 0.86)
  if (webp.type === 'image/webp') return webp
  const k = Math.min(1, (MAX_PNG * 1.5) / Math.max(full.width, full.height))
  const { canvas, ctx } = canvasOf(full.width * k, full.height * k)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(full, 0, 0, canvas.width, canvas.height)
  return toBlob(canvas, 'image/png')
}

/** Cuts away the empty space around the clothes, and makes the picture small enough to store. */
export async function trim(full: HTMLCanvasElement): Promise<Cut> {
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
  return {
    picture: webp.type === 'image/webp' ? webp : await toBlob(draw(MAX_PNG), 'image/png'),
    box: { x: box.left / width, y: box.top / height, w: box.width / width, h: box.height / height },
  }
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
export async function cutOut(file: Blob, small: Blob, onProgress: (share: number) => void): Promise<Cut> {
  if (await isCutOut(file)) return trim(await toCanvas(file))
  return trim(await removeBackground(small, onProgress))
}

/** Turns a photo and the picture that was cut out of it, clockwise and in degrees. */
export async function turn(base: Blob, cut: Cut, degrees: number): Promise<{ base: Blob; cut: Cut }> {
  const [photo, picture] = await Promise.all([readImage(base), readImage(cut.picture)])
  const { naturalWidth: w, naturalHeight: h } = photo
  const angle = (degrees * Math.PI) / 180
  const [sin, cos] = [Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))]
  const wide = w * cos + h * sin
  const tall = w * sin + h * cos
  const k = Math.min(1, MAX_SOURCE / Math.max(wide, tall))
  const sheet = () => canvasOf(wide * k, tall * k)
  const aim = ({ canvas, ctx }: ReturnType<typeof canvasOf>) => {
    ctx.imageSmoothingQuality = 'high'
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(angle)
    ctx.scale(k, k)
    ctx.translate(-w / 2, -h / 2)
  }
  const whole = sheet()
  const isPhoto = base.type === 'image/jpeg'
  if (isPhoto) {
    whole.ctx.fillStyle = '#fff'
    whole.ctx.fillRect(0, 0, whole.canvas.width, whole.canvas.height)
  }
  aim(whole)
  whole.ctx.drawImage(photo, 0, 0)
  const layer = sheet()
  aim(layer)
  const { box } = cut
  layer.ctx.drawImage(picture, box.x * w, box.y * h, box.w * w, box.h * h)
  return { base: await toBlob(whole.canvas, isPhoto ? 'image/jpeg' : 'image/png', 0.9), cut: await trim(layer.canvas) }
}

/** Marks the patch of similar color around a point. */
export function patchAt(pixels: Uint8ClampedArray, width: number, height: number, x: number, y: number): Uint8Array {
  const patch = new Uint8Array(width * height)
  const start = y * width + x
  if (pixels[start * 4 + 3]! < 13) return patch
  const [r, g, b] = [pixels[start * 4]!, pixels[start * 4 + 1]!, pixels[start * 4 + 2]!]
  const near = (i: number, reach: number) => pixels[i * 4 + 3]! > 12 && Math.hypot(pixels[i * 4]! - r, pixels[i * 4 + 1]! - g, pixels[i * 4 + 2]! - b) < reach
  const spread = (from: number[], reach: number, steps: number) => {
    let edge = from
    for (let n = 0; edge.length && n < steps; n++) {
      const next: number[] = []
      for (const i of edge)
        for (const j of [i % width ? i - 1 : -1, (i + 1) % width ? i + 1 : -1, i - width, i + width])
          if (j >= 0 && j < patch.length && !patch[j] && near(j, reach)) {
            patch[j] = 1
            next.push(j)
          }
      edge = next
    }
  }
  patch[start] = 1
  spread([start], 42, Infinity)
  // The rim is a blend of the patch and the clothes, so it goes too.
  spread([...patch.keys()].filter((i) => patch[i]), 150, 2)
  return patch
}

/** Erases the patch at a point, given from 0 to 1 across the picture. Gives null where there is nothing to erase. */
export async function eraseAt({ picture, box }: Cut, x: number, y: number): Promise<Cut | null> {
  const canvas = await toCanvas(picture)
  const { width, height } = canvas
  const ctx = canvas.getContext('2d')!
  const image = ctx.getImageData(0, 0, width, height)
  const at = (share: number, size: number) => Math.min(size - 1, Math.max(0, Math.floor(share * size)))
  const patch = patchAt(image.data, width, height, at(x, width), at(y, height))
  if (!patch.includes(1)) return null
  patch.forEach((on, i) => on && (image.data[i * 4 + 3] = 0))
  ctx.putImageData(image, 0, 0)
  const next = await trim(canvas)
  return { ...next, box: { x: box.x + next.box.x * box.w, y: box.y + next.box.y * box.h, w: next.box.w * box.w, h: next.box.h * box.h } }
}
