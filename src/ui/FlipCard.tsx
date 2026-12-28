import { type ReactNode, useState } from 'react'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { Icon, Picture, pictureOf } from './bits'

interface Props {
  name: string
  /** The name as a heading on the back. */
  title?: string
  background?: string
  pieces: Item[]
  types: ClothingType[]
  /** Why it suits today. */
  why: string[]
  /** What to say when nothing special speaks for it. */
  otherwise: string
  /** Opens a piece. */
  onPiece: (id: string) => void
  /** A button on the back. */
  action?: ReactNode
  className?: string
  /** The fit. */
  children: ReactNode
}
/** A fit as a card. The back tells what is in it, and why it suits today. */
export function FlipCard({ name, title, background, pieces, types, why, otherwise, onPiece, action, className = '', children }: Props) {
  const [over, setOver] = useState(false)
  return (
    <div className={`flipcard ${className}`} data-over={over || undefined}>
      <button className="big tall face" style={{ background }} aria-label={`Turn over ${name}`} aria-hidden={over || undefined} inert={over} onClick={() => setOver(true)}>
        {children}
        <i className="turner"><Icon name="right" /></i>
      </button>
      <div className="big tall face reverse" role="group" aria-label={`Back of ${name}`} inert={!over} onClick={(e) => !(e.target as Element).closest('button') && setOver(false)}>
        <div className="told">
        {title && <h2>{title}</h2>}
        <h3>Why it suits today</h3>
        <ul>{(why.length ? why : [otherwise]).map((w) => <li key={w}><Icon name="star" />{w}</li>)}</ul>
        <h3>In this fit</h3>
        <div className={`inside-it ${pieces.length > 6 ? '' : pieces.length > 4 ? 'few' : 'few pairs'}`}>
          {pieces.map((i) => (
            <button key={i.id} aria-label={`Look at ${i.name}`} title={i.name} onClick={() => onPiece(i.id)}>
              <span className="pic"><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
              <span className="clamp">{i.name}</span>
            </button>
          ))}
        </div>
        </div>
        {action && <div className="btns">{action}</div>}
        <button className="turner" aria-label="Turn back" title="Turn back" onClick={() => setOver(false)}><Icon name="right" /></button>
      </div>
    </div>
  )
}
