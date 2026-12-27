import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { type Area, type Box, boxOf, type Clip, growBy, pinAt } from '../clip'
import type { Point } from '../zoom'
import { Icon } from './bits'

/** Remembered on this device, because a phone and a computer have different room for it. */
const KEY = 'idea-photo'
/** Which idea lies behind the fit, so that it stays there while the pieces are being arranged. */
const BEHIND = 'idea-behind'
/** How strong the photo is while it lies behind the fit. */
const FADE = 'idea-fade'
const STEP = 1.25
type Finger = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY' | 'type'>
const ARROWS: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: -20 }, ArrowDown: { x: 0, y: 20 } }

/** The photo of an idea, pinned next to the fit like a card on a board. It can be moved and resized, also while it lies faded behind the fit. */
export function PinnedPhoto({ id, src, name }: { id: string; src: string; name: string }) {
  const board = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<Area>()
  const [ratio, setRatio] = useState<number>()
  const [clip, setClip] = useState<Clip | undefined>(() => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined)
  const [behind, setBehind] = useState(() => sessionStorage.getItem(BEHIND) === id)
  const [fade, setFade] = useState(() => Number(localStorage.getItem(FADE)) || 0.45)
  const [tools, setTools] = useState<boolean>()
  const fingers = useRef(new Map<number, Point>())
  /** Where the photo and the fingers were when a finger last came or went. */
  const start = useRef<{ box: Box; fingers: Point[]; resize: boolean }>(undefined)
  const tapped = useRef(false)
  const dragged = useRef(false)

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setArea({ w: e!.contentRect.width, h: e!.contentRect.height }))
    watch.observe(board.current!)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (clip) localStorage.setItem(KEY, JSON.stringify(clip))
  }, [clip])

  const roomy = !!area && area.w > 640
  const ready = area && ratio ? { area, ratio } : undefined
  const box = ready && boxOf(clip ?? { size: roomy ? 0.72 : 0.34, x: 0, y: roomy ? 0.2 : 0 }, ready.area, ready.ratio)
  const showTools = behind || (tools ?? roomy)

  function hold(resize = start.current?.resize ?? false) {
    start.current = box && fingers.current.size ? { box, fingers: [...fingers.current.values()], resize } : undefined
  }
  function down(e: Finger, resize: boolean) {
    tapped.current = !resize && !fingers.current.size
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    hold(resize)
  }
  function move(e: Finger) {
    if (!fingers.current.has(e.pointerId) || !start.current || !ready) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const { box: from, fingers: old, resize } = start.current
    const now = [...fingers.current.values()]
    const middle = (all: Point[]) => ({ x: all.reduce((n, p) => n + p.x, 0) / all.length, y: all.reduce((n, p) => n + p.y, 0) / all.length })
    // Behind a fit that is zoomed in, the photo is larger on the screen than it is on its board.
    const zoomed = board.current!.getBoundingClientRect().width / board.current!.offsetWidth
    const by = { x: (middle(now).x - middle(old).x) / zoomed, y: (middle(now).y - middle(old).y) / zoomed }
    if (tapped.current && Math.hypot(by.x, by.y) < 6 && now.length < 2) return
    tapped.current = false
    if (now.length > 1) {
      const apart = ([a, b]: Point[]) => Math.hypot(a!.x - b!.x, a!.y - b!.y)
      setClip(growBy(from, apart(now) / Math.max(1, apart(old)), ready.area, ready.ratio, by))
    } else if (resize) setClip(pinAt(from.left, from.top, from.w + Math.max(by.x, by.y * ready.ratio), ready.area, ready.ratio))
    else setClip(pinAt(from.left + by.x, from.top + by.y, from.w, ready.area, ready.ratio))
  }
  function up(e: Finger) {
    if (!fingers.current.delete(e.pointerId)) return
    if (tapped.current && e.type === 'pointerup') setTools(!showTools)
    tapped.current = false
    hold()
  }
  /** For the photo in front, which has its own buttons. */
  const own = (what: (e: PointerEvent<HTMLElement>) => void) => (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation()
    what(e)
  }
  const hands = (resize: boolean) => ({
    onPointerDown: own((e) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      down(e, resize)
    }),
    onPointerMove: own(move),
    onPointerUp: own(up),
    onPointerCancel: own(up),
  })

  // Behind the fit, the photo is held at any spot without a piece.
  useEffect(() => {
    const stage = board.current?.parentElement
    if (!behind || !stage) return
    const press = (e: globalThis.PointerEvent) => {
      const on = e.target as Element
      if (!stage.contains(on)) return
      // While a fit is arranged, two fingers zoom. The photo has its own buttons for its size.
      if (stage.hasAttribute('data-zooming')) {
        fingers.current.clear()
        start.current = undefined
        return
      }
      if (e.button || (!fingers.current.size && (!e.isPrimary || stage.hasAttribute('data-held') || on.closest('.piece, .grab, .views, .corner, .zooms')))) return
      const grip = stage.querySelector('.pinned .grip')!.getBoundingClientRect()
      down(e, Math.hypot(e.clientX - (grip.x + grip.width / 2), e.clientY - (grip.y + grip.height / 2)) < grip.width / 2)
    }
    const drag = (e: globalThis.PointerEvent) => {
      if (!fingers.current.has(e.pointerId)) return
      move(e)
      // Only from here on, because a tap still belongs to the empty place under the finger.
      if (!tapped.current && !stage.hasPointerCapture(e.pointerId)) stage.setPointerCapture(e.pointerId)
    }
    const release = (e: globalThis.PointerEvent) => {
      if (!fingers.current.has(e.pointerId)) return
      dragged.current = !tapped.current
      up(e)
    }
    /** After a drag, some browsers still report a click. */
    const click = (e: Event) => {
      if (dragged.current) e.stopPropagation()
      dragged.current = false
    }
    // Heard at the document, so after the pieces had their turn.
    document.addEventListener('pointerdown', press)
    stage.addEventListener('pointermove', drag)
    stage.addEventListener('pointerup', release)
    stage.addEventListener('pointercancel', release)
    stage.addEventListener('click', click, true)
    return () => {
      document.removeEventListener('pointerdown', press)
      stage.removeEventListener('pointermove', drag)
      stage.removeEventListener('pointerup', release)
      stage.removeEventListener('pointercancel', release)
      stage.removeEventListener('click', click, true)
    }
  })
  function flip() {
    setTools(true)
    setBehind(!behind)
    if (behind) sessionStorage.removeItem(BEHIND)
    else sessionStorage.setItem(BEHIND, id)
  }

  const grow = (by: number) => ready && box && setClip(growBy(box, by, ready.area, ready.ratio))
  function key(e: KeyboardEvent) {
    const by = ARROWS[e.key]
    if (!by || !ready || !box) return
    e.preventDefault()
    setClip(pinAt(box.left + by.x, box.top + by.y, box.w, ready.area, ready.ratio))
  }

  return (
    <>
      <div className={behind ? 'board behind' : 'board'} ref={board}>
        <div className="pinned" style={box ? { left: box.left, top: box.top, width: box.w, height: box.h, opacity: behind ? fade : undefined } : { visibility: 'hidden' }}>
          <button
            aria-label={`Photo of ${name}`}
            aria-expanded={showTools}
            {...hands(false)}
            onKeyDown={key}
            // A click without a pointer comes from the keyboard.
            onClick={(e) => e.detail === 0 && setTools(!showTools)}
          >
            <img src={src} alt="" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1)} />
          </button>
          <i className="grip" {...hands(true)} />
        </div>
      </div>
      {showTools && (
        <div className="views">
          {behind && (
            <label className="fade">
              <Icon name="sun" />
              <input type="range" aria-label="How strong the photo is" min={0.15} max={0.95} step={0.05} value={fade} onChange={(e) => { setFade(+e.target.value); localStorage.setItem(FADE, e.target.value) }} />
            </label>
          )}
          <button type="button" className="quiet icon" aria-label="Smaller photo" onClick={() => grow(1 / STEP)}><Icon name="minus" /></button>
          <button type="button" className="quiet icon" aria-label="Bigger photo" onClick={() => grow(STEP)}><Icon name="plus" /></button>
          <button type="button" className="quiet flip" onClick={flip}>{behind ? 'Bring to front' : 'Put behind my fit'}</button>
        </div>
      )}
    </>
  )
}
