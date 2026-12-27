import type { Contents } from './data/store'
import { findType, photosOf, type ClothingType } from './wardrobe'
import type { ZipEntry } from './zip'

const ENDINGS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg' }
const escaped = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** A name that works as a file name everywhere, and that nothing in this folder has yet. */
export function fileName(name: string, taken: Set<string>): string {
  const plain = name.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Untitled'
  let free = plain
  for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${plain} ${n}`
  taken.add(free.toLowerCase())
  return free
}

interface Tools {
  open: (path: string) => Promise<Blob>
  /** The person's own picture along the top of the profile, which is kept apart from the others. */
  openCover?: () => Promise<Blob>
  /** Draws a fit as one picture. */
  draw: (fit: Contents['outfits'][number]) => Promise<Blob>
  onStep: (done: number, all: number) => void
}

/**
 * Everything a person has saved, as files: a page to look through, the pictures, and wardrobe.json with every detail.
 * `missing` counts pictures that could not be fetched.
 */
export async function backupFiles(all: Contents, types: ClothingType[], { open, openCover, draw, onStep }: Tools): Promise<{ files: ZipEntry[]; missing: number }> {
  const files: ZipEntry[] = []
  /** Which file each stored picture became. */
  const pictures: Record<string, string> = {}
  let missing = 0
  const folders = new Map<string, Set<string>>()
  const jobs: { folder: string; name: string; get: () => Promise<Blob>; done: (file: string) => void }[] = []
  const add = (folder: string, name: string, get: () => Promise<Blob>, done: (file: string) => void) => {
    if (!folders.has(folder)) folders.set(folder, new Set())
    jobs.push({ folder, name: fileName(name, folders.get(folder)!), get, done })
  }
  const keep = (folder: string, name: string, path?: string | null, get = () => open(path!)) => {
    if (path && !(path in pictures)) {
      pictures[path] = ''
      add(folder, name, get, (file) => (pictures[path] = file))
    }
  }

  for (const i of all.items) {
    keep(i.owned ? 'Pieces' : 'Future pieces', i.name, i.photo)
    for (const path of photosOf(i)) keep('Original photos', i.name, path)
  }
  const fits: Record<string, string> = {}
  for (const o of all.outfits) {
    if (o.pieces.length) add(o.future ? 'Future fits' : 'Fits', o.name, () => draw(o), (file) => (fits[o.id] = file))
    keep('Backgrounds', o.name, o.background?.photo)
  }
  for (const i of all.ideas) keep('Ideas', i.name || 'Idea', i.photo)
  keep('Profile', 'Picture', all.profile.photo)
  // The app's own covers are only a name.
  if (openCover && all.profile.cover?.includes('/')) keep('Profile', 'Cover', all.profile.cover, openCover)

  // One after the other, so that a phone never holds many photos at once.
  onStep(0, jobs.length)
  for (const [n, job] of jobs.entries()) {
    try {
      const body = await job.get()
      const file = `${job.folder}/${job.name}.${ENDINGS[body.type] ?? 'png'}`
      files.push({ name: file, body })
      job.done(file)
    } catch {
      missing++
    }
    onStep(n + 1, jobs.length)
  }

  const card = (name: string, file: string | undefined, facts: string) =>
    `<li>${file ? `<img src="${escaped(file.split('/').map(encodeURIComponent).join('/'))}" alt="" loading="lazy">` : '<i></i>'}<b>${escaped(name)}</b><small>${escaped(facts)}</small></li>`
  const list = (title: string, cards: string[]) => (cards.length ? `<h2>${title}</h2><ul>${cards.join('')}</ul>` : '')
  const pieces = (owned: boolean) => all.items.filter((i) => i.owned === owned).map((i) => card(i.name, i.photo ? pictures[i.photo] : undefined, [findType(types, i.kind).name, ...Object.entries(i.details).map(([k, v]) => `${k}: ${v}`)].join(', ')))
  const nameOf = new Map(all.items.map((i) => [i.id, i.name]))
  const outfits = (future: boolean) => all.outfits.filter((o) => o.future === future).map((o) => card(o.name, fits[o.id], o.pieces.flatMap((id) => nameOf.get(id) ?? []).join(', ')))
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>My Wardrobe backup</title>
<style>body{font:16px/1.4 system-ui,sans-serif;margin:24px;background:#fffafa;color:#241a20}ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:18px}img,i{display:block;width:100%;height:190px;object-fit:contain;background:#f3e9ec;border-radius:14px;margin-bottom:6px}b,small{display:block;overflow-wrap:anywhere}small{color:#6f5e67}</style>
<h1>My Wardrobe</h1><p>Saved on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Unpack the zip file first, or the pictures don’t show.</p>
${list('Pieces', pieces(true))}${list('Fits', outfits(false))}${list('Future pieces', pieces(false))}${list('Future fits', outfits(true))}${list('Ideas', all.ideas.map((i) => card(i.name || 'Idea', pictures[i.photo], i.note)))}</html>`

  const json = JSON.stringify({ app: 'My Wardrobe', format: 1, saved: new Date().toISOString(), pictures, fitPictures: fits, ...all }, (key, value) => (key === 'photoUrl' || key === 'coverUrl' ? undefined : value), 2)
  return {
    files: [{ name: 'My wardrobe.html', body: new Blob([page], { type: 'text/html' }) }, { name: 'wardrobe.json', body: new Blob([json], { type: 'application/json' }) }, ...files],
    missing,
  }
}
