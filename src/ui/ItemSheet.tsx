import { useState } from 'react'
import type { ClothingType, Item } from '../wardrobe'
import { messageOf, Picture, pictureOf, Sheet } from './bits'

interface Props {
  item: Item
  type: ClothingType
  onClose: () => void
  onEdit: () => void
  onRemove: () => Promise<void>
}

export function ItemSheet({ item, type, onClose, onEdit, onRemove }: Props) {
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
      <div className="big"><Picture {...pictureOf(item, type)} /></div>
      <dl className="facts">
        <dt>Type</dt>
        <dd>{type.name}</dd>
        {Object.entries(item.details).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {asking ? (
        <div className="btns">
          <button className="quiet" onClick={() => setAsking(false)}>Keep it</button>
          <button className="main" disabled={busy} onClick={remove}>Remove for good</button>
        </div>
      ) : (
        <div className="btns">
          <button className="quiet" onClick={() => setAsking(true)}>Remove</button>
          <button className="main" onClick={onEdit}>Edit</button>
        </div>
      )}
    </Sheet>
  )
}
