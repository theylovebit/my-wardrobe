import { type ReactNode, useMemo, useState } from 'react'
import { type Sort, sorted, SORTS } from '../sort'
import { filterCount, type Filters, findType, type ClothingType, type Item, PARTS, partOf, type Search, searchItems, toggleFilter, TYPE_FILTER } from '../wardrobe'
import { timesText, type Worn } from '../worn'
import type { Action } from './Menu'
import { Chip, Icon } from './bits'
import { PieceGrid } from './Cards'
import type { Picking } from './Collections'
import { FilterSheet } from './FilterSheet'
import { SortSelect } from './SortSelect'

const EVERYTHING: Search = { text: '', part: 'all', filters: {} }
const NEVER_WORN = new Map<string, Worn>()

/** What is searched for, and what that finds. Without `worn`, the pieces can't be sorted by it. */
export function useBrowse(pieces: Item[], types: ClothingType[], worn?: Map<string, Worn>) {
  const [search, setSearch] = useState(EVERYTHING)
  const [sort, setSort] = useState<Sort>('new')
  const [liked, setLiked] = useState(false)
  const anyLiked = pieces.some((i) => i.favorite)
  const shown = useMemo(() => sorted(searchItems(pieces, types, search).filter((i) => !liked || !anyLiked || i.favorite), sort, worn ?? NEVER_WORN), [pieces, types, search, liked, anyLiked, sort, worn])
  /** Shows everything again, so that a new piece is in sight. */
  const reset = () => {
    setSearch(EVERYTHING)
    setLiked(false)
  }
  return { pieces, types, worn, search, setSearch, sort, setSort, liked: liked && anyLiked, setLiked, anyLiked, shown, reset }
}

interface Props {
  browse: ReturnType<typeof useBrowse>
  actions?: (i: Item) => Action[]
  onOpen: (id: string) => void
  /** Starts choosing several. */
  onSelect?: () => void
  picking?: Picking
}
/** Pieces with everything to find one: search, filters, areas, types and sorting. */
export function Browse({ browse, actions, onOpen, onSelect, picking }: Props): ReactNode {
  const { pieces, types, worn, search, setSearch, sort, setSort, liked, setLiked, anyLiked, shown } = browse
  const [filtering, setFiltering] = useState(false)
  const setFilters = (filters: Filters) => setSearch((s) => ({ ...s, filters }))
  const count = filterCount(search.filters)
  const { [TYPE_FILTER]: chosenTypes = [], ...otherFilters } = search.filters
  /** What there is in the chosen area, such as bags and rings among the accessories. */
  const inPart = search.part === 'all' ? [] : types.filter((t) => partOf(t) === search.part && pieces.some((i) => i.kind === t.id))
  const marks = inPart.length > 1 ? otherFilters : search.filters
  // A type belongs to one area, so it means nothing in another.
  const toPart = (part: Search['part']) => setSearch({ ...search, part, filters: otherFilters })
  if (!pieces.length) return null

  return (
    <>
      <div className="find">
        <input type="search" placeholder="Search your pieces" aria-label="Search your pieces" value={search.text} onChange={(e) => setSearch({ ...search, text: e.target.value })} />
        <button className={count ? 'quiet on' : 'quiet'} onClick={() => setFiltering(true)}>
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
        <Chip on={search.part === 'all' && !liked} onClick={() => { toPart('all'); setLiked(false) }}>All</Chip>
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
      {pieces.length > 1 && (
        <div className="sorting">
          <SortSelect value={sort} options={worn ? SORTS : SORTS.filter((s) => s.id === 'new' || s.id === 'name')} onChange={setSort} />
          {onSelect && !picking && <button className="choice" onClick={onSelect}>Select several</button>}
        </div>
      )}
      <PieceGrid shown={shown} types={types} inOrder={sort !== 'new'} note={worn && (sort === 'most' || sort === 'least') ? (i) => timesText(worn.get(i.id)) : undefined} actions={actions} onOpen={onOpen} picking={picking} />
      {!shown.length && <p className="center soft">{search.text ? `Nothing matches “${search.text}”.` : 'Nothing here yet.'}{count > 0 && ' Try removing a filter.'}</p>}
      {filtering && <FilterSheet items={pieces} types={types} filters={search.filters} shown={shown.length} onChange={setFilters} onClose={() => setFiltering(false)} />}
    </>
  )
}

/** A smaller part of the pieces, with a search of its own. */
export function BrowseSome({ pieces, types, worn, ...rest }: Omit<Props, 'browse'> & { pieces: Item[]; types: ClothingType[]; worn?: Map<string, Worn> }) {
  return <Browse browse={useBrowse(pieces, types, worn)} {...rest} />
}
