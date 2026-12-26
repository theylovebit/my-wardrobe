import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Outfit } from '../outfit'
import { DEFAULT_SETTINGS, type Settings } from '../sizes'
import type { ClothingType, Item, Slot } from '../wardrobe'
import type { Wears } from '../worn'
import { Shelf } from './shelf'
import { type Contents, type Idea, type NewPhoto, NO_PROFILE, type PhotoChange, type Profile, type Store } from './store'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// Links from emails end in a note about what happened. It is read here, before it is cleared from the address.
const arrival = new URLSearchParams(location.hash.slice(1))
/** The person came from the link in a "forgot password" email. */
export const cameToReset = arrival.get('type') === 'recovery'
export const linkFailed = arrival.has('error_code')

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
const LINK_SECONDS = 60 * 60 * 24
const COLUMNS = 'id, name, kind, owned, details, photo, source, to_buy, favorite, bought'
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
    const [items, types, outfits, profile, plans, worn, ideas] = await Promise.all([
      this.db.from('items').select(COLUMNS).order('created_at', { ascending: false }),
      this.db.from('clothing_types').select('id, name, slot').order('name'),
      this.db.from('outfits').select('id, name, future, favorite, layout, outfit_items (item_id, position)').order('created_at', { ascending: false }),
      this.db.from('profiles').select('settings, name, about, photo').maybeSingle(),
      this.db.from('plans').select('day, outfit_id').order('day', { ascending: false }),
      this.db.from('wears').select('day, item_id').order('day', { ascending: false }),
      this.db.from('ideas').select('id, name, note, photo').order('created_at', { ascending: false }),
    ])
    if (items.error) throw items.error
    if (types.error) throw types.error
    if (outfits.error) throw outfits.error
    if (profile.error) throw profile.error
    if (plans.error) throw plans.error
    if (worn.error) throw worn.error
    if (ideas.error) throw ideas.error
    const wears: Wears = {}
    for (const w of worn.data) (wears[w.day as string] ??= []).push(w.item_id as string)
    const { settings: _settings, ...person } = profile.data ?? { ...NO_PROFILE, settings: {} }
    const [shown, me, looks] = await Promise.all([this.withLinks(items.data as Item[]), this.withLinks([person as Profile]), this.withLinks(ideas.data as Idea[])])
    void this.shelf.tidy([...shown, me[0]!, ...looks].flatMap((x) => x.photo ?? []))
    return {
      items: shown,
      profile: me[0]!,
      wears,
      ideas: looks,
      types: types.data as ClothingType[],
      settings: { ...DEFAULT_SETTINGS, ...(profile.data?.settings as Partial<Settings> | undefined) },
      plans: Object.fromEntries(plans.data.map((p) => [p.day as string, p.outfit_id as string])),
      outfits: outfits.data.map(({ outfit_items, ...o }): Outfit => ({
        ...o,
        pieces: outfit_items.sort((a, b) => a.position - b.position).map((p) => p.item_id as string),
      })),
    }
  }

  private async withLinks<T extends { photo?: string | null; photoUrl?: string }>(items: T[]): Promise<T[]> {
    const paths = items.flatMap((i) => i.photo ?? [])
    if (!paths.length) return items
    const links = new Map(await Promise.all(paths.map(async (p) => [p, await this.shelf.link(p)] as const)))
    const missing = paths.filter((p) => !links.get(p))
    if (missing.length) {
      const { data, error } = await this.db.storage.from(BUCKET).createSignedUrls(missing, LINK_SECONDS)
      if (error) throw error
      const found = new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])))
      found.forEach((link, path) => links.set(path, link))
      void this.shelf.fetchPhotos(found)
    }
    return items.map((i) => ({ ...i, photoUrl: (i.photo && links.get(i.photo)) || undefined }))
  }

  private async upload(photo: Blob): Promise<string> {
    const path = `${this.userId}/${crypto.randomUUID()}.${EXTENSION[photo.type] ?? 'jpg'}`
    const { error } = await this.db.storage.from(BUCKET).upload(path, photo, { contentType: photo.type, cacheControl: '31536000' })
    if (error) throw error
    return path
  }

  /** Leftover files are harmless, so a failure here is ignored. */
  private async discard(paths: (string | null | undefined)[]) {
    const gone = paths.filter((p) => !!p) as string[]
    if (gone.length) await this.db.storage.from(BUCKET).remove(gone)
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
        row.source = source ? { photo: typeof source.photo === 'string' ? source.photo : await add(source.photo), ...source.box } : null
      }
      const { data, error } = await this.db.from('items').upsert(row).select(COLUMNS).single()
      if (error) throw error
      if (photo) await this.discard([item.photo, item.source?.photo].filter((p) => p !== row.source?.photo))
      return (await this.withLinks([data as Item]))[0]!
    } catch (e) {
      await this.discard(added)
      throw e
    }
  }

  async removeItem(item: Item) {
    const { error } = await this.db.from('items').delete().eq('id', item.id)
    if (error) throw error
    await this.discard([item.photo, item.source?.photo])
  }

  async saveOutfit(o: Outfit) {
    const { error } = await this.db.rpc('save_outfit', { outfit_id: o.id, outfit_name: o.name, is_future: o.future, item_ids: o.pieces, arrangement: o.layout ?? null })
    if (error) throw error
  }

  async removeOutfit(id: string) {
    const { error } = await this.db.from('outfits').delete().eq('id', id)
    if (error) throw error
  }

  async setFavorite(outfitId: string, favorite: boolean) {
    const { error } = await this.db.from('outfits').update({ favorite }).eq('id', outfitId)
    if (error) throw error
  }

  async saveProfile({ photoUrl: _url, ...profile }: Profile, photo: PhotoChange) {
    const old = profile.photo
    const row = { ...profile }
    if (photo) {
      row.photo = await this.upload(photo)
      await this.shelf.keepPhoto(row.photo, photo)
    }
    else if (photo === null) row.photo = null
    const { error } = await this.db.from('profiles').upsert({ ...row, user_id: this.userId })
    if (error) {
      if (photo) await this.discard([row.photo])
      throw error
    }
    if (old !== row.photo) await this.discard([old])
    return (await this.withLinks([row as Profile]))[0]!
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

  async savePlan(day: string, outfitId: string | null) {
    const plans = this.db.from('plans')
    const { error } = await (outfitId ? plans.upsert({ user_id: this.userId, day, outfit_id: outfitId }) : plans.delete().eq('day', day))
    if (error) throw error
  }

  async saveWorn(day: string, pieces: string[]) {
    const { error } = await this.db.rpc('save_worn', { worn_day: day, item_ids: pieces })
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
