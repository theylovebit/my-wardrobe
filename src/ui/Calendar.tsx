import { useMemo, useState } from 'react'
import { dateOf, dayInText, dayKey, dayName, daysLater, isReady, monthDays, weekOf, WEEKDAYS } from '../calendar'
import { comingUp, type Event, eventsOn, OWN_BIRTHDAY } from '../events'
import type { Outfit } from '../outfit'
import { Icon, messageOf } from './bits'
import { backOf, tint } from './Cards'
import type { WardrobeData } from './data'
import { ChooseFit, DayFits } from './DayFits'
import { DayEvents, EventIcon } from './Events'
import { Flat } from './Flat'
import { FitTray } from './Week'

const AHEAD = 60
const monthOf = (day: string) => ({ year: dateOf(day).getFullYear(), month: dateOf(day).getMonth() })
const monthText = (day: string) => dateOf(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const weekText = (days: string[]) => {
  const [first, last] = [days[0]!, days[6]!]
  const text = (d: string, month: boolean) => dateOf(d).toLocaleDateString('en-GB', { day: 'numeric', ...(month && { month: 'long' }) })
  return `${text(first, first.slice(0, 7) !== last.slice(0, 7))} to ${text(last, true)}`
}

/** A month or a week with the fits and the events for each day. The chosen day shows larger next to it. */
export function Calendar({ data, first, onOpen }: { data: WardrobeData; /** The day to open with. */ first?: string; onOpen: (outfitId: string) => void }) {
  const today = dayKey(new Date())
  const [day, setDay] = useState(first ?? today)
  const [byWeek, setByWeek] = useState(false)
  /** A day in the month or week that shows. */
  const [around, setAround] = useState(first ?? today)
  const [choosing, setChoosing] = useState<{ instead?: string; event?: Event }>()
  /** The day that a card is held above. */
  const [over, setOver] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const items = data.items ?? []
  const fits = useMemo(() => data.outfits.filter((o) => !o.future), [data.outfits])
  const plansOn = (d: string) => (data.plans[d] ?? []).flatMap((p) => {
    const fit = data.outfits.find((o) => o.id === p.outfit)
    return fit ? [{ ...p, fit }] : []
  })
  /** The fit in front on each day with several. */
  const [fronts, setFronts] = useState<Record<string, string>>({})
  const toFront = (d: string, fitId: string) => setFronts((all) => ({ ...all, [d]: fitId }))
  const planned = plansOn(day)
  const week = weekOf(around)
  const { year, month } = monthOf(around)
  const coming = comingUp(data.events, today, AHEAD).filter((c) => c.day !== day).slice(0, 4)
  const events = eventsOn(data.events, day)

  function move(by: number) {
    const next = new Date(year, month + by, 1, 12)
    setAround(byWeek ? daysLater(around, by * 7) : dayKey(next))
  }
  function show(d: string) {
    setDay(d)
    setAround(d)
  }

  async function run(job: () => Promise<void>) {
    setChoosing(undefined)
    setBusy(true)
    setProblem('')
    try {
      await job()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  /** The id to keep with a fit. The person's own birthday is a setting, so nothing can point to it. */
  const idOf = (event?: Event) => (event && event.id !== OWN_BIRTHDAY ? event.id : null)
  function choose(fitId: string) {
    const { instead, event } = choosing!
    const before = data.plans[day]?.find((p) => p.outfit === instead)
    void run(async () => {
      await data.savePlan(day, fitId, before ? before.event : idOf(event))
      if (instead) await data.removePlan(day, instead)
      toFront(day, fitId)
    })
  }
  const put = (fit: Outfit, dropped?: string) => {
    const on = dropped ?? day
    setDay(on)
    const there = data.plans[on]?.some((p) => p.outfit === fit.id)
    // A tap on a fit that is there takes it off again. Dropping it there once more changes nothing.
    if (there && dropped) return
    toFront(on, fit.id)
    void run(() => (there ? data.removePlan(on, fit.id) : data.savePlan(on, fit.id, null)))
  }

  const cell = (d: string) => {
    const here = plansOn(d)
    const marks = eventsOn(data.events, d)
    const at = Math.max(0, here.findIndex((p) => p.outfit === fronts[d]))
    const front = here[at]
    // One more tap on the chosen day shows its next fit.
    const tap = () => (d === day && here.length > 1 ? toFront(d, here[(at + 1) % here.length]!.outfit) : setDay(d))
    const label = [here.map((p) => p.fit.name + (p.worn ? ', worn' : '')).join(', ')].filter(Boolean).map((t) => `: ${t}`).join('')
    return (
      <button key={d} data-day={d} className={['day', d < today && 'past', d === over && 'over'].filter(Boolean).join(' ')} style={here.length === 1 ? { background: backOf(here[0]!.fit, tint(here[0]!.outfit)) } : undefined} aria-label={`${dayName(d, today)}${label}${marks.map((e) => `, ${e.name}`).join('')}`} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={tap}>
        <b>{Number(d.slice(8))}</b>
        {front && here.length === 1 && <Flat pieces={front.fit.pieces} layout={front.fit.layout} items={items} types={data.types} />}
        {front && here.length > 1 && (
          <span className="stacked">
            {here.length > 2 && <i />}
            <i />
            <span key={front.outfit} className="mini" style={{ background: backOf(front.fit, tint(front.outfit)) }}><Flat pieces={front.fit.pieces} layout={front.fit.layout} items={items} types={data.types} /></span>
          </span>
        )}
        {marks[0] && <i className="mark"><EventIcon event={marks[0]} /></i>}
        {here.some((p) => p.worn) && <i className="done"><Icon name="check" /></i>}
      </button>
    )
  }

  return (
    <div className="calendar">
      <div className="month">
        <div className="switch" role="group" aria-label="Show">
          <button aria-pressed={!byWeek} onClick={() => setByWeek(false)}>Month</button>
          <button aria-pressed={byWeek} onClick={() => { setByWeek(true); setAround(day) }}>Plan the week</button>
        </div>
        <div className="monthbar">
          <button className="icon" aria-label={byWeek ? 'Previous week' : 'Previous month'} onClick={() => move(-1)}>‹</button>
          <h2 aria-live="polite">{byWeek ? weekText(week) : monthText(around)}</h2>
          <button className="icon" aria-label={byWeek ? 'Next week' : 'Next month'} onClick={() => move(1)}>›</button>
        </div>
        <div className={byWeek ? 'days week' : 'days'}>
          {WEEKDAYS.map((w) => <span key={w} className="weekday">{w}</span>)}
          {(byWeek ? week : monthDays(year, month)).map((d, i) => (d ? cell(d) : <span key={i} />))}
        </div>
        {byWeek && fits.length > 0 && <FitTray fits={fits} on={planned.map((p) => p.outfit)} items={items} types={data.types} dayText={dayInText(day, today)} busy={busy} onOver={setOver} onPut={put} />}
      </div>
      <section aria-label="Chosen day">
        <h2>{dayName(day, today)}</h2>
        <DayEvents data={data} day={day} onIdeas={fits.length ? (event) => setChoosing({ event }) : undefined} />
        {planned.length ? (
          <DayFits key={day} front={fronts[day]} onFront={(id) => toFront(day, id)} data={data} day={day} today={today} busy={busy} run={run} onOpen={onOpen} onChoose={(instead) => setChoosing({ instead })} />
        ) : fits.length ? (
          // With one event on the day, the fit is most likely for that.
          <button className="main" disabled={busy} onClick={() => setChoosing({ event: events.length === 1 ? events[0] : undefined })}>Choose a fit</button>
        ) : (
          <p className="soft">Build and save a fit first. Then you can plan it for a day here.</p>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
        {coming.length > 0 && (
          <div className="coming">
            <h3>Coming up</h3>
            {coming.map((c) => (
              <button key={c.day + c.event.id} className="event" onClick={() => show(c.day)}>
                <EventIcon event={c.event} />
                <span>{c.event.name}<span className="soft small">{dayName(c.day, today)}{isReady(data.plans, data.outfits, c.day, c.event.id) && ', your fit is ready'}</span></span>
              </button>
            ))}
          </div>
        )}
      </section>
      {choosing && <ChooseFit data={data} day={day} today={today} event={choosing.event} onPick={choose} onClose={() => setChoosing(undefined)} />}
    </div>
  )
}
