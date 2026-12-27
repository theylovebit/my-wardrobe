import type { Plan, Plans } from '../calendar'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Collection } from '../collections'
import type { Event } from '../events'
import type { Outfit } from '../outfit'
import { type Background, withoutLink } from '../background'
import type { PieceFacts, Post, PostPiece } from '../post'
import { DEFAULT_SETTINGS, type Settings } from '../sizes'
import { type ClothingType, type Item, photosOf, type Slot } from '../wardrobe'
import type { Wears } from '../worn'
import { Shelf } from './shelf'
import { type Contents, type Idea, type NewPhoto, NO_PROFILE, type PhotoChange, type Profile, type Store } from './store'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// Links from emails end in a note about what happened. It is read here, before it is cleared from the address.
const arrival = new URLSearchParams(location.hash.slice(1))
/** The person came from the link in a "forgot password" email. */
export const cameToReset = arrival.get('type') === 'recovery'
// Google sends people back with the reason in the address, before or after the #.
const refusal = arrival.get('error_description') ?? new URLSearchParams(location.search).get('error_description') ?? ''
export const notInvited = /invite list|saving new user/i.test(refusal)
export const linkFailed = arrival.has('error_code') && !notInvited
if (notInvited) history.replaceState(null, '', location.pathname)

/** Whether friends can sign in with Google, which is switched on in Supabase. */
export async function googleIsOn(): Promise<boolean> {
  if (!url || !key) return true
  try {
    return !!(await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json()).external?.google
  } catch {
    return false
  }
}

// The name that Supabase would choose itself.
const storageKey = url ? `sb-${new URL(url).hostname.split('.')[0]}-auth-token` : ''
export const supabase = url && key ? createClient(url, key, { auth: { storageKey } }) : null

/** Who signed in on this device last and did not sign out, known without a connection. */
export function storedUser(): { id: string; email?: string } | null {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? 'null')?.user ?? null
  } catch {
    return null
  }
}

const BUCKET = 'clothes'
/** Holds the copies that others can see. */
const SHARED = 'shared'
const LINK_SECONDS = 60 * 60 * 24
const COLUMNS = 'id, name, kind, owned, details, photo, source, to_buy, favorite, bought'
const POST = 'id, name, caption, photo, pieces, created_at, outfit_id, second, pinned_at'
const EXTENSION: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }

export class SupabaseStore implements Store {
  private shelf: Shelf

  constructor(
    private db: SupabaseClient,
    private userId: string,
  ) {
    this.shelf = new Shelf(userId)
  }

  recall = () => this.shelf.contents()
  remember = (all: Contents) => this.shelf.keepContents(all)

  async load() {
    const [items, types, outfits, profile, plans, worn, ideas, card, posts, events, groups, bio] = await Promise.all([
      this.db.from('items').select(COLUMNS).order('created_at', { ascending: false }),
      this.db.from('clothing_types').select('id, name, slot').order('name'),
      this.db.from('outfits').select('id, name, note, tags, madeFrom:idea_id, future, favorite, layout, background, outfit_items (item_id, position)').order('created_at', { ascending: false }),
      this.db.from('profiles').select('settings, name, about, photo').maybeSingle(),
      this.db.from('plans').select('day, outfit_id, event_id, worn').order('day', { ascending: false }).order('created_at'),
      this.db.from('wears').select('day, item_id').order('day', { ascending: false }),
      this.db.from('ideas').select('id, name, note, photo, favorite').order('created_at', { ascending: false }),
      // Others can be seen in these two, so they ask for one person.
      this.db.from('people').select('username, shared:photo, open:is_public').eq('user_id', this.userId).maybeSingle(),
      this.db.from('posts').select(POST).eq('user_id', this.userId).order('created_at', { ascending: false }),
      this.db.from('events').select('id, day, name, kind, yearly').order('day', { ascending: false }),
      this.db.from('collections').select('id, name, holds, collection_items (item_id), collection_ideas (idea_id)').order('created_at', { ascending: false }),
      this.db.from('bios').select('cover').eq('user_id', this.userId).maybeSingle(),
    ])
    if (items.error) throw items.error
    if (types.error) throw types.error
    if (outfits.error) throw outfits.error
    if (profile.error) throw profile.error
    if (plans.error) throw plans.error
    if (worn.error) throw worn.error
    if (ideas.error) throw ideas.error
    if (card.error) throw card.error
    if (posts.error) throw posts.error
    if (events.error) throw events.error
    if (groups.error) throw groups.error
    if (bio.error) throw bio.error
    const planned: Plans = {}
    for (const p of plans.data) (planned[p.day as string] ??= []).push({ outfit: p.outfit_id as string, event: p.event_id as string | null, worn: p.worn as boolean })
    const wears: Wears = {}
    for (const w of worn.data) (wears[w.day as string] ??= []).push(w.item_id as string)
    const { settings: _settings, ...person } = profile.data ?? { ...NO_PROFILE, settings: {} }
    const fits = outfits.data as unknown as (Omit<Outfit, 'pieces'> & { outfit_items: { item_id: string; position: number }[] })[]
    const [shown, [me], looks, posted, backs] = await Promise.all([this.withLinks(items.data as Item[]), this.withLinks([{ ...person, ...card.data, ...bio.data } as Profile]).then((all) => Promise.all(all.map((p) => this.withCover(p)))), this.withLinks(ideas.data as Idea[]), this.withPictures(posts.data as Post[]), this.withLinks(fits.map((o) => o.background ?? {}) as Background[])])
    void this.shelf.tidy([...shown, me!, { photo: me!.cover }, ...looks, ...posted, ...posted.flatMap((p) => p.second ?? []), ...backs].flatMap((x) => x.photo ?? []))
    return {
      items: shown,
      profile: me!,
      wears,
      events: events.data as Event[],
      ideas: looks,
      collections: groups.data.map(({ id, name, holds, collection_items, collection_ideas }): Collection => ({ id, name, holds, members: [...collection_items.map((m) => m.item_id), ...collection_ideas.map((m) => m.idea_id)] })),
      posts: posted,
      types: types.data as ClothingType[],
      settings: { ...DEFAULT_SETTINGS, ...(profile.data?.settings as Partial<Settings> | undefined) },
      plans: planned,
      outfits: fits.map(({ outfit_items, ...o }, n): Outfit => ({
        ...o,
        background: o.background && backs[n],
        pieces: outfit_items.sort((a, b) => a.position - b.position).map((p) => p.item_id),
      })),
    }
  }

  private async withLinks<T extends { photo?: string | null; photoUrl?: string }>(items: T[], bucket = BUCKET): Promise<T[]> {
    const paths = items.flatMap((i) => i.photo ?? [])
    if (!paths.length) return items
    const links = new Map(await Promise.all(paths.map(async (p) => [p, await this.shelf.link(p)] as const)))
    const missing = paths.filter((p) => !links.get(p))
    if (missing.length) {
      const { data, error } = await this.db.storage.from(bucket).createSignedUrls(missing, LINK_SECONDS)
      if (error) throw error
      const found = new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])))
      found.forEach((link, path) => links.set(path, link))
      void this.shelf.fetchPhotos(found)
    }
    return items.map((i) => ({ ...i, photoUrl: (i.photo && links.get(i.photo)) || undefined }))
  }

  /** Links to every picture of these posts. A question has two. */
  private async withPictures(posts: Post[]): Promise<Post[]> {
    const [all, seconds] = await Promise.all([this.withLinks(posts, SHARED), this.withLinks(posts.flatMap((p) => p.second ?? []), SHARED)])
    return all.map((p) => ({ ...p, second: p.second && seconds.find((s) => s.photo === p.second!.photo) }))
  }

  private async upload(photo: Blob, bucket = BUCKET): Promise<string> {
    const path = `${this.userId}/${crypto.randomUUID()}.${EXTENSION[photo.type] ?? 'jpg'}`
    const { error } = await this.db.storage.from(bucket).upload(path, photo, { contentType: photo.type, cacheControl: '31536000' })
    if (error) throw error
    return path
  }

  /** Leftover files are harmless, so a failure here is ignored. */
  private async discard(paths: (string | null | undefined)[], bucket = BUCKET) {
    const gone = paths.filter((p) => !!p) as string[]
    if (gone.length) await this.db.storage.from(bucket).remove(gone)
  }

  async openPhoto(path: string) {
    const { data, error } = await this.db.storage.from(BUCKET).download(path)
    if (error) throw error
    return data
  }

  async saveItem({ photoUrl: _url, ...item }: Item, photo?: NewPhoto) {
    const row = { ...item }
    const added: string[] = []
    const add = async (blob: Blob) => {
      const path = await this.upload(blob)
      added.push(path)
      return path
    }
    try {
      if (photo) {
        const { source } = photo
        row.photo = await add(photo.picture)
        await this.shelf.keepPhoto(row.photo, photo.picture)
        row.source = source ? { photo: typeof source.photo === 'string' ? source.photo : await add(source.photo), ...source.box, ...(source.old && { old: source.old }) } : null
      }
      const { data, error } = await this.db.from('items').upsert(row).select(COLUMNS).single()
      if (error) throw error
      if (photo) await this.discard(photosOf(item).filter((p) => !photosOf(row).includes(p)))
      return (await this.withLinks([data as Item]))[0]!
    } catch (e) {
      await this.discard(added)
      throw e
    }
  }

  async removeItem(item: Item) {
    const { error } = await this.db.from('items').delete().eq('id', item.id)
    if (error) throw error
    await this.discard(photosOf(item))
  }

  async saveOutfit(o: Outfit) {
    const { error } = await this.db.rpc('save_outfit', { outfit_id: o.id, outfit_name: o.name, is_future: o.future, item_ids: o.pieces, arrangement: o.layout ?? null, backdrop: o.background ? withoutLink(o.background) : null, about: o.note ?? '', labels: o.tags ?? null, from_idea: o.madeFrom ?? null })
    if (error) throw error
  }

  async addPhoto(photo: Blob) {
    const path = await this.upload(photo)
    await this.shelf.keepPhoto(path, photo)
    return { photo: path, photoUrl: URL.createObjectURL(photo) }
  }

  dropPhoto = (path: string) => this.discard([path])

  async removeOutfit(id: string) {
    const { error } = await this.db.from('outfits').delete().eq('id', id)
    if (error) throw error
  }

  async setFavorite(outfitId: string, favorite: boolean) {
    const { error } = await this.db.from('outfits').update({ favorite }).eq('id', outfitId)
    if (error) throw error
  }

  async saveProfile({ photoUrl: _url, ...profile }: Profile, photo: PhotoChange) {
    const row = { ...profile }
    try {
      if (photo) {
        row.photo = await this.upload(photo)
        await this.shelf.keepPhoto(row.photo, photo)
      } else if (photo === null) row.photo = null
      // Others get a copy, because the bucket with the original stays closed to them.
      if (photo === null) row.shared = null
      else if (row.username && row.photo && (photo || !row.shared)) row.shared = await this.upload(photo ?? (await this.openPhoto(row.photo)), SHARED)
      const { error } = await this.db.rpc('save_profile', { new_name: row.name, new_about: row.about, new_photo: row.photo ?? null, new_username: row.username ?? null, new_shared: row.shared ?? null, new_public: !!row.open })
      if (error) throw error.code === '23505' ? new Error('This username is taken. Try another one.') : error
    } catch (e) {
      if (row.photo !== profile.photo) await this.discard([row.photo])
      if (row.shared !== profile.shared) await this.discard([row.shared], SHARED)
      throw e
    }
    if (row.photo !== profile.photo) await this.discard([profile.photo])
    if (row.shared !== profile.shared) await this.discard([profile.shared], SHARED)
    return (await this.withLinks([row as Profile]))[0]!
  }

  /** The app's own covers have no link, because they come with the app. */
  private async withCover(p: Profile): Promise<Profile> {
    const [cover] = p.cover?.includes('/') ? await this.withLinks([{ photo: p.cover } as { photo: string; photoUrl?: string }], SHARED) : []
    return { ...p, coverUrl: cover?.photoUrl }
  }

  async saveCover(profile: Profile, cover: string | Blob) {
    const path = typeof cover === 'string' ? cover : await this.upload(cover, SHARED)
    if (typeof cover !== 'string') await this.shelf.keepPhoto(path, cover)
    const { error } = await this.db.from('bios').update({ cover: path }).eq('user_id', this.userId)
    if (error) {
      if (path !== cover) await this.discard([path], SHARED)
      throw error
    }
    if (profile.cover?.includes('/') && profile.cover !== path) await this.discard([profile.cover], SHARED)
    return this.withCover({ ...profile, cover: path })
  }

  async pinPost(id: string, on: boolean) {
    // The database fills in its own time.
    const { error } = await this.db.from('posts').update({ pinned_at: on ? 'now' : null }).eq('id', id)
    if (error) throw error
  }

  async addPost(post: Omit<Post, 'photo'>, picture: Blob) {
    const photo = await this.upload(picture, SHARED)
    await this.shelf.keepPhoto(photo, picture)
    const { photoUrl: _url, created_at: _now, ...row } = post
    const { data, error } = await this.db.from('posts').insert({ ...row, photo }).select(POST).single()
    if (error) {
      await this.discard([photo], SHARED)
      throw error
    }
    return (await this.withLinks([data as Post], SHARED))[0]!
  }

  async addQuestion(name: string, names: [string, string], pictures: [Blob, Blob], [first, other]: [PostPiece[], PieceFacts[]]) {
    const added: string[] = []
    try {
      for (const p of pictures) {
        const path = await this.upload(p, SHARED)
        added.push(path)
        await this.shelf.keepPhoto(path, p)
      }
      const { data, error } = await this.db.from('posts').insert({ name, photo: added[0], pieces: first, second: { photo: added[1], names, pieces: other } }).select(POST).single()
      if (error) throw error
      return (await this.withPictures([data as Post]))[0]!
    } catch (e) {
      await this.discard(added, SHARED)
      throw e
    }
  }

  async updatePost({ id, name, caption, pieces, photo: before }: Post, picture: Blob, toTop: boolean) {
    const photo = await this.upload(picture, SHARED)
    await this.shelf.keepPhoto(photo, picture)
    // The database fills in its own time for "now".
    const { data, error } = await this.db.from('posts').update({ name, caption, pieces, photo, ...(toTop && { created_at: 'now' }) }).eq('id', id).select(POST).single()
    if (error) {
      await this.discard([photo], SHARED)
      throw error
    }
    await this.discard([before], SHARED)
    return (await this.withLinks([data as Post], SHARED))[0]!
  }

  async removePost(post: Post) {
    const { error } = await this.db.from('posts').delete().eq('id', post.id)
    if (error) throw error
    await this.discard([post.photo, post.second?.photo], SHARED)
  }

  async saveIdea({ photoUrl: _url, ...idea }: Idea, photo?: Blob) {
    const row = { ...idea }
    if (photo) {
      row.photo = await this.upload(photo)
      await this.shelf.keepPhoto(row.photo, photo)
    }
    const { error } = await this.db.from('ideas').upsert(row)
    if (error) {
      if (photo) await this.discard([row.photo])
      throw error
    }
    if (photo) await this.discard([idea.photo])
    return (await this.withLinks<Idea>([row]))[0]!
  }

  async removeIdea(idea: Idea) {
    const { error } = await this.db.from('ideas').delete().eq('id', idea.id)
    if (error) throw error
    await this.discard([idea.photo])
  }

  async saveCollection({ id, name, holds }: Collection) {
    const { error } = await this.db.from('collections').upsert({ user_id: this.userId, id, name, holds })
    if (error) throw error
  }

  async removeCollection(id: string) {
    const { error } = await this.db.from('collections').delete().eq('id', id)
    if (error) throw error
  }

  async collect({ id, holds }: Collection, members: string[], on: boolean) {
    const [table, column] = holds === 'pieces' ? ['collection_items', 'item_id'] : ['collection_ideas', 'idea_id']
    const { error } = on
      ? await this.db.from(table!).upsert(members.map((m) => ({ user_id: this.userId, collection_id: id, [column!]: m })), { onConflict: `collection_id,${column}`, ignoreDuplicates: true })
      : await this.db.from(table!).delete().eq('collection_id', id).in(column!, members)
    if (error) throw error
  }

  async savePlan(day: string, { outfit, event, worn }: Plan) {
    const { error } = await this.db.from('plans').upsert({ user_id: this.userId, day, outfit_id: outfit, event_id: event ?? null, worn: !!worn })
    if (error) throw error
  }

  async removePlan(day: string, outfitId: string) {
    const { error } = await this.db.from('plans').delete().eq('day', day).eq('outfit_id', outfitId)
    if (error) throw error
  }

  async saveWorn(day: string, pieces: string[]) {
    const { error } = await this.db.rpc('save_worn', { worn_day: day, item_ids: pieces })
    if (error) throw error
  }

  async saveEvent(event: Event) {
    const { error } = await this.db.from('events').upsert({ user_id: this.userId, ...event })
    if (error) throw error
  }

  async removeEvent(id: string) {
    const { error } = await this.db.from('events').delete().eq('id', id)
    if (error) throw error
  }

  async saveSettings(settings: Settings) {
    const { error } = await this.db.from('profiles').upsert({ user_id: this.userId, settings })
    if (error) throw error
  }

  async addType(name: string, slot: Slot) {
    const { data, error } = await this.db.from('clothing_types').insert({ name, slot }).select('id, name, slot').single()
    if (error) throw error
    return data as ClothingType
  }
}
