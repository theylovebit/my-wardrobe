import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Store } from '../data/store'
import { BUILT_IN_TYPES, type ClothingType, filterCount, type Filters, findType, type Item, PARTS, type Search, searchItems, toggleFilter, TYPE_FILTER } from '../wardrobe'
import { Chip, Icon, messageOf, Picture, pictureOf } from './bits'
import { EditSheet } from './EditSheet'
import { FilterSheet } from './FilterSheet'
import { ItemSheet } from './ItemSheet'

type Open = { sheet: 'edit'; item?: Item } | { sheet: 'item'; id: string } | { sheet: 'filters' } | null

const RATIOS = ['1/1', '4/5', '1/1.12', '5/6']
/** A steady number for a piece, so its tile keeps the same color and height. */
const hue = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0)

function useLook() {
  const [look, setLook] = useState(() => localStorage.getItem('look') ?? 'dark')
  useEffect(() => {
    document.documentElement.dataset.look = look
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', look === 'dark' ? '#181417' : '#fffafa')
    localStorage.setItem('look', look)
  }, [look])
  return [look, () => setLook(look === 'dark' ? 'light' : 'dark')] as const
}

export function Wardrobe({ store, email, onSignOut }: { store: Store; email?: string; onSignOut?: () => void }) {
  const [items, setItems] = useState<Item[]>()
  const [custom, setCustom] = useState<ClothingType[]>([])
  const [problem, setProblem] = useState('')
  const [search, setSearch] = useState<Search>({ text: '', part: 'all', filters: {} })
  const [open, setOpen] = useState<Open>(null)
  const [look, switchLook] = useLook()

  const load = useCallback(async () => {
    try {
      const all = await store.load()
      setItems(all.items)
      setCustom(all.types)
      setProblem('')
    } catch (e) {
      setProblem(messageOf(e))
    }
  }, [store])
  useEffect(() => void load(), [load])

  // Photo links last a day, and another device may have changed things.
  useEffect(() => {
    let hidden = 0
    const check = () => {
      if (document.hidden) hidden = Date.now()
      else if (hidden && Date.now() - hidden > 10 * 60_000) void load()
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [load])

  const types = useMemo(() => [...BUILT_IN_TYPES, ...custom], [custom])
  const owned = useMemo(() => (items ?? []).filter((i) => i.owned), [items])
  const shown = useMemo(() => searchItems(owned, types, search), [owned, types, search])
  const setFilters = (filters: Filters) => setSearch((s) => ({ ...s, filters }))
  const count = filterCount(search.filters)
  const close = () => setOpen(null)
  const current = open?.sheet === 'item' ? owned.find((i) => i.id === open.id) : undefined

  return (
    <main className="page">
      <header className="top">
        <div>
          <h1>Wardrobe</h1>
          <p className="soft small">{items ? (shown.length === owned.length ? `${owned.length} ${owned.length === 1 ? 'piece' : 'pieces'}` : `${shown.length} of ${owned.length} pieces`) : ' '}</p>
        </div>
        <div className="acts">
          {onSignOut && (
            <button className="icon" aria-label={`Sign out ${email ?? ''}`} title={`Sign out ${email ?? ''}`} onClick={onSignOut}>
              <Icon name="out" />
            </button>
          )}
          <button className="icon" aria-label={`Switch to ${look === 'dark' ? 'light' : 'dark'} mode`} onClick={switchLook}>
            <Icon name={look === 'dark' ? 'sun' : 'moon'} />
          </button>
          <button className="main" disabled={!items} onClick={() => setOpen({ sheet: 'edit' })}>
            Add clothes
          </button>
        </div>
      </header>

      {problem && (
        <p className="problem" role="alert">
          Your wardrobe could not be loaded. {problem} <button className="quiet" onClick={() => void load()}>Try again</button>
        </p>
      )}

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
          <button className="main" onClick={() => setOpen({ sheet: 'edit' })}>Add your first piece</button>
        </div>
      )}
      {owned.length > 0 && !shown.length && <p className="center soft">Nothing matches. Try removing a filter.</p>}

      {open?.sheet === 'edit' && (
        <EditSheet
          item={open.item}
          items={items ?? []}
          types={types}
          onClose={close}
          onAddType={async (name, slot) => {
            const t = await store.addType(name, slot)
            setCustom((all) => [...all, t])
            return t
          }}
          onSave={async (item, photo) => {
            const saved = await store.saveItem(item, photo)
            setItems((all = []) => (all.some((i) => i.id === saved.id) ? all.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...all]))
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
          onEdit={() => setOpen({ sheet: 'edit', item: current })}
          onRemove={async () => {
            await store.removeItem(current)
            setItems((all) => all?.filter((i) => i.id !== current.id))
            close()
          }}
        />
      )}
      {open?.sheet === 'filters' && <FilterSheet items={owned} types={types} filters={search.filters} shown={shown.length} onChange={setFilters} onClose={close} />}
    </main>
  )
}
