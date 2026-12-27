import { type PointerEvent, useRef, useState } from 'react'
import type { Outfit } from '../outfit'
import type { ClothingType, Item } from '../wardrobe'
import { backOf, tint } from './Cards'
import { FitFilter, useFitFilter } from './FitFilter'
import { Flat } from './Flat'
import { Icon } from './bits'

interface Drag {
  fit: Outfit
  id: number
  from: { x: number; y: number }
  /** Where the card is, once it really moves. */
  at?: { x: number; y: number }
  over?: string
}
const START = 8

interface Props {
  fits: Outfit[]
  /** The ids of the fits on the chosen day. */
  on: string[]
  items: Item[]
  types: ClothingType[]
  /** The name of the chosen day, in the middle of a sentence. */
  dayText: string
  busy: boolean
  /** Shows which day a card is above. */
  onOver: (day?: string) => void
  /** Puts a fit on a day, by default the chosen one. */
  onPut: (fit: Outfit, day?: string) => void
}
/** The person's fits as cards, to tap or to drag onto a day of the week above. */
export function FitTray({ fits, on, items, types, dayText, busy, onOver, onPut }: Props) {
  const [drag, setDrag] = useState<Drag>()
  /** A drag ends with a click on the card, which is not a tap. */
  const dragged = useRef(false)
  const filter = useFitFilter(fits, items, types)

  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.at && Math.hypot(e.clientX - drag.from.x, e.clientY - drag.from.y) < START) return
    dragged.current = true
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-day]')?.dataset.day
    if (over !== drag.over) onOver(over)
    setDrag({ ...drag, at: { x: e.clientX, y: e.clientY }, over })
  }
  function end(drop: boolean) {
    if (drag?.over && drop) onPut(drag.fit, drag.over)
    setDrag(undefined)
    onOver(undefined)
  }

  return (
    <div className="tray">
      <p className="soft small">Drag a fit onto a day, or tap one to put it on {dayText}.</p>
      <FitFilter {...filter} />
      <div className="cards" onPointerMove={move} onPointerUp={() => end(true)} onPointerCancel={() => end(false)}>
        {filter.shown.map((o) => (
          <button
            key={o.id}
            aria-pressed={on.includes(o.id)}
            disabled={busy}
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.button) return
              dragged.current = false
              e.currentTarget.setPointerCapture(e.pointerId)
              setDrag({ fit: o, id: e.pointerId, from: { x: e.clientX, y: e.clientY } })
            }}
            onClick={() => !dragged.current && onPut(o)}
          >
            <span className="mini" style={{ background: backOf(o, tint(o.id)) }}>
              <Flat pieces={o.pieces} layout={o.layout} items={items} types={types} />
              {on.includes(o.id) && <i className="done"><Icon name="check" /></i>}
            </span>
            <span className="clamp">{o.name}</span>
          </button>
        ))}
      </div>
      {drag?.at && (
        <span className={drag.over ? 'mini held over' : 'mini held'} style={{ background: backOf(drag.fit, tint(drag.fit.id)), left: drag.at.x, top: drag.at.y }}>
          <Flat pieces={drag.fit.pieces} layout={drag.fit.layout} items={items} types={types} />
        </span>
      )}
    </div>
  )
}
