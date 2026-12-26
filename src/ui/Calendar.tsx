import { useState } from 'react'
import { dateOf, dayKey, dayName, monthDays, WEEKDAYS } from '../calendar'
import { messageOf, Sheet } from './bits'
import { FitGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { Flat } from './Flat'

/** A month with the fit for each day. The chosen day shows larger below it. */
export function Calendar({ data, onOpen }: { data: WardrobeData; onOpen: (outfitId: string) => void }) {
  const today = dayKey(new Date())
  const [day, setDay] = useState(today)
  const [month, setMonth] = useState(() => ({ year: dateOf(today).getFullYear(), month: dateOf(today).getMonth() }))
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

  async function plan(outfitId: string | null) {
    setChoosing(false)
    setBusy(true)
    setProblem('')
    try {
      await data.savePlan(day, outfitId)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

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
            return (
              <button key={d} className={d < today ? 'day past' : 'day'} style={planned && { background: tint(planned.id) }} aria-label={`${dayName(d, today)}${planned ? `: ${planned.name}` : ''}`} aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} onClick={() => setDay(d)}>
                <b>{Number(d.slice(8))}</b>
                {planned && <Flat pieces={planned.pieces} items={items} types={data.types} />}
              </button>
            )
          })}
        </div>
      </div>
      <section aria-label="Chosen day">
        <h2>{dayName(day, today)}</h2>
        {fit ? (
          <>
            <button className="planned" aria-label={`Open ${fit.name}`} onClick={() => onOpen(fit.id)}>
              <span className="big"><Flat pieces={fit.pieces} items={items} types={data.types} /></span>
              <strong>{fit.name}</strong>
            </button>
            <div className="btns">
              <button className="quiet" disabled={busy} onClick={() => void plan(null)}>Clear the day</button>
              <button className="main" disabled={busy} onClick={() => setChoosing(true)}>Change fit</button>
            </div>
          </>
        ) : fits.length ? (
          <button className="main" disabled={busy} onClick={() => setChoosing(true)}>Choose a fit</button>
        ) : (
          <p className="soft">Build and save a fit first. Then you can plan it for a day here.</p>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
      </section>
      {choosing && (
        <Sheet title={`Fit for ${dayName(day, today).replace(/^T/, 't')}`} onClose={() => setChoosing(false)}>
          <FitGrid fits={fits} items={items} types={data.types} onOpen={(id) => void plan(id)} />
        </Sheet>
      )}
    </div>
  )
}
