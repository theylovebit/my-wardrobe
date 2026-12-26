import { useState } from 'react'
import { missingFrom, type Outfit } from '../outfit'
import { isIdea, wish } from '../tobuy'
import { blankItem, findType, type Item } from '../wardrobe'
import { Chip, messageOf } from './bits'
import { FitGrid, PieceGrid } from './Cards'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { ItemSheet } from './ItemSheet'
import { OutfitSheet } from './Outfits'

type Open = { sheet: 'fit' | 'piece'; id: string } | { sheet: 'edit'; start: Item; isNew: boolean }

export type FutureTab = 'pieces' | 'fits'

interface Props {
  data: WardrobeData
  tab: FutureTab
  onTab: (tab: FutureTab) => void
  onNew: (pieces?: string[]) => void
  onEdit: (o: Outfit) => void
}

/** Pieces that are not owned yet, and fits made with them. They stay out of the wardrobe. */
export function Future({ data, tab, onTab, onNew, onEdit }: Props) {
  const { items = [], types, outfits } = data
  const [open, setOpen] = useState<Open>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const fits = outfits.filter((o) => o.future)
  const pieces = items.filter((i) => isIdea(i, fits))
  const fit = open?.sheet === 'fit' ? fits.find((o) => o.id === open.id) : undefined
  const piece = open?.sheet === 'piece' ? pieces.find((i) => i.id === open.id) : undefined
  const missing = fit ? missingFrom(fit, items) : []
  const unlisted = missing.filter((i) => !i.to_buy)
  const close = () => setOpen(undefined)

  async function run(done: string, job: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    setProblem('')
    try {
      await job()
      setMessage(done)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
    close()
  }
  const list = async (all: Item[]) => {
    for (const i of all) await data.saveItem(wish(i), undefined)
  }

  return (
    <div className="page">
      <header className="top">
        <h1>Future pieces</h1>
        {tab === 'fits' ? (
          <button className="main in-menu" disabled={!data.items} onClick={() => onNew()}>New future fit</button>
        ) : (
          <button className="main" disabled={!data.items} onClick={() => setOpen({ sheet: 'edit', isNew: true, start: { ...blankItem(), owned: false } })}>Add piece</button>
        )}
      </header>
      <div className="wrap">
        <Chip on={tab === 'pieces'} onClick={() => onTab('pieces')}>Pieces I don’t own{pieces.length ? ` (${pieces.length})` : ''}</Chip>
        <Chip on={tab === 'fits'} onClick={() => onTab('fits')}>Future fits{fits.length ? ` (${fits.length})` : ''}</Chip>
      </div>
      {message && <p className="problem note" role="status">{message}</p>}
      {problem && <p className="problem note" role="alert">{problem}</p>}

      {tab === 'fits' ? (
        <FitGrid
          fits={fits}
          items={items}
          types={types}
          onOpen={(id) => setOpen({ sheet: 'fit', id })}
          note={(o) => {
            const n = missingFrom(o, items).length
            return n ? `${n} ${n === 1 ? 'piece' : 'pieces'} to get` : 'You own everything'
          }}
        />
      ) : (
        <PieceGrid shown={pieces} types={types} onOpen={(id) => setOpen({ sheet: 'piece', id })} />
      )}
      {data.items && !(tab === 'fits' ? fits : pieces).length && (
        <div className="center">
          <h2>{tab === 'fits' ? 'No future fits yet' : 'Nothing here yet'}</h2>
          <p className="soft">{tab === 'fits' ? 'See how pieces you want go together, also with ones from your wardrobe.' : 'Add pieces you’re thinking of buying. They stay out of your wardrobe, and you can use them in future fits.'}</p>
        </div>
      )}

      {fit && (
        <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={close} onEdit={() => onEdit(fit)}>
          {missing.length > 0 ? (
            <>
              <p>You don’t own: {missing.map((i) => i.name).join(', ')}.</p>
              {unlisted.length > 0 ? (
                <button className="quiet" disabled={busy} onClick={() => void run('Added to your to-buy list.', () => list(unlisted))}>Add {unlisted.length === 1 ? 'it' : 'them'} to To buy</button>
              ) : (
                <p className="soft small">{missing.length === 1 ? 'It is' : 'They are'} on your to-buy list.</p>
              )}
            </>
          ) : (
            <button className="quiet" disabled={busy} onClick={() => void run(`${fit.name} is in your outfits now.`, () => data.saveOutfit({ ...fit, future: false }))}>I own it all. Move to Outfits</button>
          )}
        </OutfitSheet>
      )}
      {piece && (
        <ItemSheet
          item={piece}
          type={findType(types, piece.kind)}
          outfits={outfits.filter((o) => o.pieces.includes(piece.id)).map((o) => o.name)}
          onBuild={() => onNew([piece.id])}
          onClose={close}
          onEdit={() => setOpen({ sheet: 'edit', isNew: false, start: piece })}
          onRemove={async () => {
            await data.removeItem(piece)
            close()
          }}
        >
          {piece.to_buy ? (
            <p className="soft small">It is on your to-buy list.</p>
          ) : (
            <button className="quiet" disabled={busy} onClick={() => void run('Added to your to-buy list.', () => list([piece]))}>Add to To buy</button>
          )}
        </ItemSheet>
      )}
      {open?.sheet === 'edit' && (
        <EditSheet
          title={open.isNew ? 'Add a piece you don’t own' : 'Edit piece'}
          submit={open.isNew ? 'Add piece' : 'Save'}
          start={open.start}
          data={data}
          onClose={close}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            close()
          }}
        />
      )}
    </div>
  )
}
