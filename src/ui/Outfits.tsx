import { useState } from 'react'
import type { Outfit } from '../outfit'
import { findType } from '../wardrobe'
import { hue, messageOf, Sheet } from './bits'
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
        <button className="main" onClick={onNew}>New fit</button>
      </header>
      <div className="grid">
        {outfits.map((o) => (
          <button key={o.id} className="card" onClick={() => setOpenId(o.id)}>
            <span className="pic fit" style={{ background: `var(--t${hue(o.id) % 6})` }}>
              <Flat pieces={o.pieces} items={items} types={data.types} />
            </span>
            <strong>{o.name}</strong>
          </button>
        ))}
      </div>
      {data.items && !outfits.length && (
        <div className="center">
          <h2>No fits yet</h2>
          <p className="soft">Put your first one together from the clothes in your wardrobe.</p>
        </div>
      )}
      {open && <OutfitSheet key={open.id} outfit={open} data={data} onClose={() => setOpenId(undefined)} onEdit={() => onEdit(open)} />}
    </div>
  )
}

function OutfitSheet({ outfit, data, onClose, onEdit }: { outfit: Outfit; data: WardrobeData; onClose: () => void; onEdit: () => void }) {
  const [outerOff, setOuterOff] = useState(false)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const items = data.items ?? []
  const outer = items.find((i) => outfit.pieces.includes(i.id) && findType(data.types, i.kind).slot === 'outer')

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
      <div className="big tall"><Flat pieces={outfit.pieces} items={items} types={data.types} outerOff={outerOff} onTapOuter={() => setOuterOff(true)} /></div>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {asking ? (
        <div className="btns">
          <button className="quiet" onClick={() => setAsking(false)}>Keep it</button>
          <button className="main" disabled={busy} onClick={() => run(() => data.removeOutfit(outfit.id))}>Delete for good</button>
        </div>
      ) : (
        <div className="btns">
          {outer && <button className="quiet" onClick={() => setOuterOff(!outerOff)}>{outerOff ? 'Show' : 'Hide'} {findType(data.types, outer.kind).name.toLowerCase()}</button>}
          <button className="quiet" onClick={() => setAsking(true)}>Delete</button>
          <button className="quiet" disabled={busy} onClick={() => run(() => data.saveOutfit({ ...outfit, id: crypto.randomUUID(), name: `${outfit.name} copy`.slice(0, 120) }))}>Copy</button>
          <button className="main wide" onClick={onEdit}>Edit</button>
        </div>
      )}
    </Sheet>
  )
}
