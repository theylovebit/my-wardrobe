import { useState } from 'react'
import { dayKey, dayName, isReady } from '../calendar'
import { comingUp, type Event, eventsOn, REMIND } from '../events'
import type { Outfit } from '../outfit'
import type { Item } from '../wardrobe'
import { lineFor, whyToday } from '../day'
import { tagsOf } from '../tags'
import { wornPieces } from '../worn'
import { useShuffle } from './useShuffle'
import { useItemColors } from './useColors'
import { Drawn, Icon, messageOf } from './bits'
import { fitActions } from './actions'
import { backOf, FitGrid, PieceGrid, tint } from './Cards'
import type { WardrobeData } from './data'
import { Deck } from './Deck'
import { EventIcon } from './Events'
import { Flat } from './Flat'
import { FlipCard } from './FlipCard'
import { Guide, GuideButton } from './Guide'
import { OutfitSheet } from './Outfits'
import { PlaceForm, useWeather, WeatherLine } from './Weather'

const NEWEST = 6
/** Colors for the ideas, so that a card never looks like the one before it. */
const IDEA_TINTS = [1, 2, 4]

interface Props {
  data: WardrobeData
  onEdit: (o: Outfit) => void
  /** Opens the builder with these pieces. */
  onBuild: (pieces: string[]) => void
  onPiece: (id: string) => void
  onAdd: () => void
  /** Opens the calendar, with this day or today. */
  onCalendar: (day?: string) => void
}

/** Before five, a day is still the evening before for some and early for others, so this fits both. */
const greeting = (hour: number) => (hour < 5 ? 'Hello' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening')

/** The first page: what to wear today, an idea for a fit, and the newest pieces. */
export function Today({ data, onEdit, onBuild, onPiece, onAdd, onCalendar }: Props) {
  const { types, outfits, plans, profile, settings } = data
  const items = data.items
  const owned = (items ?? []).filter((i) => i.owned)
  const now = new Date()
  const today = dayKey(now)
  const fits = (plans[today] ?? []).flatMap((p) => outfits.find((o) => o.id === p.outfit) ?? [])
  const [frontId, setFront] = useState<string>()
  const fit = fits.find((o) => o.id === frontId) ?? fits[0]
  const shuffle = useShuffle(data)
  const [openId, setOpenId] = useState<string>()
  const open = outfits.find((o) => o.id === openId)
  const [choosing, setChoosing] = useState(false)
  const outside = useWeather(settings.place)
  const another = () => shuffle(owned, [], [], outside.weather)
  /** The idea in front and the one after it, which shows while the first is pulled aside. */
  const [dealt, setHand] = useState<{ n: number; pieces: string[]; after: string[] }>()
  // The first ideas come as soon as the pieces and the weather are there. A piece that is gone since then takes them with it.
  const ready = owned.length > 1 && outside.state !== 'loading'
  const still = dealt && [...dealt.pieces, ...dealt.after].every((id) => owned.some((i) => i.id === id))
  const hand = still ? dealt : { n: 0, pieces: ready ? another() : [], after: ready ? another() : [] }
  const { pieces } = hand
  if (pieces.length && hand !== dealt) setHand(hand)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const worn = !!plans[today]?.some((p) => p.outfit === fit?.id && p.worn)
  const coming = comingUp(data.events, today, (settings.remind ?? REMIND) + 1).slice(0, 3)
  const todays = eventsOn(data.events, today)
  const forEvent = (id: string) => todays.find((e) => plans[today]?.some((p) => p.outfit === id && p.event === e.id))
  const line = lineFor({
    now,
    region: settings.region,
    events: todays,
    ready: !!todays[0] && isReady(plans, outfits, today, todays[0].id),
    tomorrow: comingUp(data.events, today, 2).find((c) => c.day !== today)?.event,
    weather: outside.weather,
  })
  const colors = useItemColors(owned)
  const piecesOf = (ids: string[]) => ids.flatMap((id) => data.items?.find((i) => i.id === id) ?? [])
  const why = (some: Item[], more: { event?: Event; tags?: string[] } = {}) => whyToday(some, { now, region: settings.region, types, weather: outside.weather, colors: colors(), worn: wornPieces(data.wears), ...more })
  const deal = () => setHand({ n: hand.n + 1, pieces: hand.after, after: another() })
  const after = fit && fits.length > 1 ? fits[(fits.indexOf(fit) + 1) % fits.length]!.id : undefined
  const next = () => setFront(after)
  const favorites = outfits.filter((o) => !o.future && o.favorite)

  async function wear() {
    setBusy(true)
    setProblem('')
    try {
      await data.saveWorn(today, fit!, !worn)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  return (
    <div className="page today">
      <header className="top">
        <div className="hello">
          <div className="titled"><h1>{greeting(now.getHours())}{profile.name && `, ${profile.name.split(' ')[0]}`}</h1><GuideButton area="today" /></div>
          {data.items && owned.length > 0 && outside.state !== 'loading' && <p className="soft line">{line}</p>}
          {coming.length > 0 && (
            <div className="coming" role="group" aria-label="Coming up">
              {coming.map(({ day, event }) => (
                <button key={day + event.id} className="event" onClick={() => onCalendar(day)}>
                  <EventIcon event={event} />
                  <span>{event.name}<span className="soft small">{dayName(day, today)}{isReady(plans, outfits, day, event.id) ? ', your fit is ready' : ', no fit chosen yet'}</span></span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="day-info">
          <p>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          {data.items && owned.length > 0 && <WeatherLine place={settings.place} now={outside} region={settings.region} open={choosing} onOpen={() => setChoosing(!choosing)} />}
        </div>
      </header>
      <Guide area="today" />
      {choosing && (
        <PlaceForm place={settings.place} onClose={() => setChoosing(false)} onSave={async (place) => {
          await data.saveSettings({ ...settings, place })
          setHand(undefined)
        }} />
      )}

      {data.items && !owned.length ? (
        <div className="center">
          <Drawn pieces={['jacket', 'tee', 'sneakers']} />
          <h2>Let’s fill your wardrobe</h2>
          <p className="soft">Add a few pieces, and this page helps you choose what to wear.</p>
          <button className="main" onClick={onAdd}>Add your first piece</button>
        </div>
      ) : items && (
        <>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="duo">
            <section aria-label="Today’s fit">
              <div className="head">
                <h2>Today’s fit</h2>
                {after && <button className="quiet" onClick={next}><Icon name="right" />Next fit</button>}
                <p className="soft">{!fit ? 'Nothing planned yet' : forEvent(fit.id) ? `For ${forEvent(fit.id)!.name}` : 'From your calendar'}</p>
              </div>
              {fit ? (
                <>
                  <Deck id={fit.id} next={after} cards={fits.length} onNext={next} label={fit.name}>
                    {(id) => {
                      const o = outfits.find((f) => f.id === id)
                      return o && (o.pieces.length ? (
                        <FlipCard title={o.name} name={o.name} background={backOf(o, tint(o.id))} pieces={piecesOf(o.pieces)} types={types} why={why(piecesOf(o.pieces), { event: forEvent(o.id), tags: tagsOf(o, items, types) })} otherwise="You picked it, and you know best." onPiece={onPiece} action={<button className="quiet" onClick={() => setOpenId(o.id)}>Open fit</button>}>
                          <Flat pieces={o.pieces} layout={o.layout} items={items} types={types} />
                        </FlipCard>
                      ) : (
                        <div className="big tall open">
                          <Drawn pieces={['shirt', 'pants', 'boots']} />
                          <p className="soft">All pieces of this fit are deleted.</p>
                          <button className="main" onClick={() => onEdit(o)}>Add new pieces</button>
                        </div>
                      ))
                    }}
                  </Deck>
                  <div className="btns">
                    {fit.pieces.length > 0 && <button className={worn ? 'quiet on' : 'main'} aria-pressed={worn} disabled={busy} onClick={() => void wear()}>{worn ? '✓ Worn today' : 'I’m wearing this'}</button>}
                    <button className="quiet" onClick={() => onCalendar()}>Change</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="big tall open">
                    <Drawn pieces={['shirt', 'pants', 'boots']} />
                    <p className="soft">Your fit for today goes here.</p>
                  </div>
                  <div className="btns">
                    {outfits.some((o) => !o.future) ? <button className="main" onClick={() => onCalendar()}>Choose a fit</button> : <button className="main" onClick={() => onBuild([])}>Build your first fit</button>}
                  </div>
                </>
              )}
            </section>
            {pieces.length > 0 && (
              <section aria-label="How about this?">
                <div className="head">
                  <h2>How about this?</h2>
                  <p className="soft">{outside.weather ? 'Picked for today’s weather' : 'A shuffle from your wardrobe'}</p>
                </div>
                <Deck id={`${hand.n} ${pieces.join()}`} next={`${hand.n + 1} ${hand.after.join()}`} cards={3} onNext={deal}>
                  {(id) => {
                    const [n, some] = [Number(id.split(' ')[0]), piecesOf(id.split(' ')[1]!.split(','))]
                    return (
                      <FlipCard name="this idea" background={`var(--t${IDEA_TINTS[n % IDEA_TINTS.length]})`} pieces={some} types={types} why={why(some)} otherwise="A fresh mix of your own pieces." onPiece={onPiece}>
                        <Flat pieces={some.map((i) => i.id)} items={items} types={types} />
                      </FlipCard>
                    )
                  }}
                </Deck>
                <div className="btns">
                  <button className="main" onClick={() => onBuild(pieces)}>Use this fit</button>
                  <button className="quiet" onClick={deal}>Another one</button>
                </div>
              </section>
            )}
          </div>
          <section aria-label="Your newest pieces">
            <h2>Your newest pieces</h2>
            <PieceGrid shown={owned.slice(0, NEWEST)} types={types} inOrder onOpen={onPiece} />
          </section>
          {favorites.length > 0 && (
            <section aria-label="Your favorites">
              <h2>Your favorites</h2>
              <FitGrid fits={favorites.slice(0, NEWEST)} posts={data.posts} items={items} types={types} actions={(o) => fitActions(o, data, onEdit)} onOpen={setOpenId} />
            </section>
          )}
        </>
      )}
      {open && <OutfitSheet key={open.id} outfit={open} data={data} onClose={() => setOpenId(undefined)} onEdit={onEdit} />}
    </div>
  )
}
