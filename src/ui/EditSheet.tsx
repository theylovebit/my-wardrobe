import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import type { PhotoChange } from '../data/store'
import { cutOut, shrink } from '../photo'
import { MOST } from '../tobuy'
import { cleanDetails, type ClothingType, detailNames, findByName, findType, type Item, PARTS, partOf, type Slot, SLOTS, valuesOf } from '../wardrobe'
import { Chip, Icon, messageOf, Picture, Sheet } from './bits'

const NEW_TYPE = '+'

interface Props {
  title: string
  submit: string
  /** The piece as it is now, or a blank one. */
  start: Item
  items: Item[]
  types: ClothingType[]
  onClose: () => void
  onAddType: (name: string, slot: Slot) => Promise<ClothingType>
  onSave: (item: Item, photo: PhotoChange) => Promise<void>
  onRemove?: () => Promise<void>
}

/** A picked photo in both versions. `use` is the one that gets saved. */
interface Picked {
  original: Blob
  cut?: Blob
  use: 'cut' | 'original'
}

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

export function EditSheet({ title, submit, start, items, types, onClose, onAddType, onSave, onRemove }: Props) {
  const [name, setName] = useState(start.name)
  const [kind, setKind] = useState(start.kind)
  const [details, setDetails] = useState(start.details)
  const [toBuy, setToBuy] = useState(start.to_buy)
  const [asking, setAsking] = useState(false)
  const [picked, setPicked] = useState<Picked>()
  const [cutting, setCutting] = useState('')
  const [newType, setNewType] = useState<{ name: string; slot: Slot }>()
  const [newDetail, setNewDetail] = useState<string>()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(0)
  const work = useRef<Promise<Blob | undefined>>(Promise.resolve(undefined))

  const photo = picked && (picked.use === 'cut' ? picked.cut : picked.original)
  const url = useBlobUrl(photo) ?? start.photoUrl
  const type = findType(types, kind)

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) work.current = prepare(file)
  }

  /** Runs beside the form, which stays usable. Gives the photo to save. */
  async function prepare(file: File): Promise<Blob | undefined> {
    const turn = ++latest.current
    const now = (job: () => void) => turn === latest.current && job()
    setProblem('')
    setPicked(undefined)
    setCutting('Getting the photo ready…')
    let result: Blob | undefined
    try {
      const original = (result = await shrink(file))
      now(() => setPicked({ original, use: 'original' }))
      now(() => setCutting('Cutting out the background. You can fill in the rest meanwhile.'))
      try {
        const cut = (result = await cutOut(file, original, (share) =>
          now(() => setCutting(share < 1 ? `Getting the background remover, first time only: ${Math.round(share * 100)}%. You can fill in the rest meanwhile.` : 'Cutting out the background…')),
        ))
        now(() => setPicked({ original, cut, use: 'cut' }))
      } catch (err) {
        console.error(err)
        now(() => setProblem('The background could not be removed, so the photo stays as it is. You can still save it.'))
      }
    } catch {
      now(() => setProblem('That picture could not be opened. Try a JPG or PNG.'))
    }
    now(() => setCutting(''))
    return result
  }

  const setAmount = (amount: number) => setToBuy((b) => b && { ...b, amount, got: Math.min(b.got, amount) })

  async function addType() {
    const wanted = newType!.name.trim()
    if (!wanted) return
    setProblem('')
    try {
      const t = findByName(types, wanted) ?? (await onAddType(wanted, newType!.slot))
      setKind(t.id)
      setNewType(undefined)
    } catch (e) {
      setProblem(messageOf(e))
    }
  }

  function addDetail(wanted: string) {
    const key = wanted.trim()
    if (!key) return
    if (key.toLowerCase() === 'type') return setProblem('Type is already at the top of this form.')
    const known = [...detailNames(items), ...Object.keys(details)].find((k) => k.toLowerCase() === key.toLowerCase()) ?? key
    setDetails((d) => ({ ...d, [known]: d[known] ?? '' }))
    setNewDetail(undefined)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      const ready = cutting ? await work.current : photo
      await onSave(
        {
          ...start,
          name: name.trim() || type.name,
          kind,
          details: cleanDetails(details, items.filter((i) => i.id !== start.id)),
          to_buy: toBuy && { ...toBuy, note: toBuy.note.trim() },
        },
        ready,
      )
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

  const more = detailNames(items).filter((k) => !(k in details))

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={save}>
        <div className="big" aria-busy={!!cutting}><Picture url={url} type={type} color={details.Color} /></div>
        {cutting && <p className="soft small" role="status">{cutting}</p>}
        {picked?.cut && (
          <div className="wrap">
            <Chip on={picked.use === 'cut'} onClick={() => setPicked({ ...picked, use: 'cut' })}>Cut out</Chip>
            <Chip on={picked.use === 'original'} onClick={() => setPicked({ ...picked, use: 'original' })}>Original photo</Chip>
          </div>
        )}
        <label className="file">
          {url ? 'Choose another photo' : 'Take or upload a photo'}
          <input type="file" accept="image/*" onChange={pick} />
        </label>

        <label>
          What is it?
          <select value={newType ? NEW_TYPE : kind} onChange={(e) => (e.target.value === NEW_TYPE ? setNewType({ name: '', slot: 'base' }) : (setKind(e.target.value), setNewType(undefined)))}>
            {PARTS.map((p) => (
              <optgroup key={p.id} label={p.name}>
                {types.filter((t) => partOf(t) === p.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </optgroup>
            ))}
            <option value={NEW_TYPE}>Add a new type…</option>
          </select>
        </label>
        {newType && (
          <div className="box">
            <label>
              New type
              <input autoFocus maxLength={60} placeholder="For example, cardigan" value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addType() } }} />
            </label>
            <label>
              Where does it go?
              <select value={newType.slot} onChange={(e) => setNewType({ ...newType, slot: e.target.value as Slot })}>
                {SLOTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <button type="button" className="quiet" onClick={() => void addType()}>Add this type</button>
          </div>
        )}

        <label>
          Name
          <input maxLength={120} placeholder="For example, grey hoodie" value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        {toBuy && (
          <>
            <div className="amount" role="group" aria-label="How many">
              <b>How many?</b>
              <button type="button" className="icon" aria-label="One less" disabled={toBuy.amount === 1} onClick={() => setAmount(toBuy.amount - 1)}><Icon name="minus" /></button>
              <output>{toBuy.amount}</output>
              <button type="button" className="icon" aria-label="One more" disabled={toBuy.amount === MOST} onClick={() => setAmount(toBuy.amount + 1)}><Icon name="plus" /></button>
            </div>
            <label>
              Note or link
              <input maxLength={500} placeholder="Shop link, or for rainy days" value={toBuy.note} onChange={(e) => setToBuy({ ...toBuy, note: e.target.value })} />
            </label>
          </>
        )}

        {Object.entries(details).map(([key, value]) => {
          const common = valuesOf(items, key).slice(0, 6)
          return (
            <div key={key} className="prop">
              <label>
                {key}
                <input maxLength={120} placeholder={key === 'Size' ? 'M, 32, 43' : 'Type or pick one'} value={value} onChange={(e) => setDetails({ ...details, [key]: e.target.value })} />
              </label>
              <button type="button" className="icon bare" aria-label={`Remove ${key}`} onClick={() => setDetails(({ [key]: _gone, ...rest }) => rest)}>
                <Icon name="close" />
              </button>
              {common.length > 0 && (
                <div className="wrap">
                  {common.map((v) => <Chip key={v} on={v === value} onClick={() => setDetails({ ...details, [key]: v === value ? '' : v })}>{v}</Chip>)}
                </div>
              )}
            </div>
          )
        })}

        <div>
          <p className="soft small">Add a detail</p>
          <div className="wrap">
            {more.map((k) => <Chip key={k} onClick={() => addDetail(k)}>+ {k}</Chip>)}
            <Chip onClick={() => setNewDetail('')}>+ Your own</Chip>
          </div>
        </div>
        {newDetail !== undefined && (
          <div className="box">
            <label>
              Name of the detail
              <input autoFocus maxLength={40} placeholder="For example, season or price" value={newDetail} onChange={(e) => setNewDetail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDetail(newDetail) } }} />
            </label>
            <button type="button" className="quiet" onClick={() => addDetail(newDetail)}>Add this detail</button>
          </div>
        )}

        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          {onRemove ? (
            <button type="button" className="quiet" disabled={busy} onClick={asking ? remove : () => setAsking(true)}>{asking ? 'Really remove?' : 'Remove'}</button>
          ) : (
            <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          )}
          <button className="main" disabled={busy || !!newType}>{busy ? (cutting ? 'Finishing the photo…' : 'Saving…') : submit}</button>
        </div>
      </form>
    </Sheet>
  )
}
