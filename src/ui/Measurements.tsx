import { type FormEvent, useState } from 'react'
import { MEASURES, readCm, type Settings, USUAL } from '../sizes'
import { messageOf, Sheet } from './bits'

/** A place to keep body measurements and usual sizes, to look up in a shop. */
export function Measurements({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => Promise<void>; onClose: () => void }) {
  const [body, setBody] = useState(settings.body ?? {})
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const set = (id: string, value: string) => setBody({ ...body, [id]: value })

  async function save(e: FormEvent) {
    e.preventDefault()
    const clean: Record<string, string> = {}
    for (const { id } of USUAL) if (body[id]?.trim()) clean[id] = body[id].trim()
    for (const { id, name } of MEASURES) {
      if (!body[id]?.trim()) continue
      const cm = readCm(body[id])
      if (!cm) return setProblem(`${name} should be a number in cm, such as 84.`)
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
    <Sheet title="My measurements" onClose={onClose}>
      <form onSubmit={save}>
        <p className="soft">Fill in what you know. Only you can see this.</p>
        <h3>Sizes I usually wear</h3>
        {USUAL.filter((u) => u.id !== 'usualDress' || settings.cut === 'women' || body[u.id]).map((u) => (
          <label key={u.id} className="measure">
            <span>{u.name}</span>
            <input maxLength={30} placeholder={u.example} value={body[u.id] ?? ''} onChange={(e) => set(u.id, e.target.value)} />
          </label>
        ))}
        <h3>My body, in cm</h3>
        {MEASURES.map((m) => (
          <label key={m.id} className="measure">
            <span>{m.name}<small className="soft" id={`how-${m.id}`}>{m.how}</small></span>
            <input aria-label={m.name} aria-describedby={`how-${m.id}`} inputMode="decimal" maxLength={8} placeholder="cm" value={body[m.id] ?? ''} onChange={(e) => set(m.id, e.target.value)} />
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
