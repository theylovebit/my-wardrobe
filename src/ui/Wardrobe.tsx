import { useMemo, useState } from 'react'
import { blankItem, findType, type Item } from '../wardrobe'
import { dayKey, dayName } from '../calendar'
import { timesText, wornPieces } from '../worn'
import type { WardrobeData } from './data'
import { Guide, GuideButton } from './Guide'
import { usePictures } from './Pictures'
import { Chip, Drawn, Picture, pictureOf } from './bits'
import { deletePiece, edgeActions, pieceActions, severalPieces } from './actions'
import { Browse, BrowseSome, useBrowse } from './Browse'
import { Collections, CollectSheet, SelectBar, usePicking } from './Collections'
import { EditSheet } from './EditSheet'
import { Insights } from './Insights'
import { ItemSheet } from './ItemSheet'
import { OutfitSheet } from './Outfits'
import { FitsOf, GoesWell } from './PieceExtras'
import type { Outfit } from '../outfit'

type Open = { sheet: 'edit'; item?: Item; start: Item; photo?: File } | { sheet: 'item'; id: string } | null

interface Props {
  data: WardrobeData
  onBuild: (...items: Item[]) => void
  onEdit: (o: Outfit) => void
  /** A piece to open right away. */
  first?: string
  /** How many new photos still need to be added. */
  waiting: number
  /** Opens the page for several photos, with these added to it. */
  onSeveral: (files?: File[]) => void
}

export function Wardrobe({ data, onBuild, onEdit, first, waiting, onSeveral }: Props) {
  const { items, types, outfits } = data
  const [open, setOpen] = useState<Open>(first ? { sheet: 'item', id: first } : null)

  const [tab, setTab] = useState<'pieces' | 'collections' | 'insights'>('pieces')
  /** The pieces whose collections are being chosen. */
  const [collecting, setCollecting] = useState<string>()
  /** A fit that was opened from a piece, on top of it. */
  const [fitId, setFitId] = useState<string>()
  const { picking, begin, end } = usePicking()
  const owned = useMemo(() => (items ?? []).filter((i) => i.owned), [items])
  const worn = useMemo(() => wornPieces(data.wears), [data.wears])
  const browse = useBrowse(owned, types, worn)
  const today = dayKey(new Date())
  const close = () => setOpen(null)
  const add = () => setOpen({ sheet: 'edit', start: blankItem() })
  usePictures('Drop one picture, or several at once', (files) => (files.length > 1 ? onSeveral(files) : setOpen({ sheet: 'edit', start: blankItem(), photo: files[0] })), !!items)
  const actionsFor = (i: Item) => pieceActions(i, data, () => setOpen({ sheet: 'edit', item: i, start: i }), () => onBuild(i), () => setCollecting(i.id))
  const look = (id: string) => setOpen({ sheet: 'item', id })
  const to = (t: typeof tab) => () => { end(); setTab(t) }
  const fit = outfits.find((o) => o.id === fitId)
  const current = open?.sheet === 'item' ? owned.find((i) => i.id === open.id) : undefined

  return (
    <div className="page">
      <header className="top">
        <div className="titled"><h1>Wardrobe</h1><GuideButton area="wardrobe" /></div>
        <button className="main" disabled={!items} onClick={add}>Add piece</button>
      </header>
      <Guide area="wardrobe" />

      {owned.length > 0 && (
        <div className="wrap">
          <Chip on={tab === 'pieces'} onClick={to('pieces')}>My pieces</Chip>
          <Chip on={tab === 'collections'} onClick={to('collections')}>Collections</Chip>
          <Chip on={tab === 'insights'} onClick={to('insights')}>Insights</Chip>
        </div>
      )}
      {waiting > 0 && (
        <p className="problem">
          {waiting === 1 ? 'One new photo is' : `${waiting} new photos are`} waiting. <button className="quiet" onClick={() => onSeveral()}>Continue</button>
        </p>
      )}
      {tab === 'insights' && owned.length > 0 ? (
        <Insights data={data} owned={owned} onOpen={look} />
      ) : tab === 'collections' && owned.length > 0 ? (
        <Collections
          holds="pieces"
          things={owned}
          data={data}
          cover={(i) => <Picture {...pictureOf(i, findType(types, i.kind))} />}
          show={(some, out) => <BrowseSome pieces={some} types={types} worn={worn} actions={(i) => [out(i), ...actionsFor(i)]} onOpen={look} />}
          pick={(some, picking) => <BrowseSome pieces={some} types={types} worn={worn} onOpen={look} picking={picking} />}
        />
      ) : (
        <>
          <Browse browse={browse} actions={actionsFor} onOpen={look} onSelect={() => begin()} picking={picking} />
          {picking && <SelectBar holds="pieces" chosen={picking.chosen} actions={severalPieces(owned.filter((i) => picking.chosen.includes(i.id)), data, end)} data={data} onDone={end} />}
        </>
      )}

      {items && !owned.length && (
        <div className="center">
          <Drawn pieces={['jacket', 'tee', 'sneakers']} />
          <h2>Your wardrobe is empty</h2>
          <p className="soft">Start with the things you wear most. A photo on a plain white background works well.</p>
          <button className="main" onClick={add}>Add your first piece</button>
        </div>
      )}

      {open?.sheet === 'edit' && (
        <EditSheet
          title={open.item ? 'Edit piece' : 'Add a piece'}
          submit={open.item ? 'Save' : 'Add to wardrobe'}
          start={open.start}
          data={data}
          firstPhoto={open.photo}
          onSeveral={open.item ? undefined : onSeveral}
          onClose={close}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            if (!open.item) {
              browse.reset()
              setTab('pieces')
            }
            close()
          }}
        />
      )}
      {current && (
        <ItemSheet
          item={current}
          type={findType(types, current.kind)}
          worn={worn.has(current.id) ? `${timesText(worn.get(current.id)).replace('Worn ', '')}, last ${worn.get(current.id)!.last === today ? 'today' : dayName(worn.get(current.id)!.last, today)}` : 'Not yet'}
          onClose={close}
          onEdit={() => setOpen({ sheet: 'edit', item: current, start: current })}
          onBuild={() => onBuild(current)}
          onFavorite={() => data.saveItem({ ...current, favorite: !current.favorite })}
          actions={[{ name: 'Add to a collection', run: () => setCollecting(current.id) }, ...edgeActions(current, data), deletePiece(current, data, close)]}
          below={
            <>
              <GoesWell item={current} data={data} onPair={(other) => onBuild(current, other)} />
              <FitsOf title="In these fits" fits={outfits.filter((o) => o.pieces.includes(current.id))} data={data} onFit={setFitId} />
            </>
          }
        />
      )}
      {fit && <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={() => setFitId(undefined)} onEdit={onEdit} />}
      {collecting && <CollectSheet holds="pieces" ids={[collecting]} data={data} onClose={() => setCollecting(undefined)} />}
    </div>
  )
}
