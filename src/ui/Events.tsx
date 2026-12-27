import { type FormEvent, useState } from 'react'
import { type Event, eventsOn, OWN_BIRTHDAY } from '../events'
import { Chip, Icon, messageOf } from './bits'
import type { WardrobeData } from './data'

export const EventIcon = ({ event }: { event: Event }) => <Icon name={event.kind === 'birthday' ? 'cake' : 'flag'} />

/** The birthdays and events of one day, and a form to add or change them. */
export function DayEvents({ data, day, onIdeas }: { data: WardrobeData; day: string; /** Shows the fits that suit an event. */ onIdeas?: (event: Event) => void }) {
  const [form, setForm] = useState<Event>()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [at, setAt] = useState(day)
  const saved = data.events.find((e) => e.id === form?.id)
  const known = !!saved
  const change = (part: Partial<Event>) => form && setForm({ ...form, ...part })
  const show = (e?: Event) => {
    setForm(e)
    setAsking(false)
    setProblem('')
  }

  // Another day was tapped. What is being typed goes along, and an empty or unchanged form closes.
  if (at !== day) {
    setAt(day)
    const changed = saved ? JSON.stringify(saved) !== JSON.stringify(form) : !!form?.name.trim()
    show(form && changed ? (saved ? form : { ...form, day }) : undefined)
  }

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await job()
      show()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  function save(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    const name = form.name.trim()
    if (!name) return setProblem(form.kind === 'birthday' ? 'Whose birthday is it?' : 'Give the event a name first.')
    if (!form.day) return setProblem('Choose a day first.')
    void run(() => data.saveEvent({ ...form, name, yearly: form.yearly || form.kind === 'birthday' }))
  }

  return (
    <div className="events">
      {eventsOn(data.events, day).map((e) =>
        form?.id !== e.id && (
          <div key={e.id} className="eventrow">
            {e.id === OWN_BIRTHDAY ? (
              <p className="event"><EventIcon event={e} />{e.name}</p>
            ) : (
              <button className="event" aria-label={`Change ${e.name}`} onClick={() => show(e)}><EventIcon event={e} />{e.name}<Icon name="pencil" /></button>
            )}
            {onIdeas && <button className="quiet" aria-label={`Fit ideas for ${e.name}`} onClick={() => onIdeas(e)}><Icon name="hanger" />Fit ideas</button>}
          </div>
        ),
      )}
      {form ? (
        <form className="box" onSubmit={save}>
          <div className="wrap">
            <Chip on={form.kind === 'event'} onClick={() => change({ kind: 'event' })}>Event</Chip>
            <Chip on={form.kind === 'birthday'} onClick={() => change({ kind: 'birthday' })}>Birthday</Chip>
          </div>
          <label>
            {form.kind === 'birthday' ? 'Whose birthday?' : 'What is it?'}
            <input autoFocus maxLength={80} placeholder={form.kind === 'birthday' ? 'For example, my sister' : 'For example, a wedding'} value={form.name} onChange={(e) => change({ name: e.target.value })} />
          </label>
          {known && (
            <label>
              Day
              <input type="date" value={form.day} onChange={(e) => change({ day: e.target.value })} />
            </label>
          )}
          {form.kind === 'birthday' ? <p className="soft small">Comes back every year.</p> : <div className="wrap"><Chip on={form.yearly} onClick={() => change({ yearly: !form.yearly })}>Every year</Chip></div>}
          {problem && <p className="problem" role="alert">{problem}</p>}
          {asking ? (
            <div className="btns">
              <button type="button" className="quiet" onClick={() => setAsking(false)}>Keep it</button>
              <button type="button" className="main" disabled={busy} onClick={() => void run(() => data.removeEvent(form.id))}>Delete</button>
            </div>
          ) : (
            <div className="btns">
              <button type="button" className="quiet" onClick={() => show()}>Cancel</button>
              {known && <button type="button" className="quiet" onClick={() => setAsking(true)}>Delete event</button>}
              <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
            </div>
          )}
        </form>
      ) : (
        <button className="quiet" onClick={() => show({ id: crypto.randomUUID(), day, name: '', kind: 'event', yearly: false })}><Icon name="plus" />Add event</button>
      )}
    </div>
  )
}
