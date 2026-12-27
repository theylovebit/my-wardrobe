import { type PointerEvent, type ReactNode, useRef, useState } from 'react'
import { calm } from '../theme'

interface Props {
  /** What the card in front shows. When this changes, the old card is thrown aside. */
  id: string
  /** How many cards there are. */
  cards: number
  onNext: () => void
  /** The card with this id, only to look at while it flies off. */
  old: (id: string) => ReactNode
  /** The card in front. `dealt` is set once it came from the deck. */
  children: (dealt: boolean) => ReactNode
}
/** How far a finger has to go sideways. */
const SWIPE = 40

/** Fits as a deck of cards. The one in front makes room for the next with a button or a swipe. */
export function Deck({ id, cards, onNext, old, children }: Props) {
  const [at, setAt] = useState(id)
  const [dealt, setDealt] = useState(false)
  const [tossed, setTossed] = useState<string>()
  const from = useRef<{ x: number; y: number }>(undefined)
  /** A swipe can end with a click on the card, which is not a tap. */
  const swiped = useRef(false)
  if (at !== id) {
    setAt(id)
    setDealt(true)
    if (!calm()) setTossed(at)
  }

  function up(e: PointerEvent) {
    const start = from.current
    from.current = undefined
    if (!start || cards < 2) return
    const [x, y] = [Math.abs(e.clientX - start.x), Math.abs(e.clientY - start.y)]
    if (x < SWIPE || x < y * 2) return
    swiped.current = true
    onNext()
  }

  return (
    <div
      className="deck"
      onPointerDown={(e) => {
        swiped.current = false
        if (e.isPrimary && !e.button) from.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={up}
      onPointerCancel={() => (from.current = undefined)}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (swiped.current) e.stopPropagation()
        swiped.current = false
      }}
    >
      {cards > 2 && <i />}
      {cards > 1 && <i />}
      {children(dealt)}
      {tossed !== undefined && <div key={tossed} className="tossed" aria-hidden="true" inert onAnimationEnd={(e) => e.target === e.currentTarget && setTossed(undefined)}>{old(tossed)}</div>}
    </div>
  )
}
