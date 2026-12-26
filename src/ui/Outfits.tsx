import { type ReactNode, useState } from 'react'
import { frontOf, type Outfit, topsOf } from '../outfit'
import { type ClothingType, findType, type Item } from '../wardrobe'
import { messageOf, Sheet } from './bits'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { Flat } from './Flat'

export function Outfits({ data, onNew, onEdit }: { data: WardrobeData; onNew: () => void; onEdit: (o: Outfit) => void }) {
  const [openId, setOpenId] = useState<string>()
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
        <button className="main in-menu" onClick={onNew}>New fit</button>
      </header>
      <FitGrid fits={outfits} items={items} types={data.types} onOpen={setOpenId} />
      {data.items && !outfits.length && (
        <div className="center">
          <h2>No fits yet</h2>
          <p className="soft">Put your first one together from the pieces in your wardrobe.</p>
        </div>
      )}
      {open && <OutfitSheet key={open.id} outfit={open} data={data} onClose={() => setOpenId(undefined)} onEdit={() => onEdit(open)} />}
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
  const shown = items.find((i) => i.id === shownId)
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
    <Sheet title={outfit.name} onClose={onClose}>
      <div className="big tall"><Flat pieces={outfit.pieces} items={items} types={data.types} frontOff={frontOff} shownId={shownId} onShow={setShownId} /></div>
      <PieceInfo item={shown} types={data.types} future={outfit.future} />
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
          <button className="quiet" disabled={busy} onClick={() => run(() => data.saveOutfit({ ...outfit, id: crypto.randomUUID(), name: `${outfit.name} copy`.slice(0, 120) }))}>Copy</button>
          <button className="main wide" onClick={onEdit}>Edit</button>
        </div>
      )}
    </Sheet>
  )
}

/** What a tapped piece is, and for future fits whose it is. */
function PieceInfo({ item, types, future }: { item?: Item; types: ClothingType[]; future: boolean }) {
  if (!item) return <p className="info soft small">Tap a piece to see its details.</p>
  const owner = item.owned ? 'From your wardrobe' : item.to_buy ? 'Not owned yet, on your to-buy list' : 'Not owned yet'
  return (
    <div className="info" role="status">
      <strong>{item.name}</strong>
      {future && <span className={item.owned ? 'tag' : 'tag new'}>{owner}</span>}
      <span className="soft small">{[findType(types, item.kind).name, ...Object.entries(item.details).map(([k, v]) => `${k}: ${v}`)].join(' · ')}</span>
    </div>
  )
}
