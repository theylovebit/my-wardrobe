import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type Arranged, change, middleOf, pickAt, restack } from '../arrange'
import { layOut, type Outfit, STAGE } from '../outfit'
import { shownPart } from '../scan'
import type { ClothingType, Item } from '../wardrobe'
import { FIT, type Point, type View, zoomTo } from '../zoom'
import { Icon, Picture, pictureOf } from './bits'
import { place } from './Flat'

interface Props {
  fit: Outfit
  items: Item[]
  types: ClothingType[]
  onChange: (layout: Arranged[] | null) => void
  /** Goes back to choosing pieces. Without it, there is no button for that. */
  onDone?: () => void
  onSave: () => void
  /** What the main button says. */
  save?: string
  /** What lies behind the fit, for the style. */
  background?: string
  children?: ReactNode
}

/** What a drag began with. Every step is worked out from there, so that nothing adds up to a drift. */
type Grip = {
  /** Where the fingers were on the screen. */
  from: Point[]
  /** What a tap without moving chooses. */
  tap?: string
} & ({ doing: 'move' | 'handle' | 'two'; piece: Arranged } | { doing: 'look'; view: View })

/** Close enough for a ring, and not so close that the fit is lost. */
const CLOSEST = 5
/** A finger that dragged a piece for this long (in ms) means the piece, and not the start of a pinch. */
const HELD = 250

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1
const angle = (a: Point, b: Point) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
const half = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })

/** Lets the person put the pieces of a fit where they like. */
export function Arrange({ fit, items, types, onChange, onDone, onSave, save = 'Name and save', background, children }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const start = (layout = fit.layout) => layOut(fit.pieces, items, types, { layout })
  const [placed, setPlaced] = useState(start)
  /** Set once the pictures are there, because each box then fits tightly around its picture. */
  const [list, setList] = useState<Arranged[]>()
  const [chosen, setChosen] = useState<string>()
  const fingers = useRef(new Map<number, Point>())
  const grip = useRef<Grip>(undefined)
  const moved = useRef(false)
  /** The piece that was chosen before the first finger came down, and when that was. */
  const before = useRef<{ chosen?: string; at: number }>({ at: 0 })
  const stage = useRef<HTMLDivElement>(null)
  /** How closely the person looks. It is never saved, and changes nothing about the fit. */
  const [view, setView] = useState(FIT)

  const sizeOf = () => ({ w: stage.current!.clientWidth, h: stage.current!.clientHeight })
  function look(v: View, by: number, from: Point, to: Point) {
    return zoomTo(v, Math.min(CLOSEST, v.k * by), from, to, sizeOf())
  }
  /** A point of the screen, from the middle of the stage. */
  function fromMiddle(p: Point): Point {
    const box = stage.current!.getBoundingClientRect()
    return { x: p.x - box.x - box.width / 2, y: p.y - box.y - box.height / 2 }
  }
  const zoom = (by: number) => setView((v) => look(v, by, { x: 0, y: 0 }, { x: 0, y: 0 }))

  // The page must not zoom or scroll with the wheel here, and React cannot stop that.
  useEffect(() => {
    const box = stage.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const at = fromMiddle({ x: e.clientX, y: e.clientY })
      // A drag that is going on began with another view.
      if (!grip.current) setView((v) => look(v, Math.exp(-e.deltaY / (e.ctrlKey ? 100 : 400)), at, at))
    }
    box.addEventListener('wheel', wheel, { passive: false })
    return () => box.removeEventListener('wheel', wheel)
  }, [])

  useEffect(() => {
    let gone = false
    const boxes = [...board.current!.querySelectorAll<HTMLElement>('.piece')]
    void Promise.all(boxes.map((b) => b.querySelector('img')?.decode().catch(() => {}))).then(() => {
      if (gone) return
      setList(
        placed.map((p, n) => {
          const img = boxes[n]!.querySelector('img')
          const drawn = boxes[n]!.querySelector('svg')?.viewBox.baseVal
          const ratio = img?.naturalWidth ? img.naturalWidth / img.naturalHeight : drawn ? drawn.width / drawn.height : p.w / p.h
          return { id: p.item.id, ...shownPart(p, ratio, p.align), turn: p.turn ?? 0 }
        }),
      )
    })
    return () => {
      gone = true
    }
  }, [placed])

  const piece = list?.find((p) => p.id === chosen)
  function put(next: Arranged, save = true) {
    const all = list!.map((p) => (p.id === next.id ? next : p))
    setList(all)
    if (save) onChange(all)
  }

  /** A point of the screen, on the scale of the stage. */
  function onStage(p: Point): Point {
    const box = board.current!.getBoundingClientRect()
    return { x: ((p.x - box.x) / box.width) * STAGE.width, y: ((p.y - box.y) / box.height) * STAGE.height }
  }

  function down(e: PointerEvent) {
    if (!list || e.button || (e.target as Element).closest('.pinned, .views, .zooms')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const here = { x: e.clientX, y: e.clientY }
    fingers.current.set(e.pointerId, here)
    if (fingers.current.size > 2) return
    if (fingers.current.size === 2) return second(e)
    moved.current = false
    before.current = { chosen, at: e.timeStamp }
    if (piece && (e.target as Element).closest('.grab')) {
      grip.current = { doing: 'handle', piece, from: [here] }
      return
    }
    const at = onStage(here)
    // The chosen piece can be dragged from below others. A tap chooses the next one under the finger.
    const tap = pickAt(list, at, chosen)
    const under = list.filter((p) => pickAt([p], at))
    const next = under.find((p) => p.id === chosen) ?? under.at(-1)
    // The photo of an idea behind the fit moves only when no piece is held.
    e.currentTarget.toggleAttribute('data-held', !!next)
    if (next) {
      setChosen(next.id)
      grip.current = { doing: 'move', piece: next, from: [here], tap: next.id === chosen ? tap : next.id }
    } else if (view.k > 1 && !e.currentTarget.querySelector('.behind')) grip.current = { doing: 'look', view, from: [here] }
    else {
      setChosen(undefined)
      grip.current = undefined
    }
  }

  /** Two fingers on the chosen piece change that piece. Anywhere else, they zoom. */
  function second(e: PointerEvent) {
    const from = [...fingers.current.values()]
    const g = grip.current
    const held = g?.doing === 'move' && moved.current && e.timeStamp - before.current.at > HELD
    const own = list!.find((p) => p.id === (held ? chosen : before.current.chosen))
    if (own && (held || [...from, half(from[0]!, from[1]!)].some((p) => pickAt([own], onStage(p))))) {
      setChosen(own.id)
      e.currentTarget.toggleAttribute('data-held', true)
      grip.current = { doing: 'two', piece: own, from }
    } else {
      // The first finger may have touched another piece a moment before the second one came.
      if (g?.doing === 'move') put(g.piece, false)
      setChosen(before.current.chosen)
      e.currentTarget.toggleAttribute('data-zooming', true)
      grip.current = { doing: 'look', view, from }
    }
    moved.current = true
  }

  function move(e: PointerEvent) {
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = grip.current
    if (!g) return
    const now = [...fingers.current.values()]
    if (!moved.current && far(now[0]!, g.from[0]!) < 5) return
    moved.current = true
    if (g.doing === 'look') {
      const [a, c] = [now[0]!, g.from[0]!]
      if (g.from.length < 2) setView(look(g.view, 1, fromMiddle(c), fromMiddle(a)))
      else if (now.length > 1) {
        const [b, d] = [now[1]!, g.from[1]!]
        setView(look(g.view, far(a, b) / far(c, d), fromMiddle(half(c, d)), fromMiddle(half(a, b))))
      }
      return
    }
    const to = now.map(onStage)
    const from = g.from.map(onStage)
    if (g.doing === 'move') put(change(g.piece, STAGE, { by: minus(to[0]!, from[0]!) }), false)
    else if (g.doing === 'handle') {
      const m = middleOf(g.piece)
      put(change(g.piece, STAGE, { scale: far(m, to[0]!) / far(m, from[0]!), turn: angle(m, to[0]!) - angle(m, from[0]!) }), false)
    } else if (to.length > 1) {
      const [a, b] = [to[0]!, to[1]!]
      const [c, d] = [from[0]!, from[1]!]
      put(change(g.piece, STAGE, { by: minus(half(a, b), half(c, d)), scale: far(a, b) / far(c, d), turn: angle(a, b) - angle(c, d) }), false)
    }
  }

  function up(e: PointerEvent) {
    if (!fingers.current.delete(e.pointerId)) return
    const g = grip.current
    if (!fingers.current.size) e.currentTarget.removeAttribute('data-zooming')
    // After two fingers, the one that stays does nothing.
    grip.current = undefined
    if (!g) return
    if (g.doing === 'look') {
      if (!moved.current) setChosen(undefined)
    } else if (moved.current) onChange(list!)
    else if (g.doing === 'move') setChosen(g.tap)
  }

  const nudge = (how: Parameters<typeof change>[2]) => piece && put(change(piece, STAGE, how))
  function stack(way: 1 | -1) {
    const all = restack(list!, piece!.id, way)
    setList(all)
    onChange(all)
  }
  const STEPS: Record<string, Point> = { ArrowLeft: { x: -6, y: 0 }, ArrowRight: { x: 6, y: 0 }, ArrowUp: { x: 0, y: -6 }, ArrowDown: { x: 0, y: 6 } }
  const nameOf = (id: string) => items.find((i) => i.id === id)?.name ?? ''

  return (
    <>
      <div ref={stage} className="stage arranging" style={{ background, '--k': view.k, '--view': `translate(${view.x}px, ${view.y}px) scale(${view.k})` } as CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="flat" ref={board} role="group" aria-label="Arrange your fit" aria-busy={!list}>
          {(list ?? placed.map((p) => ({ ...p, id: p.item.id, turn: p.turn ?? 0 }))).map((a) => {
            const p = placed.find((x) => x.item.id === a.id)!
            return (
              <button
                key={a.id}
                type="button"
                className="piece"
                style={place(a)}
                aria-label={p.item.name}
                aria-pressed={a.id === chosen}
                // Fingers and mouse are handled by the stage, so this is for the keyboard.
                onClick={(e) => !e.detail && setChosen(a.id)}
                onKeyDown={(e) => {
                  if (!STEPS[e.key] || a.id !== chosen) return
                  e.preventDefault()
                  nudge({ by: STEPS[e.key] })
                }}
              >
                <Picture {...pictureOf(p.item, p.type)} align={list ? 'center' : p.align} />
              </button>
            )
          })}
          {piece && <span className="around" style={place(piece)} aria-hidden="true"><i className="grab" /></span>}
        </div>
        {children}
        <div className="zooms" role="group" aria-label="Zoom">
          <button type="button" className="quiet icon" aria-label="Zoom in" disabled={view.k >= CLOSEST} onClick={() => zoom(1.5)}><Icon name="zoomin" /></button>
          <button type="button" className="quiet icon" aria-label="Zoom out" disabled={view.k <= 1} onClick={() => zoom(1 / 1.5)}><Icon name="zoomout" /></button>
        </div>
        {view.k > 1 && <button type="button" className="zooms whole-fit quiet" onClick={() => setView(FIT)}>Whole fit</button>}
      </div>
      <div className="panel">
        <p className="soft small" role="status">{piece ? `${nameOf(piece.id)}. Drag it, or resize and turn it with the corner or two fingers on it.` : 'Tap a piece, then move it where you like. Two fingers zoom.'}</p>
        <div className="tools" role="group" aria-label="Change the piece">
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ scale: 1 / 1.12 })}><Icon name="minus" />Smaller</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ scale: 1.12 })}><Icon name="plus" />Bigger</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ turn: -10 })}><Icon name="left" />Turn left</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ turn: 10 })}><Icon name="right" />Turn right</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => stack(1)}><Icon name="front" />Forward</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => stack(-1)}><Icon name="behind" />Backward</button>
        </div>
        <div className="btns">
          <button type="button" className="quiet back" disabled={!fit.layout} onClick={() => { setChosen(undefined); setView(FIT); onChange(null); setList(undefined); setPlaced(start(null)) }}><Icon name="left" />Reset</button>
          {onDone && <button type="button" className="quiet back" onClick={onDone}><Icon name="shirt" />Pieces</button>}
          <button type="button" className="main" onClick={onSave}>{save}</button>
        </div>
      </div>
    </>
  )
}
