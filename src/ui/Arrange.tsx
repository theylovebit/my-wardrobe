import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { type Arranged, change, middleOf, pickAt, restack } from '../arrange'
import { layOut, type Outfit, STAGE } from '../outfit'
import { shownPart } from '../scan'
import type { ClothingType, Item } from '../wardrobe'
import type { Point } from '../zoom'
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
interface Grip {
  doing: 'move' | 'handle' | 'two'
  piece: Arranged
  from: Point[]
  /** What a tap without moving chooses. */
  tap?: string
}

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
  function onStage(e: PointerEvent): Point {
    const box = board.current!.getBoundingClientRect()
    return { x: ((e.clientX - box.x) / box.width) * STAGE.width, y: ((e.clientY - box.y) / box.height) * STAGE.height }
  }

  function down(e: PointerEvent) {
    if (!list || e.button || (e.target as Element).closest('.pinned, .views')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const at = onStage(e)
    fingers.current.set(e.pointerId, at)
    if (fingers.current.size > 2) return
    if (fingers.current.size === 2) {
      grip.current = piece && { doing: 'two', piece, from: [...fingers.current.values()] }
      moved.current = true
      return
    }
    moved.current = false
    if (piece && (e.target as Element).closest('.grab')) {
      grip.current = { doing: 'handle', piece, from: [at] }
      return
    }
    // The chosen piece can be dragged from below others. A tap chooses the next one under the finger.
    const tap = pickAt(list, at, chosen)
    const under = list.filter((p) => pickAt([p], at))
    const next = under.find((p) => p.id === chosen) ?? under.at(-1)
    setChosen(next?.id)
    // The photo of an idea behind the fit moves only when no piece is held.
    e.currentTarget.toggleAttribute('data-held', !!next)
    grip.current = next && { doing: 'move', piece: next, from: [at], tap: next.id === chosen ? tap : next.id }
  }

  function move(e: PointerEvent) {
    if (!fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, onStage(e))
    const g = grip.current
    if (!g) return
    const now = [...fingers.current.values()]
    if (!moved.current && far(now[0]!, g.from[0]!) < 5) return
    moved.current = true
    if (g.doing === 'move') put(change(g.piece, STAGE, { by: minus(now[0]!, g.from[0]!) }), false)
    else if (g.doing === 'handle') {
      const m = middleOf(g.piece)
      put(change(g.piece, STAGE, { scale: far(m, now[0]!) / far(m, g.from[0]!), turn: angle(m, now[0]!) - angle(m, g.from[0]!) }), false)
    } else if (now.length > 1) {
      const [a, b] = [now[0]!, now[1]!]
      const [c, d] = [g.from[0]!, g.from[1]!]
      put(change(g.piece, STAGE, { by: minus(half(a, b), half(c, d)), scale: far(a, b) / far(c, d), turn: angle(a, b) - angle(c, d) }), false)
    }
  }

  function up(e: PointerEvent) {
    if (!fingers.current.delete(e.pointerId)) return
    const g = grip.current
    // After two fingers, the one that stays does nothing.
    grip.current = undefined
    if (!g) return
    if (moved.current) onChange(list!)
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
      <div className="stage arranging" style={{ background }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="flat" ref={board} role="group" aria-label="Arrange your fit" aria-busy={!list}>
          {(list ?? placed.map((p) => ({ ...p, id: p.item.id, turn: p.turn ?? 0 }))).map((a) => {
            const p = placed.find((x) => x.item.id === a.id)!
            return (
              <button
                key={a.id}
                type="button"
                className={p.item.owned ? 'piece' : 'piece wanted'}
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
      </div>
      <div className="panel">
        <p className="soft small" role="status">{piece ? `${nameOf(piece.id)}. Drag it, or use two fingers or the corner to resize and turn it.` : 'Tap a piece, then move it where you like.'}</p>
        <div className="tools" role="group" aria-label="Change the piece">
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ scale: 1 / 1.12 })}><Icon name="minus" />Smaller</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ scale: 1.12 })}><Icon name="plus" />Bigger</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ turn: -10 })}><Icon name="left" />Turn left</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => nudge({ turn: 10 })}><Icon name="right" />Turn right</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => stack(1)}><Icon name="front" />Forward</button>
          <button type="button" className="quiet" disabled={!piece} onClick={() => stack(-1)}><Icon name="behind" />Backward</button>
        </div>
        <div className="btns">
          <button type="button" className="quiet back" disabled={!fit.layout} onClick={() => { setChosen(undefined); onChange(null); setList(undefined); setPlaced(start(null)) }}><Icon name="left" />Reset</button>
          {onDone && <button type="button" className="quiet back" onClick={onDone}><Icon name="shirt" />Pieces</button>}
          <button type="button" className="main" onClick={onSave}>{save}</button>
        </div>
      </div>
    </>
  )
}
