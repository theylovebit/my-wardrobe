import { type FormEvent, useEffect, useRef, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { type Draft, draftOf, itemFrom } from '../draft'
import type { Item } from '../wardrobe'
import { messageOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { PieceFields } from './PieceFields'
import { usePhoto } from './usePhoto'

interface Props {
  title: string
  submit: string
  /** The piece as it is now, or a blank one. */
  start: Item
  data: WardrobeData
  onClose: () => void
  onSave: (item: Item, photo?: NewPhoto) => Promise<void>
  /** A picture that was dropped or pasted before the form was open. */
  firstPhoto?: File
  /** Takes several photos at once instead of this one form. */
  onSeveral?: (files: File[]) => void
  onRemove?: () => Promise<void>
}

export function EditSheet({ title, submit, start, data, onClose, onSave, firstPhoto, onSeveral, onRemove }: Props) {
  const { items = [], types } = data
  const [draft, setDraft] = useState(() => draftOf(start, types))
  const change = (part: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => setDraft((d) => ({ ...d, ...(typeof part === 'function' ? part(d) : part) }))
  const [asking, setAsking] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const first = useRef(draft)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const photo = usePhoto(start, data.openPhoto)
  useEffect(() => {
    if (firstPhoto) photo.pick(firstPhoto)
  }, [firstPhoto])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      await onSave(itemFrom(draft, start, items, types), await photo.ready())
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await onRemove!()
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  /** Closing asks first if something was filled in. */
  function guard() {
    const typed = (d: Draft) => JSON.stringify({ ...d, part: undefined })
    const lost = photo.changed || typed(draft) !== typed(first.current)
    if (lost) setLeaving(true)
    return !lost
  }

  return (
    <Sheet title={title} guard={guard} onClose={onClose}>
      <form onSubmit={save}>
        <PieceFields id={start.id} draft={draft} onChange={change} photo={photo} data={data} onSeveral={onSeveral} />
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          {onRemove ? (
            <button type="button" className="quiet" disabled={busy} onClick={asking ? remove : () => setAsking(true)}>{asking ? 'Really remove?' : 'Remove'}</button>
          ) : (
            <button type="button" className="quiet" onClick={() => guard() && onClose()}>Cancel</button>
          )}
          <button className="main" disabled={busy || !draft.kind || !!draft.newType}>{busy ? (photo.status ? 'Finishing the photo…' : 'Saving…') : submit}</button>
        </div>
      </form>
      {leaving && (
        <Sheet title="Leave without saving?" onClose={() => setLeaving(false)}>
          <p>What you filled in will be lost.</p>
          <div className="btns">
            <button type="button" className="quiet" onClick={onClose}>Leave</button>
            <button type="button" className="main" onClick={() => setLeaving(false)}>Keep editing</button>
          </div>
        </Sheet>
      )}
    </Sheet>
  )
}
