import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ago } from '../ago'
import type { Comment, Social } from '../data/social'
import { Icon, messageOf } from './bits'
import { Menu } from './Menu'
import { Avatar } from './Profile'

/** What people say about a post, and a place to say something. */
export function Comments({ postId, social, own, onCount }: { postId: string; social: Social; /** On one's own post, every comment can be deleted. */ own?: boolean; onCount?: (n: number) => void }) {
  const [all, setAll] = useState<Comment[]>()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const count = useRef(onCount)
  count.current = onCount
  const load = useCallback(async () => {
    const found = await social.comments(postId)
    setAll(found)
    count.current?.(found.length)
  }, [social, postId])
  useEffect(() => void load().catch((e) => setProblem(messageOf(e))), [load])

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setProblem('')
    try {
      await social.comment(postId, text.trim())
      setText('')
      await load()
    } catch (err) {
      setProblem(messageOf(err))
    }
    setBusy(false)
  }

  return (
    <section className="comments" aria-label="Comments">
      <h3>Comments</h3>
      {all && !all.length && <p className="soft small">Nobody has said anything yet.</p>}
      {all && all.length > 0 && (
        <ul>
          {all.map((c) => (
            <li key={c.id}>
              <Avatar url={c.who.photoUrl} />
              <div className={c.mine ? 'bubble mine' : 'bubble'}>
                <span className="soft small"><strong>{c.who.name || c.who.username}</strong> {ago(c.at)}</span>
                <p>{c.text}</p>
              </div>
              {(own || c.mine) && <Menu actions={[{ name: 'Delete comment', ask: 'Delete this comment?', yes: 'Delete', run: async () => { await social.removeComment(c.id); await load() } }]} />}
            </li>
          ))}
        </ul>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <form onSubmit={send}>
        <input maxLength={500} placeholder="Say something nice" aria-label="Your comment" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="main" aria-label="Send" disabled={busy || !text.trim()}><Icon name="send" /></button>
      </form>
      <p className="soft small">Everyone who can see this post can read the comments.</p>
    </section>
  )
}
