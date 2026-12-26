import { type ReactNode, useState } from 'react'
import { comingDays, dayKey, dayName } from '../calendar'
import { frontOf, type Outfit, topsOf } from '../outfit'
import { findType } from '../wardrobe'
import { Chip, Icon, messageOf, Sheet } from './bits'
import { Calendar } from './Calendar'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { ScanFit } from './Scan'

export function Outfits({ data, onEdit }: { data: WardrobeData; onEdit: (o: Outfit) => void }) {
  const [openId, setOpenId] = useState<string>()
  const [tab, setTab] = useState<'fits' | 'calendar'>('fits')
  const items = data.items ?? []
  const outfits = data.outfits.filter((o) => !o.future)
  const open = outfits.find((o) => o.id === openId)

  return (
    <div className="page">
      <header className="top">
        <div>
          <h1>Outfits</h1>
          <p className="soft small">{data.items ? `${outfits.length} ${outfits.length === 1 ? 'fit' : 'fits'}` : ' '}</p>
        </div>
      </header>
      <div className="row">
        <Chip on={tab === 'fits'} onClick={() => setTab('fits')}>My fits</Chip>
        <Chip on={tab === 'calendar'} onClick={() => setTab('calendar')}>Calendar</Chip>
      </div>
      {tab === 'calendar' ? <Calendar data={data} onOpen={setOpenId} /> : <FitGrid fits={outfits} items={items} types={data.types} onOpen={setOpenId} />}
      {tab === 'fits' && data.items && !outfits.length && (
        <div className="center">
          <h2>No fits yet</h2>
          <p className="soft">Put your first one together from the pieces in your wardrobe.</p>
        </div>
      )}
      {open && <OutfitSheet key={open.id} outfit={open} data={data} onClose={() => setOpenId(undefined)} onEdit={() => onEdit(open)}><PlanDay outfit={open} data={data} /></OutfitSheet>}
    </div>
  )
}

export function OutfitSheet({ outfit, data, onClose, onEdit, children }: { outfit: Outfit; data: WardrobeData; onClose: () => void; onEdit: () => void; children?: ReactNode }) {
  const [frontOff, setFrontOff] = useState(false)
  const [asking, setAsking] = useState(false)
  const [shownId, setShownId] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const items = data.items ?? []
  const front = frontOf(topsOf(outfit.pieces, items, data.types), data.types)

  async function run(job: () => Promise<void>) {
    setBusy(true)
    setProblem('')
    try {
      await job()
      onClose()
    } catch (e) {
      setProblem(messageOf(e))
      setBusy(false)
    }
  }

  return (
    <Sheet
      title={outfit.name}
      onClose={onClose}
      action={
        <button className="icon heart" aria-label="Favorite" aria-pressed={!!outfit.favorite} onClick={() => data.setFavorite(outfit.id, !outfit.favorite).catch((e) => setProblem(messageOf(e)))}>
          <Icon name="heart" />
        </button>
      }
    >
      <ScanFit outfit={outfit} outfits={data.outfits} items={items} types={data.types} frontOff={frontOff} shownId={shownId} onShow={setShownId} />
      <p className="soft small">Tap a piece to see its details.</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {asking ? (
        <div className="btns">
          <button className="quiet" onClick={() => setAsking(false)}>Keep it</button>
          <button className="main" disabled={busy} onClick={() => run(() => data.removeOutfit(outfit.id))}>Delete for good</button>
        </div>
      ) : (
        <div className="btns">
          {children && <div className="wide more">{children}</div>}
          {front && <button className="quiet" onClick={() => setFrontOff(!frontOff)}>{frontOff ? 'Show' : 'Hide'} {findType(data.types, front.kind).name.toLowerCase()}</button>}
          <button className="quiet" onClick={() => setAsking(true)}>Delete</button>
          <button className="quiet" disabled={busy} onClick={() => run(() => data.saveOutfit({ ...outfit, id: crypto.randomUUID(), name: `${outfit.name} copy`.slice(0, 120), favorite: false }))}>Copy</button>
          <button className="main wide" onClick={onEdit}>Edit</button>
        </div>
      )}
    </Sheet>
  )
}

/** Picks a day for a fit, and lists the days it is planned for. */
function PlanDay({ outfit, data }: { outfit: Outfit; data: WardrobeData }) {
  const today = dayKey(new Date())
  const [day, setDay] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const days = comingDays(data.plans, outfit.id, today)
  const other = day && data.plans[day] !== outfit.id ? data.outfits.find((o) => o.id === data.plans[day]) : undefined

  async function save() {
    if (!day) return
    setBusy(true)
    setProblem('')
    try {
      await data.savePlan(day, outfit.id)
      setDay(undefined)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  return (
    <>
      {days.length > 0 && <p>Planned for: {days.map((d) => dayName(d, today)).join(', ')}.</p>}
      {day === undefined ? (
        <button className="quiet" onClick={() => setDay(today)}>Plan for a day</button>
      ) : (
        <div className="box">
          <label>
            Which day?
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
          {other && <p className="soft small">This replaces {other.name} on that day.</p>}
          <div className="btns">
            <button className="quiet" onClick={() => setDay(undefined)}>Cancel</button>
            <button className="main" disabled={busy || !day} onClick={() => void save()}>Save the day</button>
          </div>
        </div>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  )
}
