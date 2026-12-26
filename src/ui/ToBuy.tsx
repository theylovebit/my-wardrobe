import { type FormEvent, useState } from 'react'
import { dayKey } from '../calendar'
import type { Settings } from '../sizes'
import { costLeft, history, isIdea, isWanted, money, moveOne, piecesLeft, readPrice, splitNote, tick, type Wanted } from '../tobuy'
import { blankItem, findType, type Item, PARTS, partOf } from '../wardrobe'
import { Drawn, Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import { Card, tintsFor } from './Cards'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { usePictures } from './Pictures'

type Open = { sheet: 'add' | 'edit'; start: Item; photo?: File } | { sheet: 'move'; start: Item; rest?: Wanted }

const TEXTS = {
  add: { title: 'Add to your list', submit: 'Add to list' },
  edit: { title: 'Edit', submit: 'Save' },
  move: { title: 'Move to your wardrobe', submit: 'Add to wardrobe' },
}

export function ToBuy({ data }: { data: WardrobeData }) {
  const { items = [], types, settings, outfits } = data
  const { region } = settings
  const [open, setOpen] = useState<Open>()
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [moved, setMoved] = useState('')
  const [budgeting, setBudgeting] = useState(false)

  const list = items.filter(isWanted)
  const bought = history(items)
  const tints = tintsFor(list.map((i) => i.id))
  const add = (photo?: File) => setOpen({ sheet: 'add', start: { ...blankItem(), owned: false, to_buy: { amount: 1, got: 0, note: '' } }, photo })
  usePictures('Drop it here to put it on your list', ([file]) => add(file), !!data.items)
  // What is wanted most comes first, and everything else is grouped by where it is worn.
  const groups = [
    { name: 'Want most', rows: list.filter((i) => i.favorite) },
    ...PARTS.map((p) => ({ name: p.name, rows: list.filter((i) => !i.favorite && partOf(findType(types, i.kind)) === p.id) })),
  ].filter((g) => g.rows.length)

  async function toggle(i: Wanted) {
    setBusy(i.id)
    setProblem('')
    setMoved('')
    try {
      await data.saveItem(tick(i))
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy('')
  }

  function move(i: Wanted) {
    const { piece, rest } = moveOne(i, crypto.randomUUID(), dayKey(new Date()))
    setMoved('')
    setOpen({ sheet: 'move', start: piece, rest })
  }

  /** Something from future fits only leaves the list. */
  const takeOff = (i: Item) => (isIdea(i, outfits.filter((o) => o.future)) ? data.saveItem({ ...i, to_buy: null }) : data.removeItem(i))

  function wish(i: Wanted) {
    const { amount, got, note, price } = i.to_buy
    const { text, link } = splitNote(note)
    const all = got === amount
    const count = amount > 1 ? (got ? `${got} of ${amount} bought` : `${amount} to buy`) : all && 'Bought'
    const fits = outfits.filter((o) => o.future && o.pieces.includes(i.id)).map((o) => o.name)
    return (
      <Card
        key={i.id}
        name={i.name}
        liked={i.favorite}
        className={all ? 'wish got' : 'wish'}
        note={[count, i.details.Brand, i.details.Size].filter(Boolean).join(', ')}
        onOpen={() => setOpen({ sheet: 'edit', start: i })}
        actions={[
          { name: i.favorite ? 'No longer want most' : 'Want most', run: () => data.saveItem({ ...i, favorite: !i.favorite }) },
          { name: 'Edit', run: () => setOpen({ sheet: 'edit', start: i }) },
          ...(link ? [{ name: 'Open link', run: () => void window.open(link, '_blank', 'noreferrer') }] : []),
          ...(got ? [{ name: 'Move to wardrobe', run: () => move(i) }] : []),
          { name: 'Take off the list', run: () => takeOff(i), ask: `Take “${i.name}” off your list?`, yes: 'Take it off' },
        ]}
        more={
          <>
            {text && <p className="soft small extra">{text}</p>}
            {fits.length > 0 && <p className="small extra for"><Icon name="hanger" />For {fits.join(', ')}</p>}
            {(link || got > 0) && (
              <div className="wrap extra">
                {got > 0 && <button className="chip on" onClick={() => move(i)}>Move to wardrobe</button>}
                {link && <a className="chip" href={link} target="_blank" rel="noreferrer">Open link</a>}
              </div>
            )}
            <button className="tick" role="checkbox" aria-checked={all ? true : got ? 'mixed' : false} aria-label={`Bought ${i.name}`} disabled={busy === i.id} onClick={() => void toggle(i)}>
              <i>{all ? <Icon name="check" /> : got || null}</i>
            </button>
          </>
        }
      >
        <span className="pic" style={{ background: tints[list.indexOf(i)] }}><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
        {price !== undefined && <span className="price">{money(price, region)}{amount > 1 && ' each'}</span>}
      </Card>
    )
  }

  return (
    <div className="page">
      <header className="top">
        <h1>To buy</h1>
        <button className="main" disabled={!data.items} onClick={() => add()}>Add to list</button>
      </header>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {moved && <p className="problem" role="status">{moved} is in your wardrobe now.</p>}

      {list.length > 0 && <Budget list={list} settings={settings} onEdit={() => setBudgeting(true)} />}
      <div className="board-groups">
        {groups.map((g) => (
          <section key={g.name} aria-label={g.name}>
            <h2>{g.name}</h2>
            <div className="grid rows wishes">{g.rows.map(wish)}</div>
          </section>
        ))}
      </div>

      {data.items && !list.length && (
        <div className="center">
          <Drawn pieces={['boots', 'bag', 'jacket']} />
          <h2>Nothing to buy</h2>
          <p className="soft">Write down what your wardrobe is missing, such as two jackets or black boots.</p>
          <button className="main" onClick={() => add()}>Add the first one</button>
        </div>
      )}

      {bought.list.length > 0 && (
        <details className="bought">
          <summary>Bought before</summary>
          {bought.spent > 0 && <p className="soft">You spent {money(bought.spent, region)} on these.</p>}
          <ul>
            {bought.list.map((i) => (
              <li key={i.id}>
                <span className="pic"><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
                <span>
                  <strong>{i.name}</strong>
                  <span className="soft small">{new Date(`${i.bought.on}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </span>
                {i.bought.price !== undefined && <b>{money(i.bought.price, region)}</b>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {budgeting && <BudgetSheet settings={settings} onSave={data.saveSettings} onClose={() => setBudgeting(false)} />}
      {open && (
        <EditSheet
          key={open.start.id}
          firstPhoto={open.sheet === 'add' ? open.photo : undefined}
          {...TEXTS[open.sheet]}
          start={open.start}
          data={data}
          onClose={() => setOpen(undefined)}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            if (open.sheet === 'move') {
              if (open.rest) await data.saveItem(open.rest)
              setMoved(item.name)
            }
            setOpen(undefined)
          }}
          onRemove={
            open.sheet === 'edit'
              ? async () => {
                  await takeOff(open.start)
                  setOpen(undefined)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

/** What the list still costs, next to what the person wants to spend. */
function Budget({ list, settings: { region, budget }, onEdit }: { list: Wanted[]; settings: Settings; onEdit: () => void }) {
  const left = piecesLeft(list)
  const { total, unknown } = costLeft(list)
  const over = budget !== undefined && total > budget
  return (
    <section className="budget" aria-label="Budget">
      <div>
        <p className="soft small">{left} {left === 1 ? 'piece' : 'pieces'} to go</p>
        <p><strong>{money(total, region)}</strong>{budget !== undefined && <span className="soft"> of {money(budget, region)}</span>}</p>
        {unknown > 0 && <p className="soft small">plus {unknown} without a price</p>}
      </div>
      <button className="quiet" onClick={onEdit}>{budget === undefined ? 'Set a budget' : 'Change budget'}</button>
      {budget !== undefined && (
        <>
          <div className={over ? 'meter over' : 'meter'}><i style={{ width: `${Math.min(100, budget ? (total / budget) * 100 : 100)}%` }} /></div>
          <p className="small">{over ? `${money(total - budget, region)} over your budget. Start with what you want most.` : `${money(budget - total, region)} left in your budget.`}</p>
        </>
      )}
    </section>
  )
}

function BudgetSheet({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState(settings.budget?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function save(e: FormEvent) {
    e.preventDefault()
    const budget = readPrice(text)
    if (text.trim() && budget === undefined) return setProblem('Write the budget as a number, such as 200.')
    setBusy(true)
    try {
      await onSave({ ...settings, budget })
      onClose()
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title="Your budget" onClose={onClose}>
      <form onSubmit={save}>
        <label>
          For everything on your list
          <input autoFocus inputMode="decimal" maxLength={12} placeholder="For example, 200" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="soft small">Leave it empty to go without a budget.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button className="main" disabled={busy}>Save budget</button>
        </div>
      </form>
    </Sheet>
  )
}
