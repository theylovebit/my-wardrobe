import { type FormEvent, useState } from 'react'
import { factsOf, pictureOfFit, roomFor } from '../post'
import { canAsk } from './actions'
import { Chip, Icon, messageOf, Sheet } from './bits'
import { backOf, tint } from './Cards'
import type { WardrobeData } from './data'
import { Flat } from './Flat'
import { EditProfile } from './Profile'

const QUESTIONS = ['Which one?', 'Which one for work?', 'Which one for tonight?', 'Which one for the party?']

/** Chooses two fits and asks friends which one is better. */
export function AskSheet({ data, first, onClose }: { data: WardrobeData; first: string[]; onClose: (asked?: boolean) => void }) {
  const [picked, setPicked] = useState(first)
  const [question, setQuestion] = useState(QUESTIONS[0]!)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const { profile, types } = data
  const items = data.items ?? []
  const fits = data.outfits.filter(canAsk)

  if (!profile.username) return <EditProfile title="First, your username" intro="Friends find you by your username. Your profile starts private, and you can change that in the settings." data={data} mustName onClose={(saved) => !saved && onClose()} />

  /** A third fit takes the place of the second. */
  const pick = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now.slice(0, 1), id]))
  async function ask(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      const [a, b] = picked.map((id) => fits.find((f) => f.id === id)!) as [typeof fits[0], typeof fits[0]]
      const made = [await pictureOfFit(a, items, types, data.openPhoto), await pictureOfFit(b, items, types, data.openPhoto)] as const
      await data.ask(question.trim() || QUESTIONS[0]!, [a.name, b.name], [made[0].picture, made[1].picture], [made[0].pieces, roomFor(made[1].pieces.map(factsOf))])
      onClose(true)
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }
  return (
    <Sheet title="Which one?" full onClose={() => onClose()}>
      <form onSubmit={ask}>
        <p className="soft">Choose two fits, and your friends tap the one they like more.</p>
        <div className="toask" role="group" aria-label="Your fits">
          {fits.map((f) => (
            <button key={f.id} type="button" className="pick" aria-pressed={picked.includes(f.id)} onClick={() => pick(f.id)}>
              <span className="pic" style={{ background: backOf(f, tint(f.id)) }}><Flat pieces={f.pieces} layout={f.layout} items={items} types={types} />{picked.includes(f.id) && <i className="chosen"><Icon name="check" /></i>}</span>
              {f.name}
            </button>
          ))}
        </div>
        <label>
          Your question
          <input maxLength={120} value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        <div className="wrap">{QUESTIONS.map((q) => <Chip key={q} on={question === q} onClick={() => setQuestion(q)}>{q}</Chip>)}</div>
        <p className="audience"><Icon name={profile.open ? 'globe' : 'lock'} />{profile.open ? 'Everyone signed in to the app will see this.' : 'Only your followers will see this.'}</p>
        <p className="soft small">People can see the type, color and brand of the pieces, as on every post. The question keeps these two pictures, also when you change the fits later. Friends see the count after they choose, and only you see who chose what.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={() => onClose()}>Cancel</button>
          <button className="main" disabled={busy || picked.length < 2}>{busy ? 'One moment…' : 'Ask friends'}</button>
        </div>
      </form>
    </Sheet>
  )
}
