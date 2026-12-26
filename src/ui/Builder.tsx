import { type FormEvent, useState } from 'react'
import { shuffled } from '../shuffle'
import { frontOf, type Outfit, STEPS, togglePiece, topsOf } from '../outfit'
import { blankItem, findType, type Item } from '../wardrobe'
import { Chip, Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { Flat } from './Flat'

interface Props {
  data: WardrobeData
  draft: Outfit
  onChange: (o: Outfit) => void
  onDone: () => void
}

export function Builder({ data, draft, onChange, onDone }: Props) {
  const { types, outfits } = data
  const items = data.items!
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(0)
  const [frontOff, setFrontOff] = useState(false)
  const [picked, setPicked] = useState<'want' | 'own'>()
  const [asking, setAsking] = useState<'name' | 'leave' | 'add'>()

  const idea = data.ideas.find((i) => i.id === draft.idea)
  /** How the photo of the idea shows: small in the corner, in full, or behind the pieces. */
  const [photo, setPhoto] = useState<'small' | 'full' | 'behind'>('small')
  const saved = outfits.find((o) => o.id === draft.id)
  const changed = draft.pieces.join() !== (saved?.pieces.join() ?? '')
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
    const full = !rolled.length && ['bottom', 'shoes'].every((s) => hand.some((id) => items.some((i) => i.id === id && slotOf(i) === s)))
    const keep = full ? [] : hand
    const pieces = shuffled([...pool, ...items.filter((i) => keep.includes(i.id) && !pool.includes(i))], types, keep, draft.pieces)
    setRolled(pieces.filter((id) => !keep.includes(id)))
    setFrontOff(false)
    onChange({ ...draft, pieces })
  }
  const has = (n: number) => STEPS[n]!.choices.some((c) => items.some((i) => draft.pieces.includes(i.id) && c.slots.includes(slotOf(i))))
  const open = (n: number) => {
    setStep(n)
    setChoice(0)
    setPicked(undefined)
  }

  return (
    <main className="build">
      <header className="bar">
        <button onClick={() => (changed ? setAsking('leave') : onDone())}>Close</button>
        <h1>{saved ? 'Edit fit' : draft.future ? 'New future fit' : 'New fit'}</h1>
        <button className="strong" disabled={empty} onClick={() => setAsking('name')}>Save</button>
      </header>

      <div className="stage">
        {idea?.photoUrl && photo === 'behind' && <img className="behind" src={idea.photoUrl} alt="" />}
        <Flat pieces={draft.pieces} items={items} types={types} frontOff={frontOff} hints onTapFront={() => setFrontOff(true)} />
        {front && (
          <button className="quiet" onClick={() => setFrontOff(!frontOff)}>
            {frontOff ? 'Show' : 'Hide'} {findType(types, front.kind).name.toLowerCase()}
          </button>
        )}
        {idea?.photoUrl && photo === 'small' && <button className="corner" aria-label={`Look at ${idea.name}`} onClick={() => setPhoto('full')}><img src={idea.photoUrl} alt="" /></button>}
        {idea?.photoUrl && photo === 'full' && <img className="full" src={idea.photoUrl} alt={idea.name} onClick={() => setPhoto('small')} />}
        {idea?.photoUrl && photo !== 'small' && (
          <div className="views">
            {photo === 'full' && <button className="quiet" onClick={() => setPhoto('behind')}>Put behind my fit</button>}
            <button className="quiet" onClick={() => setPhoto('small')}>Make small</button>
          </div>
        )}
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
          <button className="pick none" aria-pressed={!draft.pieces.some(isMine)} onClick={() => { onChange({ ...draft, pieces: draft.pieces.filter((id) => !isMine(id)) }); if (tops.length < 2) setChoice(isTop ? 0 : choice) }}>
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
                onChange({ ...draft, pieces: togglePiece(draft.pieces, i, items, types, second) })
                if (isTop) setFrontOff(false)
              }}
            >
              <span className="pic">
                <Picture {...pictureOf(i, findType(types, i.kind))} />
                {draft.pieces.includes(i.id) && <i className="done"><Icon name="check" /></i>}
              </span>
              {i.name}
            </button>
          ))}
          {!options.length && <p className="soft small">{from === 'own' ? 'Your wardrobe has nothing for this yet.' : 'Add a piece you’re thinking of buying, or switch to your wardrobe.'}</p>}
        </div>
        <div className="btns">
          {step > 0 && <button className="quiet back" onClick={() => open(step - 1)}>Back</button>}
          <button className="quiet back" disabled={!pool.length} onClick={shuffle}>Shuffle</button>
          {step < STEPS.length - 1 ? (
            <button className="main" onClick={() => open(step + 1)}>Next: {STEPS[step + 1]!.name.toLowerCase()}</button>
          ) : (
            <button className="main" disabled={empty} onClick={() => setAsking('name')}>Name and save</button>
          )}
        </div>
      </div>

      {asking === 'leave' && (
        <Sheet title="Leave without saving?" onClose={() => setAsking(undefined)}>
          <p>{saved ? 'Your changes to this fit will be lost.' : 'This fit will be lost.'}</p>
          <div className="btns">
            <button className="quiet" onClick={onDone}>Leave</button>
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
            onChange({ ...draft, pieces: togglePiece(draft.pieces, added, [...items, added], types, second) })
            setAsking(undefined)
          }}
        />
      )}
      {asking === 'name' && (
        <NameSheet
          first={draft.name}
          onClose={() => setAsking(undefined)}
          onSave={async (name) => {
            const { idea: _idea, ...fit } = draft
            await data.saveOutfit({ ...fit, name })
            onDone()
          }}
        >
          <div className="big tall"><Flat pieces={draft.pieces} items={items} types={types} /></div>
        </NameSheet>
      )}
    </main>
  )
}

function NameSheet({ first, onClose, onSave, children }: { first: string; onClose: () => void; onSave: (name: string) => Promise<void>; children: React.ReactNode }) {
  const [name, setName] = useState(first)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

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
