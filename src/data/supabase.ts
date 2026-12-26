import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { ClothingType, Item, Slot } from '../wardrobe'
import type { PhotoChange, Store } from './store'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
export const supabase = url && key ? createClient(url, key) : null

const BUCKET = 'clothes'
const LINK_SECONDS = 60 * 60 * 24
const COLUMNS = 'id, name, kind, owned, details, photo'
const EXTENSION: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }

export class SupabaseStore implements Store {
  constructor(
    private db: SupabaseClient,
    private userId: string,
  ) {}

  async load() {
    const [items, types] = await Promise.all([
      this.db.from('items').select(COLUMNS).order('created_at', { ascending: false }),
      this.db.from('clothing_types').select('id, name, slot').order('name'),
    ])
    if (items.error) throw items.error
    if (types.error) throw types.error
    return { items: await this.withLinks(items.data as Item[]), types: types.data as ClothingType[] }
  }

  private async withLinks(items: Item[]): Promise<Item[]> {
    const paths = items.flatMap((i) => i.photo ?? [])
    if (!paths.length) return items
    const { data, error } = await this.db.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS)
    if (error) throw error
    const links = new Map(data.map((d) => [d.path, d.signedUrl]))
    return items.map((i) => ({ ...i, photoUrl: (i.photo && links.get(i.photo)) || undefined }))
  }

  async saveItem({ photoUrl: _url, ...item }: Item, photo: PhotoChange) {
    const old = item.photo
    const row = { ...item }
    if (photo) {
      row.photo = `${this.userId}/${crypto.randomUUID()}.${EXTENSION[photo.type] ?? 'jpg'}`
      const up = await this.db.storage.from(BUCKET).upload(row.photo, photo, { contentType: photo.type, cacheControl: '31536000' })
      if (up.error) throw up.error
    } else if (photo === null) row.photo = null

    const { data, error } = await this.db.from('items').upsert(row).select(COLUMNS).single()
    if (error) {
      if (photo) await this.db.storage.from(BUCKET).remove([row.photo!])
      throw error
    }
    // The piece is safe by now. A leftover old photo is harmless, so a failure here is ignored.
    if (old && old !== row.photo) await this.db.storage.from(BUCKET).remove([old])
    return (await this.withLinks([data as Item]))[0]!
  }

  async removeItem(item: Item) {
    const { error } = await this.db.from('items').delete().eq('id', item.id)
    if (error) throw error
    if (item.photo) await this.db.storage.from(BUCKET).remove([item.photo])
  }

  async addType(name: string, slot: Slot) {
    const { data, error } = await this.db.from('clothing_types').insert({ name, slot }).select('id, name, slot').single()
    if (error) throw error
    return data as ClothingType
  }
}
