import type { Arranged } from './arrange'
import { drawing } from './drawings'
import { layOut, type Outfit, STAGE } from './outfit'
import { paintBackground } from './background'
import { canvasOf, readImage, savePicture, toBlob } from './photo'
import { shownPart } from './scan'
import type { ClothingType, Item } from './wardrobe'

/** A piece on the picture of a post, with the little that others get to know about it. */
export interface PostPiece extends Omit<Arranged, 'id'> {
  type: string
  color?: string
  brand?: string
}
/** A fit that others can see. There is one for each fit, and its picture is made again when the fit changes. */
export interface Post {
  id: string
  name: string
  caption: string
  photo: string
  /** A link to the picture, made when loading. */
  photoUrl?: string
  pieces: PostPiece[]
  created_at: string
  /** The fit it was made from. Only its owner gets to know this, and it is empty once the fit is deleted. */
  outfit_id?: string
  /** Only for a question: the other fit to choose from. `photo` is then the first one. */
  second?: Second | null
}
export interface Second {
  photo: string
  photoUrl?: string
  /** What the two fits are called. */
  names: [string, string]
}

export const newestFirst = (posts: Post[]) => [...posts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
/** The post of a fit. Some fits have older ones too, from when each press on Post made a new one. */
export const postOf = (posts: Post[], outfitId: string) => newestFirst(posts).find((p) => p.outfit_id === outfitId)

/** The fits that have a post. */
export const postedFits = (posts: Post[]) => new Set(posts.flatMap((p) => p.outfit_id ?? []))

/** Whether others would see a difference between two versions of a piece. */
export const looksOther = (a: Item | undefined, b: Item) => !a || a.photo !== b.photo || a.kind !== b.kind || a.details.Color !== b.details.Color || a.details.Brand !== b.details.Brand

/** Whether the picture has its own background. Only these are JPEGs, because the others are see-through. */
export const hasBackground = (post: Pick<Post, 'photo'>) => post.photo.endsWith('.jpg')

export const USERNAME = /^[a-z0-9_.]{3,20}$/
/** What someone typed, as the username it would become. */
export const toUsername = (text: string) => text.trim().replace(/^@/, '').toLowerCase()

/** Where a picture ends up when its box is turned around the middle of the box. */
export function turned(box: { x: number; y: number; w: number; h: number }, part: typeof box, degrees: number): typeof box {
  const a = (degrees * Math.PI) / 180
  const c = { x: box.x + box.w / 2, y: box.y + box.h / 2 }
  const d = { x: part.x + part.w / 2 - c.x, y: part.y + part.h / 2 - c.y }
  return { x: c.x + d.x * Math.cos(a) - d.y * Math.sin(a) - part.w / 2, y: c.y + d.x * Math.sin(a) + d.y * Math.cos(a) - part.h / 2, w: part.w, h: part.h }
}

const SCALE = 2.2
const tidy = (n: number) => Math.round(n * 10) / 10

/** Draws a fit as one picture, and notes where each piece is on it. Nothing of a piece goes along but its type, color and brand. */
export async function pictureOfFit(fit: Outfit, items: Item[], types: ClothingType[], open: (path: string) => Promise<Blob>): Promise<{ picture: Blob; pieces: PostPiece[] }> {
  const { canvas, ctx } = canvasOf(STAGE.width * SCALE, STAGE.height * SCALE)
  ctx.scale(SCALE, SCALE)
  ctx.imageSmoothingQuality = 'high'
  if (fit.background) {
    ctx.save()
    ctx.resetTransform()
    await paintBackground(ctx, fit.background, open)
    ctx.restore()
  }
  const pieces: PostPiece[] = []
  for (const p of layOut(fit.pieces, items, types, { layout: fit.layout })) {
    const { Color, Brand } = p.item.details
    // A drawing needs a name for its kind of file and a size of its own to become a picture.
    const picture = p.item.photo ? await open(p.item.photo) : new Blob([drawing(p.type.id, p.type.slot, Color).replace(/viewBox="(\S+) (\S+) (\S+) (\S+)"/, '$& xmlns="http://www.w3.org/2000/svg" width="$3" height="$4"')], { type: 'image/svg+xml' })
    const img = await readImage(picture)
    const turn = p.turn ?? 0
    const at = turned(p, shownPart(p, img.naturalWidth / img.naturalHeight, p.align), turn)
    ctx.save()
    ctx.translate(at.x + at.w / 2, at.y + at.h / 2)
    ctx.rotate((turn * Math.PI) / 180)
    ctx.drawImage(img, -at.w / 2, -at.h / 2, at.w, at.h)
    ctx.restore()
    pieces.push({ type: p.type.name, ...(Color && { color: Color }), ...(Brand && { brand: Brand }), x: tidy(at.x), y: tidy(at.y), w: tidy(at.w), h: tidy(at.h), turn })
  }
  return { picture: fit.background ? await toBlob(canvas, 'image/jpeg', 0.9) : await savePicture(canvas), pieces }
}
