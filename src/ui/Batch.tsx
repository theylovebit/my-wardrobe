import { type ReactNode, useCallback, useRef, useState } from 'react'
import { type Draft, draftOf, itemFrom } from '../draft'
import { cutOut, shrink } from '../photo'
import { blankItem, findType, type Item, partOf } from '../wardrobe'
import { Chip, Icon, messageOf } from './bits'
import type { WardrobeData } from './data'
import { PieceFields } from './PieceFields'
import { usePictures } from './Pictures'
import { NO_PHOTO, type PhotoState, photoToSave, shownPhoto, useBlobUrl, usePhoto } from './usePhoto'

interface Row {
  id: string
  start: Item
  draft: Draft
  photo: PhotoState
}

const WAITING = 'Waiting for its turn. You can fill in the rest meanwhile.'
const CUTTING = 'Cutting out the background. You can fill in the rest meanwhile.'

const failed = (r: Row) => !!r.photo.problem && !r.photo.original
/** Whether it can go into the wardrobe. */
const isReady = (r: Row) => !!r.draft.kind && !r.draft.newType && !r.photo.status && !!r.photo.original

/** Several new photos, cut out one after the other. It lives above the pages, so nothing is lost while the person looks around. */
export function useBatch() {
  const [rows, setRows] = useState<Row[]>([])
  const [current, setCurrent] = useState<string>()
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  /** The file that each photo is made from now. One that was removed or replaced meanwhile is left out. */
  const files = useRef(new Map<string, File>())

  const changeDraft = useCallback(
    (id: string, part: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => setRows((all) => all.map((r) => (r.id === id ? { ...r, draft: { ...r.draft, ...(typeof part === 'function' ? part(r.draft) : part) } } : r))),
    [],
  )
  const changePhoto = useCallback((id: string, part: Partial<PhotoState>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, photo: { ...r.photo, ...part } } : r))), [])

  const pick = useCallback(
    (id: string, file: File) => {
      files.current.set(id, file)
      changePhoto(id, { ...NO_PHOTO, original: undefined, status: WAITING })
      const mine = (part: Partial<PhotoState>) => files.current.get(id) === file && changePhoto(id, part)
      queue.current = queue.current.then(async () => {
        if (files.current.get(id) !== file) return
        mine({ status: CUTTING })
        try {
          const original = await shrink(file)
          mine({ original })
          try {
            const cut = await cutOut(file, original, () => {})
            mine({ steps: [{ ...cut, base: original }] })
          } catch {
            mine({ problem: 'The background could not be removed, so the photo stays as it is.' })
          }
        } catch {
          mine({ problem: 'This picture could not be opened. Try a JPG or PNG.' })
        }
        mine({ status: '' })
      })
    },
    [changePhoto],
  )

  const start = useCallback(
    (added: File[]) => {
      const fresh = added.map((file) => {
        const item = blankItem()
        return { file, row: { id: item.id, start: item, draft: draftOf(item, []), photo: { ...NO_PHOTO, status: WAITING } } }
      })
      setRows((all) => [...all, ...fresh.map((f) => f.row)])
      fresh.forEach((f) => pick(f.row.id, f.file))
    },
    [pick],
  )

  const remove = useCallback((id: string) => {
    files.current.delete(id)
    setRows((all) => all.filter((r) => r.id !== id))
  }, [])

  return { rows, current: rows.find((r) => r.id === current) ?? rows[0], show: setCurrent, changeDraft, changePhoto, pick, start, remove }
}
export type Batch = ReturnType<typeof useBatch>

function Thumb({ row }: { row: Row }) {
  const url = useBlobUrl(shownPhoto(row.photo))
  return <span className="pic" aria-busy={!!row.photo.status}>{url && <img src={url} alt="" />}</span>
}

/** One photo in the normal form. */
function OnePhoto({ row, batch, data }: { row: Row; batch: Batch; data: WardrobeData }) {
  const { rows, changeDraft, changePhoto, pick, remove, show } = batch
  const { id, draft } = row
  const photo = usePhoto(row.start, data.openPhoto, { state: row.photo, change: (part) => changePhoto(id, part), pick: (file) => pick(id, file) })
  const [asking, setAsking] = useState(false)
  const [same, setSame] = useState(false)
  // A type that was chosen for another photo already is not changed from here.
  const others = rows.filter((r) => r.id !== id && !failed(r) && (!r.draft.kind || r.draft.kind === draft.kind))
  const left = others.filter((r) => !r.draft.kind)
  const type = findType(data.types, draft.kind)
  const give = (r: Row, on: boolean) => changeDraft(r.id, on ? { kind: draft.kind, part: partOf(type), newType: undefined } : { kind: '' })

  function takeAway() {
    const at = rows.findIndex((r) => r.id === id)
    show((rows[at + 1] ?? rows[at - 1])?.id)
    remove(id)
  }

  return (
    <PieceFields
      id={id}
      draft={draft}
      onChange={(part) => changeDraft(id, part)}
      photo={photo}
      data={data}
      inPage
      photoExtra={
        <div className="wrap">
          <Chip onClick={asking ? takeAway : () => setAsking(true)}>{asking ? 'Really remove it?' : 'Remove this photo'}</Chip>
          {asking && <Chip onClick={() => setAsking(false)}>Keep it</Chip>}
        </div>
      }
    >
      {others.length > 0 && (
        <div className="others">
          <button type="button" className="link" aria-expanded={same} onClick={() => setSame(!same)}>Are other photos “{type.name}” too?</button>
          {same && (
            <div className="box">
              <p className="soft small">Tap the ones that are.</p>
              <div className="strip">
                {others.map((r) => {
                  const on = r.draft.kind === draft.kind
                  return (
                    <button key={r.id} type="button" aria-pressed={on} aria-label={`Photo ${rows.indexOf(r) + 1} is “${type.name}” too`} onClick={() => give(r, !on)}>
                      <Thumb row={r} />
                      {on && <i className="mark"><Icon name="check" /></i>}
                    </button>
                  )
                })}
              </div>
              {left.length > 1 && <button type="button" className="quiet" onClick={() => left.forEach((r) => give(r, true))}>All of them</button>}
            </div>
          )}
        </div>
      )}
    </PieceFields>
  )
}

/** Goes through several new photos one at a time, each in the normal form. */
export function BatchPage({ batch, data, onDone }: { batch: Batch; data: WardrobeData; onDone: () => void }) {
  const { rows, current, show, remove, start } = batch
  const [saving, setSaving] = useState(0)
  const [problem, setProblem] = useState('')
  const ready = rows.filter(isReady)
  const working = rows.filter((r) => r.photo.status).length
  usePictures('Drop more pictures here', start)

  function next() {
    const at = rows.indexOf(current!)
    const after = [...rows.slice(at + 1), ...rows.slice(0, at)]
    // One that still needs a type comes first, and otherwise simply the next.
    show((after.find((r) => !r.draft.kind && !failed(r)) ?? after[0])?.id)
    scrollTo({ top: 0 })
  }

  async function save() {
    setProblem('')
    try {
      for (const [n, r] of ready.entries()) {
        setSaving(n + 1)
        await data.saveItem(itemFrom(r.draft, r.start, data.items ?? [], data.types), photoToSave(r.photo))
        remove(r.id)
      }
      if (ready.length === rows.length) onDone()
      else scrollTo({ top: 0 })
    } catch (e) {
      setProblem(messageOf(e))
    }
    setSaving(0)
  }

  const picker = (className: string, text: string, inside: ReactNode = text) => (
    <label className={className}>
      {inside}
      <input
        type="file"
        accept="image/*"
        multiple
        aria-label={text}
        onChange={(e) => {
          start([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </label>
  )

  return (
    <div className="page batch">
      <header className="top">
        <h1>New photos</h1>
        <button className="quiet" onClick={onDone}>{rows.length ? 'Later' : 'Back'}</button>
      </header>
      {!current ? (
        <div className="stack">
          <p className="soft">Choose one photo for each piece.</p>
          {picker('file', 'Choose photos')}
        </div>
      ) : (
        <>
          <ul className="strip" aria-label="Your photos">
            {rows.map((r, n) => (
              <li key={r.id}>
                <button type="button" aria-current={r === current ? 'true' : undefined} aria-label={`Photo ${n + 1}, ${failed(r) ? 'could not be opened' : r.draft.kind ? r.draft.name.trim() || findType(data.types, r.draft.kind).name : 'not filled in yet'}`} onClick={() => show(r.id)}>
                  <Thumb row={r} />
                  {failed(r) ? <i className="mark bad">!</i> : r.draft.kind && <i className="mark"><Icon name="check" /></i>}
                </button>
              </li>
            ))}
            <li>{picker('more', 'Add more photos', <Icon name="plus" />)}</li>
          </ul>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (rows.length > 1) next()
            }}
          >
            <OnePhoto key={current.id} row={current} batch={batch} data={data} />
          </form>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="btns stick">
            {rows.length > 1 && <button type="button" className="quiet" disabled={saving > 0} onClick={next}>{current.draft.kind ? 'Next photo' : 'Skip for now'}</button>}
            <button type="button" className="main" disabled={!ready.length || saving > 0} onClick={() => void save()}>
              {saving ? `Saving ${saving}…` : ready.length ? `Add ${ready.length} ${ready.length === 1 ? 'piece' : 'pieces'}` : working && rows.some((r) => r.draft.kind) ? 'Finishing the photos…' : 'Choose what it is first'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
