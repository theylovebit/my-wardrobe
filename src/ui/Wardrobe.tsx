import { useMemo, useState } from 'react'
import { blankItem, filterCount, type Filters, findType, type Item, PARTS, type Search, searchItems, toggleFilter, TYPE_FILTER } from '../wardrobe'
import type { WardrobeData } from './data'
import { Chip, hue, Icon, Picture, pictureOf } from './bits'
import { EditSheet } from './EditSheet'
import { FilterSheet } from './FilterSheet'
import { ItemSheet } from './ItemSheet'

type Open = { sheet: 'edit'; item?: Item; start: Item } | { sheet: 'item'; id: string } | { sheet: 'filters' } | null

const RATIOS = ['1/1', '4/5', '1/1.12', '5/6']

interface Props {
  data: WardrobeData
  onBuild: (item: Item) => void
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
}

export function Wardrobe({ data, onBuild, look, onSwitchLook, account }: Props) {
  const { items, types, outfits } = data
  const [search, setSearch] = useState<Search>({ text: '', part: 'all', filters: {} })
  const [open, setOpen] = useState<Open>(null)

  const owned = useMemo(() => (items ?? []).filter((i) => i.owned), [items])
  const shown = useMemo(() => searchItems(owned, types, search), [owned, types, search])
  const setFilters = (filters: Filters) => setSearch((s) => ({ ...s, filters }))
  const count = filterCount(search.filters)
  const close = () => setOpen(null)
  const add = () => setOpen({ sheet: 'edit', start: blankItem() })
  const current = open?.sheet === 'item' ? owned.find((i) => i.id === open.id) : undefined

  return (
    <div className="page">
      <header className="top">
        <div>
          <h1>Wardrobe</h1>
          <p className="soft small">{items ? (shown.length === owned.length ? `${owned.length} ${owned.length === 1 ? 'piece' : 'pieces'}` : `${shown.length} of ${owned.length} pieces`) : ' '}</p>
        </div>
        <div className="acts">
          <button className="icon" aria-label={`Switch to ${look === 'dark' ? 'light' : 'dark'} mode`} onClick={onSwitchLook}>
            <Icon name={look === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button className="main" disabled={!items} onClick={add}>
            Add clothes
          </button>
        </div>
      </header>

      {owned.length > 0 && (
        <>
          <div className="find">
            <input type="search" placeholder="Search your clothes" aria-label="Search your clothes" value={search.text} onChange={(e) => setSearch({ ...search, text: e.target.value })} />
            <button className={count ? 'quiet on' : 'quiet'} onClick={() => setOpen({ sheet: 'filters' })}>
              Filter{count ? ` (${count})` : ''}
            </button>
          </div>
          {count > 0 && (
            <div className="wrap">
              {Object.entries(search.filters).flatMap(([key, values]) =>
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
            <Chip on={search.part === 'all'} onClick={() => setSearch({ ...search, part: 'all' })}>All</Chip>
            {PARTS.map((p) => (
              <Chip key={p.id} on={search.part === p.id} onClick={() => setSearch({ ...search, part: p.id })}>{p.name}</Chip>
            ))}
          </div>
        </>
      )}

      <div className="grid">
        {shown.map((i) => {
          const type = findType(types, i.kind)
          return (
            <button key={i.id} className="card" onClick={() => setOpen({ sheet: 'item', id: i.id })}>
              <span className="pic" style={{ background: `var(--t${hue(i.id) % 6})`, aspectRatio: RATIOS[hue(i.id + 'r') % 4] }}>
                <Picture {...pictureOf(i, type)} />
              </span>
              <strong>{i.name}</strong>
              <span className="soft small">{[i.details.Brand ?? type.name, i.details.Size].filter(Boolean).join(', ')}</span>
            </button>
          )
        })}
      </div>

      {items && !owned.length && (
        <div className="center">
          <h2>Your wardrobe is empty</h2>
          <p className="soft">Start with the things you wear most. A photo on a plain floor or bed works well.</p>
          <button className="main" onClick={add}>Add your first piece</button>
        </div>
      )}
      {owned.length > 0 && !shown.length && <p className="center soft">Nothing matches. Try removing a filter.</p>}

      {account && (
        <footer className="soft small">
          <span>Signed in as {account.email}</span>
          <button className="quiet" onClick={account.signOut}>Sign out</button>
        </footer>
      )}

      {open?.sheet === 'edit' && (
        <EditSheet
          title={open.item ? 'Edit piece' : 'Add clothes'}
          submit={open.item ? 'Save' : 'Add to wardrobe'}
          start={open.start}
          items={items ?? []}
          types={types}
          onClose={close}
          onAddType={data.addType}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            if (!open.item) setSearch({ text: '', part: 'all', filters: {} })
            close()
          }}
        />
      )}
      {current && (
        <ItemSheet
          item={current}
          type={findType(types, current.kind)}
          onClose={close}
          onEdit={() => setOpen({ sheet: 'edit', item: current, start: current })}
          outfits={outfits.filter((o) => o.pieces.includes(current.id)).map((o) => o.name)}
          onBuild={() => onBuild(current)}
          onRemove={async () => {
            await data.removeItem(current)
            close()
          }}
        />
      )}
      {open?.sheet === 'filters' && <FilterSheet items={owned} types={types} filters={search.filters} shown={shown.length} onChange={setFilters} onClose={close} />}
    </div>
  )
}
