import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { type Area, type Box, boxOf, type Clip, growBy, pinAt } from '../clip'
import type { Point } from '../zoom'
import { Icon } from './bits'

/** Remembered on this device, because a phone and a computer have different room for it. */
const KEY = 'idea-photo'
const STEP = 1.25
const ARROWS: Record<string, Point> = { ArrowLeft: { x: -20, y: 0 }, ArrowRight: { x: 20, y: 0 }, ArrowUp: { x: 0, y: -20 }, ArrowDown: { x: 0, y: 20 } }

/** The photo of an idea, pinned next to the fit like a card on a board. It can be moved, resized, or put behind the fit. */
export function PinnedPhoto({ src, name }: { src: string; name: string }) {
  const board = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState<Area>()
  const [ratio, setRatio] = useState<number>()
  const [clip, setClip] = useState<Clip | undefined>(() => JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? undefined)
  const [behind, setBehind] = useState(false)
  const [tools, setTools] = useState<boolean>()
  const fingers = useRef(new Map<number, Point>())
  /** Where the photo and the fingers were when a finger last came or went. */
  const start = useRef<{ box: Box; fingers: Point[]; resize: boolean }>(undefined)
  const tapped = useRef(false)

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
  const showTools = tools ?? roomy

  function hold(resize = start.current?.resize ?? false) {
    start.current = box && fingers.current.size ? { box, fingers: [...fingers.current.values()], resize } : undefined
  }
  function down(e: PointerEvent<HTMLElement>, resize: boolean) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    tapped.current = !resize && !fingers.current.size
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    hold(resize)
  }
  function move(e: PointerEvent) {
    if (!fingers.current.has(e.pointerId) || !start.current || !ready) return
    e.stopPropagation()
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const { box: from, fingers: old, resize } = start.current
    const now = [...fingers.current.values()]
    const middle = (all: Point[]) => ({ x: all.reduce((n, p) => n + p.x, 0) / all.length, y: all.reduce((n, p) => n + p.y, 0) / all.length })
    const by = { x: middle(now).x - middle(old).x, y: middle(now).y - middle(old).y }
    if (tapped.current && Math.hypot(by.x, by.y) < 6 && now.length < 2) return
    tapped.current = false
    if (now.length > 1) {
      const apart = ([a, b]: Point[]) => Math.hypot(a!.x - b!.x, a!.y - b!.y)
      setClip(growBy(from, apart(now) / Math.max(1, apart(old)), ready.area, ready.ratio, by))
    } else if (resize) setClip(pinAt(from.left, from.top, from.w + Math.max(by.x, by.y * ready.ratio), ready.area, ready.ratio))
    else setClip(pinAt(from.left + by.x, from.top + by.y, from.w, ready.area, ready.ratio))
  }
  function up(e: PointerEvent) {
    e.stopPropagation()
    if (!fingers.current.delete(e.pointerId)) return
    if (tapped.current && e.type === 'pointerup') setTools(!showTools)
    tapped.current = false
    hold()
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
      {behind && <img className="behind" src={src} alt="" />}
      <div className="board" ref={board}>
        {!behind && (
          <div className="pinned" style={box ? { left: box.left, top: box.top, width: box.w, height: box.h } : { visibility: 'hidden' }}>
            <button
              aria-label={`Photo of ${name}`}
              aria-expanded={showTools}
              onPointerDown={(e) => down(e, false)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onKeyDown={key}
              // A click without a pointer comes from the keyboard.
              onClick={(e) => e.detail === 0 && setTools(!showTools)}
            >
              <img src={src} alt="" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1)} />
            </button>
            <i className="grip" onPointerDown={(e) => down(e, true)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
          </div>
        )}
      </div>
      {behind ? (
        <div className="views top"><button className="quiet" onClick={() => setBehind(false)}>Bring photo to front</button></div>
      ) : showTools && (
        <div className="views">
          <button className="quiet icon" aria-label="Smaller photo" onClick={() => grow(1 / STEP)}><Icon name="minus" /></button>
          <button className="quiet icon" aria-label="Bigger photo" onClick={() => grow(STEP)}><Icon name="plus" /></button>
          <button className="quiet" onClick={() => setBehind(true)}>Put behind my fit</button>
        </div>
      )}
    </>
  )
}
