import { useLayoutEffect, useRef, useState } from 'react'
import { layOut, type Outfit } from '../outfit'
import { type Plan, planScan, type Rect, shownPart } from '../scan'
import type { ClothingType, Item } from '../wardrobe'
import { Flat } from './Flat'

interface Props {
  outfit: Outfit
  outfits: Outfit[]
  items: Item[]
  types: ClothingType[]
  frontOff: boolean
  shownId?: string
  onShow: (id?: string) => void
}

/** A fit whose pieces can be tapped or pointed at. What a piece is pops up beside it, like a scanner in a game. */
export function ScanFit({ outfit, outfits, items, types, frontOff, shownId, onShow }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [plan, setPlan] = useState<Plan>()
  const placed = layOut(outfit.pieces, items, types, { frontOff, layout: outfit.layout })
  const index = placed.findIndex((p) => p.item.id === shownId)
  const spot = placed[index]

  useLayoutEffect(() => {
    const measure = () => {
      if (!stage.current || !panel.current) return setPlan(undefined)
      const at = stage.current.getBoundingClientRect()
      const boxes = [...stage.current.querySelectorAll<HTMLElement>('button.piece:not(.gone)')].map((b, i): Rect => {
        const r = b.getBoundingClientRect()
        const box = { x: r.x - at.x, y: r.y - at.y, w: r.width, h: r.height }
        const img = b.querySelector('img')
        return img?.naturalWidth ? shownPart(box, img.naturalWidth / img.naturalHeight, placed[i]!.align) : box
      })
      setPlan(planScan({ w: at.width, h: at.height }, { w: panel.current.offsetWidth, h: panel.current.offsetHeight }, boxes, index))
    }
    measure()
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
    // The places of the pieces follow from these.
  }, [shownId, frontOff, outfit, index])

  return (
    <div
      ref={stage}
      className="big tall scan"
      onPointerLeave={(e) => e.pointerType === 'mouse' && onShow(undefined)}
      onClick={(e) => !(e.target as Element).closest('button') && onShow(undefined)}
    >
      <Flat pieces={outfit.pieces} layout={outfit.layout} items={items} types={types} frontOff={frontOff} shownId={shownId} onShow={onShow} />
      {spot && plan && (
        <svg className="beam" key={`beam ${shownId}`} aria-hidden="true">
          <circle cx={plan.line[0].x} cy={plan.line[0].y} r="10" />
          <circle className="dot" cx={plan.line[0].x} cy={plan.line[0].y} r="3" />
          <polyline pathLength="1" points={plan.line.map((p) => `${p.x},${p.y}`).join(' ')} />
        </svg>
      )}
      {spot && (
        <div ref={panel} className="readout" role="status" key={spot.item.id} style={plan ? { left: plan.panel.x, top: plan.panel.y } : { visibility: 'hidden' }}>
          <strong>{spot.item.name}</strong>
          {outfit.future && <span className={spot.item.owned ? 'tag' : 'tag new'}>{spot.item.owned ? 'From your wardrobe' : 'Not owned yet'}</span>}
          <dl>
            {[['Type', spot.type.name], ...Object.entries(spot.item.details), ['In fits', String(outfits.filter((o) => o.pieces.includes(spot.item.id)).length)], ...(spot.item.to_buy ? [['To buy', 'On your list']] : [])].map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}
