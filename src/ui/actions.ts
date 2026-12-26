import type { Outfit } from '../outfit'
import { cleanCut, WHOLE } from '../photo'
import { postOf } from '../post'
import type { Item } from '../wardrobe'
import type { WardrobeData } from './data'
import type { Action } from './Menu'

const favorite = (on: boolean | undefined, run: () => unknown): Action => ({ name: on ? 'Remove from favorites' : 'Add to favorites', run })

/** What the three dots of a fit offer. done runs after a copy or a delete. */
export const fitActions = (o: Outfit, data: WardrobeData, onEdit: (o: Outfit) => void, done?: () => void): Action[] => [
  { name: 'Arrange', run: () => onEdit({ ...o, arranging: true }) },
  { name: 'Edit', run: () => onEdit(o) },
  // Future pieces are only for the person themselves.
  ...(o.future || !o.pieces.length ? [] : [{ name: postOf(data.posts, o.id) ? 'Post again' : 'Post', run: () => onEdit({ ...o, posting: true }) }]),
  {
    name: 'Copy',
    run: async () => {
      await data.saveOutfit({ ...o, id: crypto.randomUUID(), name: `${o.name} copy`.slice(0, 120), favorite: false })
      done?.()
    },
  },
  favorite(o.favorite, () => data.setFavorite(o.id, !o.favorite)),
  {
    name: 'Delete',
    ask: `Delete “${o.name}”?`,
    run: async () => {
      await data.removeOutfit(o.id)
      done?.()
    },
  },
]

export const deletePiece = (i: Item, data: WardrobeData, done?: () => void): Action => {
  const fits = data.outfits.filter((o) => o.pieces.includes(i.id)).map((o) => o.name)
  return {
    name: 'Delete',
    ask: `Delete “${i.name}”?${fits.length ? ` It also comes out of: ${fits.join(', ')}.` : ''}`,
    run: async () => {
      await data.removeItem(i)
      done?.()
    },
  }
}

/** Cleaning the edges of a saved picture, and going back to how it was before. */
export function edgeActions(i: Item, data: WardrobeData): Action[] {
  if (!i.photo) return []
  const { photo, old, ...box } = i.source ?? { photo: i.photo, old: undefined, ...WHOLE }
  const clean: Action = {
    name: 'Clean up the edges',
    wait: 'Cleaning up…',
    run: async () => {
      const picture = await data.openPhoto(i.photo!)
      const cut = await cleanCut(photo === i.photo ? picture : await data.openPhoto(photo), { picture, box })
      if (!cut) throw new Error('The edges look clean already. For small spots, use Touch up under Edit.')
      await data.saveItem(i, { picture: cut.picture, source: { photo, box: cut.box, old: { photo: i.photo!, ...box } } })
    },
  }
  if (!old) return [clean]
  const { photo: before, ...place } = old
  return [{
    name: 'Back to the old edges',
    wait: 'Going back…',
    run: async () => data.saveItem(i, { picture: await data.openPhoto(before), source: photo === before ? undefined : { photo, box: place } }),
  }]
}

export const pieceActions = (i: Item, data: WardrobeData, onEdit: () => void, onBuild: () => void): Action[] => [
  { name: 'Edit', run: onEdit },
  { name: 'Build a fit with this', run: onBuild },
  favorite(i.favorite, () => data.saveItem({ ...i, favorite: !i.favorite })),
  ...edgeActions(i, data),
  deletePiece(i, data),
]
