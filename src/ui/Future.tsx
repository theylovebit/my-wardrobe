import { useMemo, useState } from 'react'
import { missingFrom, type Outfit } from '../outfit'
import { isIdea, wish } from '../tobuy'
import { blankItem, findType, type Item } from '../wardrobe'
import { Chip, Drawn, Icon, messageOf, Picture, pictureOf } from './bits'
import { deletePiece, edgeActions, fitActions, pieceActions } from './actions'
import { Browse, useBrowse } from './Browse'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { usePictures } from './Pictures'
import { ItemSheet } from './ItemSheet'
import { OutfitSheet } from './Outfits'

type Open = { sheet: 'fit' | 'piece'; id: string } | { sheet: 'edit'; start: Item; isNew: boolean; photo?: File }

export type FutureTab = 'pieces' | 'fits'

interface Props {
  data: WardrobeData
  tab: FutureTab
  onTab: (tab: FutureTab) => void
  onNew: (pieces: string[]) => void
  onEdit: (o: Outfit) => void
}

/** Pieces that are not owned yet, and fits made with them. They stay out of the wardrobe. */
export function Future({ data, tab, onTab, onNew, onEdit }: Props) {
  const { types, outfits } = data
  const items = useMemo(() => data.items ?? [], [data.items])
  const [open, setOpen] = useState<Open>()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const fits = useMemo(() => outfits.filter((o) => o.future), [outfits])
  const pieces = useMemo(() => items.filter((i) => isIdea(i, fits)), [items, fits])
  const browse = useBrowse(pieces, types)
  const fit = open?.sheet === 'fit' ? fits.find((o) => o.id === open.id) : undefined
  const piece = open?.sheet === 'piece' ? pieces.find((i) => i.id === open.id) : undefined
  const missing = fit ? missingFrom(fit, items) : []
  const close = () => setOpen(undefined)
  const addPiece = (photo?: File) => setOpen({ sheet: 'edit', isNew: true, start: { ...blankItem(), owned: false }, photo })
  usePictures('Drop it here to add a future piece', ([file]) => addPiece(file), !!data.items && tab === 'pieces')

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
  // The fit stays open, so that the next missing piece can be added too.
  async function addToList(item: Item) {
    setBusy(true)
    setProblem('')
    try {
      await data.saveItem(wish(item), undefined)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  return (
    <div className="page">
      <header className="top">
        <h1>Future pieces</h1>
        {tab === 'pieces' && (
          <button className="main" disabled={!data.items} onClick={() => addPiece()}>Add piece</button>
        )}
      </header>
      <div className="wrap">
        <Chip on={tab === 'pieces'} onClick={() => onTab('pieces')}>Pieces</Chip>
        <Chip on={tab === 'fits'} onClick={() => onTab('fits')}>Future fits</Chip>
      </div>
      {message && <p className="problem note" role="status">{message}</p>}
      {problem && <p className="problem note" role="alert">{problem}</p>}

      {tab === 'fits' ? (
        <FitGrid
          posts={data.posts}
          fits={fits}
          items={items}
          types={types}
          onOpen={(id) => setOpen({ sheet: 'fit', id })}
          actions={(o) => fitActions(o, data, onEdit)}
          note={(o) => {
            const n = missingFrom(o, items).length
            return n ? `${n} ${n === 1 ? 'piece' : 'pieces'} to get` : 'You own everything'
          }}
        />
      ) : (
        <Browse
          browse={browse}
          actions={(i) => [
            ...pieceActions(i, data, () => setOpen({ sheet: 'edit', isNew: false, start: i }), () => onNew([i.id])).slice(0, -1),
            ...(i.to_buy ? [] : [{ name: 'Add to To buy', run: () => data.saveItem(wish(i)) }]),
            deletePiece(i, data),
          ]}
          onOpen={(id) => setOpen({ sheet: 'piece', id })}
        />
      )}
      {data.items && !(tab === 'fits' ? fits : pieces).length && (
        <div className="center">
          <Drawn pieces={tab === 'fits' ? ['coat', 'pants', 'sneakers'] : ['bag', 'coat', 'boots']} />
          <h2>{tab === 'fits' ? 'No future fits yet' : 'Nothing here yet'}</h2>
          <p className="soft">{tab === 'fits' ? 'See how pieces you want go together, also with ones from your wardrobe.' : 'Add pieces you’re thinking of buying. They stay out of your wardrobe, and you can use them in future fits.'}</p>
        </div>
      )}

      {fit && (
        <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={close} onEdit={onEdit}>
          {missing.length > 0 ? (
            <section className="toget">
              <h3>Still to get</h3>
              <ul>
                {missing.map((i) => (
                  <li key={i.id}>
                    <span className="pic"><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
                    <span>
                      <strong>{i.name}</strong>
                      <span className="soft small">{[findType(types, i.kind).name, i.details.Brand, i.details.Size].filter(Boolean).join(', ')}</span>
                    </span>
                    {i.to_buy ? <span className="tag listed"><Icon name="check" />On your list</span> : <button className="quiet" aria-label={`Add ${i.name} to To buy`} disabled={busy} onClick={() => void addToList(i)}>+ To buy</button>}
                  </li>
                ))}
              </ul>
              {problem && <p className="problem" role="alert">{problem}</p>}
            </section>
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
          onFavorite={() => data.saveItem({ ...piece, favorite: !piece.favorite })}
          actions={[...edgeActions(piece, data), deletePiece(piece, data, close)]}
        >
          {piece.to_buy ? (
            <p className="soft small">It is on your to-buy list.</p>
          ) : (
            <button className="quiet" disabled={busy} onClick={() => void run('Added to your to-buy list.', async () => void (await data.saveItem(wish(piece), undefined)))}>Add to To buy</button>
          )}
        </ItemSheet>
      )}
      {open?.sheet === 'edit' && (
        <EditSheet
          title={open.isNew ? 'Add a future piece' : 'Edit piece'}
          firstPhoto={open.photo}
          submit={open.isNew ? 'Add piece' : 'Save'}
          start={open.start}
          data={data}
          onClose={close}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            if (open.isNew) browse.reset()
            close()
          }}
        />
      )}
    </div>
  )
}
