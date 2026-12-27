import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react'
import { ago } from '../ago'
import { googleIsOn } from '../data/supabase'
import { type Circle, type FriendPost, type Invite, type News, NO_CIRCLE, PAGE, type Social, type Someone } from '../data/social'
import { Chip, Drawn, Icon, messageOf, Sheet } from './bits'
import { tintsFor } from './Cards'
import { canAsk } from './actions'
import type { WardrobeData } from './data'
import { type Action, Menu } from './Menu'
import { FriendPostSheet, useMarks } from './Person'
import { InThisFit, Postcard } from './Postcard'
import { Avatar, EditProfile } from './Profile'
import { Question } from './Question'

/** How often to look for something new while the app is open. */
const LOOK_AGAIN = 2 * 60_000

/** Who follows whom and what is new, kept up to date. Nothing is asked before the person has a username. */
export function useCircle(social: Social, on: boolean) {
  const [circle, setCircle] = useState<Circle>(NO_CIRCLE)
  const [news, setNews] = useState<News[]>()
  const [problem, setProblem] = useState('')
  const reload = useCallback(async () => {
    if (!on) return
    try {
      const [c, n] = await Promise.all([social.circle(), social.news()])
      setCircle(c)
      setNews(n)
      setProblem('')
    } catch (e) {
      setProblem(messageOf(e))
    }
  }, [social, on])
  useEffect(() => {
    void reload()
    const look = () => document.visibilityState === 'visible' && void reload()
    const timer = setInterval(look, LOOK_AGAIN)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [reload])
  /** Takes the mark away. The next look brings it back if this could not be saved. */
  const saw = useCallback(async () => {
    const newest = news?.[0]
    if (!newest || !news.some((n) => n.fresh)) return
    setNews(news.map((n) => ({ ...n, fresh: false })))
    await social.sawNews(newest.at).catch(() => {})
  }, [news, social])
  const requests = circle.followers.filter((f) => !f.accepted).map((f) => f.who)
  return { circle, requests, news, saw, problem, reload, unread: requests.length > 0 || !!news?.some((n) => n.fresh) }
}
export type Friendships = ReturnType<typeof useCircle>

function PersonRow({ who, note, onOpen, children }: { who: Someone; note?: string; onOpen?: () => void; children?: ReactNode }) {
  return (
    <li className="human">
      <button className="open-person" disabled={!onOpen} onClick={onOpen}>
        <Avatar url={who.photoUrl} />
        <span><strong>{who.name || who.username}</strong><span className="soft small">@{who.username}{note && `, ${note}`}</span></span>
      </button>
      {children}
    </li>
  )
}

export const blockAction = (who: Someone, social: Social, done: () => unknown): Action => ({
  name: 'Block',
  ask: `Block @${who.username}? You won’t see each other anywhere in the app, and they aren’t told.`,
  yes: 'Block',
  run: async () => {
    await social.block(who.id)
    await done()
  },
})

/** Everyone who waits for an answer. */
export function Requests({ friends, social, onPerson }: { friends: Friendships; social: Social; onPerson: (id: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  if (!friends.requests.length) return null
  const answer = async (job: () => Promise<void>) => {
    setBusy(true)
    setProblem('')
    try {
      await job()
      await friends.reload()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  return (
    <section className="asks">
      <h2>Follow requests</h2>
      <p className="soft small">They see your description and posts once you accept. They aren’t told if you decline.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <ul className="humans">
        {friends.requests.map((who) => (
          <PersonRow key={who.id} who={who} onOpen={() => onPerson(who.id)}>
            <div className="acts">
              <button className="quiet" disabled={busy} aria-label={`Decline ${who.username}`} onClick={() => void answer(() => social.removeFollower(who.id))}>Decline</button>
              <button className="main" disabled={busy} aria-label={`Accept ${who.username}`} onClick={() => void answer(() => social.accept(who.id))}>Accept</button>
            </div>
          </PersonRow>
        ))}
      </ul>
    </section>
  )
}

/** One post in the feed, big enough to enjoy without opening it. */
function FeedPost({ post, tint, social, onChange, onOpen, onPerson }: { post: FriendPost; tint: string; social: Social; onChange: (p: FriendPost) => void; onOpen: () => void; onPerson: () => void }) {
  const { busy, problem, like, save, vote } = useMarks(post, social, onChange)
  return (
    <article className="card feedpost" aria-label={post.name}>
      <button className="open-person" onClick={onPerson}>
        <Avatar url={post.by.photoUrl} />
        <span><strong>{post.by.name || post.by.username}</strong><span className="soft small">{ago(post.created_at)}</span></span>
      </button>
      {post.second && <h3>{post.name}</h3>}
      {post.second ? (
        <Question post={post} vote={post.vote} counts={post.counts} busy={busy === 'vote'} onVote={vote} />
      ) : (
        <div className="onpost">
          <button className="tile" aria-label={`Open ${post.name}`} onClick={onOpen}>
            <Postcard picture={post} tint={tint} />
          </button>
          <InThisFit post={post} />
        </div>
      )}
      <div className="reacts">
        <button className="icon bare heart" aria-label="Like" aria-pressed={post.liked} disabled={busy === 'liked'} onClick={like}><Icon name="heart" /></button>
        <button className="icon bare talk" aria-label={`Comments on ${post.name}`} onClick={onOpen}><Icon name="chat" />{post.comments > 0 && <span>{post.comments}</span>}</button>
        <button className="icon bare heart" aria-label="Save" aria-pressed={post.saved} disabled={busy === 'saved'} onClick={save}><Icon name="mark" /></button>
      </div>
      <div className="words">
        {!post.second && <strong>{post.name}</strong>}
        {post.caption && <p>{post.caption}</p>}
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </article>
  )
}

interface Props {
  data: WardrobeData
  social: Social
  friends: Friendships
  onPerson: (id: string) => void
  /** Opens the question about two fits. */
  onAsk: () => void
}
export function Friends({ data, social, friends, onPerson, onAsk }: Props) {
  const { circle, reload } = friends
  /** On a phone there is room for only one of them. */
  const [tab, setTab] = useState<'posts' | 'people'>('posts')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Someone[]>()
  const [posts, setPosts] = useState<FriendPost[]>()
  const [older, setOlder] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [sheet, setSheet] = useState<'invite' | 'username'>()
  const [owner, setOwner] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { username } = data.profile

  const run = useCallback(async (job: () => Promise<unknown>) => {
    setProblem('')
    try {
      await job()
    } catch (e) {
      setProblem(messageOf(e))
    }
  }, [])
  const loadPosts = useCallback(async () => {
    const first = await social.feed()
    setPosts(first)
    setOlder(first.length === PAGE)
  }, [social])
  const refresh = useCallback(async () => {
    await Promise.all([reload(), loadPosts()])
  }, [reload, loadPosts])

  useEffect(() => void social.canInvite().then(setOwner, () => {}), [social])
  useEffect(() => {
    if (username) void run(refresh)
  }, [username, run, refresh])
  useEffect(() => {
    if (text.trim().length < 2) return setFound(undefined)
    let old = false
    const wait = setTimeout(() => void run(async () => {
      const people = await social.find(text)
      if (!old) setFound(people)
    }), 250)
    return () => {
      old = true
      clearTimeout(wait)
    }
  }, [text, social, run])

  const act = (job: () => Promise<unknown>) => async () => {
    setBusy(true)
    await run(async () => {
      await job()
      await refresh()
    })
    setBusy(false)
  }
  const post = posts?.find((p) => p.id === openId)
  const change = (p: FriendPost) => setPosts((all) => all?.map((x) => (x.id === p.id ? p : x)))
  const tints = tintsFor(posts?.map((p) => p.id) ?? [])
  const followsMe = new Set(circle.followers.filter((f) => f.accepted).map((f) => f.who.id))
  const iFollow = new Set(circle.following.map((f) => f.who.id))
  const onlyFollowers = circle.followers.filter((f) => f.accepted && !iFollow.has(f.who.id))
  const noteOn = (id: string) => (circle.following.some((f) => f.who.id === id && f.accepted) ? 'you follow' : iFollow.has(id) ? 'asked' : followsMe.has(id) ? 'follows you' : undefined)
  const removeAction = (who: Someone): Action => ({ name: 'Remove follower', ask: `Remove @${who.username}? They stop seeing what only followers see, and aren’t told.`, yes: 'Remove', run: async () => { await social.removeFollower(who.id); await refresh() } })

  return (
    <div className="page">
      <header className="top">
        <h1>Friends</h1>
        <div className="acts">
          {owner && <button className="quiet" onClick={() => setSheet('invite')}>Invite friends</button>}
          {username && data.outfits.filter(canAsk).length > 1 && <button className="quiet" onClick={onAsk}><Icon name="shirt" />Which one?</button>}
        </div>
      </header>
      {(problem || friends.problem) && <p className="problem" role="alert">{problem || friends.problem}</p>}
      {!username ? (
        data.items && (
          <div className="center">
            <Drawn pieces={['hoodie', 'jacket', 'cap']} />
            <h2>Follow your friends</h2>
            <p className="soft">Choose a username first, so that friends can find you. Your profile starts private.</p>
            <button className="main" onClick={() => setSheet('username')}>Choose a username</button>
          </div>
        )
      ) : (
        <>
          <div className="find people-search">
            <input type="search" placeholder="Find people by name or username" aria-label="Find people" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {found ? (
            found.length ? (
              <ul className="humans people-search">{found.map((w) => <PersonRow key={w.id} who={w} note={noteOn(w.id)} onOpen={() => onPerson(w.id)} />)}</ul>
            ) : (
              <p className="center soft">Nobody here is called “{text.trim()}”.</p>
            )
          ) : (
            <>
              <Requests friends={friends} social={social} onPerson={onPerson} />
              <div className="switch phone" role="group" aria-label="What to show">
                <button aria-pressed={tab === 'posts'} onClick={() => setTab('posts')}>Posts</button>
                <button aria-pressed={tab === 'people'} onClick={() => setTab('people')}>People</button>
              </div>
              <div className="social" data-tab={tab}>
                <section aria-label="Posts">
                  {posts?.length ? (
                    <>
                      <div className="feed">
                        {posts.map((p, n) => <FeedPost key={p.id} post={p} tint={tints[n]!} social={social} onChange={change} onOpen={() => setOpenId(p.id)} onPerson={() => onPerson(p.by.id)} />)}
                      </div>
                      {older && (
                        <div className="btns tools"><button className="quiet" disabled={busy} onClick={async () => {
                          setBusy(true)
                          await run(async () => {
                            const more = await social.feed(posts.at(-1)!.created_at)
                            setPosts([...posts, ...more])
                            setOlder(more.length === PAGE)
                          })
                          setBusy(false)
                        }}>Show older posts</button></div>
                      )}
                    </>
                  ) : (
                    posts && (
                      <div className="center">
                        <Drawn pieces={['tee', 'pullover', 'sneakers']} />
                        <p className="soft">{circle.following.some((f) => f.accepted) ? 'The people you follow haven’t posted yet.' : 'Posts from people you follow show up here. Find someone with the search above.'}</p>
                      </div>
                    )
                  )}
                </section>
                <aside aria-label="People">
                  <People title="You follow" empty="Nobody yet. Find people with the search above.">
                    {circle.following.map(({ who, accepted }) => (
                      <PersonRow key={who.id} who={who} note={!accepted ? 'asked' : followsMe.has(who.id) ? 'follows you too' : undefined} onOpen={() => onPerson(who.id)}>
                        <Menu actions={[{ name: accepted ? 'Unfollow' : 'Take back the request', run: act(() => social.unfollow(who.id)) }, ...(followsMe.has(who.id) ? [removeAction(who)] : []), blockAction(who, social, refresh)]} />
                      </PersonRow>
                    ))}
                  </People>
                  {onlyFollowers.length > 0 && (
                    <People title={circle.following.length ? 'Also follow you' : 'Follow you'}>
                      {onlyFollowers.map(({ who }) => (
                        <PersonRow key={who.id} who={who} onOpen={() => onPerson(who.id)}>
                          <button className="quiet" disabled={busy} aria-label={`Follow ${who.username} back`} onClick={act(() => social.follow(who.id))}>Follow back</button>
                          <Menu actions={[removeAction(who), blockAction(who, social, refresh)]} />
                        </PersonRow>
                      ))}
                    </People>
                  )}
                  {circle.blocked.length > 0 && (
                    <People title="Blocked">
                      {circle.blocked.map((who) => (
                        <PersonRow key={who.id} who={who}><button className="quiet" disabled={busy} onClick={act(() => social.unblock(who.id))}>Unblock</button></PersonRow>
                      ))}
                    </People>
                  )}
                </aside>
              </div>
            </>
          )}
        </>
      )}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={change} onPerson={() => onPerson(post.by.id)} onClose={() => setOpenId(undefined)} />}
      {sheet === 'invite' && <InviteSheet social={social} onClose={() => setSheet(undefined)} />}
      {sheet === 'username' && <EditProfile title="Choose a username" data={data} mustName onClose={() => setSheet(undefined)} />}
    </div>
  )
}

function People({ title, empty, children }: { title: string; empty?: string; children: ReactNode[] }) {
  return (
    <section>
      <h2>{title}</h2>
      {children.length ? <ul className="humans">{children}</ul> : <p className="soft">{empty}</p>}
    </section>
  )
}

function InviteSheet({ social, onClose }: { social: Social; onClose: () => void }) {
  const [list, setList] = useState<Invite[]>()
  const [email, setEmail] = useState('')
  const [ready, setReady] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const load = useCallback(async () => setList(await social.invites()), [social])
  useEffect(() => {
    load().catch((e) => setNote(messageOf(e)))
    void googleIsOn().then(setReady)
  }, [load])

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setNote('')
    try {
      await social.invite(email.trim().toLowerCase())
      setEmail('')
      await load()
    } catch (err) {
      setNote(messageOf(err))
    }
    setBusy(false)
  }
  const link = location.origin + import.meta.env.BASE_URL
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="soft">Only people on this list can create a login. Add the email address of their Google account, then send them the link to the app.</p>
      {!ready && <p className="note-box">Google sign-in isn’t switched on yet, so friends can’t join for now. You can already fill the list.</p>}
      <form onSubmit={add}>
        <label>
          Google email of your friend
          <input type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {note && <p role="status" className="note-box">{note}</p>}
        <div className="btns">
          <button type="button" className="quiet" onClick={() => navigator.clipboard.writeText(link).then(() => setNote('The link is copied.'), () => setNote(link))}>Copy the link</button>
          <button className="main" disabled={busy}>Add to list</button>
        </div>
      </form>
      {list && list.length > 0 && (
        <ul className="humans">
          {list.map((i) => (
            <li className="human" key={i.email}>
              <span className="grow"><strong>{i.email}</strong><span className="soft small">{i.joined ? 'Joined' : 'Not joined yet'}</span></span>
              <Menu actions={[{ name: 'Take off the list', ask: i.joined ? 'They keep the login they made. Take them off anyway?' : `Take ${i.email} off the list?`, yes: 'Take off', run: async () => { await social.uninvite(i.email); await load() } }]} />
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

/** Whether followers see what someone saved and which posts are their favorites. */
export function ShownSwitches({ social }: { social: Social }) {
  const [shown, setShown] = useState<{ saved: boolean; favorites: boolean }>()
  const [problem, setProblem] = useState('')
  useEffect(() => void social.shown().then(setShown, (e) => setProblem(messageOf(e))), [social])
  if (!shown) return problem ? <p className="problem" role="alert">{problem}</p> : null
  const flip = (part: 'saved' | 'favorites') => {
    const next = { ...shown, [part]: !shown[part] }
    setShown(next)
    setProblem('')
    social.setShown(next).catch((e) => {
      setShown(shown)
      setProblem(messageOf(e))
    })
  }
  return (
    <>
      <h3>Also show my followers</h3>
      <div className="wrap">
        <Chip on={shown.saved} onClick={() => flip('saved')}>Saved posts</Chip>
        <Chip on={shown.favorites} onClick={() => flip('favorites')}>Favorites</Chip>
      </div>
      <p className="soft small">Of your favorites, they only see the ones you posted.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}

/** For friends. Whoever looks after the invite list keeps their login, because nobody else could invite people. */
export function DeleteAccount({ social, onDone }: { social: Social; onDone: () => void }) {
  const [step, setStep] = useState<'hidden' | 'offered' | 'asking' | 'busy'>('hidden')
  const [problem, setProblem] = useState('')
  useEffect(() => void social.canInvite().then((owner) => !owner && setStep('offered'), () => {}), [social])
  if (step === 'hidden') return null
  if (step === 'offered') return <button className="link" onClick={() => setStep('asking')}>Delete my account</button>
  return (
    <div className="box">
      <p>This deletes your login, your wardrobe, your fits and your posts for good. It can’t be undone.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns">
        <button className="quiet" disabled={step === 'busy'} onClick={() => setStep('offered')}>Keep my account</button>
        <button className="main" disabled={step === 'busy'} onClick={() => {
          setStep('busy')
          setProblem('')
          social.deleteAccount().then(onDone, (e) => {
            setProblem(messageOf(e))
            setStep('asking')
          })
        }}>{step === 'busy' ? 'Deleting…' : 'Delete everything'}</button>
      </div>
    </div>
  )
}
