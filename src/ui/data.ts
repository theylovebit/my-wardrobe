import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { type Plan, type Plans, withoutEvent, withoutOutfit, withoutPlan, withPlan } from '../calendar'
import { type Collection, withMembers, withoutMember } from '../collections'
import { type Contents, type Idea, type NewPhoto, NO_PROFILE, type PhotoChange, type Profile, type Store } from '../data/store'
import { type Event, withOwn } from '../events'
import type { Outfit } from '../outfit'
import { isCut, looksOther, newestFirst, PINS, type PieceFacts, pictureOfFit, type Post, type PostPiece, postOf } from '../post'
import { DEFAULT_SETTINGS, type Settings, tidySize } from '../sizes'
import { allTypes, type ClothingType, type Item, type Slot } from '../wardrobe'
import { notWearing, type Wears, wearing } from '../worn'
import { messageOf } from './bits'

const upsert = <T extends { id: string }>(list: T[], x: T) => (list.some((i) => i.id === x.id) ? list.map((i) => (i.id === x.id ? x : i)) : [x, ...list])

/** Everything the person has saved, kept in step with the store. */
export function useWardrobe(store: Store) {
  const [items, setItems] = useState<Item[]>()
  const [custom, setCustom] = useState<ClothingType[]>([])
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [plans, setPlans] = useState<Plans>({})
  const [events, setEvents] = useState<Event[]>([])
  const [wears, setWears] = useState<Wears>({})
  const [profile, setProfile] = useState<Profile>(NO_PROFILE)
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const calendar = useMemo(() => withOwn(events, settings.birthday), [events, settings.birthday])
  const [problem, setProblem] = useState('')
  /** Whether everything came from the store, and not only from what this device remembers. */
  const [fresh, setFresh] = useState(false)

  const show = useCallback((all: Contents) => {
    // A size typed as "m" and one tapped as "M" are the same.
    setItems(all.items.map((i) => (i.details.Size ? { ...i, details: { ...i.details, Size: tidySize(i.details.Size) } } : i)))
    setCustom(all.types)
    setOutfits(all.outfits)
    setSettings({ ...DEFAULT_SETTINGS, ...all.settings })
    setPlans(all.plans)
    setWears(all.wears)
    setEvents(all.events)
    setProfile(all.profile)
    setIdeas(all.ideas)
    setCollections(all.collections)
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
    void reload().then((ok) => {
      loaded = ok
      setFresh(ok)
    })
  }, [store, show, reload])
  useEffect(() => {
    if (items) void store.remember({ items, types: custom, outfits, settings, plans, wears, events, profile, ideas, collections, posts })
  }, [store, items, custom, outfits, settings, plans, wears, events, profile, ideas, collections, posts])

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

  const types = useMemo(() => allTypes(custom, settings.cut), [custom, settings.cut])
  /** The newest version of everything a post is made from, for pictures that wait for each other. */
  const now = useRef({ items: items ?? [], outfits, posts, types })
  now.current = { items: items ?? [], outfits, posts, types }
  const queue = useRef(Promise.resolve())
  /** Fits whose post could not be updated, so that saving again tries once more. */
  const behind = useRef(new Set<string>())
  const putPost = (post: Post) => {
    now.current.posts = newestFirst(upsert(now.current.posts, post))
    setPosts(now.current.posts)
  }

  async function dropPost(post: Post) {
    await store.removePost(post)
    now.current.posts = now.current.posts.filter((p) => p.id !== post.id)
    setPosts(now.current.posts)
  }

  /** Makes the pictures of these posted fits again, one after the other. A post keeps a name of its own, but follows the fit if both had the same old name. */
  async function refreshPosts(fits: string[], oldName?: string, /** A piece that is about to be deleted. */ without?: string) {
    for (const id of fits.filter((f) => postOf(now.current.posts, f))) {
      behind.current.add(id)
      const work = queue.current.then(async () => {
        const { items, outfits, posts, types } = now.current
        const whole = outfits.find((o) => o.id === id)
        const fit = whole && { ...whole, pieces: whole.pieces.filter((p) => p !== without) }
        const post = postOf(posts, id)
        if (fit && post && items.some((i) => fit.pieces.includes(i.id))) {
          const { picture, pieces } = await pictureOfFit(fit, items, types, (path) => store.openPhoto(path))
          putPost(await store.updatePost({ ...post, name: post.name === oldName ? fit.name : post.name, pieces }, picture, false))
        }
        behind.current.delete(id)
      })
      queue.current = work.catch(() => {})
      await work.catch((e) => {
        if (without) throw new Error(`Nothing is deleted yet, because a post with this piece could not be changed. Try again. ${messageOf(e)}`)
        throw new Error(`Your change is saved, but the post of “${now.current.outfits.find((o) => o.id === id)?.name}” still shows the old one. Save that fit again to retry. ${messageOf(e)}`)
      })
    }
  }

  /** Older posts were cut off where a piece passes the edge. Their pictures are made again, unless the fit has changed since. */
  async function completePosts() {
    for (const { id, outfit_id } of now.current.posts.filter((p) => p.outfit_id && isCut(p.pieces))) {
      queue.current = queue.current.then(async () => {
        const { items, outfits, posts, types } = now.current
        const fit = outfits.find((o) => o.id === outfit_id)
        const post = posts.find((p) => p.id === id)
        if (!fit || !post) return
        const { picture, pieces, laid } = await pictureOfFit(fit, items, types, (path) => store.openPhoto(path))
        const same = laid.length === post.pieces.length && laid.every((p, i) => {
          const q = post.pieces[i]!
          return p.type === q.type && (['x', 'y', 'w', 'h', 'turn'] as const).every((k) => Math.abs(p[k] - q[k]) < 1)
        })
        if (same) putPost(await store.updatePost({ ...post, pieces }, picture, false))
      }).catch(() => {}) // The next start tries again.
      await queue.current
    }
  }
  useEffect(() => {
    if (fresh) void completePosts()
  }, [fresh])

  async function keepWorn(day: string, pieces: string[]) {
    await store.saveWorn(day, pieces)
    setWears(({ [day]: _before, ...rest }) => (pieces.length ? { ...rest, [day]: pieces } : rest))
  }
  /** Takes the pieces of a fit off what was worn on a day, except those that another worn fit has too. */
  function takeOff(day: string, outfitId: string) {
    const piecesOf = (id: string) => outfits.find((o) => o.id === id)?.pieces ?? []
    const others = (plans[day] ?? []).filter((p) => p.worn && p.outfit !== outfitId)
    return keepWorn(day, notWearing(wears[day] ?? [], piecesOf(outfitId), others.map((p) => piecesOf(p.outfit))))
  }

  return {
    items,
    types,
    outfits,
    settings,
    plans,
    wears,
    /** Together with the person's own birthday. */
    events: calendar,
    profile,
    ideas,
    collections,
    posts,
    problem,
    reload,
    addPhoto: (photo: Blob) => store.addPhoto(photo),
    /** All of it, the way it is stored. */
    everything: (): Contents => ({ items: items ?? [], types: custom, outfits, settings, plans, wears, events, profile, ideas, collections, posts }),
    openPhoto: useCallback((path: string) => store.openPhoto(path), [store]),
    async saveItem(item: Item, photo?: NewPhoto) {
      const saved = await store.saveItem(item, photo)
      const other = looksOther(now.current.items.find((i) => i.id === saved.id), saved)
      now.current.items = upsert(now.current.items, saved)
      setItems((all = []) => upsert(all, saved))
      await refreshPosts(now.current.outfits.filter((o) => o.pieces.includes(saved.id) && (other || behind.current.has(o.id))).map((o) => o.id))
      return saved
    },
    async removeItem(item: Item) {
      const fits = now.current.outfits.filter((o) => o.pieces.includes(item.id))
      // A post with only this piece has nothing left to show.
      for (const o of fits.filter((f) => f.pieces.length === 1)) {
        const post = postOf(now.current.posts, o.id)
        if (post) await dropPost(post)
      }
      // Posts go first, so that others never see a piece that is gone here.
      await refreshPosts(fits.map((o) => o.id), undefined, item.id)
      await store.removeItem(item)
      const without = (all: Outfit[]) => all.map((o) => ({ ...o, pieces: o.pieces.filter((id) => id !== item.id) }))
      now.current.items = now.current.items.filter((i) => i.id !== item.id)
      now.current.outfits = without(now.current.outfits)
      setItems((all) => all?.filter((i) => i.id !== item.id))
      setOutfits(without)
      setCollections((all) => withoutMember(all, item.id))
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
    async saveCover(cover: string | Blob) {
      setProfile(await store.saveCover(profile, cover))
    },
    async saveIdea(idea: Idea, photo?: Blob) {
      const saved = await store.saveIdea(idea, photo)
      setIdeas((all) => upsert(all, saved))
    },
    async removeIdea(idea: Idea) {
      await store.removeIdea(idea)
      setIdeas((all) => all.filter((i) => i.id !== idea.id))
      setCollections((all) => withoutMember(all, idea.id))
      setOutfits((all) => all.map((o) => (o.madeFrom === idea.id ? { ...o, madeFrom: null } : o)))
    },
    /** Adds a collection, with these in it from the start, or renames one. */
    async saveCollection(c: Collection) {
      const known = collections.find((x) => x.id === c.id)
      await store.saveCollection(c)
      setCollections((all) => upsert(all, { ...c, members: known?.members ?? [] }))
      if (c.members.every((m) => known?.members.includes(m))) return
      await store.collect(c, c.members, true)
      setCollections((all) => withMembers(all, c.id, c.members, true))
    },
    async removeCollection(id: string) {
      await store.removeCollection(id)
      setCollections((all) => all.filter((c) => c.id !== id))
    },
    async collect(c: Collection, members: string[], on: boolean) {
      if (!members.length) return
      await store.collect(c, members, on)
      setCollections((all) => withMembers(all, c.id, members, on))
    },
    /** Posts a fit, or brings its post up to date and back to the top. How it was arranged for that stays with the fit, because later changes to the fit show on the post. */
    async postFit(fit: Outfit, words: { name: string; caption: string }, made: { picture: Blob; pieces: PostPiece[] }) {
      const old = now.current.outfits.find((o) => o.id === fit.id)
      if (old && JSON.stringify(old.layout ?? null) !== JSON.stringify(fit.layout ?? null)) {
        const arranged = { ...old, layout: fit.layout ?? null }
        await store.saveOutfit(arranged)
        now.current.outfits = upsert(now.current.outfits, arranged)
        setOutfits((all) => upsert(all, arranged))
      }
      const post = postOf(now.current.posts, fit.id)
      if (post) putPost(await store.updatePost({ ...post, ...words, pieces: made.pieces }, made.picture, true))
      else putPost(await store.addPost({ id: crypto.randomUUID(), ...words, pieces: made.pieces, outfit_id: fit.id, created_at: new Date().toISOString() }, made.picture))
    },
    async ask(question: string, names: [string, string], pictures: [Blob, Blob], pieces: [PostPiece[], PieceFacts[]]) {
      putPost(await store.addQuestion(question, names, pictures, pieces))
    },
    removePost: dropPost,
    async pinPost(post: Post, on: boolean) {
      if (on && now.current.posts.filter((p) => p.pinned_at).length >= PINS) throw new Error('You can pin three posts. Unpin one first.')
      await store.pinPost(post.id, on)
      now.current.posts = now.current.posts.map((p) => (p.id === post.id ? { ...p, pinned_at: on ? new Date().toISOString() : null } : p))
      setPosts(now.current.posts)
    },
    async setFavorite(id: string, favorite: boolean) {
      await store.setFavorite(id, favorite)
      setOutfits((all) => all.map((o) => (o.id === id ? { ...o, favorite } : o)))
    },
    async saveOutfit(outfit: Outfit) {
      await store.saveOutfit(outfit)
      const old = now.current.outfits.find((o) => o.id === outfit.id)
      const next = upsert(now.current.outfits, outfit)
      now.current.outfits = next
      setOutfits((all) => upsert(all, outfit))
      await dropUnused(old?.background?.photo, next)
      const look = (o?: Outfit) => o && JSON.stringify([o.name, o.pieces, o.layout ?? null, o.background && { ...o.background, photoUrl: undefined }])
      if (look(old) !== look(outfit) || behind.current.has(outfit.id)) await refreshPosts([outfit.id], old?.name)
    },
    async removeOutfit(id: string) {
      await store.removeOutfit(id)
      await dropUnused(outfits.find((o) => o.id === id)?.background?.photo, outfits.filter((o) => o.id !== id))
      setOutfits((all) => all.filter((o) => o.id !== id))
      setPlans((all) => withoutOutfit(all, id))
    },
    /** Notes that a fit was worn on a day, or takes that back. */
    async saveWorn(day: string, outfit: Outfit, on: boolean) {
      const plan: Plan = { ...plans[day]?.find((p) => p.outfit === outfit.id), outfit: outfit.id, worn: on }
      await store.savePlan(day, plan)
      setPlans((all) => withPlan(all, day, plan))
      await (on ? keepWorn(day, wearing(wears[day] ?? [], outfit.pieces)) : takeOff(day, outfit.id))
    },
    async saveEvent(event: Event) {
      await store.saveEvent(event)
      setEvents((all) => upsert(all, event))
    },
    async removeEvent(id: string) {
      await store.removeEvent(id)
      setEvents((all) => all.filter((e) => e.id !== id))
      setPlans((all) => withoutEvent(all, id))
    },
    /** Adds a fit to a day, or changes what it is for. */
    async savePlan(day: string, outfitId: string, event?: string | null) {
      const plan: Plan = { ...plans[day]?.find((p) => p.outfit === outfitId), outfit: outfitId, event }
      await store.savePlan(day, plan)
      setPlans((all) => withPlan(all, day, plan))
    },
    async removePlan(day: string, outfitId: string) {
      // What was worn with it goes too.
      if (plans[day]?.some((p) => p.outfit === outfitId && p.worn)) await takeOff(day, outfitId)
      await store.removePlan(day, outfitId)
      setPlans((all) => withoutPlan(all, day, outfitId))
    },
  }
}
export type WardrobeData = ReturnType<typeof useWardrobe>
