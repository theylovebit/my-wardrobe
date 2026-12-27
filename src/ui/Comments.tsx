import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ago } from '../ago'
import type { Comment, Social } from '../data/social'
import { calm } from '../theme'
import { Icon, messageOf } from './bits'
import { Menu } from './Menu'
import { Avatar } from './Profile'

/** What someone said, like in a chat. */
export function Said({ comment: c }: { comment: Comment }) {
  return (
    <>
      <Avatar url={c.who.photoUrl} />
      <div className={c.mine ? 'bubble mine' : 'bubble'}>
        <span className="soft small"><strong>{c.who.name || c.who.username}</strong> {ago(c.at)}</span>
        <p>{c.text}</p>
      </div>
    </>
  )
}

interface FormProps {
  postId: string
  social: Social
  hint?: string
  autoFocus?: boolean
  onSent: (text: string) => unknown
}
/** A place to say something about a post. */
export function CommentForm({ postId, social, hint = 'Say something nice', autoFocus, onSent }: FormProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function send(e: FormEvent) {
    e.preventDefault()
    const said = text.trim()
    if (!said) return
    setBusy(true)
    setProblem('')
    try {
      await social.comment(postId, said)
      setText('')
      await onSent(said)
    } catch (err) {
      setProblem(messageOf(err))
    }
    setBusy(false)
  }
  return (
    <form className="say" onSubmit={send}>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <span>
        <input maxLength={500} placeholder={hint} aria-label="Your comment" autoFocus={autoFocus} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="main" aria-label="Send" disabled={busy || !text.trim()}><Icon name="send" /></button>
      </span>
    </form>
  )
}

interface Props {
  postId: string
  social: Social
  /** On one's own post, every comment can be deleted. */
  own?: boolean
  /** A comment to scroll to and mark. */
  lit?: string
  onLoad?: (all: Comment[]) => void
}
/** What people say about a post, and a place to say something. */
export function Comments({ postId, social, own, lit, onLoad }: Props) {
  const [all, setAll] = useState<Comment[]>()
  const [problem, setProblem] = useState('')
  const loaded = useRef(onLoad)
  loaded.current = onLoad
  const list = useRef<HTMLUListElement>(null)
  const load = useCallback(async () => {
    const found = await social.comments(postId)
    setAll(found)
    loaded.current?.(found)
  }, [social, postId])
  useEffect(() => void load().catch((e) => setProblem(messageOf(e))), [load])
  // The newest one is at the bottom, so a long talk opens there.
  const count = all?.length
  useEffect(() => {
    const ul = list.current
    if (!ul) return
    const marked = ul.querySelector('.lit')
    if (marked) marked.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    else ul.parentElement!.scrollTop = ul.parentElement!.scrollHeight
  }, [count])

  return (
    <section className="comments" aria-label="Comments">
      <div className="chat">
        {problem && <p className="problem" role="alert">{problem}</p>}
        {all && !all.length && <p className="soft">Nobody has said anything yet.</p>}
        {all && all.length > 0 && (
          <ul ref={list}>
            {all.map((c) => (
              <li key={c.id} className={c.id === lit ? 'lit' : undefined}>
                <Said comment={c} />
                {(own || c.mine) && <Menu actions={[{ name: 'Delete comment', ask: 'Delete this comment?', yes: 'Delete', run: async () => { await social.removeComment(c.id); await load() } }]} />}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="write">
        <CommentForm postId={postId} social={social} hint={own ? 'Answer your friends' : undefined} onSent={load} />
        <p className="soft small">Everyone who can see this post can read the comments.</p>
      </div>
    </section>
  )
}
