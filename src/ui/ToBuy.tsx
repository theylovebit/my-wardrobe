import { type FormEvent, useState } from 'react'
import type { Outfit } from '../outfit'
import type { Settings } from '../sizes'
import { completes, costLeft, history, isWanted, money, piecesLeft, readPrice, splitNote, type Wanted } from '../tobuy'
import { blankItem, findType, type Item, PARTS, partOf } from '../wardrobe'
import { Drawn, Icon, messageOf, Picture, pictureOf, Sheet } from './bits'
import { Card, tintsFor } from './Cards'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'
import { takeOff } from './actions'
import { useGotIt } from './GotIt'
import type { Action } from './Menu'
import { usePictures } from './Pictures'
import { ShareList } from './Share'
import { WantedSheet } from './WantedSheet'

type Open = { sheet: 'look'; id: string } | { sheet: 'add' | 'edit'; start: Item; photo?: File }

const TEXTS = {
  add: { title: 'Add to your list', submit: 'Add to list' },
  edit: { title: 'Edit', submit: 'Save' },
}

export function ToBuy({ data, onEdit, onNew }: { data: WardrobeData; onEdit: (o: Outfit) => void; /** Starts a future fit with these pieces. */ onNew: (pieces: string[]) => void }) {
  const { items = [], types, settings, outfits } = data
  const { region } = settings
  const [open, setOpen] = useState<Open>()
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [sharing, setSharing] = useState(false)
  const { gotIt, party } = useGotIt(data)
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

  async function got(i: Wanted) {
    setBusy(i.id)
    setProblem('')
    try {
      await gotIt(i)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy('')
  }

  function actionsFor(i: Wanted): Action[] {
    const { link } = splitNote(i.to_buy.note)
    return [
      { name: 'I got it!', run: () => got(i) },
      { name: i.favorite ? 'No longer want most' : 'Want most', run: () => data.saveItem({ ...i, favorite: !i.favorite }) },
      { name: 'Edit', run: () => setOpen({ sheet: 'edit', start: i }) },
      ...(link ? [{ name: 'Open link', run: () => void window.open(link, '_blank', 'noreferrer') }] : []),
      { name: 'Take off the list', run: () => takeOff(i, data), ask: `Take “${i.name}” off your list?`, yes: 'Take it off' },
    ]
  }

  function wish(i: Wanted) {
    const { amount, note, price } = i.to_buy
    const { text, link } = splitNote(note)
    const done = completes(i, outfits, items).length
    return (
      <Card
        key={i.id}
        name={i.name}
        liked={i.favorite}
        className="wish"
        note={[amount > 1 && `${amount} to buy`, i.details.Brand, i.details.Size].filter(Boolean).join(', ')}
        onOpen={() => setOpen({ sheet: 'look', id: i.id })}
        actions={actionsFor(i)}
        more={
          <>
            {text && <p className="soft small extra">{text}</p>}
            {(link || done > 0) && (
              <div className="wrap extra">
                {done > 0 && <span className="tag new with"><Icon name="star" />Completes {done === 1 ? 'a future fit' : `${done} future fits`}</span>}
                {link && <a className="chip" href={link} target="_blank" rel="noreferrer">Open link</a>}
              </div>
            )}
            <button className="tick" title="I got it!" aria-label={`I got it: ${i.name}`} disabled={busy === i.id} onClick={() => void got(i)}>
              <i><Icon name="check" /></i>
            </button>
          </>
        }
      >
        <span className="pic" style={{ background: tints[list.indexOf(i)] }}><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
        {price !== undefined && <span className="price">{money(price, region)}{amount > 1 && ' each'}</span>}
      </Card>
    )
  }

  const looked = open?.sheet === 'look' ? list.find((i) => i.id === open.id) : undefined

  return (
    <div className="page">
      <header className="top">
        <h1>To buy</h1>
        <div className="wrap">
          {list.length > 0 && <button className="quiet with" onClick={() => setSharing(true)}><Icon name="share" />Share</button>}
          <button className="main" disabled={!data.items} onClick={() => add()}>Add to list</button>
        </div>
      </header>
      {problem && <p className="problem" role="alert">{problem}</p>}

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
      {looked && <WantedSheet key={looked.id} item={looked} data={data} onClose={() => setOpen(undefined)} onEdit={() => setOpen({ sheet: 'edit', start: looked })} onEditFit={onEdit} onNew={onNew} onGot={gotIt} />}
      {party}
      {sharing && <ShareList list={list} data={data} onClose={() => setSharing(false)} />}
      {open && open.sheet !== 'look' && (
        <EditSheet
          key={open.start.id}
          firstPhoto={open.sheet === 'add' ? open.photo : undefined}
          {...TEXTS[open.sheet]}
          start={open.start}
          data={data}
          onClose={() => setOpen(undefined)}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            setOpen(undefined)
          }}
          onRemove={
            open.sheet === 'edit'
              ? async () => {
                  await takeOff(open.start, data)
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
