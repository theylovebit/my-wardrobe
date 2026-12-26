import { type FormEvent, type MouseEvent, useState } from 'react'
import type { NewPhoto } from '../data/store'
import { sizeRows, usesCut } from '../sizes'
import { MOST } from '../tobuy'
import { cleanDetails, COMMON_VALUES, detailNames, findByName, findType, type Item, type Part, PARTS, partOf, type Slot, SLOTS, valuesOf } from '../wardrobe'
import { Brush } from './Brush'
import { Chip, Icon, messageOf, Picture, Sheet } from './bits'
import type { WardrobeData } from './data'
import { SizeGuide } from './SizeGuide'
import { Tags } from './Tags'
import { usePhoto } from './usePhoto'

interface Props {
  title: string
  submit: string
  /** The piece as it is now, or a blank one. */
  start: Item
  data: WardrobeData
  onClose: () => void
  onSave: (item: Item, photo?: NewPhoto) => Promise<void>
  /** Takes several photos at once instead of this one form. */
  onSeveral?: (files: File[]) => void
  onRemove?: () => Promise<void>
}

const slotsOf = (part: Part) => SLOTS.filter((s) => s.part === part)

export function EditSheet({ title, submit, start, data, onClose, onSave, onSeveral, onRemove }: Props) {
  const { items = [], types, settings } = data
  const [name, setName] = useState(start.name)
  const [part, setPart] = useState<Part | undefined>(start.kind ? partOf(findType(types, start.kind)) : undefined)
  const [kind, setKind] = useState(start.kind)
  const [details, setDetails] = useState(start.details)
  const [toBuy, setToBuy] = useState(start.to_buy)
  const [asking, setAsking] = useState(false)
  const [newType, setNewType] = useState<{ name: string; slot: Slot }>()
  const [newDetail, setNewDetail] = useState<string>()
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const photo = usePhoto(start, data.openPhoto)
  const [tool, setTool] = useState<'patch' | 'back' | 'rub'>()
  const [size, setSize] = useState(8)
  const erasing = tool === 'patch' && photo.canErase
  const brush = tool && tool !== 'patch' && photo.canBrush && photo.original && photo.cut ? { original: photo.original, cut: photo.cut, mode: tool } : undefined
  const [guide, setGuide] = useState(false)
  const type = findType(types, kind)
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

  /** Finds the tapped point in the picture, which is centered in its box. */
  function erase(e: MouseEvent<HTMLElement>) {
    const img = e.currentTarget.querySelector('img')
    if (!erasing || !img) return
    const box = img.getBoundingClientRect()
    const k = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight)
    const x = 0.5 + (e.clientX - box.left - box.width / 2) / (img.naturalWidth * k)
    const y = 0.5 + (e.clientY - box.top - box.height / 2) / (img.naturalHeight * k)
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) photo.erase(x, y)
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
    setBusy(true)
    setProblem('')
    try {
      await onSave(
        {
          ...start,
          name: name.trim() || type.name,
          kind,
          details: cleanDetails(details, items.filter((i) => i.id !== start.id)),
          to_buy: toBuy && { ...toBuy, note: toBuy.note.trim() },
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
        <div className={brush ? 'big brushing' : erasing ? 'big erasing' : 'big'} aria-busy={!!photo.status} onClick={erase}>
          {brush ? <Brush {...brush} size={size / 100} onStroke={photo.brushed} /> : photo.url || kind ? <Picture url={photo.url} type={type} color={details.Color} /> : <p className="soft">Add a photo, or choose what it is first</p>}
        </div>
        {photo.status && <p className="soft small" role="status">{photo.status}</p>}
        {erasing && <p className="soft small">Tap a leftover patch of background to erase it.</p>}
        {photo.problem && <p className="problem" role="alert">{photo.problem}</p>}
        {(photo.hasBoth || photo.canErase || photo.canUndo) && (
          <div className="wrap">
            {photo.hasBoth && <Chip on={photo.useCut} onClick={() => photo.setUseCut(true)}>Cut out</Chip>}
            {photo.hasBoth && <Chip on={!photo.useCut} onClick={() => photo.setUseCut(false)}>Original photo</Chip>}
            {photo.canErase && <Chip on={erasing} onClick={() => setTool(erasing ? undefined : 'patch')}>Erase leftovers</Chip>}
            {photo.canBrush && <Chip on={!!brush} onClick={() => { setTool(brush ? undefined : 'back'); photo.startBrush() }}>Brush</Chip>}
            {photo.canUndo && <Chip onClick={photo.undo}>Undo</Chip>}
          </div>
        )}
        {brush && (
          <div className="box">
            <div className="switch" role="group" aria-label="What the brush does">
              <button type="button" aria-pressed={tool === 'back'} onClick={() => setTool('back')}>Bring back</button>
              <button type="button" aria-pressed={tool === 'rub'} onClick={() => setTool('rub')}>Rub out</button>
            </div>
            <label>
              Brush size
              <input type="range" min={2} max={20} value={size} onChange={(e) => setSize(Number(e.target.value))} />
            </label>
            <p className="soft small">{tool === 'back' ? 'Paint over the faint parts that belong to your piece.' : 'Paint over what doesn’t belong to your piece.'}</p>
          </div>
        )}
        {tool === 'patch' && !photo.canBrush && !photo.status && <p className="soft small">To bring lost parts back, choose the photo again. The original of this one wasn’t kept.</p>}
        <label className="file">
          {photo.url ? 'Choose another photo' : 'Take or upload a photo'}
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) photo.pick(file)
            }}
          />
        </label>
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
              <input autoFocus maxLength={60} placeholder="For example, cardigan" value={newType.name} onChange={(e) => setNewType({ ...newType, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addType() } }} />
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

        {(sizes.length > 0 || 'Size' in details) && (
          <div>
            <Tags key={type.slot} name="Size" rows={sizes} value={details.Size ?? ''} onChange={(v) => setDetails({ ...details, Size: v })} />
            {!settings.cut && usesCut(type) && <p className="soft small hint">Choose men’s or women’s sizes once in your profile’s settings to see the numbers.</p>}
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
      {guide && <SizeGuide settings={settings} start={type.slot === 'shoes' ? 'shoes' : 'clothing'} onClose={() => setGuide(false)} />}
    </Sheet>
  )
}
