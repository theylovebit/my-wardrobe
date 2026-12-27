import { useCallback, useEffect, useRef, useState } from 'react'
import type { FriendPost, PersonPage as Page, Social, Tie } from '../data/social'
import type { Post } from '../post'
import { Drawn, Icon, messageOf } from './bits'
import type { WardrobeData } from './data'
import { blockAction, type Friendships, Requests } from './Friends'
import { Menu, MenuButton } from './Menu'
import { PersonView, PostGrid, PostSheet } from './Posts'
import { Comments } from './Comments'
import { OwnPostSheet } from './OwnPost'
import { Question } from './Question'
import { PostedBy, Reacts, useMarks } from './Reacts'

interface FriendPostProps {
  post: FriendPost
  social: Social
  onChange: (p: FriendPost) => void
  /** Opens whoever posted it. */
  onPerson?: () => void
  /** A comment to show first. */
  lit?: string
  onClose: () => void
}
export function FriendPostSheet({ post, social, onChange, onPerson, lit, onClose }: FriendPostProps) {
  const marks = useMarks(post, social, onChange)
  /** The comments load on their own, so this always takes the newest post. */
  const now = useRef(post)
  now.current = post
  return (
    <PostSheet
      post={post}
      by={<PostedBy who={post.by} at={post.created_at} onOpen={onPerson} />}
      onClose={onClose}
      choices={post.second && <Question post={post} vote={post.vote} counts={post.counts} busy={marks.busy === 'vote'} onVote={marks.vote} />}
      marks={<Reacts post={post} marks={marks} />}
      talk={<Comments postId={post.id} social={social} lit={lit} onLoad={(all) => onChange({ ...now.current, comments: all.length, latest: all.slice(-2) })} />}
    />
  )
}

function FollowButton({ tie, open, followsYou, busy, onFollow, onUnfollow }: { tie: Tie; open: boolean; followsYou: boolean; busy: boolean; onFollow: () => void; onUnfollow: () => unknown }) {
  if (tie === 'none') return <button className="main" disabled={busy} onClick={onFollow}>{!open ? 'Ask to follow' : followsYou ? 'Follow back' : 'Follow'}</button>
  return tie === 'asked' ? (
    <MenuButton actions={[{ name: 'Take back the request', run: onUnfollow }]}>Asked</MenuButton>
  ) : (
    <MenuButton actions={[{ name: 'Unfollow', run: onUnfollow }]}><Icon name="check" />Following</MenuButton>
  )
}

/** Someone else's profile. onGone runs when there is nothing left to see, after blocking them. */
export function PersonPage({ id, social, friends, onBack, onGone }: { id: string; social: Social; friends: Friendships; onBack: () => void; onGone: () => void }) {
  const [page, setPage] = useState<Page>()
  const [openId, setOpenId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const load = useCallback(async () => setPage(await social.open(id)), [social, id])
  useEffect(() => void load().catch((e) => setProblem(messageOf(e))), [load])

  async function change(job: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await job()
      await Promise.all([load(), friends.reload()])
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  const patch = (p: FriendPost) => {
    const swap = (all: FriendPost[]) => all.map((x) => (x.id === p.id ? p : x))
    setPage((old) => old && { ...old, posts: old.posts && swap(old.posts), saved: swap(old.saved), favorites: swap(old.favorites) })
  }
  const post = page && [...(page.posts ?? []), ...page.saved].find((p) => p.id === openId)
  const followsYou = friends.circle.followers.some((f) => f.accepted && f.who.id === id)
  const asking = friends.requests.filter((w) => w.id === id)
  return (
    <div className="page profile">
      <div className="top">
        <button className="quiet" onClick={onBack}>Back</button>
        {page && <Menu actions={[blockAction(page.person, social, async () => { await friends.reload(); onGone() })]} />}
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {!page && !problem && <p className="center soft">One moment…</p>}
      <Requests friends={{ ...friends, requests: asking }} social={social} />
      {page && (
        <PersonView
          person={{ ...page.person, about: page.about, cover: page.cover, coverUrl: page.coverUrl }}
          followsYou={followsYou}
          posts={page.posts}
          saved={page.saved}
          favorites={page.favorites}
          follow={<FollowButton tie={page.tie} open={page.person.open} followsYou={followsYou} busy={busy} onFollow={() => void change(() => social.follow(id))} onUnfollow={() => change(() => social.unfollow(id))} />}
          onOpen={setOpenId}
        />
      )}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={patch} onClose={() => setOpenId(undefined)} />}
    </div>
  )
}

/** The posts of others that someone liked or saved, on their own profile. */
export function KeptPosts({ part, data, social, onPerson }: { part: 'liked' | 'saved'; data: WardrobeData; social: Social; onPerson: (id: string) => void }) {
  const [posts, setPosts] = useState<FriendPost[]>()
  const [openId, setOpenId] = useState<string>()
  const [problem, setProblem] = useState('')
  useEffect(() => void social[part]().then(setPosts, (e) => setProblem(messageOf(e))), [social, part])
  const all = posts && withOwn(posts, data.posts)
  const post = all?.find((p) => p.id === openId)
  const kept = all?.filter((p) => p[part])
  const change = (p: FriendPost) => setPosts((old) => old?.map((x) => (x.id === p.id ? p : x)))
  const close = () => setOpenId(undefined)
  return (
    <>
      {problem && <p className="problem note" role="alert">{problem}</p>}
      {kept && (kept.length ? (
        <PostGrid posts={kept} note={(p) => ((p as FriendPost).mine ? 'By you' : `@${(p as FriendPost).by.username}`)} onOpen={setOpenId} />
      ) : (
        <div className="center">
          <Drawn pieces={part === 'liked' ? ['cardigan', 'tee', 'boots'] : ['jacket', 'pullover', 'beanie']} />
          <p className="soft">{part === 'liked' ? 'Press the heart on a friend’s post, and you find it here.' : 'Press the bookmark on a friend’s post to keep it here.'}</p>
        </div>
      ))}
      {post && (post.mine
        ? <OwnPostSheet key={post.id} post={post} data={data} social={social} onChange={change} onClose={close} />
        : <FriendPostSheet key={post.id} post={post} social={social} onChange={change} onPerson={() => onPerson(post.by.id)} onClose={close} />)}
    </>
  )
}
/** The person's own posts come from the wardrobe, where they are always up to date. Deleted ones go. */
export const withOwn = (posts: FriendPost[], own: Post[]): FriendPost[] =>
  posts.flatMap((p) => {
    if (!p.mine) return p
    const now = own.find((o) => o.id === p.id)
    return now ? { ...p, ...now } : []
  })
