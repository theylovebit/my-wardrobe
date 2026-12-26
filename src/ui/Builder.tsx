import { type FormEvent, useState } from 'react'
import { type Outfit, STEPS, togglePiece } from '../outfit'
import { findType } from '../wardrobe'
import { Chip, messageOf, Picture, pictureOf, Sheet } from './bits'
import type { WardrobeData } from './data'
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
  const [outerOff, setOuterOff] = useState(false)
  const [asking, setAsking] = useState<'name' | 'leave'>()

  const saved = outfits.find((o) => o.id === draft.id)
  const changed = draft.pieces.join() !== (saved?.pieces.join() ?? '')
  const { choices } = STEPS[step]!
  const { slot } = choices[choice]!
  const slotOf = (id: string) => {
    const item = items.find((i) => i.id === id)
    return item && findType(types, item.kind).slot
  }
  const options = items.filter((i) => (i.owned || draft.future) && slotOf(i.id) === slot)
  const outer = items.find((i) => draft.pieces.includes(i.id) && slotOf(i.id) === 'outer')
  const empty = !draft.pieces.length
  const open = (n: number) => {
    setStep(n)
    setChoice(0)
  }

  return (
    <main className="build">
      <header className="bar">
        <button onClick={() => (changed ? setAsking('leave') : onDone())}>Close</button>
        <h1>{saved ? 'Edit fit' : 'New fit'}</h1>
        <button className="strong" disabled={empty} onClick={() => setAsking('name')}>Save</button>
      </header>

      <div className="stage">
        <Flat pieces={draft.pieces} items={items} types={types} outerOff={outerOff} hints onTapOuter={() => setOuterOff(true)} />
        {outer && (
          <button className="quiet" onClick={() => setOuterOff(!outerOff)}>
            {outerOff ? 'Show' : 'Hide'} {findType(types, outer.kind).name.toLowerCase()}
          </button>
        )}
      </div>

      <div className="panel">
        <div className="tabs">
          {STEPS.map((s, n) => (
            <button key={s.part} aria-pressed={n === step} onClick={() => open(n)}>{s.name}</button>
          ))}
        </div>
        {choices.length > 1 && (
          <div className="wrap">
            {choices.map((c, n) => <Chip key={c.slot} on={n === choice} onClick={() => setChoice(n)}>{c.name}</Chip>)}
          </div>
        )}
        <div className="row picks" key={slot}>
          <button className="pick none" aria-pressed={!draft.pieces.some((id) => slotOf(id) === slot)} onClick={() => onChange({ ...draft, pieces: draft.pieces.filter((id) => slotOf(id) !== slot) })}>
            <span className="pic">None</span>
            Skip
          </button>
          {options.map((i) => (
            <button
              key={i.id}
              className="pick"
              aria-pressed={draft.pieces.includes(i.id)}
              onClick={() => {
                onChange({ ...draft, pieces: togglePiece(draft.pieces, i, items, types) })
                if (slot === 'outer') setOuterOff(false)
              }}
            >
              <span className="pic"><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
              {i.name}
            </button>
          ))}
          {!options.length && <p className="soft small">Nothing here yet. Add some in your wardrobe.</p>}
        </div>
        <div className="btns">
          {step > 0 && <button className="quiet back" onClick={() => open(step - 1)}>Back</button>}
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
      {asking === 'name' && (
        <NameSheet
          first={draft.name}
          onClose={() => setAsking(undefined)}
          onSave={async (name) => {
            await data.saveOutfit({ ...draft, name })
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
      {children}
      <form onSubmit={save}>
        <label>
          Name
          <input maxLength={120} placeholder="For example, Friday dinner" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns">
          <button type="button" className="quiet" onClick={onClose}>Keep editing</button>
          <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save fit'}</button>
        </div>
      </form>
    </Sheet>
  )
}
