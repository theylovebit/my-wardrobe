import { type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { hasBackground, notOwned, type PieceFacts, type Post } from '../post'
import { Icon } from './bits'

/** A posted fit as a card. A background of its own reaches the edges, and every other fit lies on `tint`. */
export function Postcard({ picture, tint, className, children }: { picture: { photo: string; photoUrl?: string } & { pieces?: PieceFacts[] }; tint: string; className?: string; children?: ReactNode }) {
  return (
    <span className={['pic postcard', hasBackground(picture) && 'whole', className].filter(Boolean).join(' ')} style={{ background: tint }}>
      <img src={picture.photoUrl} alt="" loading="lazy" decoding="async" />
      <NotOwned post={picture} />
      {children}
    </span>
  )
}

/** Marks a posted fit with pieces that the person doesn't have yet. */
export const NotOwned = ({ post }: { post: { pieces?: PieceFacts[] } }) => notOwned(post) > 0 && <span className="tag new wishful">Future fit</span>

/** A small button on a post that says which pieces are in it, on hovering or tapping. */
export function InThisFit({ post, onOpen }: { post: Post; onOpen?: () => void }) {
  const [open, setOpen] = useState(false)
  /** A mouse has opened it already when it clicks. */
  const over = useRef(false)
  if (!post.pieces.length) return null
  const show = (on: boolean) => {
    setOpen(on)
    if (on) onOpen?.()
  }
  const hover = (on: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    over.current = on
    show(on)
  }
  return (
    <div className="inpost" onPointerEnter={hover(true)} onPointerLeave={hover(false)} onBlur={() => !over.current && setOpen(false)}>
      {open && (
        <ul aria-label="In this fit">
          {post.pieces.map((p, i) => (
            <li key={i}><strong>{p.type}</strong> <span>{[p.color, p.brand, p.future && 'not owned yet'].filter(Boolean).join(', ')}</span></li>
          ))}
        </ul>
      )}
      <button type="button" aria-label="In this fit" aria-expanded={open} onClick={() => show(over.current || !open)}><Icon name="hanger" /></button>
    </div>
  )
}
