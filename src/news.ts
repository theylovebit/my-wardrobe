import type { News, Someone } from './data/social'

/** Several people doing the same thing to the same post, as one line. */
export interface NewsGroup extends Omit<News, 'who' | 'face'> {
  who: Someone[]
  /** The reactions they sent, each once. */
  faces: number[]
}
export interface NewsPart {
  title: 'New' | 'This week' | 'Earlier'
  rows: NewsGroup[]
}

const WEEK = 7 * 24 * 3600_000
/** Sorts news into parts and puts the same kind of thing about one post together. `fresh` says what is new on this visit. */
export function partsOf(news: News[], fresh: (n: News) => boolean, now = Date.now()): NewsPart[] {
  const parts: NewsPart[] = [{ title: 'New', rows: [] }, { title: 'This week', rows: [] }, { title: 'Earlier', rows: [] }]
  const groups = new Map<string, NewsGroup>()
  for (const { who, face, ...n } of news) {
    const part = fresh({ who, ...n }) ? 0 : now - Date.parse(n.at) < WEEK ? 1 : 2
    const joins = n.postId && ['like', 'reaction', 'vote'].includes(n.kind)
    const key = [part, n.kind, n.postId, n.choice].join(' ')
    const group = joins && groups.get(key)
    if (group) {
      if (!group.who.some((w) => w.id === who.id)) group.who.push(who)
      if (face && !group.faces.includes(face)) group.faces.push(face)
      continue
    }
    const row: NewsGroup = { ...n, who: [who], faces: face ? [face] : [] }
    if (joins) groups.set(key, row)
    parts[part]!.rows.push(row)
  }
  return parts.filter((p) => p.rows.length)
}

/** Names in a sentence. From four people on, only two are named. */
export function namesOf(who: Pick<Someone, 'name' | 'username'>[]): string {
  const names = who.map((w) => w.name || w.username)
  if (names.length > 3) return `${names[0]}, ${names[1]} and ${names.length - 2} others`
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!
}
