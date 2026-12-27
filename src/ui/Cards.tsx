import { type ReactNode, useId } from 'react'
import { backgroundCss } from '../background'
import type { Outfit } from '../outfit'
import { type Post, postedFits } from '../post'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { hue, Icon, Picture, pictureOf } from './bits'
import { Board } from './Board'
import type { Picking } from './Collections'
import { Flat } from './Flat'
import { type Action, Menu } from './Menu'

const RATIOS = ['1/1', '4/5', '1/1.12', '5/6']
const TINTS = 6
/** The color that each tile got last, so that whatever it opens has the same one. */
const given = new Map<string, string>()
export const tint = (id: string) => given.get(id) ?? `var(--t${hue(id) % TINTS})`

/** What lies behind a fit: its own background, or `other`. */
export const backOf = (o: Pick<Outfit, 'background'>, other?: string) => (o.background ? backgroundCss(o.background) : other)

/** A color for each tile, so that it differs from the five before it. The oldest gets its color first, so a new one changes nothing. */
export function tintsFor(ids: string[]): string[] {
  const used: number[] = []
  for (const id of [...ids].reverse()) {
    let n = hue(id) % TINTS
    while (used.slice(-TINTS + 1).includes(n)) n = (n + 1) % TINTS
    used.push(n)
  }
  const tints = used.reverse().map((n) => `var(--t${n})`)
  ids.forEach((id, i) => given.set(id, tints[i]!))
  return tints
}

interface CardProps {
  name: string
  note?: ReactNode
  /** Shows a small heart on the picture. */
  liked?: boolean
  /** Shows that friends can see it, next to the heart. */
  posted?: boolean
  actions?: Action[]
  className?: string
  onOpen: () => void
  /** The picture. */
  children: ReactNode
  /** Whether it is marked, while several are being chosen. The three dots are away then. */
  chosen?: boolean
  /** Goes below the name. */
  more?: ReactNode
}
/** A tile with a picture that opens something, its name, and three dots with what else can be done. */
export function Card({ name, note, liked, posted, actions, className, chosen, onOpen, children, more }: CardProps) {
  const id = useId()
  return (
    <div className={className ? `card ${className}` : 'card'}>
      <button className="tile" aria-labelledby={id} aria-description={posted ? 'Posted' : undefined} aria-pressed={chosen} onClick={onOpen}>
        {children}
        {chosen !== undefined && <i className="marked">{chosen && <Icon name="check" />}</i>}
        {(liked || posted) && (
          <span className="badges">
            {posted && <i className="posted" title="Posted"><Icon name="send" /></i>}
            {liked && <i className="liked"><Icon name="heart" /></i>}
          </span>
        )}
      </button>
      <div className="foot">
        {/* The picture above is the button for keyboards and screen readers. */}
        <div className="label" onClick={onOpen}>
          <strong id={id}>{name}</strong>
          {note && <span className="soft small">{note}</span>}
        </div>
        {actions && chosen === undefined && <Menu actions={actions} describedBy={id} />}
      </div>
      {more}
    </div>
  )
}

interface Pieces {
  shown: Item[]
  types: ClothingType[]
  /** Shows the pieces row by row, so that their order is clear. */
  inOrder?: boolean
  note?: (i: Item) => string
  actions?: (i: Item) => Action[]
  onOpen: (id: string) => void
  /** Set while several are being chosen. A tap marks a piece then, and doesn't open it. */
  picking?: Picking
}
export function PieceGrid({ shown, types, inOrder, note, actions, onOpen, picking }: Pieces) {
  const tints = tintsFor(shown.map((i) => i.id))
  const cards = shown.map((i, n) => {
    const type = findType(types, i.kind)
    return (
      <Card key={i.id} name={i.name} liked={i.favorite} note={note?.(i) ?? [i.details.Brand ?? type.name, i.details.Size, i.to_buy && 'on your list'].filter(Boolean).join(', ')} actions={actions?.(i)} chosen={picking && picking.chosen.includes(i.id)} onOpen={() => (picking ? picking.onToggle(i.id) : onOpen(i.id))}>
        <span className="pic" style={{ background: tints[n], aspectRatio: inOrder ? '1/1' : RATIOS[hue(i.id + 'r') % 4] }}>
          <Picture {...pictureOf(i, type)} />
        </span>
      </Card>
    )
  })
  return inOrder ? <div className="grid rows">{cards}</div> : <Board>{cards}</Board>
}

interface Fits {
  fits: Outfit[]
  /** The person's own posts, to mark the fits that have one. */
  posts: Post[]
  items: Item[]
  types: ClothingType[]
  note?: (o: Outfit) => string
  actions?: (o: Outfit) => Action[]
  onOpen: (id: string) => void
}
export function FitGrid({ fits, posts, items, types, note, actions, onOpen }: Fits) {
  const tints = tintsFor(fits.map((o) => o.id))
  const posted = postedFits(posts)
  return (
    <div className="grid rows">
      {fits.map((o, n) => (
        <Card key={o.id} name={o.name} liked={o.favorite} posted={posted.has(o.id)} note={note?.(o)} actions={actions?.(o)} onOpen={() => onOpen(o.id)}>
          <span className="pic fit" style={{ background: backOf(o, tints[n]) }}>
            <Flat pieces={o.pieces} layout={o.layout} items={items} types={types} />
          </span>
        </Card>
      ))}
    </div>
  )
}
