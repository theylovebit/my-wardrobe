import { nextName } from '../names'
import type { Outfit } from '../outfit'
import { cleanCut, WHOLE } from '../photo'
import { postOf } from '../post'
import type { Item } from '../wardrobe'
import type { WardrobeData } from './data'
import type { Action } from './Menu'

const favorite = (on: boolean | undefined, run: () => unknown): Action => ({ name: on ? 'Remove from favorites' : 'Add to favorites', run })

/** Whether friends can be asked about this fit. Future pieces are only for the person themselves. */
export const canAsk = (o: Outfit) => !o.future && o.pieces.length > 0

/** What the three dots of a fit offer. done runs after a copy or a delete. */
export const fitActions = (o: Outfit, data: WardrobeData, onEdit: (o: Outfit) => void, done?: () => void): Action[] => {
  const post = postOf(data.posts, o.id)
  const remove = async () => {
    await data.removeOutfit(o.id)
    done?.()
  }
  return [
    { name: 'Arrange', run: () => onEdit({ ...o, arranging: true }) },
    { name: 'Edit', run: () => onEdit(o) },
    // Future pieces are only for the person themselves.
    ...(o.future || !o.pieces.length ? [] : [{ name: post ? 'Post again' : 'Post', run: () => onEdit({ ...o, posting: true }) }]),
    ...(canAsk(o) && data.outfits.filter(canAsk).length > 1 ? [{ name: 'Ask friends', run: () => onEdit({ ...o, then: 'ask' as const }) }] : []),
    ...(o.pieces.length ? [{ name: 'Share', run: () => onEdit({ ...o, then: 'share' as const }) }] : []),
    { name: 'Make another version', run: () => onEdit({ ...o, id: crypto.randomUUID(), name: nextName(o.name, data.outfits.map((f) => f.name)), favorite: false, from: o.id }) },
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
      ...(post
        ? {
            ask: `Delete “${o.name}”? You posted this fit, so others can still see the post if you keep it.`,
            yes: 'Delete fit and post',
            run: async () => {
              await data.removePost(post)
              await remove()
            },
            or: { name: 'Delete only the fit', run: remove },
          }
        : { ask: `Delete “${o.name}”?`, run: remove }),
    },
  ]
}

export const deletePiece = (i: Item, data: WardrobeData, done?: () => void): Action => {
  const fits = data.outfits.filter((o) => o.pieces.includes(i.id))
  const names = (all: Outfit[]) => all.map((o) => o.name).join(', ')
  const posted = fits.filter((o) => postOf(data.posts, o.id))
  const alone = posted.filter((o) => o.pieces.length === 1)
  return {
    name: 'Delete',
    ask: `Delete “${i.name}”?${fits.length ? ` It also comes out of: ${names(fits)}.` : ''}${posted.length > alone.length ? ' Your posts change too.' : ''}${alone.length ? ` Nothing is left to show in the post of: ${names(alone)}, so that is deleted too.` : ''}`,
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

export const pieceActions = (i: Item, data: WardrobeData, onEdit: () => void, onBuild: () => void, onCollect: () => void): Action[] => [
  { name: 'Edit', run: onEdit },
  { name: 'Build a fit with this', run: onBuild },
  favorite(i.favorite, () => data.saveItem({ ...i, favorite: !i.favorite })),
  { name: 'Add to a collection', run: onCollect },
  ...edgeActions(i, data),
  deletePiece(i, data),
]

/** What can be done with several pieces at once. */
export const severalPieces = (pieces: Item[], data: WardrobeData, done: () => void): Action[] => {
  const liked = pieces.every((i) => i.favorite)
  const inFits = data.outfits.some((o) => pieces.some((i) => o.pieces.includes(i.id)))
  return [
    favorite(liked, async () => {
      for (const i of pieces) if (!!i.favorite === liked) await data.saveItem({ ...i, favorite: !liked })
    }),
    {
      name: 'Delete',
      wait: 'Deleting…',
      ask: `Delete ${pieces.length === 1 ? 'this piece' : `these ${pieces.length} pieces`}?${inFits ? ' They also come out of your fits and posts.' : ''}`,
      run: async () => {
        for (const i of pieces) await data.removeItem(i)
        done()
      },
    },
  ]
}
