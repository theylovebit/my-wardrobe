import type { Outfit } from './outfit'
import { type Post, postOf } from './post'
import { type ClothingType, findType, type Item } from './wardrobe'

/** Questions to friends that show one of these pieces. Their pictures were made once and stay as they are. */
export function questionsWith(pieces: Item[], posts: Post[], outfits: Outfit[], types: ClothingType[]): Post[] {
  const looks = new Set(pieces.map((i) => [findType(types, i.kind).name, i.details.Color, i.details.Brand].join('|')))
  // A question doesn't know which pieces it was made from. Older ones only have the names of their fits.
  const names = new Set(outfits.filter((o) => pieces.some((i) => o.pieces.includes(i.id))).map((o) => o.name))
  return posts.filter(({ second, pieces: first }) => {
    if (!second) return false
    const sides = [first, second.pieces]
    return sides.some((side, n) => (side?.length ? side.some((p) => looks.has([p.type, p.color, p.brand].join('|'))) : names.has(second.names[n]!)))
  })
}

/** Asks before pieces are deleted, and says what else changes. */
export function askDelete(pieces: Item[], { outfits, posts, types }: { outfits: Outfit[]; posts: Post[]; types: ClothingType[] }): string {
  const one = pieces.length === 1
  const ids = new Set(pieces.map((i) => i.id))
  const fits = outfits.filter((o) => o.pieces.some((id) => ids.has(id)))
  const posted = fits.filter((o) => postOf(posts, o.id))
  const emptied = posted.filter((o) => o.pieces.every((id) => ids.has(id)))
  const names = (all: Outfit[]) => all.map((o) => o.name).join(', ')
  const asked = questionsWith(pieces, posts, outfits, types).length > 0
  return [
    `Delete ${one ? `“${pieces[0]!.name}”` : `these ${pieces.length} pieces`}?`,
    fits.length > 0 && (one ? `It also comes out of: ${names(fits)}.` : 'They also come out of your fits.'),
    posted.length > emptied.length && 'Your posts change too.',
    emptied.length > 0 && `Nothing is left to show in the post of: ${names(emptied)}, so that is deleted too.`,
    asked && `A “Which one?” post keeps its pictures, so ${one ? 'this piece' : 'these pieces'} can still be seen there until you delete that post.`,
  ].filter(Boolean).join(' ')
}
