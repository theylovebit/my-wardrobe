import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { layOut, type Outfit, STAGE } from '../outfit'
import { hasBackground, type Post, type PostPiece } from '../post'
import { type Plan, planScan, type Rect, shownPart } from '../scan'
import type { ClothingType, Item } from '../wardrobe'
import { backOf, tint } from './Cards'
import { Flat, place } from './Flat'
import { InThisFit, NotOwned } from './Postcard'

interface ScannerProps {
  /** Which piece is shown, counted in the order they lie. */
  index: number
  aligns?: ('top' | 'center' | 'bottom')[]
  name: string
  tag?: ReactNode
  facts: [string, string][]
  /** Something that changes whenever the pieces lie differently. */
  layout: unknown
  /** The color of the tile that was opened. */
  tint: string
  className?: string
  onLeave: () => void
  /** The fit, with a button for every piece. */
  children: ReactNode
}

/** Shows what a piece is in a panel beside it, like a scanner in a game. */
function Scanner({ index, aligns, name, tag, facts, layout, tint, className = '', onLeave, children }: ScannerProps) {
  const stage = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [plan, setPlan] = useState<Plan>()
  const on = index >= 0

  useLayoutEffect(() => {
    const measure = () => {
      if (!stage.current || !panel.current) return setPlan(undefined)
      const at = stage.current.getBoundingClientRect()
      const boxes = [...stage.current.querySelectorAll<HTMLElement>('button.piece:not(.gone)')].map((b, i): Rect => {
        const r = b.getBoundingClientRect()
        const box = { x: r.x - at.x, y: r.y - at.y, w: r.width, h: r.height }
        const img = b.querySelector('img')
        return img?.naturalWidth ? shownPart(box, img.naturalWidth / img.naturalHeight, aligns?.[i] ?? 'center') : box
      })
      setPlan(planScan({ w: at.width, h: at.height }, { w: panel.current.offsetWidth, h: panel.current.offsetHeight }, boxes, index))
    }
    measure()
    addEventListener('resize', measure)
    return () => removeEventListener('resize', measure)
    // The places of the pieces follow from these.
  }, [index, layout])

  return (
    <div
      ref={stage}
      className={`big tall scan ${className}`}
      style={{ background: tint }}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onLeave()}
      onClick={(e) => !(e.target as Element).closest('button') && onLeave()}
    >
      {children}
      {on && plan && (
        <svg className="beam" key={`beam ${index}`} aria-hidden="true">
          <circle cx={plan.line[0].x} cy={plan.line[0].y} r="10" />
          <circle className="dot" cx={plan.line[0].x} cy={plan.line[0].y} r="3" />
          <polyline pathLength="1" points={plan.line.map((p) => `${p.x},${p.y}`).join(' ')} />
        </svg>
      )}
      {on && (
        <div ref={panel} className="readout" role="status" key={index} style={plan ? { left: plan.panel.x, top: plan.panel.y } : { visibility: 'hidden' }}>
          <strong>{name}</strong>
          {tag}
          {facts.length > 0 && <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        </div>
      )}
    </div>
  )
}

interface Props {
  outfit: Outfit
  outfits: Outfit[]
  items: Item[]
  types: ClothingType[]
  frontOff: boolean
  shownId?: string
  onShow: (id?: string) => void
}

/** A fit whose pieces can be tapped or pointed at. */
export function ScanFit({ outfit, outfits, items, types, frontOff, shownId, onShow }: Props) {
  const placed = layOut(outfit.pieces, items, types, { frontOff, layout: outfit.layout })
  const index = placed.findIndex((p) => p.item.id === shownId)
  const spot = placed[index]
  const facts: [string, string][] = !spot
    ? []
    : [['Type', spot.type.name], ...Object.entries(spot.item.details), ['In fits', String(outfits.filter((o) => o.pieces.includes(spot.item.id)).length)], ...(spot.item.to_buy ? [['To buy', 'On your list'] as [string, string]] : [])]
  return (
    <Scanner
      index={index}
      aligns={placed.map((p) => p.align)}
      name={spot?.item.name ?? ''}
      tag={outfit.future && spot && <span className={spot.item.owned ? 'tag' : 'tag new'}>{spot.item.owned ? 'From your wardrobe' : 'Future piece'}</span>}
      facts={facts}
      layout={outfit}
      tint={backOf(outfit, tint(outfit.id))!}
      onLeave={() => onShow(undefined)}
    >
      <Flat pieces={outfit.pieces} layout={outfit.layout} items={items} types={types} frontOff={frontOff} shownId={shownId} onShow={onShow} />
    </Scanner>
  )
}

interface PostProps {
  post: Post
  /** Which piece is shown, or -1. */
  shown: number
  onShow: (index: number) => void
}
/** The picture of a post, with the little that it tells about each piece. */
export function ScanPost({ post, shown, onShow }: PostProps) {
  const piece = post.pieces[shown]
  return (
    <Scanner index={piece ? shown : -1} name={piece?.type ?? ''} tag={piece?.future && <span className="tag new">Not owned yet</span>} facts={factsOf(piece)} layout={post} tint={tint(post.id)} className={hasBackground(post) ? 'ofpost whole' : 'ofpost'} onLeave={() => onShow(-1)}>
      <div className="flat" role="group" aria-label={`Fit: ${post.name}`} style={{ aspectRatio: `${STAGE.width} / ${STAGE.height}` }}>
        <img className="whole" src={post.photoUrl} alt="" />
        {post.pieces.map((p, i) => (
          <button key={i} type="button" className={p.future ? 'piece wanted' : 'piece'} style={place(p)} aria-label={p.type} aria-pressed={i === shown} onClick={() => onShow(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && onShow(i)} />
        ))}
      </div>
      <NotOwned post={post} />
      <InThisFit post={post} onOpen={() => onShow(-1)} />
    </Scanner>
  )
}

const factsOf = (piece?: PostPiece) => [['Color', piece?.color], ['Brand', piece?.brand]].filter((f): f is [string, string] => !!f[1])
