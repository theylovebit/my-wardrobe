import check from './assets/covers/check.webp'
import dusk from './assets/covers/dusk.webp'
import rail from './assets/covers/rail.webp'

/** The covers that come with the app. The database knows these ids too. */
export const COVERS: { id: string; name: string; img?: string }[] = [
  { id: 'rail', name: 'Clothes rail', img: rail },
  { id: 'dusk', name: 'Hills', img: dusk },
  { id: 'check', name: 'Check', img: check },
  // The colors of the tiles, so they follow the theme.
  { id: 't0', name: 'Color 1' },
  { id: 't1', name: 'Color 2' },
  { id: 't2', name: 'Color 3' },
  { id: 't3', name: 'Color 4' },
  { id: 't4', name: 'Color 5' },
]
export interface Covered {
  cover?: string | null
  /** A link to an own picture. */
  coverUrl?: string
  username?: string
}
/** Whoever has not chosen a cover gets one of the pictures, the same one for everybody who looks. */
export const coverId = ({ cover, username = '' }: Covered) => cover ?? COVERS[[...username].reduce((n, c) => n + c.charCodeAt(0), 0) % 3]!.id
/** The picture and the color of a cover. */
export function coverLook(c: Covered): { img?: string; color: string } {
  const id = coverId(c)
  if (id.includes('/')) return { img: c.coverUrl, color: 'var(--field)' }
  const own = COVERS.find((x) => x.id === id)
  return { img: own?.img, color: own?.img ? 'var(--field)' : `var(--${id})` }
}
