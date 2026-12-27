import { useMemo, useState } from 'react'
import { missingFrom, type Outfit } from '../outfit'
import { costOf, isIdea, money, wish } from '../tobuy'
import { blankItem, findType, type Item } from '../wardrobe'
import { Chip, Drawn, Icon, messageOf, Picture, pictureOf } from './bits'
import { deletePiece, fitActions, pieceActions, severalPieces } from './actions'
import { Browse, BrowseSome, useBrowse } from './Browse'
import { Collections, CollectSheet, SelectBar, usePicking } from './Collections'
import { useGotIt } from './GotIt'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { Guide, GuideButton } from './Guide'
import { EditSheet } from './EditSheet'
import { usePictures } from './Pictures'
import { OutfitSheet } from './Outfits'
import { WantedSheet } from './WantedSheet'

type Open = { sheet: 'fit' | 'piece'; id: string } | { sheet: 'edit'; start: Item; isNew: boolean; photo?: File }

export type FutureTab = 'pieces' | 'collections' | 'fits'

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
  const [collecting, setCollecting] = useState<string>()
  const { gotIt, party } = useGotIt(data)
  const { picking, begin, end } = usePicking()
  const to = (t: FutureTab) => () => { end(); onTab(t) }
  const look = (id: string) => setOpen({ sheet: 'piece', id })
  const actionsFor = (i: Item) => [
    ...pieceActions(i, data, () => setOpen({ sheet: 'edit', isNew: false, start: i }), () => onNew([i.id]), () => setCollecting(i.id)).slice(0, -1),
    { name: 'I got it!', run: () => gotIt(i) },
    ...(i.to_buy ? [] : [{ name: 'Add to To buy', run: () => data.saveItem(wish(i)) }]),
    deletePiece(i, data),
  ]
  /** What the missing pieces cost, as far as they have a price. */
  const priceOf = (some: Item[]) => {
    const { total, unknown } = costOf(some)
    return { text: total ? money(total, data.settings.region) : '', unknown }
  }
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
        <div className="titled"><h1>Future pieces</h1><GuideButton area="future" /></div>
        {tab === 'pieces' && (
          <button className="main" disabled={!data.items} onClick={() => addPiece()}>Add piece</button>
        )}
      </header>
      <Guide area="future" />
      <div className="wrap">
        <Chip on={tab === 'pieces'} onClick={to('pieces')}>Pieces</Chip>
        <Chip on={tab === 'collections'} onClick={to('collections')}>Collections</Chip>
        <Chip on={tab === 'fits'} onClick={to('fits')}>Future fits</Chip>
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
            const some = missingFrom(o, items)
            const { text, unknown } = priceOf(some)
            return some.length ? [`${some.length} ${some.length === 1 ? 'piece' : 'pieces'} to get`, text && (unknown ? `from ${text}` : text)].filter(Boolean).join(', ') : 'You own everything'
          }}
        />
      ) : tab === 'collections' && pieces.length > 0 ? (
        <Collections
          holds="pieces"
          things={pieces}
          data={data}
          cover={(i) => <Picture {...pictureOf(i, findType(types, i.kind))} />}
          show={(some, out) => <BrowseSome pieces={some} types={types} actions={(i) => [out(i), ...actionsFor(i)]} onOpen={look} />}
          pick={(some, picking) => <BrowseSome pieces={some} types={types} onOpen={look} picking={picking} />}
        />
      ) : (
        <>
          <Browse browse={browse} actions={actionsFor} onOpen={look} onSelect={() => begin()} picking={picking} />
          {picking && <SelectBar holds="pieces" chosen={picking.chosen} actions={severalPieces(pieces.filter((i) => picking.chosen.includes(i.id)), data, end)} data={data} onDone={end} />}
        </>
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
                      <span className="soft small">{[i.to_buy?.price !== undefined && money(i.to_buy.price, data.settings.region), findType(types, i.kind).name, i.details.Brand, i.details.Size].filter(Boolean).join(', ')}</span>
                    </span>
                    {i.to_buy ? <span className="tag listed"><Icon name="check" />On your list</span> : <button className="quiet" aria-label={`Add ${i.name} to To buy`} disabled={busy} onClick={() => void addToList(i)}>+ To buy</button>}
                  </li>
                ))}
              </ul>
              {priceOf(missing).text && <p className="sum"><strong>{priceOf(missing).text}</strong> <span className="soft">{priceOf(missing).unknown ? `plus ${priceOf(missing).unknown} without a price` : 'for everything you miss'}</span></p>}
              {problem && <p className="problem" role="alert">{problem}</p>}
            </section>
          ) : (
            <button className="quiet" disabled={busy} onClick={() => void run(`${fit.name} is in your outfits now.`, () => data.saveOutfit({ ...fit, future: false }))}>I own it all. Move to Outfits</button>
          )}
        </OutfitSheet>
      )}
      {piece && <WantedSheet key={piece.id} item={piece} data={data} onClose={close} onEdit={() => setOpen({ sheet: 'edit', isNew: false, start: piece })} onEditFit={onEdit} onNew={onNew} onGot={gotIt} />}
      {party}
      {collecting && <CollectSheet holds="pieces" ids={[collecting]} data={data} onClose={() => setCollecting(undefined)} />}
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
