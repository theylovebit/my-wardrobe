import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ago } from '../ago'
import { FACES, type FriendPost, type News, type Social, type Someone } from '../data/social'
import { namesOf, type NewsGroup, partsOf } from '../news'
import { hasBackground, type Post } from '../post'
import { calm } from '../theme'
import { Drawn, Icon } from './bits'
import { tint } from './Cards'
import { CommentForm } from './Comments'
import type { WardrobeData } from './data'
import { type Friendships, useAnswers } from './Friends'
import { OwnPostSheet } from './OwnPost'
import { FriendPostSheet } from './Person'
import { Avatar } from './Profile'
import { useBack } from './useBack'

interface Props {
  data: WardrobeData
  social: Social
  friends: Friendships
  onPerson: (id: string) => void
  onFriends: () => void
}
const MARKS = { like: 'heart', comment: 'chat', answer: 'chat', vote: 'check', follower: 'plus', accepted: 'check', reaction: 'star' } as const

/** One thing that happened. What it is about opens on a press, and what can be answered is answered right here. */
function Row({ who, mark, fresh, text, at, picture, onOpen, children }: { who: Someone[]; mark: ReactNode; fresh?: boolean; text: ReactNode; at?: string; picture?: ReactNode; onOpen: () => void; children?: ReactNode }) {
  return (
    <li className={fresh ? 'news fresh' : 'news'}>
      <span className={who.length > 1 ? 'faces many' : 'faces'}>
        {who.slice(0, 2).map((w) => <Avatar key={w.id} url={w.photoUrl} />)}
        <i>{mark}</i>
      </span>
      <button className="told" onClick={onOpen}>
        <span><strong>{namesOf(who)}</strong> {text}</span>
        {at && <span className="soft small">{ago(at)}</span>}
      </button>
      {picture}
      {children && <div className="answer-here">{children}</div>}
    </li>
  )
}

/** What happened with friends: who wants to follow, who follows now, who said yes, and what people did with a post. */
function NewsList({ data, social, friends, onPerson, onFriends }: Props) {
  const { news, saw, requests } = friends
  const answers = useAnswers(friends, social)
  const [own, setOwn] = useState<{ id: string; lit?: string }>()
  const [theirs, setTheirs] = useState<{ post: FriendPost; lit?: string }>()
  const [replying, setReplying] = useState<string>()
  const [said, setSaid] = useState<Record<string, string>>({})
  /** Seeing them takes the mark away, but on this visit they still stand out. */
  const fresh = useRef(new Set<string>())
  news?.forEach((n) => n.fresh && fresh.current.add(n.id))
  useEffect(() => void saw(), [saw])
  const post = data.posts.find((p) => p.id === own?.id)
  const following = new Set(friends.circle.following.map((f) => f.who.id))

  const what = (n: NewsGroup, post?: Post): ReactNode => {
    const name = post ? `“${post.name}”` : 'your post'
    const words = n.text && <span className="said-so">“{n.text.length > 120 ? `${n.text.slice(0, 120).trim()}…` : n.text}”</span>
    if (n.kind === 'like') return <>liked {name}</>
    if (n.kind === 'reaction') return <>sent {n.faces.map((f) => FACES[f - 1]!.face).join(' ')} for {name}</>
    if (n.kind === 'comment') return <>commented on {name} {words}</>
    if (n.kind === 'vote') return <>chose {post?.second ? `“${post.second.names[n.choice === 2 ? 1 : 0]}” in ${name}` : `a fit in ${name}`}</>
    if (n.kind === 'answer') return <>answered under their post {words}</>
    return n.kind === 'accepted' ? 'accepted your request' : 'follows you'
  }
  /** Opens the post it is about, or whoever it is from if that is gone. */
  const open = async (n: NewsGroup) => {
    if (data.posts.some((p) => p.id === n.postId)) return setOwn({ id: n.postId!, lit: n.commentId })
    const post = n.kind === 'answer' ? await social.post(n.postId!).catch(() => undefined) : undefined
    if (post) setTheirs({ post, lit: n.commentId })
    else onPerson(n.who[0]!.id)
  }

  const row = (n: NewsGroup, isFresh: boolean) => {
    const about = data.posts.find((p) => p.id === n.postId)
    const second = n.kind === 'vote' && n.choice === 2 ? about?.second : undefined
    const picture = second ?? about ?? (n.photo ? { photo: n.photo, photoUrl: n.photoUrl } : undefined)
    const first = n.who[0]!
    return (
      <Row
        key={n.id}
        who={n.who}
        fresh={isFresh}
        mark={n.kind === 'reaction' ? <em>{FACES[n.faces[0]! - 1]!.face}</em> : <Icon name={MARKS[n.kind]} />}
        text={what(n, about)}
        at={n.at}
        picture={picture && <button className={hasBackground(picture) ? 'thumb whole' : 'thumb'} style={{ background: tint(n.postId!) }} aria-label="Open the post" onClick={() => void open(n)}><img src={picture.photoUrl} alt="" /></button>}
        onOpen={() => void open(n)}
      >
        {n.kind === 'follower' && !following.has(first.id) ? (
          <button className="main" disabled={answers.busy} aria-label={`Follow ${first.username} back`} onClick={() => void answers.follow(first.id)}>Follow back</button>
        ) : (n.kind === 'comment' && about) || n.kind === 'answer' ? (
          said[n.id] ? (
            <p className="soft">You answered: {said[n.id]}</p>
          ) : replying === n.id ? (
            <CommentForm postId={n.postId!} social={social} autoFocus hint={`Answer ${first.name || first.username}`} onSent={(text) => setSaid({ ...said, [n.id]: text })} />
          ) : (
            <button className="quiet" onClick={() => setReplying(n.id)}>Reply</button>
          )
        ) : null}
      </Row>
    )
  }
  const parts = partsOf(news ?? [], (n: News) => fresh.current.has(n.id))
  if (requests.length && parts[0]?.title !== 'New') parts.unshift({ title: 'New', rows: [] })
  return (
    <>
      {(friends.problem || answers.problem) && <p className="problem" role="alert">{friends.problem || answers.problem}</p>}
      {parts.map((part) => (
        <section key={part.title}>
          <h2>{part.title}</h2>
          <ul>
            {part.title === 'New' && requests.map((who) => (
              <Row key={who.id} who={[who]} fresh mark={<Icon name="plus" />} text="wants to follow you" onOpen={() => onPerson(who.id)}>
                <button className="main" disabled={answers.busy} aria-label={`Accept ${who.username}`} onClick={() => void answers.accept(who.id)}>Accept</button>
                <button className="quiet" disabled={answers.busy} aria-label={`Decline ${who.username}`} onClick={() => void answers.decline(who.id)}>Decline</button>
              </Row>
            ))}
            {part.rows.map((n) => row(n, part.title === 'New'))}
          </ul>
        </section>
      ))}
      {data.items && !requests.length && (data.profile.username ? news && !news.length : true) && (
        <div className="center">
          <Drawn pieces={['pullover', 'beanie', 'sneakers']} />
          <p className="soft">Nothing yet. When someone wants to follow you, accepts your request, or likes, answers or comments on one of your posts, you see it here.</p>
          <button className="main" onClick={onFriends}>Find friends</button>
        </div>
      )}
      {post && <OwnPostSheet key={post.id} post={post} lit={own!.lit} data={data} social={social} onClose={() => setOwn(undefined)} />}
      {theirs && <FriendPostSheet key={theirs.post.id} post={theirs.post} lit={theirs.lit} social={social} onChange={(post) => setTheirs((old) => old && { ...old, post })} onPerson={() => onPerson(theirs.post.by.id)} onClose={() => setTheirs(undefined)} />}
    </>
  )
}

export function NewsPage(props: Props) {
  return (
    <div className="page newspage">
      <header className="top"><h1>Notifications</h1></header>
      <NewsList {...props} />
    </div>
  )
}

/** The same beside the menu of a wide page, over whatever is open there. */
export function NewsPanel({ onClose, ...props }: Props & { onClose: () => void }) {
  const panel = useRef<HTMLElement>(null)
  const [leaving, setLeaving] = useState(false)
  const close = () => {
    if (calm()) return onClose()
    setLeaving(true)
    setTimeout(onClose, 150)
  }
  useBack(close)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    panel.current!.focus({ preventScroll: true })
    return () => before?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    // A sheet or a menu on top closes first.
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open], .menu') && close()
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  return (
    <div className={leaving ? 'newsover leaving' : 'newsover'}>
      <div className="away" onClick={close} />
      <section ref={panel} tabIndex={-1} className="newspanel newspage" aria-label="Notifications">
        <header className="top"><h1>Notifications</h1><button className="icon" aria-label="Close" onClick={close}><Icon name="close" /></button></header>
        <NewsList {...props} />
      </section>
    </div>
  )
}
