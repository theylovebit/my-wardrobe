import type { Counts, Vote } from '../data/social'
import type { Post } from '../post'
import { Icon } from './bits'
import { tint } from './Cards'
import { Postcard } from './Postcard'

/** Two colors that always differ. */
export const sideTint = (id: string, n: Vote) => (n === 1 || tint(id + 1) !== tint(id + 2) ? tint(id + n) : tint(`${id}other`) !== tint(id + 1) ? tint(`${id}other`) : 'var(--tile)')
const votes = (n: number) => (n === 1 ? '1 vote' : `${n} votes`)

interface Props {
  post: Post
  vote?: Vote
  /** Shown once they are known, so that nobody is led by the others. */
  counts?: Counts
  busy?: boolean
  /** Without this, the two fits are only to look at. */
  onVote?: (v: Vote) => void
}
/** Two fits, held like a hand of cards. A tap says which one is better. */
export function Question({ post, vote, counts, busy, onVote }: Props) {
  const second = post.second!
  const all = counts ? counts[0] + counts[1] : 0
  const side = (n: Vote) => {
    const name = second.names[n - 1]!
    const picture = n === 1 ? post : second
    const inside = (
      <>
        <Postcard picture={picture} tint={sideTint(post.id, n)}>{vote === n && <i className="chosen"><Icon name="check" /></i>}</Postcard>
        <strong>{name}</strong>
        {counts && (
          <>
            <span className="track"><i style={{ width: `${all ? (counts[n - 1]! / all) * 100 : 0}%` }} /></span>
            <span className="soft small">{votes(counts[n - 1]!)}</span>
          </>
        )}
      </>
    )
    return onVote ? <button key={n} type="button" aria-label={`Choose ${name}${counts ? `, ${votes(counts[n - 1]!)}` : ''}`} aria-pressed={vote === n} disabled={busy} onClick={() => vote !== n && onVote(n)}>{inside}</button> : <div key={n}>{inside}</div>
  }
  return (
    <div className="question">
      <div role="group" aria-label={post.name}>{side(1)}{side(2)}</div>
      {onVote && !vote && <p className="soft small">Tap the one you like more.</p>}
    </div>
  )
}
