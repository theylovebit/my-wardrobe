import { type FormEvent, useEffect, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { isJeans, sizeRows, usesCut } from '../sizes'
import { MOST, readPrice } from '../tobuy'
import { cleanDetails, COMMON_VALUES, detailNames, findByName, findType, type Item, type Part, PARTS, partOf, type Slot, SLOTS, valuesOf } from '../wardrobe'
import { pieceNames } from '../names'
import { Chip, Icon, messageOf, Picture, Sheet } from './bits'
import type { WardrobeData } from './data'
import { NameIdeas } from './NameIdeas'
import { PhotoField } from './Pictures'
import { SizeGuide } from './SizeGuide'
import { Tags } from './Tags'
import { TouchUpSheet } from './TouchUp'
import { useColors } from './useColors'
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

const slotsOf = (part: Part) => SLOTS.filter((s) => s.part === part)

export function EditSheet({ title, submit, start, data, onClose, onSave, firstPhoto, onSeveral, onRemove }: Props) {
  const { items = [], types, settings } = data
  const [name, setName] = useState(start.name)
  const [part, setPart] = useState<Part | undefined>(start.kind ? partOf(findType(types, start.kind)) : undefined)
  const [kind, setKind] = useState(start.kind)
  const [details, setDetails] = useState(start.details)
  const [toBuy, setToBuy] = useState(start.to_buy)
  const [favorite, setFavorite] = useState(!!start.favorite)
  const [price, setPrice] = useState(start.to_buy?.price?.toString() ?? '')
  const [asking, setAsking] = useState(false)
  const [newType, setNewType] = useState<{ name: string; slot: Slot }>()
  const [newDetail, setNewDetail] = useState<string>()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const photo = usePhoto(start, data.openPhoto)
  useEffect(() => {
    if (firstPhoto) photo.pick(firstPhoto)
  }, [firstPhoto])
  const [touching, setTouching] = useState(false)
  const [guide, setGuide] = useState(false)
  const type = findType(types, kind)
  const { photo: colors = [] } = useColors({ photo: photo.url })
  const names = pieceNames({ kind, details }, types, colors, items.filter((i) => i.id !== start.id).map((i) => i.name))
  const sizes = kind ? sizeRows(type, settings) : []

  function chooseKind(id: string) {
    // A size of a jacket means nothing on a boot.
    if (findType(types, id).slot !== type.slot) setDetails(({ Size: _size, ...rest }) => rest)
    setKind(id)
    setNewType(undefined)
  }

  function choosePart(p: Part) {
    if (p === part) return
    setPart(p)
    setKind('')
    setNewType(undefined)
  }

  const setAmount = (amount: number) => setToBuy((b) => b && { ...b, amount, got: Math.min(b.got, amount) })

  async function addType() {
    const wanted = newType!.name.trim()
    if (!wanted) return
    setProblem('')
    try {
      const t = findByName(types, wanted) ?? (await data.addType(wanted, newType!.slot))
      setPart(partOf(t))
      chooseKind(t.id)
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
    const cost = readPrice(price)
    if (toBuy && price.trim() && cost === undefined) return setProblem('Write the price as a number, such as 59.90.')
    setBusy(true)
    setProblem('')
    try {
      await onSave(
        {
          ...start,
          name: name.trim() || type.name,
          kind,
          favorite,
          details: cleanDetails(details, items.filter((i) => i.id !== start.id)),
          to_buy: toBuy && { ...toBuy, note: toBuy.note.trim(), price: cost },
        },
        await photo.ready(),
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

  const more = detailNames(items).filter((k) => !(k in details) && !(k === 'Size' && sizes.length))

  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={save}>
        <div className="big" aria-busy={!!photo.status}>
          {photo.url || kind ? <Picture url={photo.url} type={type} color={details.Color} /> : <p className="soft">Add a photo, or choose what it is first</p>}
        </div>
        {photo.status && <p className="soft small" role="status">{photo.status}</p>}
        {photo.problem && <p className="problem" role="alert">{photo.problem}</p>}
        {(photo.hasBoth || photo.canTouchUp) && (
          <div className="wrap">
            {photo.hasBoth && <Chip on={photo.useCut} onClick={() => photo.setUseCut(true)}>Cut out</Chip>}
            {photo.hasBoth && <Chip on={!photo.useCut} onClick={() => photo.setUseCut(false)}>Original photo</Chip>}
            {photo.canTouchUp && <Chip onClick={() => { photo.startTouchUp(); setTouching(true) }}>Touch up</Chip>}
          </div>
        )}
        <PhotoField text={photo.url ? 'Choose another photo' : 'Take or upload a photo'} dropText={photo.url ? 'Drop it here to use this photo instead' : onSeveral ? 'Drop one picture, or several at once' : 'Drop the picture here'} onPick={photo.pick} onSeveral={photo.url ? undefined : onSeveral} />
        {onSeveral && !photo.url && (
          <label className="file plain">
            Add several photos at once
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                if (files.length) onSeveral(files)
              }}
            />
          </label>
        )}
        {!photo.url && <p className="soft small">Tip: for the best picture, use a plain white background without shadows.</p>}

        <div className="tags" role="group" aria-label="Where does it go?">
          <b>Where does it go?</b>
          <div className="wrap">
            {PARTS.map((p) => <Chip key={p.id} on={p.id === part} onClick={() => choosePart(p.id)}>{p.name}</Chip>)}
          </div>
        </div>
        {part && (
          <div className="tags" role="group" aria-label="What is it?">
            <b>What is it?</b>
            <div className="wrap">
              {types.filter((t) => partOf(t) === part).map((t) => <Chip key={t.id} on={!newType && t.id === kind} onClick={() => chooseKind(t.id)}>{t.name}</Chip>)}
              <Chip on={!!newType} onClick={() => setNewType({ name: '', slot: slotsOf(part)[0]!.id })}>+ New type</Chip>
            </div>
          </div>
        )}
        {part && newType && (
          <div className="box">
            <label>
              Name of the new type
              <input autoFocus maxLength={60} placeholder="For example, kimono" value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addType() } }} />
            </label>
            {slotsOf(part).length > 1 && (
              <div className="wrap">
                {slotsOf(part).map((s) => <Chip key={s.id} on={s.id === newType.slot} onClick={() => setNewType({ ...newType, slot: s.id })}>{s.name}</Chip>)}
              </div>
            )}
            <button type="button" className="quiet" onClick={() => void addType()}>Add this type</button>
          </div>
        )}

        {kind && !newType && <>
        <label>
          Name
          <input maxLength={120} placeholder="For example, grey hoodie" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <NameIdeas names={names} value={name} onPick={setName} />

        {toBuy && (
          <>
            <div className="amount" role="group" aria-label="How many">
              <b>How many?</b>
              <button type="button" className="icon" aria-label="One less" disabled={toBuy.amount === 1} onClick={() => setAmount(toBuy.amount - 1)}><Icon name="minus" /></button>
              <output>{toBuy.amount}</output>
              <button type="button" className="icon" aria-label="One more" disabled={toBuy.amount === MOST} onClick={() => setAmount(toBuy.amount + 1)}><Icon name="plus" /></button>
            </div>
            <label>
              Price for one
              <input inputMode="decimal" maxLength={12} placeholder="For example, 59.90" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
            <label>
              Note or link
              <input maxLength={500} placeholder="Shop link, or for rainy days" value={toBuy.note} onChange={(e) => setToBuy({ ...toBuy, note: e.target.value })} />
            </label>
            <div className="wrap"><Chip on={favorite} onClick={() => setFavorite(!favorite)}>I want this most</Chip></div>
          </>
        )}

        {(sizes.length > 0 || 'Size' in details) && (
          <div>
            <Tags key={type.slot} name="Size" rows={sizes} value={details.Size ?? ''} onChange={(v) => setDetails({ ...details, Size: v })} />
            {!settings.cut && usesCut(type) && !isJeans(type) && <p className="soft small hint">Choose men’s or women’s sizes once in your profile’s settings to see the numbers.</p>}
            {usesCut(type) && <button type="button" className="link" onClick={() => setGuide(true)}>What do these sizes mean?</button>}
          </div>
        )}

        {Object.entries(details).filter(([key]) => key !== 'Size').map(([key, value]) => (
          <Tags
            key={key}
            name={key}
            rows={[{ title: key, options: [...new Set([...valuesOf(items, key).slice(0, 8), ...(COMMON_VALUES[key] ?? [])])].map((v) => ({ value: v, label: v })) }]}
            value={value}
            onChange={(v) => setDetails({ ...details, [key]: v })}
            onRemove={() => setDetails(({ [key]: _gone, ...rest }) => rest)}
          />
        ))}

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

        </>}

        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          {onRemove ? (
            <button type="button" className="quiet" disabled={busy} onClick={asking ? remove : () => setAsking(true)}>{asking ? 'Really remove?' : 'Remove'}</button>
          ) : (
            <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          )}
          <button className="main" disabled={busy || !kind || !!newType}>{busy ? (photo.status ? 'Finishing the photo…' : 'Saving…') : submit}</button>
        </div>
      </form>
      {guide && <SizeGuide settings={settings} start={type.slot === 'shoes' ? 'shoes' : isJeans(type) ? 'jeans' : type.slot === 'full' ? 'dresses' : 'clothing'} onClose={() => setGuide(false)} />}
      {touching && <TouchUpSheet photo={photo} onClose={() => setTouching(false)} />}
    </Sheet>
  )
}
