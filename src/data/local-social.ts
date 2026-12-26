import type { Post } from '../post'
import { type FriendPost, type Invite, type News, NO_CIRCLE, type Shown, type Social, type Someone, type Tie } from './social'

type Friend = Someone & { about: string; posts: Omit<Post, 'photo'>[] }
interface World {
  people: Friend[]
  ties: Record<string, Tie>
  /** Who follows this person, and whether that was accepted. */
  followers: Record<string, boolean>
  blocked: string[]
  likes: string[]
  saves: string[]
  invites: Invite[]
  shown: Shown
  news: (Omit<News, 'who' | 'fresh'> & { by: string })[]
  seenNews: string
}
const EMPTY: World = { people: [], ties: {}, followers: {}, blocked: [], likes: [], saves: [], invites: [], shown: { saved: false, favorites: false }, news: [], seenNews: '' }

/** Friends that exist only in this browser, for development and tests. The real rules are in the database. */
export class LocalSocial implements Social {
  private get world(): World {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem('friends') ?? '{}') }
  }
  private async change(edit: (w: World) => Partial<World>) {
    const w = this.world
    localStorage.setItem('friends', JSON.stringify({ ...w, ...edit(w) }))
  }
  private posts(friends: Friend[], w = this.world): FriendPost[] {
    return friends.flatMap(({ posts, about: _about, ...by }) => posts.map((p) => ({ ...p, photo: '', by, liked: w.likes.includes(p.id), saved: w.saves.includes(p.id) }))).sort((a, b) => b.created_at.localeCompare(a.created_at))
  }
  private visible = (w: World) => w.people.filter((p) => !w.blocked.includes(p.id))

  async find(text: string) {
    const t = text.toLowerCase()
    return t.length < 2 ? [] : this.visible(this.world).filter((p) => `${p.username} ${p.name}`.toLowerCase().includes(t))
  }
  async open(id: string) {
    const w = this.world
    const person = this.visible(w).find((p) => p.id === id)!
    const tie = w.ties[id] ?? 'none'
    const sees = person.open || tie === 'following'
    return { person, about: sees ? person.about : '', tie, posts: sees ? this.posts([person]) : undefined, saved: [], favorites: [] }
  }
  async circle() {
    const w = this.world
    const who = (id: string) => w.people.find((p) => p.id === id)!
    return {
      ...NO_CIRCLE,
      following: Object.entries(w.ties).filter(([, t]) => t !== 'none').map(([id, t]) => ({ who: who(id), accepted: t === 'following' })),
      followers: Object.entries(w.followers).map(([id, accepted]) => ({ who: who(id), accepted })),
      blocked: w.blocked.map(who),
    }
  }
  async news() {
    const w = this.world
    return w.news.flatMap(({ by, ...n }) => this.visible(w).filter((p) => p.id === by).map((who) => ({ ...n, who, fresh: n.at > w.seenNews }))).sort((a, b) => b.at.localeCompare(a.at))
  }
  sawNews = (until: string) => this.change(() => ({ seenNews: until }))
  async feed(before?: string) {
    const w = this.world
    return before ? [] : this.posts(w.people.filter((p) => w.ties[p.id] === 'following'))
  }
  async saved() {
    return this.posts(this.visible(this.world)).filter((p) => p.saved)
  }
  async likedBy() {
    return []
  }
  follow = (id: string) => this.change((w) => ({ ties: { ...w.ties, [id]: w.people.find((p) => p.id === id)!.open ? 'following' : 'asked' } }))
  unfollow = (id: string) => this.change((w) => ({ ties: { ...w.ties, [id]: 'none' } }))
  accept = (id: string) => this.change((w) => ({ followers: { ...w.followers, [id]: true } }))
  removeFollower = (id: string) => this.change(({ followers: { [id]: _gone, ...followers } }) => ({ followers }))
  async block(id: string) {
    await this.removeFollower(id)
    await this.unfollow(id)
    await this.change((w) => ({ blocked: [...w.blocked, id] }))
  }
  unblock = (id: string) => this.change((w) => ({ blocked: w.blocked.filter((b) => b !== id) }))
  setLiked = (id: string, on: boolean) => this.change((w) => ({ likes: on ? [...w.likes, id] : w.likes.filter((x) => x !== id) }))
  setSaved = (id: string, on: boolean) => this.change((w) => ({ saves: on ? [...w.saves, id] : w.saves.filter((x) => x !== id) }))
  shown = async () => this.world.shown
  setShown = (shown: Shown) => this.change(() => ({ shown }))
  canInvite = async () => true
  invites = async () => this.world.invites
  invite = (email: string) => this.change((w) => ({ invites: [{ email, joined: false }, ...w.invites] }))
  uninvite = (email: string) => this.change((w) => ({ invites: w.invites.filter((i) => i.email !== email) }))
  deleteAccount = async () => localStorage.clear()
}
