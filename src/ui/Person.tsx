import { useCallback, useEffect, useRef, useState } from 'react'
import type { FriendPost, PersonPage as Page, Social, Tie, Vote } from '../data/social'
import { Chip, Icon, keepPlace, messageOf } from './bits'
import { blockAction, type Friendships, Requests } from './Friends'
import { Menu, MenuButton } from './Menu'
import { PersonView, PostGrid, PostSheet } from './Posts'
import { Avatar } from './Profile'
import { Comments } from './Comments'
import { Question } from './Question'

/** Liking and saving a post. It shows at once, and is taken back if it could not be kept. */
export function useMarks(post: FriendPost, social: Social, onChange: (p: FriendPost) => void) {
  /** What is being saved. Only that button waits, so that the others don't move or fade. */
  const [busy, setBusy] = useState<'liked' | 'saved' | 'vote'>()
  const [problem, setProblem] = useState('')
  const now = useRef(post)
  now.current = post
  async function mark(part: 'liked' | 'saved' | 'vote', next: Partial<FriendPost>, job: Promise<Partial<FriendPost> | void>) {
    setBusy(part)
    setProblem('')
    const before = { [part]: post[part] }
    onChange({ ...post, ...next })
    try {
      const more = await job
      if (more) onChange({ ...now.current, ...more })
    } catch (e) {
      onChange({ ...now.current, ...before })
      setProblem(messageOf(e))
    }
    setBusy((is) => (is === part ? undefined : is))
  }
  return {
    busy,
    problem,
    like: () => void mark('liked', { liked: !post.liked }, social.setLiked(post.id, !post.liked)),
    vote: (vote: Vote) => void mark('vote', { vote }, social.vote(post.id, vote).then((counts) => ({ counts }))),
    save: () => void mark('saved', { saved: !post.saved }, social.setSaved(post.id, !post.saved)),
  }
}

interface FriendPostProps {
  post: FriendPost
  social: Social
  onChange: (p: FriendPost) => void
  /** Opens whoever posted it. */
  onPerson?: () => void
  onClose: () => void
}
export function FriendPostSheet({ post, social, onChange, onPerson, onClose }: FriendPostProps) {
  const { busy, problem, like, save, vote } = useMarks(post, social, onChange)
  /** The comments load on their own, so this always takes the newest post. */
  const now = useRef(post)
  now.current = post
  return (
    <PostSheet
      post={post}
      onClose={onClose}
      choices={<Question post={post} vote={post.vote} counts={post.counts} busy={busy === 'vote'} onVote={vote} />}
      talk={<Comments postId={post.id} social={social} onCount={(comments) => comments !== now.current.comments && onChange({ ...now.current, comments })} />}
    >
      <button className="open-person" disabled={!onPerson} onClick={onPerson}>
        <Avatar url={post.by.photoUrl} />
        <span><strong>{post.by.name || post.by.username}</strong><span className="soft small">@{post.by.username}</span></span>
      </button>
      <div className="btns twins">
        <button className="quiet heart with" aria-pressed={post.liked} disabled={busy === 'liked'} onClick={like}><Icon name="heart" />{post.liked ? 'Liked' : 'Like'}</button>
        <button className="quiet heart with" aria-pressed={post.saved} disabled={busy === 'saved'} onClick={save}><Icon name="mark" />{post.saved ? 'Saved' : 'Save'}</button>
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </PostSheet>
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
  const [tab, setPicked] = useState<'posts' | 'saved' | 'favorites'>('posts')
  const setTab = (next: typeof tab) => {
    keepPlace()
    setPicked(next)
  }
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
  const shown = tab === 'posts' ? page?.posts : page?.[tab]
  const post = shown?.find((p) => p.id === openId)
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
      <Requests friends={{ ...friends, requests: asking }} social={social} onPerson={() => {}} />
      {page && (
        <PersonView person={{ ...page.person, about: page.about }} followsYou={followsYou} posts={shown} onOpen={setOpenId}>
          <div className="follow">
            <FollowButton tie={page.tie} open={page.person.open} followsYou={followsYou} busy={busy} onFollow={() => void change(() => social.follow(id))} onUnfollow={() => change(() => social.unfollow(id))} />
          </div>
          {(page.saved.length > 0 || page.favorites.length > 0) && (
            <div className="wrap line">
              <Chip on={tab === 'posts'} onClick={() => setTab('posts')}>Posts</Chip>
              {page.favorites.length > 0 && <Chip on={tab === 'favorites'} onClick={() => setTab('favorites')}>Favorites</Chip>}
              {page.saved.length > 0 && <Chip on={tab === 'saved'} onClick={() => setTab('saved')}>Saved</Chip>}
            </div>
          )}
        </PersonView>
      )}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={patch} onClose={() => setOpenId(undefined)} />}
    </div>
  )
}

/** The posts someone kept, on their own profile. */
export function SavedPosts({ social, onPerson }: { social: Social; onPerson: (id: string) => void }) {
  const [posts, setPosts] = useState<FriendPost[]>()
  const [openId, setOpenId] = useState<string>()
  const [problem, setProblem] = useState('')
  useEffect(() => void social.saved().then(setPosts, (e) => setProblem(messageOf(e))), [social])
  const post = posts?.find((p) => p.id === openId)
  const kept = posts?.filter((p) => p.saved)
  return (
    <>
      {problem && <p className="problem note" role="alert">{problem}</p>}
      {kept && (kept.length ? <PostGrid posts={kept} note={(p) => `@${(p as FriendPost).by.username}`} onOpen={setOpenId} /> : <p className="center soft">Open a friend’s post and press Save to keep it here.</p>)}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={(p) => setPosts((all) => all?.map((x) => (x.id === p.id ? p : x)))} onPerson={() => onPerson(post.by.id)} onClose={() => setOpenId(undefined)} />}
    </>
  )
}
