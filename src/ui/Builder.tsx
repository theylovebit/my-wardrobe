import { type FormEvent, useRef, useState } from 'react'
import { useShuffle } from './useShuffle'
import { Backdrop, useFreshBackground } from './Backdrop'
import { bottomsOf, frontOf, type Outfit, STEPS, togglePiece, topsOf } from '../outfit'
import { withoutLink } from '../background'
import { blankItem, findType, type Item, type Slot } from '../wardrobe'
import { byLayering, hasMatch, partnerOf } from '../layering'
import { fitNames } from '../names'
import { FIT_TAGS, OCCASIONS, SEASONS, suggestedTags } from '../tags'
import { postOf } from '../post'
import { Arrange } from './Arrange'
import { backOf } from './Cards'
import { Chip, Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { Flat } from './Flat'
import { TagPicker } from './FitFilter'
import { NameIdeas } from './NameIdeas'
import { PinnedPhoto } from './PinnedPhoto'
import { picturesOf, useColors } from './useColors'

interface Props {
  data: WardrobeData
  draft: Outfit
  onChange: (o: Outfit) => void
  onDone: (saved: boolean) => void
}

/** What a step back brings back. */
interface Moment extends Pick<Outfit, 'pieces' | 'layout' | 'background'> {
  rolled: string[]
}

/** The background as it is saved. */
const plainOf = (o?: Outfit) => (o?.background ? withoutLink(o.background) : null)

export function Builder({ data, draft, onChange, onDone }: Props) {
  const { types, outfits } = data
  const items = data.items!
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(0)
  const [frontOff, setFrontOff] = useState(false)
  const [picked, setPicked] = useState<'want' | 'own'>()
  /** What came off because the new piece covers it. */
  const [swap, setSwap] = useState<Item[]>([])
  const [painting, setPainting] = useState(false)
  const [asking, setAsking] = useState<'name' | 'leave' | 'add'>()

  const idea = data.ideas.find((i) => i.id === draft.idea)
  const saved = outfits.find((o) => o.id === draft.id)
  /** The fit that this is another version of. */
  const model = outfits.find((o) => o.id === draft.from)
  const changed = draft.pieces.join() !== (saved?.pieces.join() ?? '') || JSON.stringify(draft.layout ?? null) !== JSON.stringify(saved?.layout ?? null) || JSON.stringify(plainOf(draft)) !== JSON.stringify(plainOf(saved))
  const { choices } = STEPS[step]!
  const { slots, second } = choices[choice] ?? choices[0]!
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const tops = topsOf(draft.pieces, items, types)
  const front = frontOf(tops, types)
  // Each of two tops or bottoms has its own list, without the piece that is already picked in the other.
  const isPair = slots.includes('base') || slots.includes('bottom')
  const pair = slots.includes('bottom') ? bottomsOf(draft.pieces, items, types) : slots.includes('base') ? tops : []
  const [mine, other] = second ? [pair[1], pair[0]] : [pair[0], pair[1]]
  const fitting = items.filter((i) => slots.includes(slotOf(i)) && !(isPair && i.id === other?.id))
  const isMine = (id: string) => (isPair ? id === mine?.id : items.some((i) => i.id === id && slots.includes(slotOf(i))))
  // A future fit offers pieces that are not owned first, and the wardrobe next to them.
  const from = !draft.future ? 'own' : (picked ?? (items.some((i) => i.owned && draft.pieces.includes(i.id) && isMine(i.id)) ? 'own' : 'want'))
  const partner = isPair ? partnerOf(draft.pieces, items, types, slots.includes('bottom') ? 'bottoms' : 'tops', !!second) : undefined
  const offered = fitting.filter((i) => i.owned === (from === 'own'))
  // What people commonly wear with the other piece comes first, and everything else is still there.
  const options = partner ? byLayering(offered, partner) : offered
  const empty = !draft.pieces.length
  /** Pieces that the last shuffle chose. The next one changes only these, and keeps what was picked by hand. */
  const [rolled, setRolled] = useState<string[]>([])
  /** The fit before each change, to go back step by step. */
  const [past, setPast] = useState<Moment[]>([])
  const moment = (): Moment => ({ pieces: draft.pieces, rolled, layout: draft.layout, background: draft.background })
  /** How it was when arranging or the background was opened. All that is done there is one step. */
  const opened = useRef<Moment | undefined>(draft.arranging ? moment() : undefined)
  const look = (m: Pick<Outfit, 'layout' | 'background'>) => JSON.stringify([m.layout ?? null, m.background ? withoutLink(m.background) : null])
  const inStep = !!opened.current && look(opened.current) !== look(draft)
  /** Ends such a step. */
  function settle() {
    const from = opened.current
    if (from && inStep) setPast((all) => [...all, from].slice(-40))
    opened.current = undefined
  }
  const remember = () => setPast((all) => [...all, moment()].slice(-40))
  function undo() {
    const last = inStep ? opened.current! : past.at(-1)!
    if (!inStep) setPast(past.slice(0, -1))
    setRolled(last.rolled)
    setSwap([])
    setFrontOff(false)
    onChange({ ...draft, pieces: last.pieces, layout: last.layout, background: last.background })
  }
  const roll = useShuffle(data)
  useFreshBackground(draft, data, onChange)
  // A future fit is mostly about pieces that are not owned, so owned ones only fill the gaps.
  const wanted = items.filter((i) => !i.owned)
  const pool = !draft.future ? items.filter((i) => i.owned) : items.filter((i) => !i.owned || !wanted.some((w) => slotOf(w) === slotOf(i)))
  function shuffle() {
    const hand = draft.pieces.filter((id) => !rolled.includes(id))
    // With everything picked already, there is nothing to add, so all of it changes.
    const full = !rolled.length && [['bottom', 'full'], ['shoes']].every((s) => hand.some((id) => items.some((i) => i.id === id && s.includes(slotOf(i)))))
    const keep = full ? [] : hand
    const pieces = roll([...pool, ...items.filter((i) => keep.includes(i.id) && !pool.includes(i))], keep, draft.pieces)
    remember()
    setSwap([])
    setRolled(pieces.filter((id) => !keep.includes(id)))
    setFrontOff(false)
    onChange({ ...draft, pieces })
  }
  function put(piece: Item, all = items) {
    const pieces = togglePiece(draft.pieces, piece, all, types, second)
    const legs = (i: Item) => ['full', 'bottom'].includes(slotOf(i))
    const off = items.filter((i) => legs(i) && legs(piece) && slotOf(i) !== slotOf(piece) && draft.pieces.includes(i.id) && !pieces.includes(i.id))
    setSwap(off)
    remember()
    onChange({ ...draft, pieces })
  }
  const has = (n: number) => STEPS[n]!.choices.some((c) => items.some((i) => draft.pieces.includes(i.id) && c.slots.includes(slotOf(i))))
  const open = (n: number) => {
    setStep(n)
    setChoice(0)
    setPicked(undefined)
  }
  /** Opens the pieces for a part that was tapped on the picture. */
  function openPart({ slot, id }: { slot: Slot; id?: string }) {
    const n = STEPS.findIndex((s) => s.choices.some((c) => c.slots.includes(slot)))
    open(n)
    if (id && (id === tops[1]?.id || id === bottomsOf(draft.pieces, items, types)[1]?.id)) setChoice(1)
    else setChoice(STEPS[n]!.choices.findIndex((c) => c.slots.includes(slot)))
  }

  return (
    <main className="build">
      <header className="bar">
        <button onClick={() => (changed ? setAsking('leave') : onDone(false))}>Close</button>
        <h1>{saved ? 'Edit fit' : model ? 'Another version' : draft.future ? 'New future fit' : 'New fit'}</h1>
        {front && !draft.arranging ? <button onClick={() => setFrontOff(!frontOff)}>{frontOff ? 'Show' : 'Hide'} {findType(types, front.kind).name.toLowerCase()}</button> : <span />}
      </header>

      {draft.arranging && !empty ? (
        <Arrange
          fit={draft}
          items={items}
          types={types}
          background={backOf(draft)}
          onChange={(layout) => onChange({ ...draft, layout })}
          onDone={() => { settle(); onChange({ ...draft, arranging: false }) }}
          onSave={() => setAsking('name')}
        >
          {idea?.photoUrl && <PinnedPhoto key={idea.photoUrl} id={idea.id} src={idea.photoUrl} name={idea.name} />}
        </Arrange>
      ) : (
      <>
      <div className={['stage', draft.background && 'own', painting && 'painting'].filter(Boolean).join(' ')} style={{ background: backOf(draft) }}>
        <Flat pieces={draft.pieces} layout={draft.layout} items={items} types={types} frontOff={frontOff} hints part={STEPS[step]!.name} onPart={openPart} />
        {idea?.photoUrl && <PinnedPhoto key={idea.photoUrl} id={idea.id} src={idea.photoUrl} name={idea.name} />}
        <div className="corner">
          <button type="button" disabled={!past.length && !inStep} aria-label="Undo the last change" onClick={undo}><Icon name="left" />Undo</button>
          <button type="button" aria-pressed={painting} onClick={() => { if (painting) settle(); else opened.current = moment(); setPainting(!painting) }}><Icon name="palette" />Background</button>
        </div>
      </div>

      {painting ? (
        <Backdrop value={draft.background} data={data} onChange={(background) => onChange({ ...draft, background })} onDone={() => { settle(); setPainting(false) }} />
      ) : (
      <div className="panel">
        {model && <p className="soft small">Change one piece, or more. “{model.name}” stays as it is.</p>}
        <div className="tabs">
          {STEPS.map((s, n) => (
            <button key={s.name} aria-pressed={n === step} className={has(n) ? 'filled' : undefined} onClick={() => open(n)}>{s.name}</button>
          ))}
        </div>
        {choices.length > 1 && (
          <div className="wrap">
            {choices.map((c, n) => (!c.second || pair.length > 0) && <Chip key={c.name} on={n === choice} onClick={() => { setChoice(n); setPicked(undefined) }}>{c.second && !pair[1] ? `+ ${c.name}` : c.name}</Chip>)}
          </div>
        )}
        {draft.future && (
          <div className="switch" role="group" aria-label="Choose from">
            <button aria-pressed={from === 'want'} onClick={() => setPicked('want')}>Future pieces</button>
            <button aria-pressed={from === 'own'} onClick={() => setPicked('own')}>My wardrobe</button>
          </div>
        )}
        {partner && hasMatch(options, partner) && <p className="soft small">What goes well with {partner.name} comes first.</p>}
        <div className="row picks" key={`${step} ${choice} ${from}`}>
          <button className="pick none" aria-pressed={!draft.pieces.some(isMine)} onClick={() => { setSwap([]); if (draft.pieces.some(isMine)) remember(); onChange({ ...draft, pieces: draft.pieces.filter((id) => !isMine(id)) }); if (pair.length < 2) setChoice(isPair ? 0 : choice) }}>
            <span className="pic">None</span>
            Skip
          </button>
          {from === 'want' && (
            <button className="pick none" onClick={() => setAsking('add')}>
              <span className="pic"><Icon name="plus" /></span>
              New piece
            </button>
          )}
          {options.map((i) => (
            <button
              key={i.id}
              className="pick"
              aria-pressed={draft.pieces.includes(i.id)}
              onClick={() => {
                put(i)
                if (isPair) setFrontOff(false)
              }}
            >
              <span className="pic">
                <Picture {...pictureOf(i, findType(types, i.kind))} />
                {draft.pieces.includes(i.id) && <i className="done"><Icon name="check" /></i>}
              </span>
              <span className="clamp">{i.name}</span>
            </button>
          ))}
          {!options.length && <p className="soft small">{from === 'own' ? 'Your wardrobe has nothing for this yet.' : 'Add a piece you’re thinking of buying, or switch to your wardrobe.'}</p>}
        </div>
        {!!swap.length && (
          <p className="note-box swap" role="status">
            <span>{swap.map((i) => i.name).join(' and ')} came off, because {slotOf(swap[0]!) === 'full' ? 'it already covers the legs' : 'a full-body piece goes in its place'}.</span>
            <button className="link" onClick={undo}>Undo</button>
          </p>
        )}
        <div className="btns">
          <button className="quiet back" disabled={!pool.length} onClick={shuffle}><Icon name="shuffle" />Shuffle</button>
          <button className="quiet back" disabled={empty} onClick={() => { opened.current = moment(); onChange({ ...draft, arranging: true }) }}><Icon name="move" />Arrange</button>
          <button className="main" disabled={empty} onClick={() => setAsking('name')}>Name and save</button>
        </div>
      </div>
      )}
      </>
      )}

      {asking === 'leave' && (
        <Sheet title="Leave without saving?" onClose={() => setAsking(undefined)}>
          <p>{saved ? 'Your changes to this fit will be lost.' : 'This fit will be lost.'}</p>
          <div className="btns">
            <button className="quiet" onClick={() => onDone(false)}>Leave</button>
            <button className="main" onClick={() => setAsking(undefined)}>Keep editing</button>
          </div>
        </Sheet>
      )}
      {asking === 'add' && (
        <EditSheet
          title="Add a future piece"
          submit="Add piece"
          start={{ ...blankItem(), owned: false }}
          data={data}
          onClose={() => setAsking(undefined)}
          onSave={async (item, photo) => {
            const added = await data.saveItem(item, photo)
            put(added, [...items, added])
            setAsking(undefined)
          }}
        />
      )}
      {asking === 'name' && (
        <NameSheet
          first={draft.name}
          data={data}
          fit={draft}
          onClose={() => setAsking(undefined)}
          onSave={async (words) => {
            const { idea: _idea, arranging: _arranging, from: _from, layout, ...fit } = draft
            await data.saveOutfit({ ...fit, ...words, madeFrom: idea?.id ?? fit.madeFrom ?? null, layout: layout?.filter((a) => fit.pieces.includes(a.id)) ?? null })
            onDone(true)
          }}
        >
          <div className="big tall" style={{ background: backOf(draft) }}><Flat pieces={draft.pieces} layout={draft.layout} items={items} types={types} /></div>
        </NameSheet>
      )}
    </main>
  )
}

function NameSheet({ first, data, fit, onClose, onSave, children }: { first: string; data: WardrobeData; fit: Outfit; onClose: () => void; onSave: (words: Pick<Outfit, 'name' | 'note' | 'tags'>) => Promise<void>; children: React.ReactNode }) {
  const [name, setName] = useState(first)
  const [note, setNote] = useState(fit.note ?? '')
  const [chosen, setChosen] = useState(fit.tags ?? null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const pieces = data.items!.filter((i) => fit.pieces.includes(i.id))
  const names = fitNames(pieces, data.types, useColors(picturesOf(pieces)), data.outfits.filter((o) => o.id !== fit.id).map((o) => o.name))

  // Until the person changes them, the tags follow the pieces.
  const tags = chosen ?? suggestedTags(pieces, data.types)
  const pick = (group: string[]) => (picked: string[]) => setChosen(FIT_TAGS.filter((t) => (group.includes(t) ? picked : tags).includes(t)))

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await onSave({ name: name.trim() || 'New fit', note: note.trim(), tags: chosen })
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title="Name your fit" onClose={onClose}>
      <form onSubmit={save}>
        <label>
          Name
          <input maxLength={120} placeholder="For example, Friday dinner" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <NameIdeas names={names} value={name} onPick={setName} />
        <label>
          Description
          <textarea rows={2} maxLength={500} placeholder="If you like: how you wear it, or what for" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {!chosen && tags.length > 0 && <p className="soft small">The tags come from your pieces. Tap to change them.</p>}
        <TagPicker title="Season" all={SEASONS} value={tags.filter((t) => SEASONS.includes(t))} onChange={pick(SEASONS)} />
        <TagPicker title="Occasion" all={OCCASIONS} value={tags.filter((t) => OCCASIONS.includes(t))} onChange={pick(OCCASIONS)} />
        {children}
        {postOf(data.posts, fit.id) && <p className="soft small">This fit is posted, so the post changes too.</p>}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Keep editing</button>
          <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save fit'}</button>
        </div>
      </form>
    </Sheet>
  )
}
