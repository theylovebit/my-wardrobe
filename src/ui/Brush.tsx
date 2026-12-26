import { type PointerEvent, useEffect, useRef } from 'react'
import { canvasOf, type Cut, readImage, trim } from '../photo'

interface Props {
  original: Blob
  cut: Cut
  /** Paint lost parts back in, or rub out what should not be there. */
  mode: 'back' | 'rub'
  /** Width of the brush, as a share of the picture. */
  size: number
  onStroke: (made: Promise<Cut>) => void
}

/** The cut out piece on top of the faint original photo, to paint on with a finger or a mouse. */
export function Brush({ original, cut, mode, size, onStroke }: Props) {
  const view = useRef<HTMLCanvasElement>(null)
  const work = useRef<{ photo: HTMLImageElement; layer: ReturnType<typeof canvasOf> }>(undefined)
  /** The cut that the layer shows now. After a stroke that is the newest one, so nothing has to be drawn again. */
  const shown = useRef<Cut>(undefined)
  const last = useRef<{ x: number; y: number }>(undefined)

  function draw() {
    const { photo, layer } = work.current!
    const { width, height } = layer.canvas
    const ctx = view.current!.getContext('2d')!
    ctx.clearRect(0, 0, width, height)
    ctx.globalAlpha = 0.28
    ctx.drawImage(photo, 0, 0, width, height)
    ctx.globalAlpha = 1
    ctx.drawImage(layer.canvas, 0, 0)
  }

  useEffect(() => {
    if (shown.current === cut) return
    let gone = false
    void Promise.all([readImage(original), readImage(cut.picture)]).then(([photo, picture]) => {
      if (gone || !view.current) return
      const layer = canvasOf(photo.naturalWidth, photo.naturalHeight)
      const { width, height } = layer.canvas
      const { x, y, w, h } = cut.box
      layer.ctx.drawImage(picture, x * width, y * height, w * width, h * height)
      Object.assign(view.current, { width, height })
      work.current = { photo, layer }
      shown.current = cut
      draw()
      view.current.dataset.ready = 'true'
    })
    return () => {
      gone = true
    }
  }, [original, cut])

  function paint(e: PointerEvent) {
    const box = view.current!.getBoundingClientRect()
    const { photo, layer } = work.current!
    const { canvas, ctx } = layer
    const to = { x: ((e.clientX - box.left) / box.width) * canvas.width, y: ((e.clientY - box.top) / box.height) * canvas.height }
    const from = last.current ?? to
    const r = (Math.max(canvas.width, canvas.height) * size) / 2
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (r / 3)) || 1
    ctx.save()
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const [x, y] = [from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps]
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, 7)
    }
    if (mode === 'back') {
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

  function finish() {
    if (!last.current) return
    last.current = undefined
    onStroke(
      trim(work.current!.layer.canvas).then(
        (made) => (shown.current = made),
        (e) => {
          // Everything was rubbed out, so the layer starts again from the picture before.
          shown.current = undefined
          throw e
        },
      ),
    )
  }

  return (
    <canvas
      ref={view}
      className="brush"
      role="img"
      aria-label="Paint here"
      onPointerDown={(e) => {
        if (!work.current || !e.isPrimary || e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        paint(e)
      }}
      onPointerMove={(e) => last.current && e.isPrimary && paint(e)}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
  )
}
