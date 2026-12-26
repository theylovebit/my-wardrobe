import type { ClothingType, Item, Slot } from '../wardrobe'
import type { PhotoChange, Store } from './store'

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
  })

type Row = Omit<Item, 'photoUrl'> & { created: number }

/** Keeps everything in this browser. Used for development and tests when Supabase is not set up. */
export class LocalStore implements Store {
  private db = (() => {
    const open = indexedDB.open('my-wardrobe', 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('items', { keyPath: 'id' })
      open.result.createObjectStore('types', { keyPath: 'id' })
      open.result.createObjectStore('photos')
    }
    return done(open)
  })()

  private async table(name: string, mode: IDBTransactionMode = 'readonly') {
    return (await this.db).transaction(name, mode).objectStore(name)
  }

  async load() {
    const rows: Row[] = await done((await this.table('items')).getAll())
    const types: ClothingType[] = await done((await this.table('types')).getAll())
    rows.sort((a, b) => b.created - a.created)
    return { items: await Promise.all(rows.map((r) => this.show(r))), types }
  }

  private async show({ created: _created, ...item }: Row): Promise<Item> {
    if (!item.photo) return item
    const blob: Blob | undefined = await done((await this.table('photos')).get(item.photo))
    return blob ? { ...item, photoUrl: URL.createObjectURL(blob) } : item
  }

  async saveItem({ photoUrl: _url, ...item }: Item, photo: PhotoChange) {
    const before: Row | undefined = await done((await this.table('items')).get(item.id))
    const row: Row = { ...item, created: before?.created ?? Date.now() }
    if (photo !== undefined) {
      row.photo = photo ? crypto.randomUUID() : null
      if (photo) await done((await this.table('photos', 'readwrite')).put(photo, row.photo!))
      if (before?.photo) await done((await this.table('photos', 'readwrite')).delete(before.photo))
    }
    await done((await this.table('items', 'readwrite')).put(row))
    return this.show(row)
  }

  async removeItem(item: Item) {
    await done((await this.table('items', 'readwrite')).delete(item.id))
    if (item.photo) await done((await this.table('photos', 'readwrite')).delete(item.photo))
  }

  async addType(name: string, slot: Slot) {
    const t: ClothingType = { id: crypto.randomUUID(), name, slot }
    await done((await this.table('types', 'readwrite')).put(t))
    return t
  }
}
