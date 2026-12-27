import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { calm } from '../theme'

interface Props {
  /** The card in front. When this changes, the old card moves aside and goes under the deck. */
  id: string
  /** The card that comes after it. Without one, the card stays where it is. */
  next?: string
  /** How many cards there are. */
  cards: number
  onNext: () => void
  /** The name, shown for a moment when its card appears. */
  label?: ReactNode
  /** The card with this id. */
  children: (id: string) => ReactNode
}
/** A card on its way under the deck: where it was let go, and to which side it goes. */
interface Leaving { n: number; id: string; x: number; turn: number; side: 1 | -1 }

/** How far a finger or the mouse moves before the card comes along. */
const GRIP = 8
/** How much of its width a card has to move to go, or less when it is flicked. */
const FAR = 0.25
const FLICK = { px: 30, ms: 250 }
/** A card tilts a little the way it is pulled, in degrees. */
const turnOf = (x: number, card: HTMLElement) => (x / card.offsetWidth) * 9

/** Fits as a deck of cards. The one in front makes room for the next with a button, or by pulling it left or right. */
export function Deck({ id, next, cards, onNext, label, children }: Props) {
  /** Which card is in front, and its place in the row of all that were. */
  const [at, setAt] = useState({ id, n: 0 })
  const [leaving, setLeaving] = useState<Leaving[]>([])
  const [pulled, setPulled] = useState(false)
  /** Where the card in front was let go. */
  const [thrown, setThrown] = useState<Pick<Leaving, 'x' | 'turn' | 'side'>>()
  const front = useRef<HTMLDivElement>(null)
  const from = useRef<{ x: number; y: number; at: number; moving: boolean }>(undefined)
  /** Pulling can end with a click on the card, which is not a tap. */
  const swiped = useRef(false)
  if (at.id !== id) {
    setAt({ id, n: at.n + 1 })
    setPulled(false)
    setThrown(undefined)
    if (!calm()) setLeaving([...leaving, { x: 0, turn: 0, side: -1, ...thrown, ...at }])
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const start = from.current
    const card = front.current
    if (!start || !card || !next) return
    const [x, y] = [e.clientX - start.x, e.clientY - start.y]
    if (!start.moving) {
      if (Math.max(Math.abs(x), Math.abs(y)) < GRIP) return
      if (Math.abs(y) > Math.abs(x)) {
        from.current = undefined
        return
      }
      start.moving = true
      swiped.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      setPulled(true)
    }
    card.style.transition = 'none'
    card.style.transform = `translateX(${x}px) rotate(${turnOf(x, card)}deg)`
  }

  function letGo(e: PointerEvent, cancelled = false) {
    const start = from.current
    const card = front.current
    from.current = undefined
    if (!start?.moving || !card) return
    // The click comes right after this. Later ones are real.
    setTimeout(() => (swiped.current = false), 50)
    const x = e.clientX - start.x
    card.style.transition = ''
    card.style.transform = ''
    const flicked = Math.abs(x) > FLICK.px && e.timeStamp - start.at < FLICK.ms
    if (cancelled || (!flicked && Math.abs(x) < card.offsetWidth * FAR)) {
      // Without a movement back, nothing else says that it is over.
      if (calm() || !x) setPulled(false)
      return
    }
    setThrown({ x, turn: turnOf(x, card), side: x < 0 ? -1 : 1 })
    onNext()
  }

  const held = [
    ...(next ? [{ id: next, n: at.n + 1, x: 0, turn: 0, side: 1, role: 'under' }] : []),
    { ...at, x: 0, turn: 0, side: 1, role: 'front' },
    ...leaving.map((l) => ({ ...l, role: 'leaving' })),
  ]
  return (
    <div
      className="deck"
      data-moving={pulled || leaving.length > 0 || undefined}
      data-pulled={pulled || undefined}
      onPointerDown={(e) => {
        swiped.current = false
        if (e.isPrimary && !e.button) from.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, moving: false }
      }}
      onPointerMove={move}
      onPointerUp={(e) => letGo(e)}
      onPointerCancel={(e) => letGo(e, true)}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (swiped.current) e.stopPropagation()
        swiped.current = false
      }}
    >
      {cards > 2 && <i />}
      {cards > 1 && <i />}
      {held.map((c) => (
        <div
          key={c.n}
          ref={c.role === 'front' ? front : undefined}
          className={`held ${c.role}`}
          style={c.role === 'leaving' ? { '--x': `${c.x}px`, '--turn': `${c.turn}deg`, '--side': c.side } as CSSProperties : undefined}
          aria-hidden={c.role !== 'front' || undefined}
          inert={c.role !== 'front'}
          onAnimationEnd={(e) => e.target === e.currentTarget && setLeaving((all) => all.filter((l) => l.n !== c.n))}
          onTransitionEnd={(e) => e.target === e.currentTarget && !from.current && setPulled(false)}
        >
          {children(c.id)}
        </div>
      ))}
      {label && <span className="named" aria-live="polite"><strong key={at.n}>{label}</strong></span>}
    </div>
  )
}
