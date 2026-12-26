import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react'
import { googleIsOn } from '../data/supabase'
import { type Circle, type FriendPost, type Invite, NO_CIRCLE, PAGE, type PersonPage, type Social, type Someone } from '../data/social'
import { Chip, Drawn, Icon, messageOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { type Action, Menu } from './Menu'
import { PersonView, PostGrid, PostSheet } from './Posts'
import { Avatar, EditProfile } from './Profile'

/** Who follows whom, kept up to date. Nothing is asked before the person has a username. */
export function useCircle(social: Social, on: boolean) {
  const [circle, setCircle] = useState<Circle>(NO_CIRCLE)
  const [problem, setProblem] = useState('')
  const reload = useCallback(async () => {
    if (!on) return
    try {
      setCircle(await social.circle())
      setProblem('')
    } catch (e) {
      setProblem(messageOf(e))
    }
  }, [social, on])
  useEffect(() => void reload(), [reload])
  return { circle, problem, reload, waiting: circle.followers.some((f) => !f.accepted) }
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

const blockAction = (who: Someone, social: Social, done: () => unknown): Action => ({
  name: 'Block',
  ask: `Block @${who.username}? You won’t see each other anywhere in the app, and they aren’t told.`,
  yes: 'Block',
  run: async () => {
    await social.block(who.id)
    await done()
  },
})

interface Props {
  data: WardrobeData
  social: Social
  friends: Friendships
}
export function Friends({ data, social, friends }: Props) {
  const { circle, reload } = friends
  const [tab, setTab] = useState<'posts' | 'people'>('posts')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Someone[]>()
  const [posts, setPosts] = useState<FriendPost[]>()
  const [older, setOlder] = useState(false)
  const [open, setOpen] = useState<{ person?: string; post?: string; sheet?: 'invite' | 'username' }>({})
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
    await reload()
    await loadPosts()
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

  const requests = circle.followers.filter((f) => !f.accepted)
  const followers = circle.followers.filter((f) => f.accepted)
  const post = posts?.find((p) => p.id === open.post)
  const person = (who: Someone) => () => setOpen({ person: who.id })
  const act = (job: () => Promise<unknown>) => async () => {
    setBusy(true)
    await run(async () => {
      await job()
      await refresh()
    })
    setBusy(false)
  }

  return (
    <div className="page">
      <header className="top">
        <h1>Friends</h1>
        {owner && <button className="quiet" onClick={() => setOpen({ sheet: 'invite' })}>Invite friends</button>}
      </header>
      {(problem || friends.problem) && <p className="problem" role="alert">{problem || friends.problem}</p>}
      {!username ? (
        data.items && (
          <div className="center">
            <Drawn pieces={['hoodie', 'jacket', 'cap']} />
            <h2>Follow your friends</h2>
            <p className="soft">Choose a username first, so that friends can find you. Your profile starts private.</p>
            <button className="main" onClick={() => setOpen({ sheet: 'username' })}>Choose a username</button>
          </div>
        )
      ) : (
        <>
          <div className="find">
            <input type="search" placeholder="Find people by name or username" aria-label="Find people" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {found ? (
            found.length ? (
              <ul className="humans">{found.map((w) => <PersonRow key={w.id} who={w} onOpen={person(w)} />)}</ul>
            ) : (
              <p className="center soft">Nobody here is called “{text.trim()}”.</p>
            )
          ) : (
            <>
              {requests.length > 0 && (
                <section className="same">
                  <h2>Wants to follow you</h2>
                  <ul className="humans">
                    {requests.map(({ who }) => (
                      <PersonRow key={who.id} who={who} onOpen={person(who)}>
                        <button className="quiet" disabled={busy} aria-label={`Decline ${who.username}`} onClick={act(() => social.removeFollower(who.id))}>Decline</button>
                        <button className="main" disabled={busy} aria-label={`Accept ${who.username}`} onClick={act(() => social.accept(who.id))}>Accept</button>
                      </PersonRow>
                    ))}
                  </ul>
                </section>
              )}
              <div className="wrap same">
                <Chip on={tab === 'posts'} onClick={() => setTab('posts')}>Posts</Chip>
                <Chip on={tab === 'people'} onClick={() => setTab('people')}>People</Chip>
              </div>
              {tab === 'people' ? (
                <>
                  <People title="You follow" empty="Nobody yet. Find people with the search above.">
                    {circle.following.map(({ who, accepted }) => (
                      <PersonRow key={who.id} who={who} note={accepted ? undefined : 'asked'} onOpen={person(who)}>
                        <Menu actions={[{ name: accepted ? 'Unfollow' : 'Take back the request', run: act(() => social.unfollow(who.id)) }, blockAction(who, social, refresh)]} />
                      </PersonRow>
                    ))}
                  </People>
                  <People title="Your followers" empty="Nobody yet.">
                    {followers.map(({ who }) => (
                      <PersonRow key={who.id} who={who} onOpen={person(who)}>
                        <Menu actions={[{ name: 'Remove follower', ask: `Remove @${who.username}? They stop seeing what only followers see, and aren’t told.`, yes: 'Remove', run: async () => { await social.removeFollower(who.id); await refresh() } }, blockAction(who, social, refresh)]} />
                      </PersonRow>
                    ))}
                  </People>
                  {circle.blocked.length > 0 && (
                    <People title="Blocked">
                      {circle.blocked.map((who) => (
                        <PersonRow key={who.id} who={who}><button className="quiet" disabled={busy} onClick={act(() => social.unblock(who.id))}>Unblock</button></PersonRow>
                      ))}
                    </People>
                  )}
                </>
              ) : posts?.length ? (
                <>
                  <PostGrid posts={posts} note={(p) => `@${(p as FriendPost).by.username}`} onOpen={(id) => setOpen({ post: id })} />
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
            </>
          )}
        </>
      )}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={(p) => setPosts((all) => all?.map((x) => (x.id === p.id ? p : x)))} onPerson={() => setOpen({ post: post.id, person: post.by.id })} onClose={() => setOpen({})} />}
      {open.person && <PersonSheet key={open.person} id={open.person} social={social} onChange={() => void run(refresh)} onClose={() => setOpen({ post: open.post })} />}
      {open.sheet === 'invite' && <InviteSheet social={social} onClose={() => setOpen({})} />}
      {open.sheet === 'username' && <EditProfile title="Choose a username" profile={data.profile} mustName onSave={data.saveProfile} onClose={() => setOpen({})} />}
    </div>
  )
}

function People({ title, empty, children }: { title: string; empty?: string; children: ReactNode[] }) {
  return (
    <section className="same">
      <h2>{title}</h2>
      {children.length ? <ul className="humans">{children}</ul> : <p className="soft">{empty}</p>}
    </section>
  )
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
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function mark(next: Partial<FriendPost>, job: Promise<void>) {
    setBusy(true)
    setProblem('')
    onChange({ ...post, ...next })
    try {
      await job
    } catch (e) {
      onChange(post)
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  return (
    <PostSheet post={post} onClose={onClose}>
      <button className="open-person" disabled={!onPerson} onClick={onPerson}>
        <Avatar url={post.by.photoUrl} />
        <span><strong>{post.by.name || post.by.username}</strong><span className="soft small">@{post.by.username}</span></span>
      </button>
      <div className="btns">
        <button className="quiet heart with" aria-pressed={post.liked} disabled={busy} onClick={() => void mark({ liked: !post.liked }, social.setLiked(post.id, !post.liked))}><Icon name="heart" />{post.liked ? 'Liked' : 'Like'}</button>
        <button className="quiet heart with" aria-pressed={post.saved} disabled={busy} onClick={() => void mark({ saved: !post.saved }, social.setSaved(post.id, !post.saved))}><Icon name="mark" />{post.saved ? 'Saved' : 'Save'}</button>
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </PostSheet>
  )
}

/** Someone else's profile. onChange runs when a follow or a block changed. */
export function PersonSheet({ id, social, onChange, onClose }: { id: string; social: Social; onChange: () => void; onClose: () => void }) {
  const [page, setPage] = useState<PersonPage>()
  const [tab, setTab] = useState<'posts' | 'saved' | 'favorites'>('posts')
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
      await load()
      onChange()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  const patch = (p: FriendPost) => {
    const swap = (all: FriendPost[]) => all.map((x) => (x.id === p.id ? p : x))
    setPage((old) => old && { ...old, posts: old.posts && swap(old.posts), saved: swap(old.saved), favorites: swap(old.favorites) })
  }
  const tie = page?.tie
  const shown = tab === 'posts' ? page?.posts : page?.[tab]
  const post = shown?.find((p) => p.id === openId)
  return (
    <Sheet title={page ? `@${page.person.username}` : 'Profile'} onClose={onClose} action={page && <Menu actions={[blockAction(page.person, social, () => { onChange(); onClose() })]} />}>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {!page && !problem && <p className="center soft">One moment…</p>}
      {page && (
        <PersonView person={{ ...page.person, about: page.about }} posts={shown} onOpen={setOpenId}>
          <div className="btns line">
            {tie === 'none' ? (
              <button className="main" disabled={busy} onClick={() => void change(() => social.follow(id))}>{page.person.open ? 'Follow' : 'Ask to follow'}</button>
            ) : (
              <button className="quiet on" disabled={busy} onClick={() => void change(() => social.unfollow(id))}>{tie === 'asked' ? 'Asked. Take back' : 'Following. Unfollow'}</button>
            )}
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
    </Sheet>
  )
}

/** The posts someone kept, on their own profile. */
export function SavedPosts({ social, onFollowChange }: { social: Social; onFollowChange: () => void }) {
  const [posts, setPosts] = useState<FriendPost[]>()
  const [openId, setOpenId] = useState<string>()
  const [personId, setPersonId] = useState<string>()
  const [problem, setProblem] = useState('')
  const load = useCallback(() => social.saved().then(setPosts, (e) => setProblem(messageOf(e))), [social])
  useEffect(() => void load(), [load])
  const post = posts?.find((p) => p.id === openId)
  const kept = posts?.filter((p) => p.saved)
  return (
    <>
      {problem && <p className="problem note" role="alert">{problem}</p>}
      {kept && (kept.length ? <PostGrid posts={kept} note={(p) => `@${(p as FriendPost).by.username}`} onOpen={setOpenId} /> : <p className="center soft">Open a friend’s post and press Save to keep it here.</p>)}
      {post && <FriendPostSheet key={post.id} post={post} social={social} onChange={(p) => setPosts((all) => all?.map((x) => (x.id === p.id ? p : x)))} onPerson={() => setPersonId(post.by.id)} onClose={() => setOpenId(undefined)} />}
      {personId && <PersonSheet id={personId} social={social} onChange={() => { onFollowChange(); void load() }} onClose={() => setPersonId(undefined)} />}
    </>
  )
}

/** Says who liked one of the person's own posts. */
export function LikedBy({ postId, social }: { postId: string; social: Social }) {
  const [who, setWho] = useState<Someone[]>([])
  useEffect(() => void social.likedBy(postId).then(setWho, () => {}), [postId, social])
  return who.length ? <p className="audience"><Icon name="heart" />Liked by {who.map((w) => w.name || w.username).join(', ')}</p> : null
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
