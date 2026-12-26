import { type ReactNode, useState } from 'react'
import type { ClothingType, Item } from '../wardrobe'
import { messageOf, Picture, pictureOf, Sheet } from './bits'

interface Props {
  item: Item
  type: ClothingType
  /** Names of the outfits it is part of. */
  outfits: string[]
  onBuild: () => void
  onClose: () => void
  onEdit: () => void
  onRemove: () => Promise<void>
  worn?: string
  children?: ReactNode
}

export function ItemSheet({ item, type, outfits, onBuild, onClose, onEdit, onRemove, worn, children }: Props) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function remove() {
    setBusy(true)
    try {
      await onRemove()
    } catch (e) {
      setProblem(messageOf(e))
      setBusy(false)
    }
  }

  return (
    <Sheet title={item.name} onClose={onClose}>
      <div className="split">
      <div className="big"><Picture {...pictureOf(item, type)} /></div>
      <div className="stack">
      <dl className="facts">
        <dt>Type</dt>
        <dd>{type.name}</dd>
        {Object.entries(item.details).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {worn && (
          <>
            <dt>Worn</dt>
            <dd>{worn}</dd>
          </>
        )}
        {outfits.length > 0 && (
          <>
            <dt>Outfits</dt>
            <dd>{outfits.join(', ')}</dd>
          </>
        )}
      </dl>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {asking ? (
        <>
        {outfits.length > 0 && <p>It also comes out of: {outfits.join(', ')}.</p>}
        <div className="btns">
          <button className="quiet" onClick={() => setAsking(false)}>Keep it</button>
          <button className="main" disabled={busy} onClick={remove}>Remove for good</button>
        </div>
        </>
      ) : (
        <div className="btns">
          {children && <div className="wide more">{children}</div>}
          <button className="quiet" onClick={() => setAsking(true)}>Remove</button>
          <button className="quiet" onClick={onEdit}>Edit</button>
          <button className="main wide" onClick={onBuild}>Build a fit with this</button>
        </div>
      )}
      </div>
      </div>
    </Sheet>
  )
}
