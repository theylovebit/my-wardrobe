import { useCallback, useRef, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { cutOut, shrink } from '../photo'
import { blankItem, type ClothingType, findType, PARTS, partOf } from '../wardrobe'
import { pieceNames } from '../names'
import { Icon, messageOf } from './bits'
import type { WardrobeData } from './data'
import { NameIdeas } from './NameIdeas'
import { usePictures } from './Pictures'
import { useColors } from './useColors'
import { useBlobUrl } from './usePhoto'

interface Row {
  id: string
  kind: string
  name: string
  photo?: NewPhoto
  status: 'waiting' | 'cutting' | 'done' | 'failed'
  note?: string
}

/** Several new photos, cut out one after the other. It lives above the pages, so it goes on while the person looks around. */
export function useBatch() {
  const [rows, setRows] = useState<Row[]>([])
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const gone = useRef(new Set<string>())

  const change = useCallback((id: string, part: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...part } : r))), [])
  const remove = useCallback((id: string) => {
    gone.current.add(id)
    setRows((all) => all.filter((r) => r.id !== id))
  }, [])

  const start = useCallback(
    (files: File[]) => {
      const added = files.map((file) => ({ file, row: { id: crypto.randomUUID(), kind: '', name: '', status: 'waiting' } as Row }))
      setRows((all) => [...all, ...added.map((a) => a.row)])
      for (const { file, row } of added)
        queue.current = queue.current.then(async () => {
          if (gone.current.has(row.id)) return
          change(row.id, { status: 'cutting' })
          try {
            const original = await shrink(file)
            change(row.id, { photo: { picture: original } })
            try {
              const { picture, box } = await cutOut(file, original, () => {})
              change(row.id, { status: 'done', photo: { picture, source: { photo: original, box } } })
            } catch {
              change(row.id, { status: 'done', note: 'The background could not be removed.' })
            }
          } catch {
            change(row.id, { status: 'failed', note: 'This picture could not be opened. Try a JPG or PNG.' })
          }
        })
    },
    [change],
  )
  return { rows, change, remove, start }
}
export type Batch = ReturnType<typeof useBatch>

function TypeSelect({ label, first, value, types, onChange }: { label: string; first: string; value: string; types: ClothingType[]; onChange: (kind: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{first}</option>
      {PARTS.map((p) => (
        <optgroup key={p.id} label={p.name}>
          {types.filter((t) => partOf(t) === p.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </optgroup>
      ))}
    </select>
  )
}

function Thumb({ row }: { row: Row }) {
  const url = useBlobUrl(row.photo?.picture)
  return <span className="pic" aria-busy={row.status !== 'done' && row.status !== 'failed'}>{url && <img src={url} alt="" />}</span>
}

function RowNames({ row, data, onPick }: { row: Row; data: WardrobeData; onPick: (name: string) => void }) {
  const { photo: colors = [] } = useColors({ photo: useBlobUrl(row.photo?.picture) })
  return <NameIdeas names={pieceNames({ kind: row.kind, details: {} }, data.types, colors, (data.items ?? []).map((i) => i.name)).slice(0, 2)} value={row.name} onPick={onPick} />
}

const STATUS = { waiting: 'Waiting…', cutting: 'Cutting out the background…', done: '', failed: '' }

export function BatchPage({ batch, data, onDone }: { batch: Batch; data: WardrobeData; onDone: () => void }) {
  const { rows, change, remove, start } = batch
  const [saving, setSaving] = useState(0)
  const [problem, setProblem] = useState('')
  const ready = rows.filter((r) => r.kind && r.status === 'done')
  const working = rows.filter((r) => r.status === 'waiting' || r.status === 'cutting').length

  async function save() {
    setProblem('')
    try {
      for (const [n, r] of ready.entries()) {
        setSaving(n + 1)
        await data.saveItem({ ...blankItem(), id: r.id, kind: r.kind, name: r.name.trim() || findType(data.types, r.kind).name }, r.photo)
        remove(r.id)
      }
      if (ready.length === rows.length) onDone()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setSaving(0)
  }

  usePictures('Drop more pictures here', start)

  const picker = (text: string) => (
    <label className="file">
      {text}
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          start([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </label>
  )

  return (
    <div className="page narrow">
      <header className="top">
        <h1>New photos</h1>
        <button className="quiet" onClick={onDone}>{rows.length ? 'Later' : 'Back'}</button>
      </header>
      {!rows.length ? (
        <div className="stack">
          <p className="soft">Choose one photo for each piece.</p>
          {picker('Choose photos')}
        </div>
      ) : (
        <>
          <p className="soft">Say what each one is. You can add names, sizes and other details now or later.</p>
          {rows.length > 1 && (
            <div className="same">
              <TypeSelect label="Set all of them to" first="Set all of them to…" value="" types={data.types} onChange={(kind) => rows.forEach((r) => change(r.id, { kind }))} />
            </div>
          )}
          <ul className="batch">
            {rows.map((r, n) => (
              <li key={r.id} aria-label={`Photo ${n + 1}`}>
                <Thumb row={r} />
                <div>
                  <TypeSelect label="What is it?" first="What is it?" value={r.kind} types={data.types} onChange={(kind) => change(r.id, { kind })} />
                  <input aria-label="Name" maxLength={120} placeholder={r.kind ? findType(data.types, r.kind).name : 'Name, if you like'} value={r.name} onChange={(e) => change(r.id, { name: e.target.value })} />
                  <RowNames row={r} data={data} onPick={(name) => change(r.id, { name })} />
                  {(STATUS[r.status] || r.note) && <p className="soft small">{r.note ?? STATUS[r.status]}</p>}
                </div>
                <button className="icon bare" aria-label="Remove this photo" disabled={saving > 0} onClick={() => remove(r.id)}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="stack stick">
            <button className="main" disabled={!ready.length || saving > 0} onClick={() => void save()}>
              {saving ? `Saving ${saving} of ${saving + ready.length - 1}…` : ready.length ? `Add ${ready.length} ${ready.length === 1 ? 'piece' : 'pieces'}` : working ? `${working} still being cut out…` : 'Choose what they are first'}
            </button>
          </div>
          {picker('Add more photos')}
        </>
      )}
    </div>
  )
}
