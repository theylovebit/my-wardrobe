import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { canvasOf, type Cut, readImage, trim } from '../photo'
import { FIT, type Point, type View, zoomTo } from '../zoom'
import { Icon, Sheet } from './bits'
import type { usePhoto } from './usePhoto'

type Tool = 'back' | 'rub' | 'patch' | 'move' | 'turn'
const TOOLS: { id: Tool; name: string; help: string }[] = [
  { id: 'back', name: 'Restore', help: 'Paint over the faint parts that belong to your piece.' },
  { id: 'rub', name: 'Rub out', help: 'Paint over what doesn’t belong to your piece.' },
  { id: 'patch', name: 'Patch', help: 'Tap a leftover patch of background to erase all of it.' },
  { id: 'move', name: 'Move', help: 'Drag to move the picture. Two fingers or the mouse wheel zoom.' },
  { id: 'turn', name: 'Rotate', help: '' },
]

/** The same angle between -179 and 180, however often the picture was turned around. */
const degrees = (n: number) => `${((((n + 179) % 360) + 360) % 360) - 179}°`.replace('-', '−')

interface Props {
  /** The whole photo, which lost parts come back from. */
  base: Blob
  cut: Cut
  busy: boolean
  /** How far the picture was turned, in degrees. */
  turned: number
  onTurn: (degrees: number) => void
  /** Missing while there is nothing to undo. */
  onUndo?: () => void
  onStroke: (made: Promise<Cut>) => void
  /** x and y run from 0 to 1 across the cut out picture. */
  onPatch: (x: number, y: number) => void
  /** Whether the photo as it was taken is still there to restore from. */
  keptOriginal: boolean
}

/** A screen of its own for touching up a photo. Going back without saving puts the photo back as it was. */
export function TouchUpSheet({ photo, onClose }: { photo: ReturnType<typeof usePhoto>; onClose: () => void }) {
  const [asking, setAsking] = useState(false)
  function guard() {
    if (photo.touched) setAsking(true)
    return !photo.touched
  }
  function leave() {
    photo.cancelTouchUp()
    onClose()
  }
  return (
    <Sheet title="Touch up" full guard={guard} onClose={leave}>
      {photo.step ? (
        <TouchUp base={photo.step.base} cut={photo.step} busy={!!photo.status} turned={photo.degrees} keptOriginal={photo.keptOriginal} onTurn={photo.turnTo} onUndo={photo.canUndo ? photo.undo : undefined} onStroke={photo.brushed} onPatch={photo.erase} />
      ) : (
        <p className="center soft">{photo.problem || 'Getting the photo…'}</p>
      )}
      {photo.step && photo.problem && <p className="problem" role="alert">{photo.problem}</p>}
      <div className="btns">
        <button type="button" className="quiet" onClick={() => guard() && leave()}>Cancel</button>
        <button type="button" className="main" disabled={!photo.step} onClick={onClose}>Save photo</button>
      </div>
      {asking && (
        <Sheet title="Leave without saving?" onClose={() => setAsking(false)}>
          <p>Your changes to this photo will be lost.</p>
          <div className="btns">
            <button type="button" className="quiet" onClick={leave}>Leave</button>
            <button type="button" className="main" onClick={() => setAsking(false)}>Keep editing</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  )
}

/** The cut out piece on top of the faint photo, to paint on with a finger or a mouse. Two fingers move and enlarge it. */
function TouchUp({ base, cut, busy, turned, keptOriginal, onTurn, onUndo, onStroke, onPatch }: Props) {
  const [tool, setTool] = useState<Tool>('back')
  const [size, setSize] = useState(8)
  const [view, setView] = useState(FIT)
  /** How strong the rest of the photo shows, in percent. */
  const [faint, setFaint] = useState(30)
  /** Shows only the piece, as it will be saved. */
  const [result, setResult] = useState(false)
  /** Whether the picture is there to work on. */
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [tries, setTries] = useState(0)
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const work = useRef<{ photo: HTMLImageElement; layer: ReturnType<typeof canvasOf>; before: ReturnType<typeof canvasOf> }>(undefined)
  /** The picture that the layer shows now. After a stroke that is the newest one, so nothing has to be drawn again. */
  const shown = useRef<Blob>(undefined)
  const fingers = useRef(new Map<number, Point>())
  /** What the fingers on the picture are doing. After a pinch, the last finger does nothing until it is lifted. */
  const doing = useRef<'paint' | 'patch' | 'move' | 'rest'>('rest')
  const last = useRef<Point>({ x: 0, y: 0 })

  function draw() {
    const { photo, layer } = work.current!
    const { width, height } = layer.canvas
    // Kept off the graphics card, where Firefox on Windows can lose the first picture.
    const ctx = canvas.current!.getContext('2d', { willReadFrequently: true })!
    ctx.clearRect(0, 0, width, height)
    if (!result) {
      ctx.globalAlpha = faint / 100
      ctx.drawImage(photo, 0, 0, width, height)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(layer.canvas, 0, 0)
  }

  useEffect(() => {
    if (shown.current === cut.picture) return
    let gone = false
    void Promise.all([readImage(base), readImage(cut.picture)]).then(([photo, picture]) => {
      if (gone || !canvas.current) return
      const layer = canvasOf(photo.naturalWidth, photo.naturalHeight)
      const { width, height } = layer.canvas
      const { x, y, w, h } = cut.box
      layer.ctx.drawImage(picture, x * width, y * height, w * width, h * height)
      Object.assign(canvas.current, { width, height })
      work.current = { photo, layer, before: canvasOf(width, height) }
      shown.current = cut.picture
      draw()
      setState('ready')
    }).catch((err) => {
      console.error(err)
      // The picture before this one can still be there, but it is not what would be saved.
      if (!gone) setState('failed')
    })
    return () => {
      gone = true
    }
  }, [base, cut, tries])

  const redraw = useRef(draw)
  redraw.current = draw
  useEffect(() => {
    if (work.current) draw()
  }, [faint, result])

  // Firefox on Windows can show nothing of a picture that was drawn while the sheet was still sliding in,
  // until it is drawn once more. So it is, right away and after the sheet has come to rest.
  useEffect(() => {
    if (state !== 'ready') return
    const again = () => work.current && canvas.current && redraw.current()
    const frame = requestAnimationFrame(again)
    const timers = [120, 400, 1000].map((ms) => setTimeout(again, ms))
    return () => {
      cancelAnimationFrame(frame)
      timers.forEach(clearTimeout)
    }
  }, [state])

  // The page must not scroll while the wheel enlarges the picture, and React cannot stop that.
  useEffect(() => {
    const box = frame.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const at = place(e)
      setView((v) => zoomTo(v, v.k * Math.exp(-e.deltaY / 300), at, at, sizeOf()))
    }
    box.addEventListener('wheel', wheel, { passive: false })
    return () => box.removeEventListener('wheel', wheel)
  }, [])

  const sizeOf = () => ({ w: frame.current!.clientWidth, h: frame.current!.clientHeight })
  /** A point of the screen, from the middle of the window. */
  function place(e: { clientX: number; clientY: number }): Point {
    const box = frame.current!.getBoundingClientRect()
    return { x: e.clientX - box.x - box.width / 2, y: e.clientY - box.y - box.height / 2 }
  }
  /** The same point on the photo, in its own pixels. */
  function onPhoto(e: { clientX: number; clientY: number }): Point {
    const c = canvas.current!
    const box = c.getBoundingClientRect()
    return { x: ((e.clientX - box.x) / box.width) * c.width, y: ((e.clientY - box.y) / box.height) * c.height }
  }

  function paint(to: Point) {
    const { photo, layer } = work.current!
    const { canvas: c, ctx } = layer
    const from = last.current
    // The brush stays the same size on the screen, so it gets finer on an enlarged picture.
    const r = (Math.max(c.width, c.height) * size) / 200 / view.k
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (r / 3)) || 1
    ctx.save()
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const [x, y] = [from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps]
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, 7)
    }
    if (tool === 'back') {
      ctx.clip()
      ctx.drawImage(photo, 0, 0)
    } else {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill()
    }
    ctx.restore()
    last.current = to
    draw()
  }

  function copy(from: ReturnType<typeof canvasOf>, to: ReturnType<typeof canvasOf>) {
    to.ctx.clearRect(0, 0, to.canvas.width, to.canvas.height)
    to.ctx.drawImage(from.canvas, 0, 0)
  }

  function down(e: PointerEvent) {
    if (state !== 'ready' || !work.current || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, place(e))
    if (fingers.current.size > 1) {
      // A second finger means moving, so the dot that the first one painted goes away again.
      if (doing.current === 'paint') {
        copy(work.current.before, work.current.layer)
        draw()
      }
      doing.current = 'rest'
      return
    }
    if (tool === 'move' || tool === 'turn') doing.current = 'move'
    else if (busy) doing.current = 'rest'
    else if (tool === 'patch') doing.current = 'patch'
    else {
      doing.current = 'paint'
      copy(work.current.layer, work.current.before)
      last.current = onPhoto(e)
      paint(last.current)
    }
  }

  function move(e: PointerEvent) {
    const was = fingers.current.get(e.pointerId)
    if (!was) return
    const now = place(e)
    if (doing.current === 'paint') paint(onPhoto(e))
    else if (doing.current === 'move') setView((v) => zoomTo(v, v.k, was, now, sizeOf()))
    else if (fingers.current.size === 2) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1]
      const middle = (p: Point) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
      const apart = (p: Point) => Math.hypot(p.x - other.x, p.y - other.y) || 1
      setView((v) => zoomTo(v, (v.k * apart(now)) / apart(was), middle(was), middle(now), sizeOf()))
    }
    fingers.current.set(e.pointerId, now)
  }

  function up(e: PointerEvent) {
    if (!fingers.current.delete(e.pointerId)) return
    const did = doing.current
    if (!fingers.current.size) doing.current = 'rest'
    if (did === 'patch') {
      const at = onPhoto(e)
      const { x, y, w, h } = cut.box
      const inside = [(at.x / canvas.current!.width - x) / w, (at.y / canvas.current!.height - y) / h] as const
      if (inside.every((n) => n >= 0 && n <= 1)) onPatch(...inside)
    } else if (did === 'paint')
      onStroke(
        trim(work.current!.layer.canvas).then(
          (made) => {
            shown.current = made.picture
            return made
          },
          (err) => {
            // Everything was rubbed out, so the layer starts again from the picture before.
            shown.current = undefined
            throw err
          },
        ),
      )
  }

  const zoom = (by: number) => setView((v) => zoomTo(v, v.k * by, { x: 0, y: 0 }, { x: 0, y: 0 }, sizeOf()))
  const quarter = Math.round(turned / 90) * 90
  const style = ({ k, x, y }: View) => ({ transform: `translate(${x}px, ${y}px) scale(${k})` })

  return (
    <div className="touchup">
      <div ref={frame} className={['window', (tool === 'move' || tool === 'turn') && 'moving', result && 'result'].filter(Boolean).join(' ')} aria-busy={busy} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <canvas ref={canvas} role="img" aria-label="Your piece, to paint on" data-ready={state === 'ready' || undefined} style={{ ...style(view), visibility: state === 'failed' ? 'hidden' : undefined }} />
        {state === 'loading' && <p className="cover soft">Getting the photo…</p>}
        {state === 'failed' && (
          <div className="cover" role="alert">
            <p>The photo couldn’t be shown. Your piece is still safe.</p>
            <button type="button" className="quiet" onClick={() => { setState('loading'); setTries(tries + 1) }}>Try again</button>
          </div>
        )}
      </div>
      <div className="controls">
        <div className="toolbar">
          <button type="button" className="icon" aria-label="Zoom out" disabled={view.k === 1} onClick={() => zoom(1 / 1.6)}><Icon name="minus" /></button>
          <output aria-label="Zoom">{Math.round(view.k * 100)}%</output>
          <button type="button" className="icon" aria-label="Zoom in" onClick={() => zoom(1.6)}><Icon name="plus" /></button>
          <button type="button" className="quiet" disabled={!onUndo} onClick={onUndo}><Icon name="left" />Undo</button>
        </div>
        <div className="switch" role="group" aria-label="Show">
          <button type="button" aria-pressed={!result} onClick={() => setResult(false)}>Whole photo</button>
          <button type="button" aria-pressed={result} onClick={() => setResult(true)}>Finished look</button>
        </div>
        <label className="slider" style={{ visibility: result ? 'hidden' : undefined }}>
          Removed parts
          <input type="range" min={5} max={75} value={faint} onChange={(e) => setFaint(Number(e.target.value))} />
        </label>
        <div className="switch" role="group" aria-label="Tool">
          {TOOLS.map((t) => <button key={t.id} type="button" aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>{t.name}</button>)}
        </div>
        <div className="option">
          {tool === 'turn' ? (
            <div className="toolbar">
              <button type="button" className="icon" aria-label="Turn left" onClick={() => { setView(FIT); onTurn(turned - 90) }}><Icon name="left" /></button>
              <div className="straighten">
                <label>
                  Straighten, now at {degrees(turned)}
                  <span className="slide"><input type="range" aria-label="Straighten" aria-valuetext={degrees(turned)} min={-45} max={45} value={turned - quarter} onChange={(e) => onTurn(quarter + Number(e.target.value))} /></span>
                </label>
                <div className="marks">
                  <span>{degrees(quarter - 45)}</span>
                  <button type="button" aria-label={`Back to ${degrees(quarter)}`} onClick={() => onTurn(quarter)}>{degrees(quarter)}</button>
                  <span>{degrees(quarter + 45)}</span>
                </div>
              </div>
              <button type="button" className="icon" aria-label="Turn right" onClick={() => { setView(FIT); onTurn(turned + 90) }}><Icon name="right" /></button>
            </div>
          ) : (
            <>
              {(tool === 'back' || tool === 'rub') && (
                <label className="slider">
                  Brush size
                  <input type="range" min={2} max={20} value={size} onChange={(e) => setSize(Number(e.target.value))} />
                </label>
              )}
              <p className="soft small">{tool === 'back' && !keptOriginal ? 'The original photo wasn’t kept, so only what you rub out now can come back. Choose the photo again to restore more.' : TOOLS.find((t) => t.id === tool)!.help}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
