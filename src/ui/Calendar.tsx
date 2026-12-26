import { useState } from 'react'
import { dateOf, dayKey, dayName, monthDays, WEEKDAYS } from '../calendar'
import { comingUp, eventsOn } from '../events'
import { Icon, messageOf, Sheet } from './bits'
import { backOf, FitGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { DayEvents, EventIcon } from './Events'
import { Flat } from './Flat'

const AHEAD = 60
const monthOf = (day: string) => ({ year: dateOf(day).getFullYear(), month: dateOf(day).getMonth() })
/** A month with the fit and the events for each day. The chosen day shows larger below it. */
export function Calendar({ data, first, onOpen }: { data: WardrobeData; /** The day to open with. */ first?: string; onOpen: (outfitId: string) => void }) {
  const today = dayKey(new Date())
  const [day, setDay] = useState(first ?? today)
  const [month, setMonth] = useState(() => monthOf(first ?? today))
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const items = data.items ?? []
  const fits = data.outfits.filter((o) => !o.future)
  const fitOn = (d: string) => fits.find((o) => o.id === data.plans[d])
  const fit = fitOn(day)

  function move(by: number) {
    const first = new Date(month.year, month.month + by, 1)
    setMonth({ year: first.getFullYear(), month: first.getMonth() })
  }

  const worn = !!data.wears[day]
  const coming = comingUp(data.events, today, AHEAD).filter((c) => c.day !== day).slice(0, 4)

  async function run(job: () => Promise<void>) {
    setChoosing(false)
    setBusy(true)
    setProblem('')
    try {
      await job()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  const plan = (outfitId: string | null) => run(() => data.savePlan(day, outfitId))

  return (
    <div className="calendar">
      <div className="month">
        <div className="monthbar">
          <button className="icon" aria-label="Previous month" onClick={() => move(-1)}>‹</button>
          <h2 aria-live="polite">{new Date(month.year, month.month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
          <button className="icon" aria-label="Next month" onClick={() => move(1)}>›</button>
        </div>
        <div className="days">
          {WEEKDAYS.map((w) => <span key={w} className="weekday">{w}</span>)}
          {monthDays(month.year, month.month).map((d, i) => {
            if (!d) return <span key={i} />
            const planned = fitOn(d)
            const events = eventsOn(data.events, d)
            return (
              <button key={d} className={d < today ? 'day past' : 'day'} style={planned && { background: backOf(planned, tint(planned.id)) }} aria-label={`${dayName(d, today)}${planned ? `: ${planned.name}${data.wears[d] ? ', worn' : ''}` : ''}${events.map((e) => `, ${e.name}`).join('')}`} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => setDay(d)}>
                <b>{Number(d.slice(8))}</b>
                {planned && <Flat pieces={planned.pieces} layout={planned.layout} items={items} types={data.types} />}
                {events[0] && <i className="mark"><EventIcon event={events[0]} /></i>}
                {planned && data.wears[d] && <i className="done"><Icon name="check" /></i>}
              </button>
            )
          })}
        </div>
      </div>
      <section aria-label="Chosen day">
        <h2>{dayName(day, today)}</h2>
        <DayEvents key={day} data={data} day={day} />
        {fit ? (
          <>
            <button className="planned" aria-label={`Open ${fit.name}`} onClick={() => onOpen(fit.id)}>
              <span className="big" style={{ background: backOf(fit) }}><Flat pieces={fit.pieces} layout={fit.layout} items={items} types={data.types} /></span>
              <strong>{fit.name}</strong>
            </button>
            {day <= today && (
              <button className={worn ? 'quiet on' : 'main'} aria-pressed={worn} disabled={busy || !fit.pieces.length} onClick={() => void run(() => data.saveWorn(day, worn ? null : fit))}>{worn ? '✓ Worn' : 'I wore this'}</button>
            )}
            <div className="btns">
              <button className="quiet" disabled={busy} onClick={() => void plan(null)}>Clear the day</button>
              <button className="quiet" disabled={busy} onClick={() => setChoosing(true)}>Change fit</button>
            </div>
          </>
        ) : fits.length ? (
          <button className="main" disabled={busy} onClick={() => setChoosing(true)}>Choose a fit</button>
        ) : (
          <p className="soft">Build and save a fit first. Then you can plan it for a day here.</p>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        {coming.length > 0 && (
          <div className="coming">
            <h3>Coming up</h3>
            {coming.map((c) => (
              <button key={c.day + c.event.id} className="event" onClick={() => { setDay(c.day); setMonth(monthOf(c.day)) }}>
                <EventIcon event={c.event} />
                <span>{c.event.name}<span className="soft small">{dayName(c.day, today)}{fitOn(c.day) && `, ${fitOn(c.day)!.name}`}</span></span>
              </button>
            ))}
          </div>
        )}
      </section>
      {choosing && (
        <Sheet title={`Fit for ${dayName(day, today).replace(/^T/, 't')}`} onClose={() => setChoosing(false)}>
          <FitGrid fits={fits} posts={data.posts} items={items} types={data.types} onOpen={(id) => void plan(id)} />
        </Sheet>
      )}
    </div>
  )
}
