import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import type { Someone } from '../data/social'
import type { Outfit } from '../outfit'
import { hasBackground, pictureOfFit, type Post, type PostPiece, postOf } from '../post'
import { Arrange } from './Arrange'
import { useFreshBackground } from './Backdrop'
import { Icon, messageOf, Sheet } from './bits'
import { backOf, Card, tintsFor } from './Cards'
import type { WardrobeData } from './data'
import { type Action, Menu } from './Menu'
import { Avatar, EditProfile } from './Profile'
import { Question } from './Question'
import { factsOf, ScanPost } from './Scan'

export const deletePost = (p: Post, data: WardrobeData, done?: () => void): Action => ({
  name: 'Delete post',
  ask: `Delete the post “${p.name}”? ${p.second ? 'The fits themselves stay.' : 'The fit itself stays.'}`,
  run: async () => {
    await data.removePost(p)
    done?.()
  },
})

export function PostGrid({ posts, note, actions, onOpen }: { posts: Post[]; note?: (p: Post) => string; actions?: (p: Post) => Action[]; onOpen: (id: string) => void }) {
  const tints = tintsFor(posts.map((p) => p.id))
  return (
    <div className="grid rows">
      {posts.map((p, n) => (
        <Card key={p.id} name={p.name} note={note?.(p)} actions={actions?.(p)} onOpen={() => onOpen(p.id)}>
          {p.second ? (
            <span className="pic pair" style={{ background: tints[n] }}><img src={p.photoUrl} alt="" loading="lazy" decoding="async" /><img src={p.second.photoUrl} alt="" loading="lazy" decoding="async" /></span>
          ) : (
            <span className={hasBackground(p) ? 'pic fit posted whole' : 'pic fit posted'} style={{ background: tints[n] }}><img src={p.photoUrl} alt="" loading="lazy" decoding="async" /></span>
          )}
        </Card>
      ))}
    </div>
  )
}

export function PostSheet({ post, actions, talk, choices, onClose, children }: { post: Post; actions?: Action[]; /** What people say about it. */ talk?: ReactNode; /** The two fits of a question, unless they are only to look at. */ choices?: ReactNode; onClose: () => void; children?: ReactNode }) {
  const [shown, setShown] = useState(-1)
  return (
    <Sheet title={post.name} onClose={onClose} action={actions && <Menu actions={actions} />}>
      <div className="split">
        {post.second ? choices ?? <Question post={post} /> : <ScanPost post={post} shown={shown} onShow={setShown} />}
        <div className="stack">
          {children}
          {post.caption && <p className="about">{post.caption}</p>}
          {post.pieces.length > 0 && (
            <section className="inpost" aria-label="In this fit">
              <h3>In this fit</h3>
              <ul onPointerLeave={(e) => e.pointerType === 'mouse' && setShown(-1)}>
                {post.pieces.map((p, i) => (
                  <li key={i}>
                    <button type="button" aria-pressed={i === shown} onClick={() => setShown(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setShown(i)}>
                      <strong>{p.type}</strong>
                      <span className="soft small">{factsOf(p).map((f) => f[1]).join(', ')}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="soft small">Posted on {new Date(post.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          {talk}
        </div>
      </div>
    </Sheet>
  )
}

/** Someone's profile as other people see it. Without posts, it is private to whoever is looking. */
export function PersonView({ person, followsYou, posts, onOpen, children }: { person: Pick<Someone, 'username' | 'name' | 'photoUrl' | 'open'> & { about: string }; followsYou?: boolean; posts?: Post[]; onOpen: (id: string) => void; children?: ReactNode }) {
  return (
    <>
      <div className="person">
        <Avatar url={person.photoUrl} />
        <div>
          <h2>{person.name || person.username}</h2>
          <p className="soft">@{person.username}</p>
          <div className="wrap badges">
            <span className="tag"><Icon name={person.open ? 'globe' : 'lock'} />{person.open ? 'Public' : 'Private'}</span>
            {followsYou && <span className="tag">Follows you</span>}
          </div>
        </div>
        {posts && person.about && <p className="about">{person.about}</p>}
        {children}
      </div>
      {!posts ? (
        <div className="center closed">
          <Icon name="lock" />
          <p>This profile is private.</p>
          <p className="soft">Only followers can see the description and the posts.</p>
        </div>
      ) : posts.length ? (
        <PostGrid posts={posts} onOpen={onOpen} />
      ) : (
        <p className="center soft">No posts yet.</p>
      )}
    </>
  )
}

/** Shows people their own profile through someone else's eyes. */
export function AsOthers({ data, onClose }: { data: WardrobeData; onClose: () => void }) {
  const [who, setWho] = useState<'follower' | 'other'>('other')
  const [openId, setOpenId] = useState<string>()
  const post = data.posts.find((p) => p.id === openId)
  const sees = who === 'follower' || data.profile.open
  return (
    <Sheet title="How others see you" onClose={onClose}>
      <div className="switch" role="group" aria-label="Who is looking">
        <button aria-pressed={who === 'other'} onClick={() => setWho('other')}>Everyone else</button>
        <button aria-pressed={who === 'follower'} onClick={() => setWho('follower')}>A follower</button>
      </div>
      <PersonView person={{ ...data.profile, username: data.profile.username ?? '', open: !!data.profile.open }} posts={sees ? data.posts : undefined} onOpen={setOpenId} />
      <p className="soft small">Your wardrobe, measurements, lists and calendar are never shown to anyone.</p>
      {post && <PostSheet post={post} onClose={() => setOpenId(undefined)} />}
    </Sheet>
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
        <div className="big tall" aria-busy={!made && !problem}>{made && <img src={made.url} alt="Your post" />}</div>
        <label>
          Name
          <input maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Caption
          <textarea rows={2} maxLength={500} placeholder="Say something about it, if you like" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </label>
        <p className="audience"><Icon name={profile.open ? 'globe' : 'lock'} />{profile.open ? 'Everyone signed in to the app will see this.' : 'Only your followers will see this.'}</p>
        <p className="soft small">{before ? 'This brings your post back to the top. Its likes and saves stay.' : 'Later changes to this fit or its pieces show on the post too.'} People can tap a piece to see its type, color and brand. Sizes and prices are never shown.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Back</button>
          <button className="main" disabled={busy || !made}>{busy ? 'Posting…' : before ? 'Post again' : 'Post'}</button>
        </div>
      </form>
    </Sheet>
  )
}
