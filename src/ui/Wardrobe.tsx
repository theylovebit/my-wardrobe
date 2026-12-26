import { useMemo, useState } from 'react'
import { blankItem, filterCount, type Filters, findType, type Item, PARTS, partOf, type Search, searchItems, toggleFilter, TYPE_FILTER } from '../wardrobe'
import { dayKey, dayName } from '../calendar'
import { type Sort, sorted } from '../sort'
import { timesText, wornPieces } from '../worn'
import type { WardrobeData } from './data'
import { usePictures } from './Pictures'
import { SortSelect } from './SortSelect'
import { Chip, Drawn, Icon } from './bits'
import { deletePiece, edgeActions, pieceActions } from './actions'
import { PieceGrid } from './Cards'
import { EditSheet } from './EditSheet'
import { FilterSheet } from './FilterSheet'
import { ItemSheet } from './ItemSheet'

type Open = { sheet: 'edit'; item?: Item; start: Item; photo?: File } | { sheet: 'item'; id: string } | { sheet: 'filters' } | null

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
  const [search, setSearch] = useState<Search>({ text: '', part: 'all', filters: {} })
  const [open, setOpen] = useState<Open>(first ? { sheet: 'item', id: first } : null)

  const owned = useMemo(() => (items ?? []).filter((i) => i.owned), [items])
  const worn = useMemo(() => wornPieces(data.wears), [data.wears])
  const [sort, setSort] = useState<Sort>('new')
  const [liked, setLiked] = useState(false)
  const anyLiked = owned.some((i) => i.favorite)
  const shown = useMemo(() => sorted(searchItems(owned, types, search).filter((i) => !liked || !anyLiked || i.favorite), sort, worn), [owned, types, search, liked, anyLiked, sort, worn])
  const today = dayKey(new Date())
  const setFilters = (filters: Filters) => setSearch((s) => ({ ...s, filters }))
  const count = filterCount(search.filters)
  const close = () => setOpen(null)
  const { [TYPE_FILTER]: chosenTypes = [], ...otherFilters } = search.filters
  /** What there is in the chosen area, such as bags and rings among the accessories. */
  const inPart = search.part === 'all' ? [] : types.filter((t) => partOf(t) === search.part && owned.some((i) => i.kind === t.id))
  const marks = inPart.length > 1 ? otherFilters : search.filters
  // A type belongs to one area, so it means nothing in another.
  const toPart = (part: Search['part']) => setSearch({ ...search, part, filters: otherFilters })
  const add = () => setOpen({ sheet: 'edit', start: blankItem() })
  usePictures('Drop one picture, or several at once', (files) => (files.length > 1 ? onSeveral(files) : setOpen({ sheet: 'edit', start: blankItem(), photo: files[0] })), !!items)
  const current = open?.sheet === 'item' ? owned.find((i) => i.id === open.id) : undefined

  return (
    <div className="page">
      <header className="top">
        <h1>Wardrobe</h1>
        <button className="main" disabled={!items} onClick={add}>Add piece</button>
      </header>

      {waiting > 0 && (
        <p className="problem">
          {waiting === 1 ? 'One new photo is' : `${waiting} new photos are`} waiting. <button className="quiet" onClick={() => onSeveral()}>Continue</button>
        </p>
      )}
      {owned.length > 0 && (
        <>
          <div className="find">
            <input type="search" placeholder="Search your pieces" aria-label="Search your pieces" value={search.text} onChange={(e) => setSearch({ ...search, text: e.target.value })} />
            <button className={count ? 'quiet on' : 'quiet'} onClick={() => setOpen({ sheet: 'filters' })}>
              <Icon name="filter" />Filter{count ? ` (${count})` : ''}
            </button>
          </div>
          {filterCount(marks) > 0 && (
            <div className="wrap">
              {Object.entries(marks).flatMap(([key, values]) =>
                values.map((v) => {
                  const name = key === TYPE_FILTER ? findType(types, v).name : v
                  return (
                    <button key={key + v} className="chip on" aria-label={`Remove filter ${name}`} onClick={() => setFilters(toggleFilter(search.filters, key, v))}>
                      {name} ×
                    </button>
                  )
                }),
              )}
              <button onClick={() => setFilters({})}>Clear</button>
            </div>
          )}
          <div className="row">
            <Chip on={search.part === 'all' && !(liked && anyLiked)} onClick={() => { toPart('all'); setLiked(false) }}>All</Chip>
            {anyLiked && <Chip on={liked} onClick={() => setLiked(!liked)}>Favorites</Chip>}
            {PARTS.map((p) => (
              <Chip key={p.id} on={search.part === p.id} onClick={() => toPart(p.id)}>{p.name}</Chip>
            ))}
          </div>
          {inPart.length > 1 && (
            <div className="row kinds" role="group" aria-label="Types">
              {inPart.map((t) => <Chip key={t.id} on={chosenTypes.includes(t.id)} onClick={() => setFilters(toggleFilter(search.filters, TYPE_FILTER, t.id))}>{t.name}</Chip>)}
            </div>
          )}
        </>
      )}

      {owned.length > 1 && <SortSelect value={sort} onChange={setSort} />}
      <PieceGrid shown={shown} types={types} inOrder={sort !== 'new'} note={sort === 'most' || sort === 'least' ? (i) => timesText(worn.get(i.id)) : undefined} actions={(i) => pieceActions(i, data, () => setOpen({ sheet: 'edit', item: i, start: i }), () => onBuild(i))} onOpen={(id) => setOpen({ sheet: 'item', id })} />

      {items && !owned.length && (
        <div className="center">
          <Drawn pieces={['jacket', 'tee', 'sneakers']} />
          <h2>Your wardrobe is empty</h2>
          <p className="soft">Start with the things you wear most. A photo on a plain white background works well.</p>
          <button className="main" onClick={add}>Add your first piece</button>
        </div>
      )}
      {owned.length > 0 && !shown.length && <p className="center soft">{search.text ? `Nothing matches “${search.text}”.` : 'Nothing here yet.'}{count > 0 && ' Try removing a filter.'}</p>}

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
              setSearch({ text: '', part: 'all', filters: {} })
              setLiked(false)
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
      {open?.sheet === 'filters' && <FilterSheet items={owned} types={types} filters={search.filters} shown={shown.length} onChange={setFilters} onClose={close} />}
    </div>
  )
}
