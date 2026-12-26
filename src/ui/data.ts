import { useCallback, useEffect, useMemo, useState } from 'react'
import type { PhotoChange, Store } from '../data/store'
import type { Outfit } from '../outfit'
import { DEFAULT_SETTINGS, type Settings } from '../sizes'
import { BUILT_IN_TYPES, type ClothingType, type Item, type Slot } from '../wardrobe'
import { messageOf } from './bits'

const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((i) => i.id === x.id) ? list.map((i) => (i.id === x.id ? x : i)) : [x, ...list])

/** Everything the person has saved, kept in step with the store. */
export function useWardrobe(store: Store) {
  const [items, setItems] = useState<Item[]>()
  const [custom, setCustom] = useState<ClothingType[]>([])
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [problem, setProblem] = useState('')

  const reload = useCallback(async () => {
    try {
      const all = await store.load()
      setItems(all.items)
      setCustom(all.types)
      setOutfits(all.outfits)
      setSettings(all.settings)
      setProblem('')
    } catch (e) {
      setProblem(messageOf(e))
    }
  }, [store])
  useEffect(() => void reload(), [reload])

  // Photo links last a day, and another device may have changed things.
  useEffect(() => {
    let hidden = 0
    const check = () => {
      if (document.hidden) hidden = Date.now()
      else if (hidden && Date.now() - hidden > 10 * 60_000) void reload()
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [reload])

  return {
    items,
    types: useMemo(() => [...BUILT_IN_TYPES, ...custom], [custom]),
    outfits,
    settings,
    problem,
    reload,
    async saveItem(item: Item, photo: PhotoChange) {
      const saved = await store.saveItem(item, photo)
      setItems((all = []) => upsert(all, saved))
      return saved
    },
    async removeItem(item: Item) {
      await store.removeItem(item)
      setItems((all) => all?.filter((i) => i.id !== item.id))
      setOutfits((all) => all.map((o) => ({ ...o, pieces: o.pieces.filter((id) => id !== item.id) })))
    },
    async addType(name: string, slot: Slot) {
      const t = await store.addType(name, slot)
      setCustom((all) => [...all, t])
      return t
    },
    async saveSettings(next: Settings) {
      const before = settings
      setSettings(next)
      try {
        await store.saveSettings(next)
      } catch (e) {
        setSettings(before)
        throw e
      }
    },
    async saveOutfit(outfit: Outfit) {
      await store.saveOutfit(outfit)
      setOutfits((all) => upsert(all, outfit))
    },
    async removeOutfit(id: string) {
      await store.removeOutfit(id)
      setOutfits((all) => all.filter((o) => o.id !== id))
    },
  }
}
export type WardrobeData = ReturnType<typeof useWardrobe>
