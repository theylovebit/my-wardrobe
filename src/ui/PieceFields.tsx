import { type ReactNode, useState } from 'react'
import { type Draft } from '../draft'
import { isJeans, sizesFor, usesCut } from '../sizes'
import { MOST } from '../tobuy'
import { drawing } from '../drawings'
import { type ClothingType, COMMON_VALUES, commonTypes, detailNames, findByName, findType, findTypes, inGroups, OWN_TAGS, type Part, PARTS, partOf, SLOTS, valuesOf } from '../wardrobe'
import { pieceNames } from '../names'
import { Chip, Icon, messageOf, Picture } from './bits'
import type { WardrobeData } from './data'
import { NameIdeas } from './NameIdeas'
import { PhotoField } from './Pictures'
import { SizeGuide } from './SizeGuide'
import { Tags } from './Tags'
import { TouchUpSheet } from './TouchUp'
import { useColors } from './useColors'
import type { usePhoto } from './usePhoto'

interface Props {
  /** The piece that is being added or changed. */
  id: string
  draft: Draft
  /** Changes a part of the draft. A function gets the newest one. */
  onChange: (part: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => void
  photo: ReturnType<typeof usePhoto>
  data: WardrobeData
  /** Takes several photos at once instead of this one form. */
  onSeveral?: (files: File[]) => void
  /** On a page, where dropped pictures are for the page and not for this one piece. */
  inPage?: boolean
  /** Shown below the photo. */
  photoExtra?: ReactNode
  /** Shown as soon as it is clear what the piece is. */
  children?: ReactNode
}

/** A drawing for each area, so that it is found at a glance. */
const AREA_TYPES: Record<Part, string> = { head: 'cap', tops: 'tee', jackets: 'jacket', bottoms: 'pants', full: 'dress', shoes: 'sneakers', accessories: 'bag' }
const slotsOf = (part: Part) => SLOTS.filter((s) => s.part === part)
const without = (details: Draft['details'], key: string) => Object.fromEntries(Object.entries(details).filter(([k]) => k !== key))

/** Everything there is to say about one piece: its photo, what it is, its name, size and other details. */
export function PieceFields({ id, draft, onChange: change, photo, data, onSeveral, inPage, photoExtra, children }: Props) {
  const { items = [], types, settings } = data
  const { name, part, kind, details, toBuy, favorite, price, newType } = draft
  const [newDetail, setNewDetail] = useState<string>()
  const [problem, setProblem] = useState('')
  const [touching, setTouching] = useState(false)
  const [guide, setGuide] = useState(false)
  /** What someone looks for among all types, once they asked to see them all. */
  const [looking, setLooking] = useState<string>()
  const type = findType(types, kind)
  const { photo: colors = [] } = useColors({ photo: photo.url })
  const names = pieceNames({ kind, details }, types, colors, items.filter((i) => i.id !== id).map((i) => i.name))
  const sizes = kind ? sizesFor(type, settings) : []

  const chooseKind = (id: string, slot = findType(types, id).slot) =>
    // A size of a jacket means nothing on a boot.
    change((d) => ({ kind: id, newType: undefined, details: slot === findType(types, d.kind).slot ? d.details : without(d.details, 'Size') }))

  /** From the list of all types, which can be in another area. */
  function chooseAny(t: ClothingType) {
    change({ part: partOf(t) })
    chooseKind(t.id, t.slot)
    setLooking(undefined)
  }

  function choosePart(p: Part) {
    setLooking(undefined)
    if (p !== part) change({ part: p, kind: '', newType: undefined })
  }

  const setAmount = (amount: number) => change({ toBuy: toBuy && { ...toBuy, amount, got: Math.min(toBuy.got, amount) } })

  async function addType() {
    const wanted = newType!.name.trim()
    if (!wanted) return
    setProblem('')
    try {
      const t = findByName(types, wanted) ?? (await data.addType(wanted, newType!.slot))
      change({ part: partOf(t) })
      chooseKind(t.id, t.slot)
    } catch (e) {
      setProblem(messageOf(e))
    }
  }

  function addDetail(wanted: string) {
    const key = wanted.trim()
    if (!key) return
    if (key.toLowerCase() === 'type') return setProblem('Type is already at the top of this form.')
    const known = [...detailNames(items), ...Object.keys(details)].find((k) => k.toLowerCase() === key.toLowerCase()) ?? key
    setProblem('')
    change({ details: { ...details, [known]: details[known] ?? '' } })
    setNewDetail(undefined)
  }

  const more = detailNames(items).filter((k) => !(k in details) && !(k === 'Size' && sizes.length))

  return (
    <>
      <div className="photopart">
          <div className="big" aria-busy={!!photo.status}>
            {photo.url || kind ? <Picture url={photo.url} type={type} color={details.Color} /> : <p className="soft">Add a photo, or choose what it is first</p>}
          </div>
          {photo.status && <p className="soft small" role="status">{photo.status}</p>}
          {photo.problem && <p className="problem" role="alert">{photo.problem}</p>}
          {photo.hasBoth && (
            <div className="switch" role="group" aria-label="Background">
              <button type="button" aria-pressed={photo.useCut} onClick={() => photo.setUseCut(true)}>Cut out</button>
              <button type="button" aria-pressed={!photo.useCut} onClick={() => photo.setUseCut(false)}>Original photo</button>
            </div>
          )}
          {photo.canTouchUp && (
            <>
              <button type="button" className="quiet" aria-describedby="touch-up" onClick={() => { photo.startTouchUp(); setTouching(true) }}><Icon name="brush" />Touch up</button>
              <p className="soft small under" id="touch-up">Erase or bring back parts, zoom and straighten</p>
            </>
          )}
          <PhotoField text={photo.url ? 'Choose another photo' : 'Take or upload a photo'} dropText={photo.url ? 'Drop it here to use this photo instead' : onSeveral ? 'Drop one picture, or several at once' : 'Drop the picture here'} onPick={photo.pick} onSeveral={photo.url ? undefined : onSeveral} inPage={inPage} />
          {!photo.url && <p className="soft small">Tip: for the best picture, use a plain white background without shadows.</p>}
          {photoExtra}
      </div>
      <div className="fieldpart">
          <div className="tags" role="group" aria-label="Where does it go?">
            <b>Where does it go?</b>
            <div className="areas">
              {PARTS.map((p) => (
                <button key={p.id} type="button" aria-pressed={p.id === part} onClick={() => choosePart(p.id)}>
                  <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawing(p.id === 'full' && settings.cut === 'men' ? 'full-suit' : AREA_TYPES[p.id], slotsOf(p.id)[0]!.id) }} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          {part && (
            <div className="tags" role="group" aria-label="What is it?">
              <b>What is it?</b>
              {looking !== undefined && <input type="search" aria-label="Search all types" placeholder="Search, such as linen or boots" maxLength={40} value={looking} onChange={(e) => setLooking(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />}
              {(looking === undefined ? commonTypes(part, types, settings.cut, [kind, ...items.map((i) => i.kind)]) : inGroups(findTypes(part, types, looking))).map((g) => (
                <div key={g.name}>
                  {g.name && <p className="soft small">{g.name}</p>}
                  <div className="wrap">
                    {g.types.map((t) => <Chip key={t.id} on={!newType && t.id === kind} onClick={() => chooseAny(t)}>{t.name}{partOf(t) !== part && <span className="soft"> in {PARTS.find((p) => p.id === partOf(t))!.name}</span>}</Chip>)}
                  </div>
                </div>
              ))}
              {!!looking?.trim() && !findTypes(part, types, looking).length && <p className="soft">There is no such type yet. You can add it.</p>}
              <div className="wrap">
                <Chip onClick={() => setLooking(looking === undefined ? '' : undefined)}>{looking === undefined ? 'Show all types' : 'Show fewer'}</Chip>
                <Chip on={!!newType} onClick={() => { change({ newType: { name: looking?.trim() ?? '', slot: slotsOf(part)[0]!.id } }); setLooking(undefined) }}>+ New type</Chip>
              </div>
            </div>
          )}
          {part && newType && (
            <div className="box">
              <label>
                Name of the new type
                <input autoFocus maxLength={60} placeholder="For example, kimono" value={newType.name} onChange={(e) => change({ newType: { ...newType, name: e.target.value } })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addType() } }} />
              </label>
              {slotsOf(part).length > 1 && (
                <div className="wrap">
                  {slotsOf(part).map((s) => <Chip key={s.id} on={s.id === newType.slot} onClick={() => change({ newType: { ...newType, slot: s.id } })}>{s.name}</Chip>)}
                </div>
              )}
              <button type="button" className="quiet" onClick={() => void addType()}>Add this type</button>
            </div>
          )}

          {kind && !newType && <>
          {children}
          <label>
            Name
            <input maxLength={120} placeholder="For example, grey hoodie" value={name} onChange={(e) => change({ name: e.target.value })} />
          </label>
          <NameIdeas names={names} value={name} onPick={(name) => change({ name })} />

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
                <input inputMode="decimal" maxLength={12} placeholder="For example, 59.90" value={price} onChange={(e) => change({ price: e.target.value })} />
              </label>
              <label>
                Note or link
                <input maxLength={500} placeholder="Shop link, or for rainy days" value={toBuy.note} onChange={(e) => change({ toBuy: { ...toBuy, note: e.target.value } })} />
              </label>
              <div className="wrap"><Chip on={favorite} onClick={() => change({ favorite: !favorite })}>I want this most</Chip></div>
            </>
          )}

          {(sizes.length > 0 || 'Size' in details) && (
            <div>
              <Tags key={type.slot} name="Size" rows={sizes} value={details.Size ?? ''} onChange={(v) => change({ details: { ...details, Size: v } })} />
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
              hint={value || detailNames(items).includes(key) || key === OWN_TAGS ? undefined : `Leave this empty to use “${key}” as a tag.`}
              onChange={(v) => change({ details: { ...details, [key]: v } })}
              onRemove={() => change({ details: without(details, key) })}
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
                Your own detail or tag
                <input autoFocus maxLength={40} placeholder="For example, gym, or fit" value={newDetail} onChange={(e) => setNewDetail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDetail(newDetail) } }} />
              </label>
              <button type="button" className="quiet" onClick={() => addDetail(newDetail)}>Add it</button>
            </div>
          )}

          </>}
          {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
      {guide && <SizeGuide settings={settings} start={type.slot === 'shoes' ? 'shoes' : isJeans(type) ? 'jeans' : type.slot === 'full' ? 'dresses' : 'clothing'} onClose={() => setGuide(false)} />}
      {touching && <TouchUpSheet photo={photo} onClose={() => setTouching(false)} />}
    </>
  )
}
