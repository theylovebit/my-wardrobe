import { useState } from 'react'
import type { Counts, Vote } from '../data/social'
import type { PieceFacts, Post } from '../post'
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
  /** Without this, a tap only brings a fit forward, to look at it. */
  onVote?: (v: Vote) => void
  /** What is in the two fits, where the post itself doesn't know. */
  pieces?: [PieceFacts[], PieceFacts[]]
}
/** Two fits, held like a hand of cards, and below or beside them what people chose. A tap says which one is better. */
export function Question({ post, vote, counts, busy, onVote, pieces }: Props) {
  const [front, setFront] = useState<Vote>()
  const ahead = onVote ? vote : front
  const second = post.second!
  const all = counts ? counts[0] + counts[1] : 0
  const known = [post.pieces, second.pieces ?? []].map((p, i) => (p.length ? p : pieces?.[i] ?? []))
  const inFront = ahead ? known[ahead - 1]! : []
  return (
    <>
      <div className="frame">
        <div className="question" role="group" aria-label={post.name}>
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${onVote ? 'Choose' : 'Look at'} ${second.names[n - 1]}${counts ? `, ${votes(counts[n - 1]!)}` : ''}`}
              aria-pressed={ahead === n}
              disabled={busy}
              onClick={() => (onVote ? vote !== n && onVote(n) : setFront(front === n ? undefined : n))}
            >
              <Postcard picture={n === 1 ? post : second} tint={sideTint(post.id, n)}>{vote === n && <i className="chosen"><Icon name="check" /></i>}</Postcard>
            </button>
          ))}
        </div>
      </div>
      <div className="answers">
        {!ahead && <p className="soft">{onVote ? 'Tap the one you like more.' : 'Tap a fit to see what’s in it.'}</p>}
        {counts && (
          <div className="result" aria-hidden="true">
            {counts.map((c, i) => (
              <div key={i}>
                <strong>{second.names[i]}</strong>
                <span className="soft small">{votes(c)}</span>
                <span className="track"><i style={{ width: `${all ? (c / all) * 100 : 0}%` }} /></span>
              </div>
            ))}
          </div>
        )}
        {ahead && inFront.length > 0 && (
          <ul className="wrap inside" aria-label={`In ${second.names[ahead - 1]}`} key={ahead}>
            {inFront.map((p, i) => <li key={i} className="tag">{[p.color, p.brand, p.type].filter(Boolean).join(' ')}</li>)}
          </ul>
        )}
      </div>
    </>
  )
}
