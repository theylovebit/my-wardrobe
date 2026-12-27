import { useMemo, useState } from 'react'
import { dayInText } from '../calendar'
import { type Event, eventsOn, OWN_BIRTHDAY } from '../events'
import type { Outfit } from '../outfit'
import { fitIdeas, OCCASIONS, occasionOf } from '../tags'
import { wornFits } from '../worn'
import { Chip, Icon, Sheet } from './bits'
import { backOf, FitGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { Flat } from './Flat'

interface Props {
  data: WardrobeData
  day: string
  today: string
  busy: boolean
  run: (job: () => Promise<void>) => Promise<void>
  onOpen: (outfitId: string) => void
  /** Opens the list of fits, to add one or to take the place of one. */
  onChoose: (instead?: string) => void
}
/** The fits of one day as a small stack of cards. The one in front can be opened, worn or changed. */
export function DayFits({ data, day, today, busy, run, onOpen, onChoose }: Props) {
  const plans = (data.plans[day] ?? []).flatMap((p) => {
    const fit = data.outfits.find((o) => o.id === p.outfit)
    return fit ? [{ ...p, fit }] : []
  })
  const [frontId, setFront] = useState<string>()
  const at = Math.max(0, plans.findIndex((p) => p.outfit === frontId))
  const front = plans[at]
  if (!front) return null
  const events = eventsOn(data.events, day).filter((e) => e.id !== OWN_BIRTHDAY)
  const { fit, worn } = front

  return (
    <>
      <div className={plans.length > 1 ? 'pile many' : 'pile'}>
        {plans.map((p, n) => {
          const back = (n - at + plans.length) % plans.length
          return (
            <button key={p.outfit} className="planned" data-back={Math.min(back, 3)} aria-label={back ? `Show ${p.fit.name}` : `Open ${p.fit.name}`} onClick={() => (back ? setFront(p.outfit) : onOpen(p.outfit))}>
              <span className="big" style={{ background: backOf(p.fit, tint(p.outfit)) }}><Flat pieces={p.fit.pieces} layout={p.fit.layout} items={data.items ?? []} types={data.types} /></span>
            </button>
          )
        })}
      </div>
      {plans.length > 1 && (
        <div className="wrap" role="group" aria-label="Fits of this day">
          {plans.map((p, n) => <Chip key={p.outfit} on={n === at} onClick={() => setFront(p.outfit)}>{p.fit.name}</Chip>)}
        </div>
      )}
      {plans.length === 1 && <strong>{fit.name}</strong>}
      {events.length > 0 && (
        <div className="wrap for" role="group" aria-label="What is this fit for?">
          <span className="soft small">For</span>
          {events.map((e) => <Chip key={e.id} on={front.event === e.id} onClick={() => !busy && void run(() => data.savePlan(day, fit.id, front.event === e.id ? null : e.id))}>{e.name}</Chip>)}
        </div>
      )}
      {day <= today && (
        <button className={worn ? 'quiet on' : 'main'} aria-pressed={!!worn} disabled={busy || !fit.pieces.length} onClick={() => void run(() => data.saveWorn(day, fit, !worn))}>{worn ? '✓ Worn' : 'I wore this'}</button>
      )}
      <div className="btns">
        <button className="quiet" disabled={busy} onClick={() => void run(() => data.removePlan(day, fit.id))}>Take off this day</button>
        <button className="quiet" disabled={busy} onClick={() => onChoose(fit.id)}>Change fit</button>
      </div>
      <button className="quiet" disabled={busy} onClick={() => onChoose()}><Icon name="plus" />Add another fit</button>
    </>
  )
}

/** Lists the person's fits for a day. For an event, those that suit it come first. */
export function ChooseFit({ data, day, today, event, onPick, onClose }: { data: WardrobeData; day: string; today: string; event?: Event; onPick: (id: string) => void; onClose: () => void }) {
  const items = useMemo(() => data.items ?? [], [data.items])
  const [occasion, setOccasion] = useState(event && occasionOf(event))
  const taken = (data.plans[day] ?? []).map((p) => p.outfit)
  // A fit that is on the day already can still become the one for an event.
  const fits = data.outfits.filter((o) => !o.future && o.pieces.length > 0 && (event || !taken.includes(o.id)))
  const ideas = event ? fitIdeas(fits, items, data.types, { day, occasion, worn: wornFits(data.plans) }) : []
  const rest = fits.filter((o) => !ideas.includes(o))
  const grid = (list: Outfit[]) => <FitGrid fits={list} posts={data.posts} items={items} types={data.types} onOpen={onPick} />

  return (
    <Sheet title={event ? `Fit for ${event.name}` : `Fit for ${dayInText(day, today)}`} onClose={onClose}>
      {event && (
        <>
          <div className="wrap" role="group" aria-label="What kind of event is it?">
            {OCCASIONS.map((o) => <Chip key={o} on={o === occasion} onClick={() => setOccasion(o === occasion ? undefined : o)}>{o}</Chip>)}
          </div>
          <section aria-label="Suits it best">
            <h3>Suits it best</h3>
            {ideas.length ? grid(ideas) : <p className="soft">None of your fits is made for this yet. Add “{occasion}” to one when you save it, or choose any below.</p>}
          </section>
        </>
      )}
      {rest.length > 0 && (event ? <section aria-label="Your other fits"><h3>Your other fits</h3>{grid(rest)}</section> : grid(rest))}
      {!fits.length && <p className="soft">All your fits are on this day already.</p>}
    </Sheet>
  )
}
