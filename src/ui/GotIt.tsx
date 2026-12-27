import { type ReactNode, useState } from 'react'
import { dayKey } from '../calendar'
import { completes, gotOne } from '../tobuy'
import { findType, type Item } from '../wardrobe'
import { Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'

interface Got {
  before: Item
  /** What stays on the list, when more than one is wanted. */
  restId?: string
  /** The future fits that this was the last piece for. */
  fits: string[]
}

/** Moves a bought piece to the wardrobe in one step, and celebrates that. */
export function useGotIt(data: WardrobeData): { gotIt: (i: Item) => Promise<void>; party: ReactNode } {
  const [got, setGot] = useState<Got>()
  const [details, setDetails] = useState<Item>()

  async function gotIt(item: Item) {
    const { piece, rest } = gotOne(item, crypto.randomUUID(), dayKey(new Date()))
    const fits = completes(item, data.outfits, data.items!).map((o) => o.id)
    if (rest) await data.saveItem(rest, item.photo ? { picture: await data.openPhoto(item.photo) } : undefined)
    try {
      await data.saveItem(piece)
    } catch (e) {
      if (rest) await data.removeItem(rest).catch(() => {})
      throw e
    }
    setGot({ before: item, restId: rest?.id, fits })
  }

  const piece = data.items?.find((i) => i.id === got?.before.id)
  const party = (
    <>
      {got && piece && <Party key={piece.id} got={got} piece={piece} data={data} onClose={() => setGot(undefined)} onDetails={() => { setGot(undefined); setDetails(piece) }} />}
      {details && (
        <EditSheet
          title="Your new piece"
          submit="Save"
          start={details}
          data={data}
          onClose={() => setDetails(undefined)}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            setDetails(undefined)
          }}
        />
      )}
    </>
  )
  return { gotIt, party }
}

function Party({ got, piece, data, onClose, onDetails }: { got: Got; piece: Item; data: WardrobeData; onClose: () => void; onDetails: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [moved, setMoved] = useState(false)
  const fits = data.outfits.filter((o) => got.fits.includes(o.id))
  const waiting = fits.filter((o) => o.future)

  async function run(job: () => Promise<unknown>, after?: () => void) {
    setBusy(true)
    setProblem('')
    try {
      await job()
      after?.()
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  async function undo() {
    await data.saveItem(got.before)
    const rest = data.items!.find((i) => i.id === got.restId)
    if (rest) await data.removeItem(rest)
  }

  return (
    <Sheet title="It’s yours!" className="party" onClose={onClose}>
      <div className="big">
        <Picture {...pictureOf(piece, findType(data.types, piece.kind))} />
        <span className="confetti" aria-hidden="true">{Array.from({ length: 28 }, (_, n) => <i key={n} style={{ left: `${(n * 37) % 100}%`, background: `var(--${n % 3 ? `t${n % 6}` : 'go'})`, animationDelay: `${(n % 7) * 70}ms`, rotate: `${(n * 53) % 180}deg` }} />)}</span>
      </div>
      <p role="status"><strong>{piece.name}</strong> is in your wardrobe now.</p>
      {fits.length > 0 && (
        <p className="audience"><Icon name="star" />{moved ? `${fits.map((o) => o.name).join(', ')} ${fits.length === 1 ? 'is' : 'are'} in your outfits now.` : `You own everything for ${fits.map((o) => o.name).join(', ')}.`}</p>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns">
        {waiting.length > 0 && (
          <button className="main wide" disabled={busy} onClick={() => void run(async () => { for (const o of waiting) await data.saveOutfit({ ...o, future: false }) }, () => setMoved(true))}>
            <Icon name="shirt" />Move {waiting.length === 1 ? 'the fit' : 'the fits'} to Outfits
          </button>
        )}
        {!moved && <button className="quiet" disabled={busy} onClick={() => void run(undo, onClose)}><Icon name="left" />Undo</button>}
        <button className="quiet" disabled={busy} onClick={onDetails}><Icon name="pencil" />Add details</button>
        <button className={waiting.length ? 'quiet' : 'main'} disabled={busy} onClick={onClose}>Done</button>
      </div>
    </Sheet>
  )
}
