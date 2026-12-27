import { type Plan, type Plans, readPlans, withoutEvent, withoutOutfit, withoutPlan, withPlan } from '../calendar'
import { type Collection, withMembers, withoutMember } from '../collections'
import type { Event } from '../events'
import type { Outfit } from '../outfit'
import { type Background, withoutLink } from '../background'
import { newestFirst, type PieceFacts, type Post, type PostPiece, type Second } from '../post'
import { DEFAULT_SETTINGS, type Settings } from '../sizes'
import { type ClothingType, type Item, photosOf, type Slot } from '../wardrobe'
import type { Wears } from '../worn'
import { type Contents, type Idea, type NewPhoto, NO_PROFILE, type PhotoChange, type Profile, type Store } from './store'

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
  })

type Row = Omit<Item, 'photoUrl'> & { created: number }
type OutfitRow = Outfit & { created: number }

/** Keeps everything in this browser. Used for development and tests when Supabase is not set up. */
export class LocalStore implements Store {
  private db = (() => {
    const open = indexedDB.open('my-wardrobe', 2)
    open.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) {
        open.result.createObjectStore('items', { keyPath: 'id' })
        open.result.createObjectStore('types', { keyPath: 'id' })
        open.result.createObjectStore('photos')
      }
      if (oldVersion < 2) open.result.createObjectStore('outfits', { keyPath: 'id' })
    }
    return done(open)
  })()

  private async table(name: string, mode: IDBTransactionMode = 'readonly') {
    return (await this.db).transaction(name, mode).objectStore(name)
  }

  // Everything is on this device already.
  recall = () => Promise.resolve(undefined)
  remember = (_all: Contents) => Promise.resolve()

  async load() {
    const rows: Row[] = await done((await this.table('items')).getAll())
    const types: ClothingType[] = await done((await this.table('types')).getAll())
    const fits: OutfitRow[] = await done((await this.table('outfits')).getAll())
    rows.sort((a, b) => b.created - a.created)
    fits.sort((a, b) => b.created - a.created)
    return { items: await Promise.all(rows.map((r) => this.show(r))), types, outfits: await Promise.all(fits.map(async ({ created: _created, ...o }) => ({ ...o, background: o.background && (await this.withPicture(o.background)) }))), settings: { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('settings') ?? '{}') }, plans: this.plans, wears: this.wears, events: this.events, ideas: await Promise.all(this.ideas.map((i) => this.withPicture(i))), collections: this.collections, posts: await Promise.all(this.posts.map((p) => this.withPictures(p))), profile: await this.withCover(await this.withPicture(JSON.parse(localStorage.getItem('profile') ?? 'null') ?? NO_PROFILE)) }
  }

  private async withPicture<T extends Profile | Idea | Post | Second | Background>(x: T): Promise<T> {
    const blob: Blob | undefined = x.photo ? await done((await this.table('photos')).get(x.photo)) : undefined
    return { ...x, photoUrl: blob && URL.createObjectURL(blob) }
  }

  async saveProfile({ photoUrl: _url, ...profile }: Profile, photo: PhotoChange) {
    const next = { ...profile, ...(photo !== undefined && { photo: photo && 'profile' }) }
    if (photo) await done((await this.table('photos', 'readwrite')).put(photo, 'profile'))
    localStorage.setItem('profile', JSON.stringify(next))
    return this.withCover(await this.withPicture(next))
  }

  async saveCover({ coverUrl: _url, ...profile }: Profile, cover: string | Blob) {
    if (typeof cover !== 'string') await done((await this.table('photos', 'readwrite')).put(cover, 'me/cover'))
    const saved = { ...profile, cover: typeof cover === 'string' ? cover : 'me/cover' }
    localStorage.setItem('profile', JSON.stringify({ ...saved, photoUrl: undefined }))
    return this.withCover(saved)
  }

  private async withCover(p: Profile): Promise<Profile> {
    const blob: Blob | undefined = p.cover?.includes('/') ? await done((await this.table('photos')).get(p.cover)) : undefined
    return { ...p, coverUrl: blob && URL.createObjectURL(blob) }
  }

  async setFavorite(outfitId: string, favorite: boolean) {
    const row: OutfitRow = await done((await this.table('outfits')).get(outfitId))
    await done((await this.table('outfits', 'readwrite')).put({ ...row, favorite }))
  }

  private get ideas(): Idea[] {
    return JSON.parse(localStorage.getItem('ideas') ?? '[]')
  }
  private set ideas(ideas: Idea[]) {
    localStorage.setItem('ideas', JSON.stringify(ideas))
  }

  async saveIdea({ photoUrl: _url, ...idea }: Idea, photo?: Blob) {
    const next = { ...idea, photo: photo ? await this.keep(photo) : idea.photo }
    const all = this.ideas
    this.ideas = all.some((i) => i.id === idea.id) ? all.map((i) => (i.id === idea.id ? next : i)) : [next, ...all]
    if (photo) await this.discard([idea.photo])
    return this.withPicture<Idea>(next)
  }

  async removeIdea(idea: Idea) {
    this.ideas = this.ideas.filter((i) => i.id !== idea.id)
    this.collections = withoutMember(this.collections, idea.id)
    await this.discard([idea.photo])
  }

  private get collections(): Collection[] {
    return JSON.parse(localStorage.getItem('collections') ?? '[]')
  }
  private set collections(all: Collection[]) {
    localStorage.setItem('collections', JSON.stringify(all))
  }

  async saveCollection(c: Collection) {
    const all = this.collections
    this.collections = all.some((x) => x.id === c.id) ? all.map((x) => (x.id === c.id ? { ...x, name: c.name } : x)) : [{ ...c, members: [] }, ...all]
  }

  async removeCollection(id: string) {
    this.collections = this.collections.filter((c) => c.id !== id)
  }

  async collect({ id }: Collection, members: string[], on: boolean) {
    this.collections = withMembers(this.collections, id, members, on)
  }

  private get posts(): Post[] {
    return JSON.parse(localStorage.getItem('posts') ?? '[]')
  }

  async addPost(post: Omit<Post, 'photo'>, picture: Blob) {
    const row: Post = { ...post, photo: await this.keep(picture) }
    localStorage.setItem('posts', JSON.stringify([row, ...this.posts]))
    return this.withPicture(row)
  }

  private async withPictures(p: Post): Promise<Post> {
    return { ...(await this.withPicture(p)), second: p.second && (await this.withPicture(p.second)) }
  }

  async addQuestion(name: string, names: [string, string], [first, second]: [Blob, Blob], [pieces, others]: [PostPiece[], PieceFacts[]]) {
    const row: Post = { id: crypto.randomUUID(), name, caption: '', pieces, created_at: new Date().toISOString(), photo: await this.keep(first), second: { photo: await this.keep(second), names, pieces: others } }
    localStorage.setItem('posts', JSON.stringify([row, ...this.posts]))
    return this.withPictures(row)
  }

  async updatePost({ photoUrl: _url, ...post }: Post, picture: Blob, toTop: boolean) {
    const row: Post = { ...post, photo: await this.keep(picture), ...(toTop && { created_at: new Date().toISOString() }) }
    localStorage.setItem('posts', JSON.stringify(newestFirst(this.posts.map((p) => (p.id === post.id ? row : p)))))
    await this.discard([post.photo])
    return this.withPicture(row)
  }

  async removePost(post: Post) {
    localStorage.setItem('posts', JSON.stringify(this.posts.filter((p) => p.id !== post.id)))
    await this.discard([post.photo, post.second?.photo])
  }

  async pinPost(id: string, on: boolean) {
    localStorage.setItem('posts', JSON.stringify(this.posts.map((p) => (p.id === id ? { ...p, pinned_at: on ? new Date().toISOString() : null } : p))))
  }

  private get plans(): Plans {
    return readPlans(JSON.parse(localStorage.getItem('plans') ?? '{}'), this.wears)
  }
  private set plans(plans: Plans) {
    localStorage.setItem('plans', JSON.stringify(plans))
  }

  private get wears(): Wears {
    return JSON.parse(localStorage.getItem('wears') ?? '{}')
  }

  async saveWorn(day: string, pieces: string[]) {
    const { [day]: _before, ...rest } = this.wears
    localStorage.setItem('wears', JSON.stringify(pieces.length ? { ...rest, [day]: pieces } : rest))
  }

  private async show({ created: _created, ...item }: Row): Promise<Item> {
    if (!item.photo) return item
    const blob: Blob | undefined = await done((await this.table('photos')).get(item.photo))
    return blob ? { ...item, photoUrl: URL.createObjectURL(blob) } : item
  }

  private async keep(photo: Blob) {
    const id = crypto.randomUUID() + (photo.type === 'image/jpeg' ? '.jpg' : '')
    await done((await this.table('photos', 'readwrite')).put(photo, id))
    return id
  }

  private async discard(ids: (string | null | undefined)[]) {
    for (const id of ids) if (id) await done((await this.table('photos', 'readwrite')).delete(id))
  }

  async openPhoto(id: string): Promise<Blob> {
    return done((await this.table('photos')).get(id))
  }

  async saveItem({ photoUrl: _url, ...item }: Item, photo?: NewPhoto) {
    const before: Row | undefined = await done((await this.table('items')).get(item.id))
    const row: Row = { ...item, created: before?.created ?? Date.now() }
    if (photo) {
      const { source } = photo
      row.photo = await this.keep(photo.picture)
      row.source = source ? { photo: typeof source.photo === 'string' ? source.photo : await this.keep(source.photo), ...source.box, ...(source.old && { old: source.old }) } : null
      await this.discard(photosOf(before).filter((p) => !photosOf(row).includes(p)))
    }
    await done((await this.table('items', 'readwrite')).put(row))
    return this.show(row)
  }

  async removeItem(item: Item) {
    await done((await this.table('items', 'readwrite')).delete(item.id))
    await this.discard(photosOf(item))
    this.collections = withoutMember(this.collections, item.id)
    const fits: OutfitRow[] = await done((await this.table('outfits')).getAll())
    for (const o of fits.filter((f) => f.pieces.includes(item.id)))
      await done((await this.table('outfits', 'readwrite')).put({ ...o, pieces: o.pieces.filter((id) => id !== item.id) }))
  }

  async saveOutfit(outfit: Outfit) {
    const before: OutfitRow | undefined = await done((await this.table('outfits')).get(outfit.id))
    await done((await this.table('outfits', 'readwrite')).put({ ...outfit, background: outfit.background && withoutLink(outfit.background), created: before?.created ?? Date.now() }))
  }

  async addPhoto(photo: Blob) {
    return { photo: await this.keep(photo), photoUrl: URL.createObjectURL(photo) }
  }

  dropPhoto = (path: string) => this.discard([path])

  async removeOutfit(id: string) {
    await done((await this.table('outfits', 'readwrite')).delete(id))
    this.plans = withoutOutfit(this.plans, id)
  }

  async savePlan(day: string, plan: Plan) {
    this.plans = withPlan(this.plans, day, plan)
  }

  async removePlan(day: string, outfitId: string) {
    this.plans = withoutPlan(this.plans, day, outfitId)
  }

  private get events(): Event[] {
    return JSON.parse(localStorage.getItem('events') ?? '[]')
  }

  async saveEvent(event: Event) {
    localStorage.setItem('events', JSON.stringify([event, ...this.events.filter((e) => e.id !== event.id)]))
  }

  async removeEvent(id: string) {
    localStorage.setItem('events', JSON.stringify(this.events.filter((e) => e.id !== id)))
    this.plans = withoutEvent(this.plans, id)
  }

  async saveSettings(settings: Settings) {
    localStorage.setItem('settings', JSON.stringify(settings))
  }

  async addType(name: string, slot: Slot) {
    const t: ClothingType = { id: crypto.randomUUID(), name, slot }
    await done((await this.table('types', 'readwrite')).put(t))
    return t
  }
}
