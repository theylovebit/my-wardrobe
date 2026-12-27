import { type ReactNode, useRef, useState } from 'react'
import { ago } from '../ago'
import { type Face, FACES, type FriendPost, type Social, type Someone, type Vote } from '../data/social'
import { Icon, messageOf } from './bits'
import { Avatar } from './Profile'

type Marked = Pick<FriendPost, 'liked' | 'hearts' | 'saved' | 'vote' | 'counts' | 'faces' | 'sent'>
/** Liking, saving, reacting to and answering a post. It shows at once, and is taken back if it could not be kept. */
export function useMarks(post: FriendPost, social: Social, onChange: (p: FriendPost) => void) {
  /** What is being saved. Only that button waits, so that the others don't move or fade. */
  const [busy, setBusy] = useState<'liked' | 'saved' | 'vote' | 'faces'>()
  const [problem, setProblem] = useState('')
  const now = useRef(post)
  now.current = post
  async function mark(part: NonNullable<typeof busy>, next: Partial<Marked>, job: Promise<Partial<Marked> | void>) {
    setBusy(part)
    setProblem('')
    const before = Object.fromEntries(Object.keys(next).map((k) => [k, post[k as keyof Marked]]))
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
    like: () => void mark('liked', { liked: !post.liked, hearts: post.hearts + (post.liked ? -1 : 1) }, social.setLiked(post.id, !post.liked)),
    vote: (vote: Vote) => void mark('vote', { vote }, social.vote(post.id, vote).then((counts) => ({ counts }))),
    save: () => void mark('saved', { saved: !post.saved }, social.setSaved(post.id, !post.saved)),
    react: (face: Face) => {
      const on = !post.sent.includes(face)
      const faces = post.faces.map((n, i) => (i === face - 1 ? n + (on ? 1 : -1) : n)) as FriendPost['faces']
      void mark('faces', { faces, sent: on ? [...post.sent, face] : post.sent.filter((f) => f !== face) }, social.setFace(post.id, face, on))
    },
  }
}

/** The small buttons of a post: a heart, quick reactions and a bookmark. */
export function Reacts({ post, marks, children }: { post: FriendPost; marks: ReturnType<typeof useMarks>; children?: ReactNode }) {
  const count = (n: number) => (n > 0 && !post.quiet ? <span>{n}</span> : null)
  const soFar = (n: number) => (post.quiet ? undefined : `${n} so far`)
  return (
    <div className="reacts">
      <button className="heart" aria-label="Like" aria-description={soFar(post.hearts)} aria-pressed={post.liked} disabled={marks.busy === 'liked'} onClick={marks.like}><Icon name="heart" />{count(post.hearts)}</button>
      {FACES.map((f) => (
        <button key={f.id} className="face-button" aria-label={f.name} aria-description={soFar(post.faces[f.id - 1]!)} aria-pressed={post.sent.includes(f.id)} disabled={marks.busy === 'faces'} onClick={() => marks.react(f.id)}><em>{f.face}</em>{count(post.faces[f.id - 1]!)}</button>
      ))}
      <i />
      {children}
      <button className="heart" aria-label="Save" aria-pressed={post.saved} disabled={marks.busy === 'saved'} onClick={marks.save}><Icon name="mark" /></button>
      {marks.problem && <p className="problem" role="alert">{marks.problem}</p>}
    </div>
  )
}
export function OwnReacts({ post, social, onChange }: { post: FriendPost; social: Social; onChange: (p: FriendPost) => void }) {
  return <Reacts post={post} marks={useMarks(post, social, onChange)} />
}

/** Who posted something, and when. */
export function PostedBy({ who, name, at, onOpen }: { who: Pick<Someone, 'photoUrl' | 'name' | 'username'>; name?: string; at: string; onOpen?: () => void }) {
  return (
    <button className="open-person" disabled={!onOpen} onClick={onOpen}>
      <Avatar url={who.photoUrl} />
      <span><strong>{name ?? (who.name || who.username)}</strong><span className="soft small">{ago(at)}</span></span>
    </button>
  )
}
