import type { Outfit } from '../outfit'
import type { Item } from '../wardrobe'
import type { WardrobeData } from './data'
import type { Action } from './Menu'

const favorite = (on: boolean | undefined, run: () => unknown): Action => ({ name: on ? 'Remove from favorites' : 'Add to favorites', run })

/** What the three dots of a fit offer. done runs after a copy or a delete. */
export const fitActions = (o: Outfit, data: WardrobeData, onEdit: (o: Outfit) => void, done?: () => void): Action[] => [
  { name: 'Arrange', run: () => onEdit({ ...o, arranging: true }) },
  { name: 'Edit', run: () => onEdit(o) },
  // Future pieces are only for the person themselves.
  ...(o.future || !o.pieces.length ? [] : [{ name: 'Post', run: () => onEdit({ ...o, posting: true }) }]),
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

export const pieceActions = (i: Item, data: WardrobeData, onEdit: () => void, onBuild: () => void): Action[] => [
  { name: 'Edit', run: onEdit },
  { name: 'Build a fit with this', run: onBuild },
  favorite(i.favorite, () => data.saveItem({ ...i, favorite: !i.favorite })),
  deletePiece(i, data),
]
