import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { googleIsOn } from '../data/supabase'
import { type Circle, type FriendPost, type Invite, type News, NO_CIRCLE, PAGE, type Peek, type Shown, type Social, type Someone } from '../data/social'
import { hasBackground } from '../post'
import { canAsk } from './actions'
import { Drawn, Icon, messageOf, Sheet } from './bits'
import { backOf, tint, tintsFor } from './Cards'
import { CommentForm, Said } from './Comments'
import type { WardrobeData } from './data'
import { Guide, GuideButton } from './Guide'
import { Flat } from './Flat'
import { type Action, Menu, MenuButton } from './Menu'
import { OwnPostSheet } from './OwnPost'
import { FriendPostSheet, withOwn } from './Person'
import { InThisFit, Postcard } from './Postcard'
import { Avatar, EditProfile } from './Profile'
import { Row, SwitchRow } from './rows'
import { Question } from './Question'
import { PostedBy, Reacts, useMarks } from './Reacts'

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

/** Answers someone who wants to follow. */
export function useAnswers(friends: Friendships, social: Social) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const answer = (job: (id: string) => Promise<void>) => async (id: string) => {
    setBusy(true)
    setProblem('')
    try {
      await job(id)
      await friends.reload()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  return { busy, problem, accept: answer(social.accept), decline: answer(social.removeFollower), follow: answer(social.follow) }
}

/** Everyone who waits for an answer. */
export function Requests({ friends, social, onPerson }: { friends: Friendships; social: Social; onPerson?: (id: string) => void }) {
  const { busy, problem, accept, decline } = useAnswers(friends, social)
  if (!friends.requests.length) return null
  return (
    <section className="asks" aria-label="Follow requests">
      {problem && <p className="problem" role="alert">{problem}</p>}
      <ul className="humans">
        {friends.requests.map((who) => (
          <PersonRow key={who.id} who={who} note="wants to follow you" onOpen={onPerson && (() => onPerson(who.id))}>
            <div className="acts">
              <button className="quiet" disabled={busy} aria-label={`Decline ${who.username}`} onClick={() => void decline(who.id)}>Decline</button>
              <button className="main" disabled={busy} aria-label={`Accept ${who.username}`} onClick={() => void accept(who.id)}>Accept</button>
            </div>
          </PersonRow>
        ))}
      </ul>
      <p className="soft small">They see your description and posts once you accept. They aren’t told if you decline.</p>
    </section>
  )
}

/** One post in the feed. On a wide page, the fit is on the left and everything about it on the right. */
function FeedPost({ post, tint, social, onChange, onOpen, onPerson }: { post: FriendPost; tint: string; social: Social; onChange: (p: FriendPost) => void; onOpen: () => void; onPerson: () => void }) {
  const marks = useMarks(post, social, onChange)
  const now = useRef(post)
  now.current = post
  const latest = post.second ? post.latest.slice(-1) : post.latest
  const sent = async () => {
    const all = await social.comments(post.id)
    onChange({ ...now.current, comments: all.length, latest: all.slice(-2) })
  }
  return (
    <article className="feedpost" aria-label={post.name}>
      <PostedBy who={post.by} name={post.mine ? 'You' : undefined} at={post.created_at} onOpen={onPerson} />
      {post.second ? (
        <Question post={post} vote={post.vote} counts={post.counts} busy={marks.busy === 'vote'} onVote={post.mine ? undefined : marks.vote} />
      ) : (
        <div className="frame" style={{ background: tint }}>
          <button className="look-at" aria-label={`Open ${post.name}`} onClick={onOpen}><Postcard picture={post} tint="none" /></button>
          <InThisFit post={post} />
        </div>
      )}
      <div className="words">
        <h2>{post.name}</h2>
        {post.caption && <p>{post.caption}</p>}
      </div>
      <Reacts post={post} marks={marks}>
        <button className="talks" aria-label={`Comments on ${post.name}`} onClick={onOpen}><Icon name="chat" />{post.comments > 0 && <span>{post.comments}</span>}</button>
      </Reacts>
      <div className="talk">
        {latest.length ? (
          <>
            {post.comments > latest.length && <button className="link" onClick={onOpen}>See all {post.comments} comments</button>}
            <ul>{latest.map((c) => <li key={c.id}><Said comment={c} /></li>)}</ul>
          </>
        ) : (
          <p className="soft">{post.mine ? 'No comments yet.' : 'No comments yet. Be the first to say something.'}</p>
        )}
        <CommentForm postId={post.id} social={social} hint={post.mine ? 'Answer your friends' : undefined} onSent={sent} />
      </div>
    </article>
  )
}

/** After this long, a post is not new anymore, even if it was never opened. */
const NEW_FOR = 14 * 24 * 3600_000

/** Friends as round pictures. A ring says that there is a post one hasn't opened yet. */
function Stories({ people, posts, seen, onOpen }: { people: Someone[]; posts: FriendPost[]; seen: Record<string, string>; onOpen: (who: Someone, newest?: FriendPost) => void }) {
  const all = people.map((who) => {
    const newest = posts.find((p) => p.by.id === who.id)
    const at = newest ? Date.parse(newest.created_at) : 0
    return { who, newest, at, fresh: at > Date.now() - NEW_FOR && at > (Date.parse(seen[who.id] ?? '') || 0) }
  }).sort((a, b) => Number(b.fresh) - Number(a.fresh) || b.at - a.at)
  return (
    <div className="stories" role="group" aria-label="Your friends">
      {all.map(({ who, newest, fresh }) => (
        <button key={who.id} className={fresh ? 'fresh' : undefined} aria-label={`${who.name || who.username}${fresh ? ', new post' : ''}`} onClick={() => onOpen(who, newest)}>
          <Avatar url={who.photoUrl} />
          <span>{who.name || who.username}</span>
        </button>
      ))}
    </div>
  )
}

/** Someone as a card, with their newest fits. */
function PersonCard({ who, note, peeks = [], onOpen, children }: { who: Someone; note?: string; peeks?: Peek[]; onOpen: () => void; children: ReactNode }) {
  return (
    <li className="friend">
      <button className="peeks" aria-label={`Open the profile of ${who.name || who.username}`} onClick={onOpen}>
        {[0, 1, 2].map((i) => {
          const p = peeks[i]
          return <span key={i} className={p && hasBackground(p) ? 'whole' : undefined} style={{ background: tint(p?.id ?? who.id + i) }}>{p?.photoUrl && <img src={p.photoUrl} alt="" loading="lazy" />}</span>
        })}
      </button>
      <Avatar url={who.photoUrl} />
      <strong>{who.name || who.username}</strong>
      <span className="soft small">@{who.username}{note && `, ${note}`}</span>
      <div className="acts">{children}</div>
    </li>
  )
}

interface Props {
  data: WardrobeData
  social: Social
  friends: Friendships
  onPerson: (id: string) => void
  /** Opens the person's own profile. */
  onMe: () => void
  /** Opens the question about two fits. */
  onAsk: () => void
}
export function Friends({ data, social, friends, onPerson, onMe, onAsk }: Props) {
  const { circle, reload } = friends
  const [tab, setTab] = useState<'feed' | 'people'>(() => (history.state?.people ? 'people' : 'feed'))
  const [text, setText] = useState('')
  const [found, setFound] = useState<Someone[]>()
  const [loaded, setPosts] = useState<FriendPost[]>()
  const [peeks, setPeeks] = useState<Record<string, Peek[]>>({})
  const [older, setOlder] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const [sheet, setSheet] = useState<'invite' | 'username'>()
  const [owner, setOwner] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { username } = data.profile
  const posts = loaded && withOwn(loaded, data.posts)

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
  const known = [...circle.following, ...circle.followers].map((l) => l.who.id).sort().join()
  useEffect(() => {
    if (tab === 'people' && known) social.peeks([...new Set(known.split(','))]).then(setPeeks, () => {})
  }, [tab, known, social])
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
  const change = (p: FriendPost) => setPosts((all) => all?.map((x) => (x.id === p.id ? p : x)))
  const tints = tintsFor(posts?.map((p) => p.id) ?? [])
  const followsMe = new Set(circle.followers.filter((f) => f.accepted).map((f) => f.who.id))
  const iFollow = new Set(circle.following.map((f) => f.who.id))
  const accepted = circle.following.filter((f) => f.accepted).map((f) => f.who)
  const onlyFollowers = circle.followers.filter((f) => f.accepted && !iFollow.has(f.who.id))
  const noteOn = (id: string) => (accepted.some((w) => w.id === id) ? 'you follow' : iFollow.has(id) ? 'asked' : followsMe.has(id) ? 'follows you' : undefined)
  const removeAction = (who: Someone): Action => ({ name: 'Remove follower', ask: `Remove @${who.username}? They stop seeing what only followers see, and aren’t told.`, yes: 'Remove', run: async () => { await social.removeFollower(who.id); await refresh() } })

  /** Opens a post, and takes the ring off if it is the newest one of that friend. */
  function openPost(p: FriendPost) {
    setOpenId(p.id)
    const seen = data.settings.seen ?? {}
    if (p.mine || Date.parse(seen[p.by.id] ?? '') >= Date.parse(p.created_at)) return
    const still = Object.fromEntries(Object.entries(seen).filter(([id]) => iFollow.has(id)))
    // It is only a ring, so nobody needs to hear about it if this fails.
    data.saveSettings({ ...data.settings, seen: { ...still, [p.by.id]: p.created_at } }).catch(() => {})
  }
  const post = posts?.find((p) => p.id === openId)
  const pair = data.outfits.filter(canAsk).slice(0, 2)
  const show = (next: typeof tab) => {
    setTab(next)
    setText('')
    // Coming back from someone's profile leads to the same tab.
    history.replaceState({ ...history.state, people: next === 'people' }, '')
  }

  return (
    <div className="page friendspage">
      <header className="top">
        <div className="titled"><h1>Friends</h1><GuideButton area="friends" /></div>
        {username && (
          <div className="switch" role="group" aria-label="What to show">
            <button aria-pressed={tab === 'feed'} onClick={() => show('feed')}>Feed</button>
            <button aria-pressed={tab === 'people'} aria-label={friends.requests.length ? 'People, someone wants to follow you' : 'People'} onClick={() => show('people')}>People{friends.requests.length > 0 && <i />}</button>
          </div>
        )}
        {(tab === 'people' || !username) && (
          <div className="find">
            {username && <input type="search" placeholder="Find people by name or username" aria-label="Find people" value={text} onChange={(e) => setText(e.target.value)} />}
            {owner && <button className="quiet" onClick={() => setSheet('invite')}>Invite friends</button>}
          </div>
        )}
      </header>
      <Guide area="friends" />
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
      ) : tab === 'people' ? (
        found ? (
          found.length ? (
            <ul className="humans people-search">{found.map((w) => <PersonRow key={w.id} who={w} note={noteOn(w.id)} onOpen={() => onPerson(w.id)} />)}</ul>
          ) : (
            <p className="center soft">Nobody here is called “{text.trim()}”.</p>
          )
        ) : (
          <>
            <Requests friends={friends} social={social} onPerson={onPerson} />
            <section>
              <h2>You follow</h2>
              {circle.following.length ? (
                <ul className="crowd">
                  {circle.following.map(({ who, accepted }) => (
                    <PersonCard key={who.id} who={who} peeks={peeks[who.id]} note={!accepted ? 'asked' : followsMe.has(who.id) ? 'follows you too' : undefined} onOpen={() => onPerson(who.id)}>
                      <button className="quiet" onClick={() => onPerson(who.id)}>See profile</button>
                      <MenuButton actions={[{ name: accepted ? 'Unfollow' : 'Take back the request', run: act(() => social.unfollow(who.id)) }, ...(followsMe.has(who.id) ? [removeAction(who)] : []), blockAction(who, social, refresh)]}>{accepted ? 'Following' : 'Asked'}</MenuButton>
                    </PersonCard>
                  ))}
                </ul>
              ) : (
                <p className="soft">Nobody yet. Find people with the search above.</p>
              )}
            </section>
            {onlyFollowers.length > 0 && (
              <section>
                <h2>{circle.following.length ? 'Also follow you' : 'Follow you'}</h2>
                <ul className="crowd">
                  {onlyFollowers.map(({ who }) => (
                    <PersonCard key={who.id} who={who} peeks={peeks[who.id]} onOpen={() => onPerson(who.id)}>
                      <button className="main" disabled={busy} aria-label={`Follow ${who.username} back`} onClick={act(() => social.follow(who.id))}>Follow back</button>
                      <Menu actions={[removeAction(who), blockAction(who, social, refresh)]} />
                    </PersonCard>
                  ))}
                </ul>
              </section>
            )}
            {circle.blocked.length > 0 && (
              <section>
                <h2>Blocked</h2>
                <ul className="humans people-search">
                  {circle.blocked.map((who) => (
                    <PersonRow key={who.id} who={who}><button className="quiet" disabled={busy} onClick={act(() => social.unblock(who.id))}>Unblock</button></PersonRow>
                  ))}
                </ul>
              </section>
            )}
          </>
        )
      ) : (
        <>
          {(accepted.length > 0 || pair.length > 1) && (
            <div className="crown">
              {accepted.length > 0 && <Stories people={accepted} posts={posts ?? []} seen={data.settings.seen ?? {}} onOpen={(who, newest) => (newest ? openPost(newest) : onPerson(who.id))} />}
              {pair.length > 1 && (
                <button className="askcard" onClick={onAsk}>
                  <span className="hand" aria-hidden="true">
                    {pair.map((o) => <span key={o.id} style={{ background: backOf(o, tint(o.id)) }}><Flat pieces={o.pieces} layout={o.layout} items={data.items!} types={data.types} /></span>)}
                  </span>
                  <span><strong>Can’t decide?</strong> <span>Show your friends two fits and let them pick.</span></span>
                </button>
              )}
            </div>
          )}
          {posts && !accepted.length && (
            <div className="center">
              <Drawn pieces={['tee', 'pullover', 'sneakers']} />
              <p className="soft">Posts from people you follow show up here.</p>
              <button className="main" onClick={() => show('people')}>Find people</button>
            </div>
          )}
          {posts && posts.length > 0 && (
            <div className="feed">
              {posts.map((p, n) => <FeedPost key={p.id} post={p} tint={tints[n]!} social={social} onChange={change} onOpen={() => openPost(p)} onPerson={() => (p.mine ? onMe() : onPerson(p.by.id))} />)}
            </div>
          )}
          {posts && accepted.length > 0 && !posts.length && (
            <div className="center">
              <Drawn pieces={['tee', 'pullover', 'sneakers']} />
              <p className="soft">The people you follow haven’t posted yet.</p>
            </div>
          )}
          {older && loaded && (
            <div className="btns tools"><button className="quiet" disabled={busy} onClick={async () => {
              setBusy(true)
              await run(async () => {
                const more = await social.feed(loaded.at(-1)!.created_at)
                setPosts([...loaded, ...more])
                setOlder(more.length === PAGE)
              })
              setBusy(false)
            }}>Show older posts</button></div>
          )}
        </>
      )}
      {post && (post.mine
        ? <OwnPostSheet key={post.id} post={post} data={data} social={social} onChange={change} onClose={() => setOpenId(undefined)} />
        : <FriendPostSheet key={post.id} post={post} social={social} onChange={change} onPerson={() => onPerson(post.by.id)} onClose={() => setOpenId(undefined)} />)}
      {sheet === 'invite' && <InviteSheet social={social} onClose={() => setSheet(undefined)} />}
      {sheet === 'username' && <EditProfile title="Choose a username" data={data} mustName onClose={() => setSheet(undefined)} />}
    </div>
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

/** Whether followers see what someone saved and which posts are their favorites, and whether others see numbers on their posts. */
export function ShownSwitches({ social }: { social: Social }) {
  const [shown, setShown] = useState<Shown>()
  const [problem, setProblem] = useState('')
  useEffect(() => void social.shown().then(setShown, (e) => setProblem(messageOf(e))), [social])
  if (!shown) return problem ? <p className="problem" role="alert">{problem}</p> : null
  const flip = (part: keyof Shown) => {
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
      <SwitchRow name="Show followers my saved posts" on={shown.saved} onFlip={() => flip('saved')} />
      <SwitchRow name="Show followers my favorites" note="They only see the ones you posted." on={shown.favorites} onFlip={() => flip('favorites')} />
      <SwitchRow name="Show how many likes I get" note={shown.quiet ? 'Only you see how many likes and reactions your posts have, and who they are from.' : 'Everyone sees how many likes and reactions your posts have. Only you see who they are from.'} on={!shown.quiet} onFlip={() => flip('quiet')} />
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
  return (
    <Row name="Delete my account" note="Your login and everything you saved" extra={step !== 'offered' && <div className="set-ask">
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
    </div>}>
      {step === 'offered' && <button type="button" className="quiet" aria-label="Delete my account" onClick={() => setStep('asking')}>Delete</button>}
    </Row>
  )
}
