import { useMemo, useState } from 'react'
import { blankItem, findType, type Item } from '../wardrobe'
import { dayKey, dayName } from '../calendar'
import { timesText, wornPieces } from '../worn'
import type { WardrobeData } from './data'
import { usePictures } from './Pictures'
import { Chip, Drawn } from './bits'
import { deletePiece, edgeActions, pieceActions } from './actions'
import { Browse, useBrowse } from './Browse'
import { EditSheet } from './EditSheet'
import { Insights } from './Insights'
import { ItemSheet } from './ItemSheet'

type Open = { sheet: 'edit'; item?: Item; start: Item; photo?: File } | { sheet: 'item'; id: string } | null

interface Props {
  data: WardrobeData
  onBuild: (item: Item) => void
  /** A piece to open right away. */
  first?: string
  /** How many new photos still need to be added. */
  waiting: number
  /** Opens the page for several photos, with these added to it. */
  onSeveral: (files?: File[]) => void
}

export function Wardrobe({ data, onBuild, first, waiting, onSeveral }: Props) {
  const { items, types, outfits } = data
  const [open, setOpen] = useState<Open>(first ? { sheet: 'item', id: first } : null)

  const [tab, setTab] = useState<'pieces' | 'insights'>('pieces')
  const owned = useMemo(() => (items ?? []).filter((i) => i.owned), [items])
  const worn = useMemo(() => wornPieces(data.wears), [data.wears])
  const browse = useBrowse(owned, types, worn)
  const today = dayKey(new Date())
  const close = () => setOpen(null)
  const add = () => setOpen({ sheet: 'edit', start: blankItem() })
  usePictures('Drop one picture, or several at once', (files) => (files.length > 1 ? onSeveral(files) : setOpen({ sheet: 'edit', start: blankItem(), photo: files[0] })), !!items)
  const current = open?.sheet === 'item' ? owned.find((i) => i.id === open.id) : undefined

  return (
    <div className="page">
      <header className="top">
        <h1>Wardrobe</h1>
        <button className="main" disabled={!items} onClick={add}>Add piece</button>
      </header>

      {owned.length > 0 && (
        <div className="wrap">
          <Chip on={tab === 'pieces'} onClick={() => setTab('pieces')}>My pieces</Chip>
          <Chip on={tab === 'insights'} onClick={() => setTab('insights')}>Insights</Chip>
        </div>
      )}
      {waiting > 0 && (
        <p className="problem">
          {waiting === 1 ? 'One new photo is' : `${waiting} new photos are`} waiting. <button className="quiet" onClick={() => onSeveral()}>Continue</button>
        </p>
      )}
      {tab === 'insights' && owned.length > 0 ? (
        <Insights data={data} owned={owned} onOpen={(id) => setOpen({ sheet: 'item', id })} />
      ) : <Browse browse={browse} actions={(i) => pieceActions(i, data, () => setOpen({ sheet: 'edit', item: i, start: i }), () => onBuild(i))} onOpen={(id) => setOpen({ sheet: 'item', id })} />}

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
          outfits={outfits.filter((o) => o.pieces.includes(current.id)).map((o) => o.name)}
          onBuild={() => onBuild(current)}
          onFavorite={() => data.saveItem({ ...current, favorite: !current.favorite })}
          actions={[...edgeActions(current, data), deletePiece(current, data, close)]}
        />
      )}
    </div>
  )
}
