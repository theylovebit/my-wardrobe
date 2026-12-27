import { shuffled } from '../shuffle'
import type { Item } from '../wardrobe'
import { wornPieces } from '../worn'
import type { WardrobeData } from './data'
import type { Weather } from '../weather'
import { useItemColors } from './useColors'

/** What the last shuffles gave on any page, newest first. */
let recent: string[][] = []

/** Puts a fit together from some pieces, with everything that is known about them. */
export function useShuffle(data: WardrobeData) {
  const colors = useItemColors(data.items ?? [])
  /** `shown` is what is on the screen now. With the weather, the fit is one for today. */
  return (from: Item[], keep: string[] = [], shown: string[] = [], weather?: Weather) => {
    const fit = shuffled(from, data.types, { keep, recent: shown.length ? [shown, ...recent] : recent, colors: colors(), worn: wornPieces(data.wears), weather })
    recent = [fit, ...recent].slice(0, 12)
    return fit
  }
}
