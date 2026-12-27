import { type ReactNode, useState } from 'react'
import type { Outfit } from '../outfit'
import { isIdea, isWanted, money, splitNote, wish } from '../tobuy'
import { findType, type Item } from '../wardrobe'
import { deletePiece, edgeActions, takeOff } from './actions'
import { Icon, messageOf } from './bits'
import { CollectSheet } from './Collections'
import type { WardrobeData } from './data'
import { ItemSheet } from './ItemSheet'
import { OutfitSheet } from './Outfits'
import { AlreadyHave, FitsOf, GoesWell } from './PieceExtras'

interface Props {
  item: Item
  data: WardrobeData
  onClose: () => void
  /** Opens the form for this piece. */
  onEdit: () => void
  onEditFit: (o: Outfit) => void
  /** Starts a future fit with these pieces. */
  onNew: (pieces: string[]) => void
  onGot: (i: Item) => Promise<void>
}
/** Everything about a piece that isn't owned yet. To buy and Future pieces both open this. */
export function WantedSheet({ item, data, onClose, onEdit, onEditFit, onNew, onGot }: Props) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [collecting, setCollecting] = useState(false)
  /** A future fit that was opened from here, on top of this. */
  const [fitId, setFitId] = useState<string>()
  const fit = data.outfits.find((o) => o.id === fitId)
  const listed = isWanted(item) ? item.to_buy : undefined
  const { text, link } = splitNote(listed?.note ?? '')
  const idea = isIdea(item, data.outfits.filter((o) => o.future))
  const facts: [string, ReactNode][] = [
    ...(listed?.price !== undefined ? [['Price', `${money(listed.price, data.settings.region)}${listed.amount > 1 ? ' each' : ''}`] as [string, string]] : []),
    ...(listed && listed.amount > 1 ? [['To buy', String(listed.amount)] as [string, string]] : []),
    ...(text ? [['Note', text] as [string, string]] : []),
  ]

  async function run(job: () => Promise<unknown>) {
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
      <ItemSheet
        item={item}
        type={findType(data.types, item.kind)}
        facts={facts}
        actions={[
          // What is only a line on the list has no place among the future pieces.
          ...(idea ? [{ name: 'Add to a collection', run: () => setCollecting(true) }] : []),
          ...edgeActions(item, data),
          ...(listed ? [{ name: 'Take off the list', run: () => takeOff(item, data), ask: `Take “${item.name}” off your list?`, yes: 'Take it off' }] : []),
          ...(idea ? [deletePiece(item, data, onClose)] : []),
        ]}
        onClose={onClose}
        onEdit={onEdit}
        onFavorite={() => data.saveItem({ ...item, favorite: !item.favorite })}
        favorite={listed ? 'Want most' : 'Favorite'}
        onBuild={() => onNew([item.id])}
        build="Build a future fit"
        below={
          <>
            <FitsOf title="For these future fits" fits={data.outfits.filter((o) => o.future && o.pieces.includes(item.id))} data={data} onFit={setFitId} />
            <AlreadyHave item={item} data={data} />
            <GoesWell item={item} data={data} onPair={(other) => onNew([item.id, other.id])} />
          </>
        }
      >
        {listed ? <p className="with soft small"><Icon name="check" />On your to-buy list</p> : <button className="quiet" disabled={busy} onClick={() => void run(() => data.saveItem(wish(item)))}><Icon name="bag" />Add to To buy</button>}
        <div className="btns">
          <button className="quiet" disabled={busy} onClick={() => void run(() => onGot(item))}><Icon name="check" />I got it!</button>
          {link && <a className="quiet" href={link} target="_blank" rel="noreferrer"><Icon name="bag" />Open link</a>}
        </div>
        {problem && <p className="problem" role="alert">{problem}</p>}
      </ItemSheet>
      {fit && <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={() => setFitId(undefined)} onEdit={onEditFit} />}
      {collecting && <CollectSheet holds="pieces" ids={[item.id]} data={data} onClose={() => setCollecting(false)} />}
    </>
  )
}
