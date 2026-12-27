import { useEffect, useState } from 'react'
import { mainColors } from '../colors'
import type { Item } from '../wardrobe'

/** Small enough to read quickly, and plenty for the main colors. */
const SIDE = 72

async function read(url: string): Promise<string[]> {
  const picture = await createImageBitmap(await (await fetch(url)).blob())
  const canvas = new OffscreenCanvas(SIDE, SIDE)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(picture, 0, 0, SIDE, SIDE)
  picture.close()
  return mainColors(ctx.getImageData(0, 0, SIDE, SIDE).data)
}

/** The main colors in each picture, by id. It stays empty for a picture that can't be read, because it only feeds suggestions. */
export function useColors(pictures: Record<string, string | undefined>): Record<string, string[]> {
  const [colors, setColors] = useState<Record<string, string[]>>({})
  const key = JSON.stringify(pictures)
  useEffect(() => {
    let stopped = false
    setColors({})
    for (const [id, url] of Object.entries(JSON.parse(key) as Record<string, string>))
      read(url).then(
        (found) => !stopped && setColors((all) => ({ ...all, [id]: found })),
        () => {},
      )
    return () => {
      stopped = true
    }
  }, [key])
  return colors
}

export const picturesOf = (pieces: Item[]) => Object.fromEntries(pieces.map((i) => [i.id, i.photoUrl]))

const KEY = 'piece-colors'
/** What was read before, by where the photo is stored. A photo never changes without a new place. */
let known: Record<string, string[]> | undefined
/** Reads the colors of all pieces one by one in the background, and gives what is known so far. */
export function useItemColors(items: Item[]): () => Record<string, string[]> {
  known ??= JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string[]>
  const [, showRead] = useState(0)
  const unread = items.filter((i) => i.photo && i.photoUrl && !known![i.photo] && !i.details.Color)
  const key = unread.map((i) => i.id).join()
  useEffect(() => {
    let stopped = false
    void (async () => {
      for (const i of unread) {
        if (stopped) return
        known![i.photo!] = await read(i.photoUrl!).catch(() => [])
      }
      if (!unread.length) return
      localStorage.setItem(KEY, JSON.stringify(known))
      if (!stopped) showRead((n) => n + 1)
    })()
    return () => {
      stopped = true
    }
  }, [key])
  return () => Object.fromEntries(items.flatMap((i) => (i.photo && known![i.photo] ? [[i.id, known![i.photo]!]] : [])))
}
