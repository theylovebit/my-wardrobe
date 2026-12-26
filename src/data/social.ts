import type { SupabaseClient } from '@supabase/supabase-js'
import type { Post } from '../post'

/** What everyone signed in can see of someone. */
export interface Someone {
  id: string
  username: string
  name: string
  open: boolean
  photo?: string | null
  /** A link to the picture, made when loading. */
  photoUrl?: string
}
export interface FriendPost extends Post {
  by: Someone
  liked: boolean
  saved: boolean
}
export type Tie = 'none' | 'asked' | 'following'
export interface PersonPage {
  person: Someone
  about: string
  tie: Tie
  /** Left out when the profile is closed to whoever is looking. */
  posts?: FriendPost[]
  /** Only when the person shows them, and there are any. */
  saved: FriendPost[]
  favorites: FriendPost[]
}
export interface Link {
  who: Someone
  accepted: boolean
}
/** Everyone the person has something to do with. */
export interface Circle {
  following: Link[]
  followers: Link[]
  blocked: Someone[]
}
/** Something that happened between people. */
export interface News {
  id: string
  kind: 'follower' | 'accepted' | 'like'
  who: Someone
  at: string
  /** Not seen before. */
  fresh: boolean
  /** The person's own post that was liked. */
  postId?: string
}
export const NO_CIRCLE: Circle = { following: [], followers: [], blocked: [] }
export interface Shown {
  saved: boolean
  favorites: boolean
}
export interface Invite {
  email: string
  joined: boolean
}
export const PAGE = 24

export interface Social {
  find(text: string): Promise<Someone[]>
  open(id: string): Promise<PersonPage>
  circle(): Promise<Circle>
  /** New followers, accepted requests and likes, newest first. Requests are in the circle. */
  news(): Promise<News[]>
  /** Everything up to this time has been seen. */
  sawNews(until: string): Promise<void>
  /** Posts of the people one follows, newest first. `before` gives the ones older than that. */
  feed(before?: string): Promise<FriendPost[]>
  /** Posts that the person saved. */
  saved(): Promise<FriendPost[]>
  likedBy(postId: string): Promise<Someone[]>
  follow(id: string): Promise<void>
  /** Also takes back a request. */
  unfollow(id: string): Promise<void>
  accept(id: string): Promise<void>
  /** Declines a request, or takes someone out of the followers. */
  removeFollower(id: string): Promise<void>
  block(id: string): Promise<void>
  unblock(id: string): Promise<void>
  setLiked(postId: string, on: boolean): Promise<void>
  setSaved(postId: string, on: boolean): Promise<void>
  shown(): Promise<Shown>
  setShown(shown: Shown): Promise<void>
  /** Whether this person looks after the invite list. */
  canInvite(): Promise<boolean>
  invites(): Promise<Invite[]>
  invite(email: string): Promise<void>
  uninvite(email: string): Promise<void>
  /** Deletes the login and everything that was saved. */
  deleteAccount(): Promise<void>
}

const SHARED = 'shared'
/** Short, because someone who is no longer a follower could still have the link. */
const LINK_SECONDS = 60 * 60
const PERSON = 'id:user_id, username, name, photo, open:is_public'
const POST = `id, name, caption, photo, pieces, created_at, by:people!posts_user_id_fkey (${PERSON})`

type Answer<T> = PromiseLike<{ data: T; error: unknown }>
async function ask<T>(answer: Answer<T>): Promise<NonNullable<T>> {
  const { data, error } = await answer
  if (error) throw error
  return data as NonNullable<T>
}
/** For steps that were done already, for example on another device. */
async function askOnce(answer: PromiseLike<{ error: { code?: string } | null }>) {
  const { error } = await answer
  if (error && error.code !== '23505') throw error
}

export class SupabaseSocial implements Social {
  private links = new Map<string, { url: string; until: number }>()

  constructor(
    private db: SupabaseClient,
    private me: string,
  ) {}

  private async show<T extends { photo?: string | null; photoUrl?: string }>(all: T[]): Promise<T[]> {
    const now = Date.now()
    const missing = [...new Set(all.flatMap((x) => x.photo ?? []))].filter((p) => !(this.links.get(p)?.until! > now))
    if (missing.length) {
      const found = await ask(this.db.storage.from(SHARED).createSignedUrls(missing, LINK_SECONDS))
      for (const f of found) if (f.path && f.signedUrl) this.links.set(f.path, { url: f.signedUrl, until: now + (LINK_SECONDS - 300) * 1000 })
    }
    return all.map((x) => ({ ...x, photoUrl: x.photo ? this.links.get(x.photo)?.url : undefined }))
  }

  private async posts(rows: unknown[]): Promise<FriendPost[]> {
    const posts = rows as FriendPost[]
    if (!posts.length) return []
    const ids = posts.map((p) => p.id)
    const [likes, saves, shown, authors] = await Promise.all([
      ask(this.db.from('likes').select('post_id').eq('user_id', this.me).in('post_id', ids)),
      ask(this.db.from('saves').select('post_id').eq('user_id', this.me).in('post_id', ids)),
      this.show(posts),
      this.show(posts.map((p) => p.by)),
    ])
    const [liked, saved] = [likes, saves].map((l) => new Set(l.map((x) => x.post_id as string))) as [Set<string>, Set<string>]
    return shown.map((p, i) => ({ ...p, by: authors[i]!, liked: liked.has(p.id), saved: saved.has(p.id) }))
  }

  /** Saved posts of someone. Posts that whoever asks may not see come back empty. */
  private async savedBy(id: string) {
    const rows = await ask(this.db.from('saves').select(`post:posts (${POST})`).eq('user_id', id).order('created_at', { ascending: false }).limit(200))
    return this.posts(rows.flatMap((r) => (r.post as unknown) ?? []))
  }

  async find(text: string) {
    // What is left cannot be mistaken for a part of the question itself.
    const words = text.replace(/[^\p{L}\p{N}_. ]/gu, '').trim()
    if (words.length < 2) return []
    return this.show((await ask(this.db.from('people').select(PERSON).or(`username.ilike.%${words}%,name.ilike.%${words}%`).neq('user_id', this.me).order('username').limit(20))) as Someone[])
  }

  async open(id: string): Promise<PersonPage> {
    const [people, bio, tie, posts, saved, favorites] = await Promise.all([
      ask(this.db.from('people').select(PERSON).eq('user_id', id)),
      ask(this.db.from('bios').select('about').eq('user_id', id)),
      ask(this.db.from('follows').select('accepted').eq('follower', this.me).eq('followed', id)),
      ask(this.db.from('posts').select(POST).eq('user_id', id).order('created_at', { ascending: false }).limit(200)),
      this.savedBy(id),
      ask(this.db.rpc('favorite_posts', { person: id })),
    ])
    const [person] = await this.show(people as Someone[])
    if (!person) throw new Error('This person is not here anymore.')
    const all = await this.posts(posts)
    const following = !!tie[0]?.accepted
    return {
      person,
      about: (bio[0]?.about as string) ?? '',
      tie: following ? 'following' : tie.length ? 'asked' : 'none',
      posts: person.open || following ? all : undefined,
      saved,
      favorites: all.filter((p) => (favorites as string[]).includes(p.id)),
    }
  }

  async circle(): Promise<Circle> {
    const [following, followers, blocked] = await Promise.all([
      ask(this.db.from('follows').select(`accepted, who:people!follows_followed_fkey (${PERSON})`).eq('follower', this.me).order('created_at', { ascending: false })),
      ask(this.db.from('follows').select(`accepted, who:people!follows_follower_fkey (${PERSON})`).eq('followed', this.me).order('created_at', { ascending: false })),
      // The names of blocked people are hidden both ways, so only the ids are left.
      ask(this.db.rpc('blocked_people')),
    ])
    const links = async (rows: unknown[]) => {
      const all = (rows as Link[]).filter((l) => l.who)
      const who = await this.show(all.map((l) => l.who))
      return all.map((l, i) => ({ ...l, who: who[i]! }))
    }
    return { following: await links(following), followers: await links(followers), blocked: (blocked as Someone[]).map((b) => ({ ...b, open: false })) }
  }

  async news(): Promise<News[]> {
    const [seen, followers, accepted, likes] = await Promise.all([
      ask(this.db.from('profiles').select('seen_news').eq('user_id', this.me)),
      ask(this.db.from('follows').select(`at:created_at, answered_at, who:people!follows_follower_fkey (${PERSON})`).eq('followed', this.me).eq('accepted', true).order('created_at', { ascending: false }).limit(50)),
      ask(this.db.from('follows').select(`at:answered_at, who:people!follows_followed_fkey (${PERSON})`).eq('follower', this.me).eq('accepted', true).not('answered_at', 'is', null).order('answered_at', { ascending: false }).limit(50)),
      ask(this.db.from('likes').select(`at:created_at, postId:post_id, who:people!likes_user_id_fkey (${PERSON}), post:posts!inner (user_id)`).eq('post.user_id', this.me).neq('user_id', this.me).order('created_at', { ascending: false }).limit(50)),
    ])
    const until = Date.parse((seen[0]?.seen_news as string | null) ?? '') || 0
    const as = (kind: News['kind'], rows: unknown[]) =>
      (rows as (Pick<News, 'who' | 'at' | 'postId'> & { answered_at?: string | null })[])
        // Blocked people are hidden, so their rows come without a name.
        .filter((r) => r.who)
        // Someone who was let in is no news to the person who did that.
        .map(({ who, at, postId, answered_at }): News => ({ id: [kind, who.id, postId].join(' '), kind, who, at, postId, fresh: Date.parse(at) > until && !(kind === 'follower' && answered_at) }))
    const all = [...as('follower', followers), ...as('accepted', accepted), ...as('like', likes)].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    const people = await this.show(all.map((n) => n.who))
    return all.map((n, i) => ({ ...n, who: people[i]! }))
  }
  sawNews = (until: string) => askOnce(this.db.from('profiles').upsert({ user_id: this.me, seen_news: until }))

  async feed(before?: string) {
    const following = await ask(this.db.from('follows').select('followed').eq('follower', this.me).eq('accepted', true))
    if (!following.length) return []
    const posts = this.db.from('posts').select(POST).in('user_id', following.map((f) => f.followed)).order('created_at', { ascending: false }).limit(PAGE)
    return this.posts(await ask(before ? posts.lt('created_at', before) : posts))
  }

  saved = () => this.savedBy(this.me)

  async likedBy(postId: string) {
    const rows = await ask(this.db.from('likes').select(`who:people!likes_user_id_fkey (${PERSON})`).eq('post_id', postId).neq('user_id', this.me).order('created_at', { ascending: false }).limit(100))
    return rows.flatMap((r) => (r.who as unknown as Someone | null) ?? [])
  }

  follow = (id: string) => askOnce(this.db.from('follows').insert({ followed: id }))
  unfollow = (id: string) => askOnce(this.db.from('follows').delete().eq('follower', this.me).eq('followed', id))
  accept = (id: string) => askOnce(this.db.from('follows').update({ accepted: true }).eq('follower', id).eq('followed', this.me))
  removeFollower = (id: string) => askOnce(this.db.from('follows').delete().eq('follower', id).eq('followed', this.me))
  block = (id: string) => askOnce(this.db.from('blocks').insert({ blocked: id }))
  unblock = (id: string) => askOnce(this.db.from('blocks').delete().eq('blocked', id))
  private mark = (table: 'likes' | 'saves', post_id: string, on: boolean) => askOnce(on ? this.db.from(table).insert({ post_id }) : this.db.from(table).delete().eq('user_id', this.me).eq('post_id', post_id))
  setLiked = (id: string, on: boolean) => this.mark('likes', id, on)
  setSaved = (id: string, on: boolean) => this.mark('saves', id, on)

  async shown() {
    const [row] = await ask(this.db.from('people').select('saved:show_saved, favorites:show_favorites').eq('user_id', this.me))
    return row ?? { saved: false, favorites: false }
  }
  setShown = (s: Shown) => askOnce(this.db.from('people').update({ show_saved: s.saved, show_favorites: s.favorites }).eq('user_id', this.me))

  canInvite = async () => !!(await ask(this.db.rpc('can_invite')))
  invites = async () => (await ask(this.db.from('invites').select('email, joined').order('created_at', { ascending: false }))) as Invite[]
  invite = (email: string) => askOnce(this.db.from('invites').insert({ email }))
  uninvite = (email: string) => askOnce(this.db.from('invites').delete().eq('email', email))

  async deleteAccount() {
    // Files do not go away with the login, so they go first.
    for (const bucket of ['clothes', SHARED]) {
      const files = this.db.storage.from(bucket)
      for (;;) {
        const found = await ask(files.list(this.me, { limit: 500 }))
        if (!found.length) break
        const gone = await ask(files.remove(found.map((f) => `${this.me}/${f.name}`)))
        if (!gone.length) throw new Error('Your pictures could not be deleted. Try again.')
      }
    }
    await askOnce(this.db.rpc('delete_account'))
  }
}
