import { useCallback, useEffect, useMemo, useState } from 'react'
import { type Plans, withoutOutfit } from '../calendar'
import { type Contents, type Idea, type NewPhoto, NO_PROFILE, type PhotoChange, type Profile, type Store } from '../data/store'
import type { Outfit } from '../outfit'
import type { Post } from '../post'
import { DEFAULT_SETTINGS, type Settings, tidySize } from '../sizes'
import { allTypes, type ClothingType, type Item, type Slot } from '../wardrobe'
import type { Wears } from '../worn'
import { messageOf } from './bits'

const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((i) => i.id === x.id) ? list.map((i) => (i.id === x.id ? x : i)) : [x, ...list])

/** Everything the person has saved, kept in step with the store. */
export function useWardrobe(store: Store) {
  const [items, setItems] = useState<Item[]>()
  const [custom, setCustom] = useState<ClothingType[]>([])
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [plans, setPlans] = useState<Plans>({})
  const [wears, setWears] = useState<Wears>({})
  const [profile, setProfile] = useState<Profile>(NO_PROFILE)
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [problem, setProblem] = useState('')

  const show = useCallback((all: Contents) => {
    // A size typed as "m" and one tapped as "M" are the same.
    setItems(all.items.map((i) => (i.details.Size ? { ...i, details: { ...i.details, Size: tidySize(i.details.Size) } } : i)))
    setCustom(all.types)
    setOutfits(all.outfits)
    setSettings({ ...DEFAULT_SETTINGS, ...all.settings })
    setPlans(all.plans)
    setWears(all.wears)
    setProfile(all.profile)
    setIdeas(all.ideas)
    setPosts(all.posts)
  }, [])

  /** Gives whether it worked. */
  const reload = useCallback(async () => {
    try {
      show(await store.load())
      setProblem('')
      return true
    } catch (e) {
      setProblem(messageOf(e))
      return false
    }
  }, [store, show])

  // What this device remembers shows first, until the newest version is here.
  useEffect(() => {
    let loaded = false
    void store.recall().then((kept) => kept && !loaded && show(kept))
    void reload().then((ok) => (loaded = ok))
  }, [store, show, reload])
  useEffect(() => {
    if (items) void store.remember({ items, types: custom, outfits, settings, plans, wears, profile, ideas, posts })
  }, [store, items, custom, outfits, settings, plans, wears, profile, ideas, posts])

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

  /** A copy of a fit has the same background photo, so it only goes with the last one. */
  const dropUnused = async (photo: string | undefined, fits: Outfit[]) => {
    if (photo && !fits.some((o) => o.background?.photo === photo)) await store.dropPhoto(photo).catch(() => {})
  }

  return {
    items,
    types: useMemo(() => allTypes(custom, settings.cut === 'women'), [custom, settings.cut]),
    outfits,
    settings,
    plans,
    wears,
    profile,
    ideas,
    posts,
    problem,
    reload,
    addPhoto: (photo: Blob) => store.addPhoto(photo),
    openPhoto: useCallback((path: string) => store.openPhoto(path), [store]),
    async saveItem(item: Item, photo?: NewPhoto) {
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
    async saveProfile(next: Profile, photo: PhotoChange) {
      setProfile(await store.saveProfile(next, photo))
    },
    async saveIdea(idea: Idea, photo?: Blob) {
      const saved = await store.saveIdea(idea, photo)
      setIdeas((all) => upsert(all, saved))
    },
    async removeIdea(idea: Idea) {
      await store.removeIdea(idea)
      setIdeas((all) => all.filter((i) => i.id !== idea.id))
    },
    async addPost(post: Omit<Post, 'photo'>, picture: Blob) {
      const saved = await store.addPost(post, picture)
      setPosts((all) => [saved, ...all])
    },
    async removePost(post: Post) {
      await store.removePost(post)
      setPosts((all) => all.filter((p) => p.id !== post.id))
    },
    async setFavorite(id: string, favorite: boolean) {
      await store.setFavorite(id, favorite)
      setOutfits((all) => all.map((o) => (o.id === id ? { ...o, favorite } : o)))
    },
    async saveOutfit(outfit: Outfit) {
      await store.saveOutfit(outfit)
      const old = outfits.find((o) => o.id === outfit.id)?.background?.photo
      const next = upsert(outfits, outfit)
      setOutfits((all) => upsert(all, outfit))
      await dropUnused(old, next)
    },
    async removeOutfit(id: string) {
      await store.removeOutfit(id)
      await dropUnused(outfits.find((o) => o.id === id)?.background?.photo, outfits.filter((o) => o.id !== id))
      setOutfits((all) => all.filter((o) => o.id !== id))
      setPlans((all) => withoutOutfit(all, id))
    },
    /** Notes that a fit was worn on a day, or takes that back with null. */
    async saveWorn(day: string, outfit: Outfit | null) {
      if (outfit && plans[day] !== outfit.id) {
        await store.savePlan(day, outfit.id)
        setPlans((all) => ({ ...all, [day]: outfit.id }))
      }
      await store.saveWorn(day, outfit?.pieces ?? [])
      setWears(({ [day]: _before, ...rest }) => (outfit ? { ...rest, [day]: outfit.pieces } : rest))
    },
    async savePlan(day: string, outfitId: string | null) {
      // What was worn belonged to the fit before.
      if (wears[day] && plans[day] !== outfitId) {
        await store.saveWorn(day, [])
        setWears(({ [day]: _before, ...rest }) => rest)
      }
      await store.savePlan(day, outfitId)
      setPlans(({ [day]: _before, ...rest }) => (outfitId ? { ...rest, [day]: outfitId } : rest))
    },
  }
}
export type WardrobeData = ReturnType<typeof useWardrobe>
