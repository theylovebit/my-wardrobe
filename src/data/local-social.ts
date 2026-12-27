import type { Post } from '../post'
import { type Comment, type Counts, type Face, type FriendPost, type Invite, type News, NO_CIRCLE, type Shown, type Social, type Someone, type Tie, type Vote } from './social'

type Friend = Someone & { about: string; quiet?: boolean; cover?: string; posts: Omit<Post, 'photo'>[] }
interface World {
  people: Friend[]
  ties: Record<string, Tie>
  /** Who follows this person, and whether that was accepted. */
  followers: Record<string, boolean>
  blocked: string[]
  likes: string[]
  saves: string[]
  /** For each post, who else liked it. */
  hearts: Record<string, string[]>
  /** For each post, who sent which reactions. The person is 'me'. */
  faces: Record<string, Record<string, Face[]>>
  invites: Invite[]
  shown: Shown
  /** Written by the person when `by` is left out. */
  comments: { id: string; postId: string; by?: string; text: string; at: string }[]
  /** For each post, who chose what. The person is 'me'. */
  votes: Record<string, Record<string, Vote>>
  news: (Omit<News, 'who' | 'fresh'> & { by: string })[]
  seenNews: string
}
const EMPTY: World = { people: [], ties: {}, followers: {}, blocked: [], likes: [], saves: [], hearts: {}, faces: {}, invites: [], comments: [], votes: {}, shown: { saved: false, favorites: false, quiet: false }, news: [], seenNews: '' }

const countsOf = (w: World, postId: string): Counts => {
  const all = Object.values(w.votes[postId] ?? {})
  return [all.filter((v) => v === 1).length, all.filter((v) => v === 2).length]
}

/** Friends that exist only in this browser, for development and tests. The real rules are in the database. */
export class LocalSocial implements Social {
  private get world(): World {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem('friends') ?? '{}') }
  }
  private async change(edit: (w: World) => Partial<World>) {
    const w = this.world
    localStorage.setItem('friends', JSON.stringify({ ...w, ...edit(w) }))
  }
  private get me() {
    return { id: 'me', open: false, ...JSON.parse(localStorage.getItem('profile') ?? '{}') } as Someone
  }
  /** The person's own posts. Their pictures are in the other store, and the screens fill them in. */
  private get own(): Friend {
    return { about: '', ...this.me, posts: JSON.parse(localStorage.getItem('posts') ?? '[]') }
  }
  private posts(friends: Friend[], w = this.world): FriendPost[] {
    const total = (id: string, face: Face) => Object.values(w.faces[id] ?? {}).filter((f) => f.includes(face)).length
    return friends.flatMap(({ posts, about: _about, quiet, ...by }) => posts.map((p) => {
      const under = this.under(p.id)
      const mine = by.id === 'me'
      return { ...p, photo: '', by, mine, quiet: !!quiet && !mine, liked: w.likes.includes(p.id), saved: w.saves.includes(p.id), hearts: (w.hearts[p.id]?.length ?? 0) + Number(w.likes.includes(p.id)), faces: [total(p.id, 1), total(p.id, 2), total(p.id, 3)] as [number, number, number], sent: w.faces[p.id]?.me ?? [], comments: under.length, latest: under.slice(-2), vote: w.votes[p.id]?.me, counts: mine || w.votes[p.id]?.me ? countsOf(w, p.id) : undefined }
    })).sort((a, b) => b.created_at.localeCompare(a.created_at))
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
    return { person, about: sees ? person.about : '', cover: sees ? person.cover : undefined, tie, posts: sees ? this.posts([person]) : undefined, saved: [], favorites: [] }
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
    return before ? [] : this.posts([this.own, ...w.people.filter((p) => w.ties[p.id] === 'following')])
  }
  async saved() {
    return this.posts(this.visible(this.world)).filter((p) => p.saved)
  }
  async liked() {
    return this.posts([this.own, ...this.visible(this.world)]).filter((p) => p.liked)
  }
  async peeks(ids: string[]) {
    const w = this.world
    return Object.fromEntries(this.visible(w).filter((p) => ids.includes(p.id) && (p.open || w.ties[p.id] === 'following')).map((p) => [p.id, this.posts([p]).slice(0, 3)]))
  }
  async likedBy(postId: string) {
    const w = this.world
    return this.visible(w).filter((p) => w.hearts[postId]?.includes(p.id))
  }
  async reactionsOn(postId: string) {
    const w = this.world
    return this.visible(w).flatMap((who) => (w.faces[postId]?.[who.id] ?? []).map((face) => ({ who, face })))
  }
  setFace = (id: string, face: Face, on: boolean) => this.change((w) => {
    const mine = (w.faces[id]?.me ?? []).filter((f) => f !== face)
    return { faces: { ...w.faces, [id]: { ...w.faces[id], me: on ? [...mine, face] : mine } } }
  })
  async post(id: string) {
    return this.posts([this.own, ...this.visible(this.world)]).find((p) => p.id === id)
  }
  comments = async (postId: string) => this.under(postId)
  private under(postId: string): Comment[] {
    const w = this.world
    const me = this.me
    return w.comments.filter((c) => c.postId === postId).flatMap(({ by, ...c }) => {
      const who = by ? this.visible(w).find((p) => p.id === by) : me
      return who ? [{ ...c, who, mine: !by }] : []
    })
  }
  comment = (postId: string, text: string) => this.change((w) => ({ comments: [...w.comments, { id: crypto.randomUUID(), postId, text, at: new Date().toISOString() }] }))
  removeComment = (id: string) => this.change((w) => ({ comments: w.comments.filter((c) => c.id !== id) }))
  async vote(postId: string, choice: Vote) {
    await this.change((w) => ({ votes: { ...w.votes, [postId]: { ...w.votes[postId], me: choice } } }))
    return countsOf(this.world, postId)
  }
  async votesOn(postId: string) {
    const w = this.world
    return Object.entries(w.votes[postId] ?? {}).flatMap(([id, choice]) => this.visible(w).filter((p) => p.id === id).map((who) => ({ who, choice })))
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
