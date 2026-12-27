import { useMemo, useState } from 'react'
import { dayInText } from '../calendar'
import { closestFits } from '../closest'
import { type Event, eventsOn, OWN_BIRTHDAY } from '../events'
import type { Outfit } from '../outfit'
import { fitIdeas, OCCASIONS, occasionOf, tagsOf } from '../tags'
import { wornFits } from '../worn'
import { Chip, Icon, Sheet } from './bits'
import { backOf, FitGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { Deck } from './Deck'
import { Flat } from './Flat'
import { useItemColors } from './useColors'
import { useWeather } from './Weather'

interface Props {
  data: WardrobeData
  day: string
  today: string
  busy: boolean
  run: (job: () => Promise<void>) => Promise<void>
  onOpen: (outfitId: string) => void
  /** Opens the list of fits, to add one or to take the place of one. */
  onChoose: (instead?: string) => void
  /** The fit whose card is in front. */
  front?: string
  onFront: (outfitId: string) => void
}
/** The fits of one day as a deck of cards. The one in front can be opened, worn or changed. */
export function DayFits({ data, day, today, busy, run, onOpen, onChoose, front: frontId, onFront }: Props) {
  const plans = (data.plans[day] ?? []).flatMap((p) => {
    const fit = data.outfits.find((o) => o.id === p.outfit)
    return fit ? [{ ...p, fit }] : []
  })
  const at = Math.max(0, plans.findIndex((p) => p.outfit === frontId))
  const front = plans[at]
  if (!front) return null
  const next = () => onFront(plans[(at + 1) % plans.length]!.outfit)
  const face = (o: Outfit) => <span className="big" style={{ background: backOf(o, tint(o.id)) }}><Flat pieces={o.pieces} layout={o.layout} items={data.items ?? []} types={data.types} /></span>
  const events = eventsOn(data.events, day).filter((e) => e.id !== OWN_BIRTHDAY)
  const { fit, worn } = front

  return (
    <>
      <Deck id={fit.id} cards={plans.length} onNext={next} old={(id) => { const o = data.outfits.find((f) => f.id === id); return o && face(o) }}>
        {(dealt) => <button key={fit.id} className={dealt ? 'planned dealt' : 'planned'} aria-label={`Open ${fit.name}`} onClick={() => onOpen(fit.id)}>{face(fit)}</button>}
      </Deck>
      <div className="undercard">
        <strong aria-live="polite">{fit.name}</strong>
        {plans.length > 1 && <button className="quiet" onClick={next}><Icon name="right" />Next fit</button>}
      </div>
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
  const { weather } = useWeather(event && day === today ? data.settings.place : undefined)
  const colors = useItemColors(items)
  const found = event ? fitIdeas(fits, items, data.types, { day, occasion, worn: wornFits(data.plans) }) : []
  // Without a fit that is made for it, the closest ones are shown, and what speaks for each.
  const made = !occasion || found.some((o) => tagsOf(o, items, data.types).includes(occasion))
  const ideas = made ? found : []
  const closest = event && !ideas.length ? closestFits(fits, items, data.types, { day, occasion, weather, colors: colors() }) : []
  const rest = fits.filter((o) => !ideas.includes(o) && !closest.some((c) => c.fit === o))
  const grid = (list: Outfit[], note?: (o: Outfit) => string) => <FitGrid note={note} fits={list} posts={data.posts} items={items} types={data.types} onOpen={onPick} />

  return (
    <Sheet title={event ? `Fit for ${event.name}` : `Fit for ${dayInText(day, today)}`} onClose={onClose}>
      {event && (
        <>
          <div className="wrap" role="group" aria-label="What kind of event is it?">
            {OCCASIONS.map((o) => <Chip key={o} on={o === occasion} onClick={() => setOccasion(o === occasion ? undefined : o)}>{o}</Chip>)}
          </div>
          {ideas.length > 0 && (
            <section aria-label="Suits it best">
              <h3>Suits it best</h3>
              {grid(ideas)}
            </section>
          )}
          {closest.length > 0 && (
            <section aria-label="Closest to it">
              <h3>Closest to it</h3>
              <p className="soft">{occasion ? `None of your fits is tagged ${occasion} yet, but these come close.` : 'These come closest.'}</p>
              {grid(closest.map((c) => c.fit), (o) => closest.find((c) => c.fit === o)!.why.join('. '))}
            </section>
          )}
        </>
      )}
      {rest.length > 0 && (event ? <section aria-label="Your other fits"><h3>Your other fits</h3>{grid(rest)}</section> : grid(rest))}
      {!fits.length && <p className="soft">All your fits are on this day already.</p>}
    </Sheet>
  )
}
