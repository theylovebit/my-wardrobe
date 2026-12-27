import { readPlans } from '../calendar'
import { forgetWeather } from '../weather'
import type { Contents } from './store'

const PREFIX = 'wardrobe-'
const HOME = `${import.meta.env.BASE_URL}kept/`
const CONTENTS = `${HOME}contents.json`

/** A copy of the wardrobe on this device, so that it opens at once and without a connection. Nothing breaks if the browser refuses to keep it. */
export class Shelf {
  private cache: Promise<Cache | undefined>
  private links = new Map<string, string>()

  constructor(userId: string) {
    this.cache = (globalThis.caches?.open(PREFIX + userId) ?? Promise.resolve(undefined)).catch(() => undefined)
  }

  private async read(key: string) {
    return (await this.cache)?.match(key).catch(() => undefined)
  }

  private async write(key: string, body: BodyInit) {
    await (await this.cache)?.put(key, new Response(body)).catch(() => {})
  }

  /** A link to a kept photo, if it is here. */
  async link(path: string): Promise<string | undefined> {
    const known = this.links.get(path)
    if (known) return known
    const blob = await (await this.read(HOME + path))?.blob()
    // Another call may have made the link in the meantime.
    if (blob && !this.links.has(path)) this.links.set(path, URL.createObjectURL(blob))
    return this.links.get(path)
  }

  keepPhoto = (path: string, photo: Blob) => this.write(HOME + path, photo)

  /** Fetches photos that are not here yet, one by one so that nothing else has to wait. */
  async fetchPhotos(links: Map<string, string>) {
    for (const [path, url] of links) {
      try {
        const res = await fetch(url)
        if (res.ok) await this.keepPhoto(path, await res.blob())
      } catch {
        return
      }
    }
  }

  /** Drops photos that are no longer used. */
  async tidy(paths: string[]) {
    const cache = await this.cache
    const wanted = new Set(paths.map((p) => new URL(HOME + p, location.href).href))
    for (const { url } of (await cache?.keys().catch(() => [])) ?? []) if (!url.endsWith(CONTENTS) && !wanted.has(url)) await cache!.delete(url).catch(() => {})
  }

  keepContents = (all: Contents) => this.write(CONTENTS, JSON.stringify(all, (key, value) => (key === 'photoUrl' ? undefined : value)))

  async contents(): Promise<Contents | undefined> {
    try {
      const all = (await (await this.read(CONTENTS))?.json()) as Contents | undefined
      if (!all) return
      const show = async <T extends { photo?: string | null }>(x: T) => ({ ...x, photoUrl: x.photo ? await this.link(x.photo) : undefined })
      // A copy from an older version of the app can lack the newer parts.
      return { ...all, wears: all.wears ?? {}, plans: readPlans(all.plans, all.wears ?? {}), events: all.events ?? [], collections: all.collections ?? [], items: await Promise.all(all.items.map(show)), profile: await show(all.profile), ideas: await Promise.all((all.ideas ?? []).map(show)), posts: await Promise.all((all.posts ?? []).map(async (p) => ({ ...(await show(p)), second: p.second && (await show(p.second)) }))) }
    } catch {
      return
    }
  }
}

/** Removes every copy from this device. */
export async function clearShelves() {
  forgetWeather()
  for (const name of (await globalThis.caches?.keys()) ?? []) if (name.startsWith(PREFIX)) await caches.delete(name)
}
