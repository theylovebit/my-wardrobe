import { shuffled } from '../shuffle'
import type { Item } from '../wardrobe'
import { wornPieces } from '../worn'
import type { WardrobeData } from './data'
import { useItemColors } from './useColors'

/** Puts a fit together from some pieces, with everything that is known about them. */
export function useShuffle(data: WardrobeData) {
  const colors = useItemColors(data.items ?? [])
  return (from: Item[], keep: string[] = [], before: string[] = []) => shuffled(from, data.types, { keep, before, colors: colors(), worn: wornPieces(data.wears) })
}
