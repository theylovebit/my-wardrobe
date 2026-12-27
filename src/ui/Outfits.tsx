import { type ReactNode, useState } from 'react'
import { comingDays, dayKey, dayName } from '../calendar'
import { frontOf, type Outfit, searchFits, topsOf } from '../outfit'
import { useShuffle } from './useShuffle'
import { FIT_SORTS, type Sort, sorted } from '../sort'
import { findType } from '../wardrobe'
import { timesText, wornFits } from '../worn'
import { Chip, Drawn, Icon, messageOf, Sheet } from './bits'
import { Calendar } from './Calendar'
import { fitActions } from './actions'
import { FitGrid } from './Cards'
import { postedFits, postOf } from '../post'
import type { WardrobeData } from './data'
import { Menu } from './Menu'
import { ScanFit } from './Scan'
import { SortSelect } from './SortSelect'

export type OutfitsTab = 'fits' | 'calendar'
interface Props {
  data: WardrobeData
  tab: OutfitsTab
  /** The day that the calendar opens with. */
  day?: string
  onTab: (tab: OutfitsTab) => void
  onEdit: (o: Outfit) => void
  onShuffle: (pieces: string[]) => void
}

export function Outfits({ data, tab, day, onTab, onEdit, onShuffle }: Props) {
  const [openId, setOpenId] = useState<string>()
  const items = data.items ?? []
  const outfits = data.outfits.filter((o) => !o.future)
  const owned = items.filter((i) => i.owned)
  const shuffle = useShuffle(data)
  const [text, setText] = useState('')
  const [sort, setSort] = useState<Sort>('new')
  const worn = wornFits(data.plans, data.wears)
  const posted = postedFits(data.posts)
  const anyPosted = outfits.some((o) => posted.has(o.id))
  const shown = sorted(searchFits(outfits, items, data.types, text), sort, worn, posted)
  const open = outfits.find((o) => o.id === openId)

  return (
    <div className="page">
      <header className="top">
        <h1>Outfits</h1>
        <button className="quiet" disabled={!owned.length} onClick={() => onShuffle(shuffle(owned))}><Icon name="shuffle" />Shuffle a fit</button>
      </header>
      <div className="row">
        <Chip on={tab === 'fits'} onClick={() => onTab('fits')}>My fits</Chip>
        <Chip on={tab === 'calendar'} onClick={() => onTab('calendar')}>Calendar</Chip>
      </div>
      {tab === 'calendar' ? (
        <Calendar key={day} data={data} first={day} onOpen={setOpenId} />
      ) : (
        <>
          {outfits.length > 1 && (
            <>
              <div className="find">
                <input type="search" placeholder="Search your fits" aria-label="Search your fits" value={text} onChange={(e) => setText(e.target.value)} />
              </div>
              <SortSelect value={sort === 'posted' && !anyPosted ? 'new' : sort} options={anyPosted ? FIT_SORTS : undefined} onChange={setSort} />
            </>
          )}
          <FitGrid fits={shown} posts={data.posts} items={items} types={data.types} note={sort === 'most' || sort === 'least' ? (o) => timesText(worn.get(o.id)) : undefined} actions={(o) => fitActions(o, data, onEdit)} onOpen={setOpenId} />
          {outfits.length > 0 && !shown.length && <p className="center soft">Nothing matches “{text}”.</p>}
        </>
      )}
      {tab === 'fits' && data.items && !outfits.length && (
        <div className="center">
          <Drawn pieces={['pullover', 'pants', 'boots']} />
          <h2>No fits yet</h2>
          <p className="soft">Put your first one together from the pieces in your wardrobe.</p>
          <button className="main" disabled={!owned.length} onClick={() => onShuffle([])}>Build your first fit</button>
        </div>
      )}
      {open && <OutfitSheet key={open.id} outfit={open} data={data} onClose={() => setOpenId(undefined)} onEdit={onEdit}><PlanDay outfit={open} data={data} /></OutfitSheet>}
    </div>
  )
}

export function OutfitSheet({ outfit, data, onClose, onEdit, children }: { outfit: Outfit; data: WardrobeData; onClose: () => void; onEdit: (o: Outfit) => void; children?: ReactNode }) {
  const [frontOff, setFrontOff] = useState(false)
  const [shownId, setShownId] = useState<string>()
  const [problem, setProblem] = useState('')
  const items = data.items ?? []
  const front = frontOf(topsOf(outfit.pieces, items, data.types), data.types)

  return (
    <Sheet
      title={outfit.name}
      onClose={onClose}
      action={
        <>
        <button className="icon heart" aria-label="Favorite" aria-pressed={!!outfit.favorite} onClick={() => data.setFavorite(outfit.id, !outfit.favorite).catch((e) => setProblem(messageOf(e)))}>
          <Icon name="heart" />
        </button>
        <Menu actions={fitActions(outfit, data, onEdit, onClose).filter((a) => !/favorites|Edit|Post|Share/.test(a.name))} />
        </>
      }
    >
      <div className="split">
      <ScanFit outfit={outfit} outfits={data.outfits} items={items} types={data.types} frontOff={frontOff} shownId={shownId} onShow={setShownId} />
      <div className="stack">
      <p className="soft small">Tap a piece to see its details.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns">
        {children && <div className="wide more">{children}</div>}
        {front && <button className="quiet" onClick={() => { setFrontOff(!frontOff); setShownId(undefined) }}>{frontOff ? 'Show' : 'Hide'} {findType(data.types, front.kind).name.toLowerCase()}</button>}
        {!outfit.future && <button className="quiet" disabled={!outfit.pieces.length} onClick={() => onEdit({ ...outfit, posting: true })}><Icon name="send" />{postOf(data.posts, outfit.id) ? 'Post again' : 'Post'}</button>}
        <button className="quiet" disabled={!outfit.pieces.length} onClick={() => onEdit({ ...outfit, then: 'share' })}><Icon name="share" />Share</button>
        <button className="main" onClick={() => onEdit(outfit)}><Icon name="pencil" />Edit</button>
      </div>
      </div>
      </div>
    </Sheet>
  )
}

/** Marks a fit as worn, picks a day for it, and lists the days it is planned for. */
export function PlanDay({ outfit, data }: { outfit: Outfit; data: WardrobeData }) {
  const today = dayKey(new Date())
  const [day, setDay] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const days = comingDays(data.plans, outfit.id, today)
  const worn = wornFits(data.plans, data.wears).get(outfit.id)
  const wornToday = worn?.last === today
  const planned = data.outfits.find((o) => o.id === data.plans[today] && o.id !== outfit.id)
  const other = day && data.plans[day] !== outfit.id ? data.outfits.find((o) => o.id === data.plans[day]) : undefined

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await job()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  return (
    <>
      {days.length > 0 && <p>Planned for: {days.map((d) => dayName(d, today)).join(', ')}.</p>}
      <p>{timesText(worn)}{worn && `, last ${wornToday ? 'today' : `on ${dayName(worn.last, today)}`}`}.</p>
      <button className={wornToday ? 'quiet on' : 'quiet'} aria-pressed={wornToday} disabled={busy || !outfit.pieces.length} onClick={() => void run(() => data.saveWorn(today, wornToday ? null : outfit))}>{wornToday ? '✓ Worn today' : 'I’m wearing this today'}</button>
      {planned && <p className="soft small">Today is planned with {planned.name}. Wearing this one replaces it.</p>}
      {day === undefined ? (
        <button className="quiet" onClick={() => setDay(today)}><Icon name="calendar" />Plan for a day</button>
      ) : (
        <div className="box">
          <label>
            Which day?
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          {other && <p className="soft small">This replaces {other.name} on that day.</p>}
          <div className="btns">
            <button className="quiet" onClick={() => setDay(undefined)}>Cancel</button>
            <button className="main" disabled={busy || !day} onClick={() => void run(async () => { await data.savePlan(day, outfit.id); setDay(undefined) })}>Save the day</button>
          </div>
        </div>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}
