import { type FormEvent, useState } from 'react'
import { shuffled } from '../shuffle'
import { frontOf, type Outfit, STEPS, togglePiece, topsOf } from '../outfit'
import { blankItem, findType, type Item, type Slot } from '../wardrobe'
import { fitNames } from '../names'
import { Arrange } from './Arrange'
import { Chip, Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { Flat } from './Flat'
import { NameIdeas } from './NameIdeas'
import { PinnedPhoto } from './PinnedPhoto'
import { picturesOf, useColors } from './useColors'

interface Props {
  data: WardrobeData
  draft: Outfit
  onChange: (o: Outfit) => void
  onDone: (saved: boolean) => void
}

export function Builder({ data, draft, onChange, onDone }: Props) {
  const { types, outfits } = data
  const items = data.items!
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(0)
  const [frontOff, setFrontOff] = useState(false)
  const [picked, setPicked] = useState<'want' | 'own'>()
  /** What came off because the new piece covers it, and how the fit was before. */
  const [swap, setSwap] = useState<{ off: Item; before: string[] }>()
  const [asking, setAsking] = useState<'name' | 'leave' | 'add'>()

  const idea = data.ideas.find((i) => i.id === draft.idea)
  const saved = outfits.find((o) => o.id === draft.id)
  const changed = draft.pieces.join() !== (saved?.pieces.join() ?? '') || JSON.stringify(draft.layout ?? null) !== JSON.stringify(saved?.layout ?? null)
  const { choices } = STEPS[step]!
  const { slots, second } = choices[choice]!
  const slotOf = (i: Item) => findType(types, i.kind).slot
  const tops = topsOf(draft.pieces, items, types)
  const front = frontOf(tops, types)
  // Each of the two tops has its own list, without the piece that is already picked in the other.
  const isTop = slots.includes('base')
  const [mine, other] = second ? [tops[1], tops[0]] : [tops[0], tops[1]]
  const fitting = items.filter((i) => slots.includes(slotOf(i)) && !(isTop && i.id === other?.id))
  const isMine = (id: string) => (isTop ? id === mine?.id : items.some((i) => i.id === id && slots.includes(slotOf(i))))
  // A future fit offers pieces that are not owned first, and the wardrobe next to them.
  const from = !draft.future ? 'own' : (picked ?? (items.some((i) => i.owned && draft.pieces.includes(i.id) && isMine(i.id)) ? 'own' : 'want'))
  const options = fitting.filter((i) => i.owned === (from === 'own'))
  // For the second piece, a jacket is the likely choice over a shirt, and the other way round.
  if (second && other) options.sort((a, b) => Number(slotOf(a) === slotOf(other)) - Number(slotOf(b) === slotOf(other)))
  const empty = !draft.pieces.length
  /** Pieces that the last shuffle chose. The next one changes only these, and keeps what was picked by hand. */
  const [rolled, setRolled] = useState<string[]>([])
  // A future fit is mostly about pieces that are not owned, so owned ones only fill the gaps.
  const wanted = items.filter((i) => !i.owned)
  const pool = !draft.future ? items.filter((i) => i.owned) : items.filter((i) => !i.owned || !wanted.some((w) => slotOf(w) === slotOf(i)))
  function shuffle() {
    const hand = draft.pieces.filter((id) => !rolled.includes(id))
    // With everything picked already, there is nothing to add, so all of it changes.
    const full = !rolled.length && [['bottom', 'full'], ['shoes']].every((s) => hand.some((id) => items.some((i) => i.id === id && s.includes(slotOf(i)))))
    const keep = full ? [] : hand
    const pieces = shuffled([...pool, ...items.filter((i) => keep.includes(i.id) && !pool.includes(i))], types, keep, draft.pieces)
    setSwap(undefined)
    setRolled(pieces.filter((id) => !keep.includes(id)))
    setFrontOff(false)
    onChange({ ...draft, pieces })
  }
  function put(piece: Item, all = items) {
    const pieces = togglePiece(draft.pieces, piece, all, types, second)
    const legs = (i: Item) => ['full', 'bottom'].includes(slotOf(i))
    const off = items.find((i) => legs(i) && legs(piece) && slotOf(i) !== slotOf(piece) && draft.pieces.includes(i.id) && !pieces.includes(i.id))
    setSwap(off && { off, before: draft.pieces })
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
    if (id && id === tops[1]?.id) setChoice(1)
    else setChoice(STEPS[n]!.choices.findIndex((c) => c.slots.includes(slot)))
  }

  return (
    <main className="build">
      <header className="bar">
        <button onClick={() => (changed ? setAsking('leave') : onDone(false))}>Close</button>
        <h1>{saved ? 'Edit fit' : draft.future ? 'New future fit' : 'New fit'}</h1>
        {front && !draft.arranging ? <button onClick={() => setFrontOff(!frontOff)}>{frontOff ? 'Show' : 'Hide'} {findType(types, front.kind).name.toLowerCase()}</button> : <span />}
      </header>

      {draft.arranging && !empty ? (
        <Arrange
          fit={draft}
          items={items}
          types={types}
          onChange={(layout) => onChange({ ...draft, layout })}
          onDone={() => onChange({ ...draft, arranging: false })}
          onSave={() => setAsking('name')}
        >
          {idea?.photoUrl && <PinnedPhoto key={idea.photoUrl} src={idea.photoUrl} name={idea.name} />}
        </Arrange>
      ) : (
      <>
      <div className="stage">
        <Flat pieces={draft.pieces} layout={draft.layout} items={items} types={types} frontOff={frontOff} hints part={STEPS[step]!.name} onPart={openPart} />
        {idea?.photoUrl && <PinnedPhoto key={idea.photoUrl} src={idea.photoUrl} name={idea.name} />}
      </div>

      <div className="panel">
        <div className="tabs">
          {STEPS.map((s, n) => (
            <button key={s.name} aria-pressed={n === step} className={has(n) ? 'filled' : undefined} onClick={() => open(n)}>{s.name}</button>
          ))}
        </div>
        {choices.length > 1 && (
          <div className="wrap">
            {choices.map((c, n) => (!c.second || tops.length > 0) && <Chip key={c.name} on={n === choice} onClick={() => { setChoice(n); setPicked(undefined) }}>{c.second && !tops[1] ? `+ ${c.name}` : c.name}</Chip>)}
          </div>
        )}
        {draft.future && (
          <div className="switch" role="group" aria-label="Choose from">
            <button aria-pressed={from === 'want'} onClick={() => setPicked('want')}>Not owned yet</button>
            <button aria-pressed={from === 'own'} onClick={() => setPicked('own')}>My wardrobe</button>
          </div>
        )}
        <div className="row picks" key={`${step} ${choice} ${from}`}>
          <button className="pick none" aria-pressed={!draft.pieces.some(isMine)} onClick={() => { setSwap(undefined); onChange({ ...draft, pieces: draft.pieces.filter((id) => !isMine(id)) }); if (tops.length < 2) setChoice(isTop ? 0 : choice) }}>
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
                if (isTop) setFrontOff(false)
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
        {swap && (
          <p className="note-box swap" role="status">
            <span>{swap.off.name} came off, because {slotOf(swap.off) === 'full' ? 'it already covers the legs' : 'a full-body piece goes in its place'}.</span>
            <button className="link" onClick={() => { onChange({ ...draft, pieces: swap.before }); setSwap(undefined) }}>Undo</button>
          </p>
        )}
        <div className="btns">
          <button className="quiet back" disabled={!pool.length} onClick={shuffle}><Icon name="shuffle" />Shuffle</button>
          <button className="quiet back" disabled={empty} onClick={() => onChange({ ...draft, arranging: true })}><Icon name="move" />Arrange</button>
          <button className="main" disabled={empty} onClick={() => setAsking('name')}>Name and save</button>
        </div>
      </div>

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
          title="Add a piece you don’t own"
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
          onSave={async (name) => {
            const { idea: _idea, arranging: _arranging, layout, ...fit } = draft
            await data.saveOutfit({ ...fit, name, layout: layout?.filter((a) => fit.pieces.includes(a.id)) ?? null })
            onDone(true)
          }}
        >
          <div className="big tall"><Flat pieces={draft.pieces} layout={draft.layout} items={items} types={types} /></div>
        </NameSheet>
      )}
    </main>
  )
}

function NameSheet({ first, data, fit, onClose, onSave, children }: { first: string; data: WardrobeData; fit: Outfit; onClose: () => void; onSave: (name: string) => Promise<void>; children: React.ReactNode }) {
  const [name, setName] = useState(first)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const pieces = data.items!.filter((i) => fit.pieces.includes(i.id))
  const names = fitNames(pieces, data.types, useColors(picturesOf(pieces)), data.outfits.filter((o) => o.id !== fit.id).map((o) => o.name))

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await onSave(name.trim() || 'New fit')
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
        {children}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Keep editing</button>
          <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save fit'}</button>
        </div>
      </form>
    </Sheet>
  )
}
