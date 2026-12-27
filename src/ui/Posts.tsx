import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import type { Covered } from '../covers'
import type { FriendPost, Social, Someone } from '../data/social'
import type { Outfit } from '../outfit'
import { notOwned, pictureOfFit, pinnedFirst, type Post, type PostPiece, postOf } from '../post'
import { Arrange } from './Arrange'
import { useFreshBackground } from './Backdrop'
import { Chip, Icon, keepPlace, messageOf, Sheet } from './bits'
import { backOf, Card, tint, tintsFor } from './Cards'
import type { WardrobeData } from './data'
import { type Action, Menu } from './Menu'
import { EditProfile } from './Profile'
import { ProfileHead } from './ProfileHead'
import { Postcard } from './Postcard'
import { Question, sideTint } from './Question'
import { PostedBy } from './Reacts'
import { ScanPost } from './Scan'
import { useBack } from './useBack'

export const deletePost = (p: Post, data: WardrobeData, done?: () => void): Action => ({
  name: 'Delete post',
  ask: `Delete the post “${p.name}”? ${p.second ? 'The fits themselves stay.' : 'The fit itself stays.'}`,
  run: async () => {
    await data.removePost(p)
    done?.()
  },
})

export const pinPost = (p: Post, data: WardrobeData): Action => ({ name: p.pinned_at ? 'Unpin' : 'Pin to the top', run: () => data.pinPost(p, !p.pinned_at) })

/** `pins` marks the posts that stay at the top. */
export function PostGrid({ posts, pins, note, actions, onOpen }: { posts: Post[]; pins?: boolean; note?: (p: Post) => string; actions?: (p: Post) => Action[]; onOpen: (id: string) => void }) {
  const tints = tintsFor(posts.map((p) => p.id))
  return (
    <div className="grid rows">
      {posts.map((p, n) => (
        <Card key={p.id} name={p.name} note={note?.(p)} actions={actions?.(p)} onOpen={() => onOpen(p.id)}>
          {p.second ? (
            <span className="pair"><Postcard picture={p} tint={sideTint(p.id, 1)} /><Postcard picture={p.second} tint={sideTint(p.id, 2)} /></span>
          ) : (
            <Postcard picture={p} tint={tints[n]!} />
          )}
          {pins && p.pinned_at && <i className="pin" title="Pinned"><Icon name="pin" /></i>}
        </Card>
      ))}
    </div>
  )
}

interface SheetProps {
  post: Post
  /** Who it is from. */
  by?: ReactNode
  actions?: Action[]
  /** The buttons below the fit. */
  marks?: ReactNode
  /** What people say about it. */
  talk?: ReactNode
  /** The two fits of a question, unless they are only to look at. */
  choices?: ReactNode
  onClose: () => void
  children?: ReactNode
}
/** An opened post: the fit is large, and the talk is beside it where there is room. */
export function PostSheet({ post, by, actions, marks, talk, choices, onClose, children }: SheetProps) {
  const [shown, setShown] = useState(-1)
  return (
    <Sheet title={post.name} className="viewer" head={by ?? <span />} onClose={onClose} action={actions && <Menu actions={actions} />}>
      {post.second ? choices || <Question post={post} /> : <div className="frame" style={{ background: tint(post.id) }}><ScanPost post={post} shown={shown} onShow={setShown} /></div>}
      {marks}
      <div className="words">
        <h2>{post.name}</h2>
        {post.caption && <p>{post.caption}</p>}
        {children}
      </div>
      {talk}
    </Sheet>
  )
}

type Visited = Pick<Someone, 'username' | 'name' | 'photoUrl' | 'open'> & Covered & { about: string }
interface ViewProps {
  person: Visited
  followsYou?: boolean
  /** Without posts, the profile is private to whoever is looking. */
  posts?: Post[]
  /** Only what the person shows, and only if there is any. */
  saved?: Post[]
  favorites?: Post[]
  /** Stands beside the name. */
  follow?: ReactNode
  onOpen: (id: string) => void
}
/** Someone's profile as other people see it. */
export function PersonView({ person, followsYou, posts, saved = [], favorites = [], follow, onOpen }: ViewProps) {
  const [tab, setPicked] = useState<'posts' | 'saved' | 'favorites'>('posts')
  const setTab = (next: typeof tab) => {
    keepPlace()
    setPicked(next)
  }
  const shown = tab === 'saved' && saved.length ? saved : tab === 'favorites' && favorites.length ? favorites : posts
  return (
    <>
      <ProfileHead
        person={person}
        beside={follow}
        facts={
          <>
            <span className="tag"><Icon name={person.open ? 'globe' : 'lock'} />{person.open ? 'Public' : 'Private'}</span>
            {followsYou && <span className="tag">Follows you</span>}
          </>
        }
        about={posts && person.about}
      />
      {posts && saved.length + favorites.length > 0 && (
        <div className="shelves">
          <Chip on={shown === posts} onClick={() => setTab('posts')}>Posts</Chip>
          {saved.length > 0 && <Chip on={shown === saved} onClick={() => setTab('saved')}>Saved</Chip>}
          {favorites.length > 0 && <Chip on={shown === favorites} onClick={() => setTab('favorites')}>Favorites</Chip>}
        </div>
      )}
      {!shown ? (
        <div className="center closed">
          <Icon name="lock" />
          <p>This profile is private.</p>
          <p className="soft">Only followers can see the description and the posts.</p>
        </div>
      ) : shown.length ? (
        <PostGrid key={tab} posts={shown === posts ? pinnedFirst(shown) : shown} pins={shown === posts} onOpen={onOpen} />
      ) : (
        <p className="center soft">No posts yet.</p>
      )}
    </>
  )
}

/** Shows people their own profile through someone else's eyes, as the page that others get. */
export function AsOthers({ data, social, onClose }: { data: WardrobeData; social: Social; onClose: () => void }) {
  const [who, setWho] = useState<'follower' | 'other'>('other')
  const [openId, setOpenId] = useState<string>()
  const [shows, setShows] = useState({ saved: false, favorites: false, quiet: false })
  const [kept, setKept] = useState<FriendPost[]>([])
  useBack(onClose)
  useEffect(() => {
    scrollTo(0, 0)
    social.shown().then((s) => {
      setShows(s)
      if (s.saved) return social.saved().then(setKept)
    }).catch(() => {})
  }, [social])
  const follower = who === 'follower'
  const loved = new Set(data.outfits.filter((o) => o.favorite).map((o) => o.id))
  const post = [...data.posts, ...kept].find((p) => p.id === openId)
  return (
    <>
      <div className="lookbar">
        <strong>How others see you</strong>
        <div className="switch" role="group" aria-label="Who is looking">
          <button aria-pressed={!follower} onClick={() => setWho('other')}>Everyone else</button>
          <button aria-pressed={follower} onClick={() => setWho('follower')}>A follower</button>
        </div>
        <button className="main" onClick={onClose}>Done</button>
      </div>
      <div className="page profile">
        <PersonView
          key={who}
          person={{ ...data.profile, username: data.profile.username ?? '', open: !!data.profile.open }}
          posts={follower || data.profile.open ? data.posts : undefined}
          saved={follower && shows.saved ? kept : undefined}
          favorites={follower && shows.favorites ? data.posts.filter((p) => p.outfit_id && loved.has(p.outfit_id)) : undefined}
          follow={<span className={follower ? 'quiet with fake' : 'main fake'}>{follower ? <><Icon name="check" />Following</> : data.profile.open ? 'Follow' : 'Ask to follow'}</span>}
          onOpen={setOpenId}
        />
        <p className="soft small">Your wardrobe, measurements, lists and calendar are never shown to anyone.</p>
        {post && <PostSheet post={post} by={<PostedBy who={{ ...data.profile, username: data.profile.username ?? '', ...(post as Partial<FriendPost>).by }} at={post.created_at} />} onClose={() => setOpenId(undefined)} />}
      </div>
    </>
  )
}

interface PageProps {
  data: WardrobeData
  /** A copy of the fit. How it is arranged is only kept once it is posted. */
  fit: Outfit
  onChange: (o: Outfit) => void
  onDone: (posted: boolean) => void
}
/** Arranges a fit for a post, and then posts it. */
export function PostPage({ data, fit, onChange, onDone }: PageProps) {
  const [asking, setAsking] = useState<'username' | 'post'>()
  useFreshBackground(fit, data, onChange)
  const next = () => setAsking(data.profile.username ? 'post' : 'username')
  return (
    <main className="build">
      <header className="bar">
        <button onClick={() => onDone(false)}>Close</button>
        <h1>{postOf(data.posts, fit.id) ? 'Post again' : 'Post a fit'}</h1>
        <span />
      </header>
      <Arrange fit={fit} items={data.items!} types={data.types} background={backOf(fit)} onChange={(layout) => onChange({ ...fit, layout })} onSave={next} save="Next" />
      {asking === 'username' && (
        <EditProfile
          title="First, your username"
          intro="Friends find you by your username. Your profile starts private, and you can change that in the settings."
          data={data}
          mustName
          onClose={(saved) => (saved ? setTimeout(() => setAsking('post')) : setAsking(undefined))}
        />
      )}
      {asking === 'post' && <SharePost data={data} fit={fit} onClose={() => setAsking(undefined)} onDone={() => onDone(true)} />}
    </main>
  )
}

function SharePost({ data, fit, onClose, onDone }: { data: WardrobeData; fit: Outfit; onClose: () => void; onDone: () => void }) {
  /** A fit has one post, so posting it again changes that one. */
  const [before] = useState(() => postOf(data.posts, fit.id))
  const [name, setName] = useState(before?.name ?? fit.name)
  const [caption, setCaption] = useState(before?.caption ?? '')
  const [made, setMade] = useState<{ picture: Blob; pieces: PostPiece[]; url: string }>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { openPhoto, types, profile } = data

  useEffect(() => {
    let gone = false
    let url = ''
    pictureOfFit(fit, data.items!, types, openPhoto)
      .then((m) => {
        if (gone) return
        url = URL.createObjectURL(m.picture)
        setMade({ ...m, url })
      })
      .catch((e) => !gone && setProblem(`The picture could not be made. ${messageOf(e)}`))
    return () => {
      gone = true
      URL.revokeObjectURL(url)
    }
    // The fit cannot change while this is open.
  }, [])

  async function post(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      await data.postFit(fit, { name: name.trim() || 'New fit', caption: caption.trim() }, made!)
      onDone()
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={before ? 'Post this fit again' : 'Post this fit'} onClose={onClose}>
      <form onSubmit={post}>
        <div className={fit.background ? 'big tall ofpost whole' : 'big tall ofpost'} style={{ background: fit.background ? undefined : tint(fit.id) }} aria-busy={!made && !problem}>{made && <img src={made.url} alt="Your post" />}</div>
        <label>
          Name
          <input maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Caption
          <textarea rows={2} maxLength={500} placeholder="Say something about it, if you like" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </label>
        <p className="audience"><Icon name={profile.open ? 'globe' : 'lock'} />{profile.open ? 'Everyone signed in to the app will see this.' : 'Only your followers will see this.'}</p>
        <p className="soft small">{before ? 'This brings your post back to the top. Its likes and saves stay.' : 'Later changes to this fit or its pieces show on the post too.'} People can tap a piece to see its type, color and brand. Sizes and prices are never shown.{made && notOwned(made) > 0 && ' Pieces you don’t own yet are marked.'}</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Back</button>
          <button className="main" disabled={busy || !made}>{busy ? 'Posting…' : before ? 'Post again' : 'Post'}</button>
        </div>
      </form>
    </Sheet>
  )
}
