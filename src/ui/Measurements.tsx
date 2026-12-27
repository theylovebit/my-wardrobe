import { type FormEvent, useState } from 'react'
import { MEASURES, readCm, type Settings, sizeRows, USUAL, usualSize } from '../sizes'
import { messageOf, Sheet } from './bits'
import { Tags } from './Tags'

/** A place to keep body measurements and usual sizes, to look up in a shop. */
export function Measurements({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => Promise<void>; onClose: () => void }) {
  const saved = settings.body ?? {}
  const usual = USUAL.filter((u) => u.id !== 'usualDress' || settings.cut === 'women' || saved[u.id]).map((u) => ({ ...u, rows: sizeRows(u.type, settings) }))
  const [body, setBody] = useState<Record<string, string>>(() => ({ ...saved, ...Object.fromEntries(usual.map((u) => [u.id, usualSize(saved[u.id], u.type, settings)])) }))
  const [first] = useState(() => JSON.stringify(body))
  const [more, setMore] = useState(usual.some((u) => u.more && body[u.id]))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [wrong, setWrong] = useState<{ id: string; text: string }>()
  const set = (id: string, value: string) => {
    setBody({ ...body, [id]: value })
    if (wrong?.id === id) setWrong(undefined)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const clean: Record<string, string> = {}
    for (const { id } of USUAL) if (body[id]) clean[id] = body[id]
    for (const { id, name, from, to } of MEASURES) {
      if (!body[id]?.trim()) continue
      const cm = readCm(body[id])
      if (!cm || cm < from || cm > to) {
        setWrong({ id, text: `${name} should be a number from ${from} to ${to} cm.` })
        // The field can be far away from the button.
        const field = document.getElementById(`cm-${id}`)
        field?.focus({ preventScroll: true })
        field?.scrollIntoView({ block: 'center' })
        return
      }
      clean[id] = String(cm)
    }
    setBusy(true)
    setProblem('')
    try {
      await onSave({ ...settings, body: clean })
      onClose()
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title="My measurements" changed={JSON.stringify(body) !== first} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <p className="soft">Fill in what you know. Only you can see this.</p>
        <h3>Sizes I usually wear</h3>
        {usual.filter((u) => more || !u.more).map((u) => (
          <Tags key={u.id} name={u.name} only rows={u.rows} value={body[u.id] ?? ''} onChange={(v) => set(u.id, v)} hint={saved[u.id] && !usualSize(saved[u.id], u.type, settings) && !body[u.id] ? `“${saved[u.id]}” isn’t one of these sizes. Please pick one.` : undefined} />
        ))}
        {!more && <button type="button" className="quiet" onClick={() => setMore(true)}>+ Hat, belt and ring size</button>}
        <h3>My body, in cm</h3>
        {MEASURES.map((m) => (
          <label key={m.id} className="measure">
            <span>{m.name}<small className="soft" id={`how-${m.id}`}>{m.how}</small></span>
            <input id={`cm-${m.id}`} aria-label={m.name} aria-describedby={wrong?.id === m.id ? 'wrong-cm' : `how-${m.id}`} aria-invalid={wrong?.id === m.id} inputMode="decimal" maxLength={8} placeholder="cm" value={body[m.id] ?? ''} onChange={(e) => set(m.id, e.target.value)} />
            {wrong?.id === m.id && <span className="problem" id="wrong-cm" role="alert">{wrong.text}</span>}
          </label>
        ))}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Sheet>
  )
}
