import type { Arranged } from './arrange'
import { drawing } from './drawings'
import { layOut, type Outfit, STAGE } from './outfit'
import { paintBackground } from './background'
import { canvasOf, readImage, savePicture, toBlob } from './photo'
import { shownPart } from './scan'
import type { ClothingType, Item } from './wardrobe'

/** The little that others get to know about a piece. */
export interface PieceFacts {
  type: string
  color?: string
  brand?: string
  /** Whether the person doesn't have it yet. */
  future?: true
}
/** A piece on the picture of a post. */
export interface PostPiece extends Omit<Arranged, 'id'>, PieceFacts {}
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
  /** Since when it stays at the top of the profile. */
  pinned_at?: string | null
}
export interface Second {
  photo: string
  photoUrl?: string
  /** What the two fits are called. */
  names: [string, string]
  /** What is in the other fit. Older questions don't have this. */
  pieces?: PieceFacts[]
}

export const factsOf = ({ type, color, brand, future }: PieceFacts): PieceFacts => ({ type, ...(color && { color }), ...(brand && { brand }), ...(future && { future }) })
/** The database keeps this small, so a fit with very many pieces goes without them. */
export const roomFor = (pieces: PieceFacts[]) => (JSON.stringify(pieces).length <= 1200 ? pieces : [])

export const newestFirst = (posts: Post[]) => [...posts].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
/** How a profile shows them. */
export const pinnedFirst = <T extends Post>(posts: T[]) => [...posts.filter((p) => p.pinned_at), ...posts.filter((p) => !p.pinned_at)]
/** How many posts can stay at the top. The database checks this too. */
export const PINS = 3
/** The post of a fit. Some fits have older ones too, from when each press on Post made a new one. */
export const postOf = (posts: Post[], outfitId: string) => newestFirst(posts).find((p) => p.outfit_id === outfitId)

/** The fits that have a post. */
export const postedFits = (posts: Post[]) => new Set(posts.flatMap((p) => p.outfit_id ?? []))

/** Whether others would see a difference between two versions of a piece. */
export const looksOther = (a: Item | undefined, b: Item) => !a || a.photo !== b.photo || a.kind !== b.kind || a.details.Color !== b.details.Color || a.details.Brand !== b.details.Brand || a.owned !== b.owned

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

type Laid = Pick<Arranged, 'x' | 'y' | 'w' | 'h' | 'turn'>
/** How far a piece may pass the edge before that shows. */
const SLACK = 2
const MARGIN = 12

/** The space that pieces take up together, also when they are turned. */
function spaceOf(pieces: Laid[]) {
  const boxes = pieces.map((p) => {
    const a = (p.turn * Math.PI) / 180
    const w = Math.abs(p.w * Math.cos(a)) + Math.abs(p.h * Math.sin(a))
    const h = Math.abs(p.w * Math.sin(a)) + Math.abs(p.h * Math.cos(a))
    return { x: p.x + p.w / 2 - w / 2, y: p.y + p.h / 2 - h / 2, w, h }
  })
  return {
    left: Math.min(...boxes.map((b) => b.x)),
    top: Math.min(...boxes.map((b) => b.y)),
    right: Math.max(...boxes.map((b) => b.x + b.w)),
    bottom: Math.max(...boxes.map((b) => b.y + b.h)),
  }
}
/** Whether an edge of the picture cuts through a piece. */
export function isCut(pieces: Laid[]): boolean {
  if (!pieces.length) return false
  const s = spaceOf(pieces)
  return s.left < -SLACK || s.top < -SLACK || s.right > STAGE.width + SLACK || s.bottom > STAGE.height + SLACK
}
/** Pieces can be arranged past the edge. This makes the whole fit a little smaller and moves it, so that every piece is complete. */
export function framed<T extends Laid>(pieces: T[]): T[] {
  if (!isCut(pieces)) return pieces
  const s = spaceOf(pieces)
  const k = Math.min(1, (STAGE.width - 2 * MARGIN) / (s.right - s.left), (STAGE.height - 2 * MARGIN) / (s.bottom - s.top))
  const move = (low: number, high: number, stage: number) => Math.min(stage - MARGIN - k * high, Math.max(MARGIN - k * low, (stage * (1 - k)) / 2))
  const dx = move(s.left, s.right, STAGE.width)
  const dy = move(s.top, s.bottom, STAGE.height)
  return pieces.map((p) => ({ ...p, x: k * p.x + dx, y: k * p.y + dy, w: k * p.w, h: k * p.h }))
}

const SCALE = 2.2
const tidy = (n: number) => Math.round(n * 10) / 10

/** The photo of a piece, or its drawing, to paint with. */
export async function imageOf(item: Item, type: ClothingType, open: (path: string) => Promise<Blob>): Promise<HTMLImageElement> {
  // A drawing needs a name for its kind of file and a size of its own to become a picture.
  return readImage(item.photo ? await open(item.photo) : new Blob([drawing(type.id, type.slot, item.details.Color).replace(/viewBox="(\S+) (\S+) (\S+) (\S+)"/, '$& xmlns="http://www.w3.org/2000/svg" width="$3" height="$4"')], { type: 'image/svg+xml' }))
}

/** How many pieces of a posted fit the person doesn't have yet. */
export const notOwned = (post: { pieces?: PieceFacts[] }) => post.pieces?.filter((p) => p.future).length ?? 0

/** Draws a fit as one picture, and notes where each piece is on it. Nothing of a piece goes along but its type, color and brand. */
export async function pictureOfFit(fit: Outfit, items: Item[], types: ClothingType[], open: (path: string) => Promise<Blob>): Promise<{ picture: Blob; pieces: PostPiece[]; /** Where the pieces were before the fit was made to fit the picture. */ laid: PostPiece[] }> {
  const { canvas, ctx } = canvasOf(STAGE.width * SCALE, STAGE.height * SCALE)
  ctx.scale(SCALE, SCALE)
  ctx.imageSmoothingQuality = 'high'
  if (fit.background) {
    ctx.save()
    ctx.resetTransform()
    await paintBackground(ctx, fit.background, open)
    ctx.restore()
  }
  const laid: PostPiece[] = []
  const pictures: HTMLImageElement[] = []
  for (const p of layOut(fit.pieces, items, types, { layout: fit.layout })) {
    const { Color, Brand } = p.item.details
    const img = await imageOf(p.item, p.type, open)
    const turn = p.turn ?? 0
    const at = turned(p, shownPart(p, img.naturalWidth / img.naturalHeight, p.align), turn)
    pictures.push(img)
    laid.push({ type: p.type.name, ...(Color && { color: Color }), ...(Brand && { brand: Brand }), ...(!p.item.owned && { future: true as const }), x: tidy(at.x), y: tidy(at.y), w: tidy(at.w), h: tidy(at.h), turn })
  }
  const pieces = framed(laid).map((p) => ({ ...p, x: tidy(p.x), y: tidy(p.y), w: tidy(p.w), h: tidy(p.h) }))
  pieces.forEach((at, i) => {
    ctx.save()
    ctx.translate(at.x + at.w / 2, at.y + at.h / 2)
    ctx.rotate((at.turn * Math.PI) / 180)
    ctx.drawImage(pictures[i]!, -at.w / 2, -at.h / 2, at.w, at.h)
    ctx.restore()
  })
  return { picture: fit.background ? await toBlob(canvas, 'image/jpeg', 0.9) : await savePicture(canvas), pieces, laid }
}
