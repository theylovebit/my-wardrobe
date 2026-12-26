import { useState } from 'react'
import { costLeft, isIdea, isWanted, money, moveOne, piecesLeft, splitNote, tick, type Wanted } from '../tobuy'
import { blankItem, findType, type Item, PARTS, partOf } from '../wardrobe'
import { Drawn, hue, Icon, messageOf, Picture, pictureOf } from './bits'
import type { WardrobeData } from './data'
import { EditSheet } from './EditSheet'

type Open = { sheet: 'add' | 'edit'; start: Item } | { sheet: 'move'; start: Item; rest?: Wanted }

const TEXTS = {
  add: { title: 'Add to your list', submit: 'Add to list' },
  edit: { title: 'Edit', submit: 'Save' },
  move: { title: 'Move to your wardrobe', submit: 'Add to wardrobe' },
}

export function ToBuy({ data }: { data: WardrobeData }) {
  const { items = [], types } = data
  const { region } = data.settings
  const [open, setOpen] = useState<Open>()
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [moved, setMoved] = useState('')

  const list = items.filter(isWanted)
  const left = piecesLeft(list)
  const { total, unknown } = costLeft(list)
  const add = () => setOpen({ sheet: 'add', start: { ...blankItem(), owned: false, to_buy: { amount: 1, got: 0, note: '' } } })

  async function toggle(i: Wanted) {
    setBusy(i.id)
    setProblem('')
    setMoved('')
    try {
      await data.saveItem(tick(i), undefined)
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy('')
  }

  function move(i: Wanted) {
    const { piece, rest } = moveOne(i, crypto.randomUUID())
    setMoved('')
    setOpen({ sheet: 'move', start: piece, rest })
  }

  return (
    <div className="page narrow">
      <header className="top">
        <div>
          <h1>To buy</h1>
          <p className="soft small">{left > 0 ? `${left} ${left === 1 ? 'piece' : 'pieces'} to go` : ' '}</p>
          {total > 0 && <p className="total"><strong>{money(total, region)}</strong> <span className="soft small">{unknown > 0 && `plus ${unknown} without a price`}</span></p>}
        </div>
        <button className="main" disabled={!data.items} onClick={add}>Add to list</button>
      </header>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {moved && <p className="problem" role="status">{moved} is in your wardrobe now.</p>}

      {PARTS.map((p) => {
        const rows = list.filter((i) => partOf(findType(types, i.kind)) === p.id)
        if (!rows.length) return null
        return (
          <section key={p.id}>
            <h2>{p.name}</h2>
            <ul className="list">
              {rows.map((i) => {
                const { amount, got, note, price } = i.to_buy
                const { text, link } = splitNote(note)
                const all = got === amount
                const count = amount > 1 ? (got ? `${got} of ${amount} bought` : `${amount} to buy`) : all ? 'Bought' : ''
                return (
                  <li key={i.id}>
                    <button className="tick" role="checkbox" aria-checked={all ? true : got ? 'mixed' : false} aria-label={`Bought ${i.name}`} disabled={busy === i.id} onClick={() => void toggle(i)}>
                      <i>{all ? <Icon name="check" /> : got || null}</i>
                    </button>
                    <button className={all ? 'entry got' : 'entry'} onClick={() => setOpen({ sheet: 'edit', start: i })}>
                      <span className="pic" style={{ background: `var(--t${hue(i.id) % 6})` }}><Picture {...pictureOf(i, findType(types, i.kind))} /></span>
                      <span>
                        <strong>{i.name}</strong>
                        <span className="soft small">{[price !== undefined && `${money(price, region)}${amount > 1 ? ' each' : ''}`, count, i.details.Brand, i.details.Size, text].filter(Boolean).join(' · ')}</span>
                      </span>
                    </button>
                    {(link || got > 0) && (
                      <div className="wrap">
                        {link && <a className="chip" href={link} target="_blank" rel="noreferrer">Open link</a>}
                        {got > 0 && <button className="chip on" onClick={() => move(i)}>Move to wardrobe</button>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      {data.items && !list.length && (
        <div className="center">
          <Drawn pieces={['boots', 'bag', 'jacket']} />
          <h2>Nothing to buy</h2>
          <p className="soft">Write down what your wardrobe is missing, such as two jackets or black boots.</p>
          <button className="main" onClick={add}>Add the first one</button>
        </div>
      )}

      {open && (
        <EditSheet
          key={open.start.id}
          {...TEXTS[open.sheet]}
          start={open.start}
          data={data}
          onClose={() => setOpen(undefined)}
          onSave={async (item, photo) => {
            await data.saveItem(item, photo)
            if (open.sheet === 'move') {
              if (open.rest) await data.saveItem(open.rest, undefined)
              setMoved(item.name)
            }
            setOpen(undefined)
          }}
          onRemove={
            open.sheet === 'edit'
              ? async () => {
                  // Something from future fits only leaves the list.
                  if (isIdea(open.start, data.outfits)) await data.saveItem({ ...open.start, to_buy: null }, undefined)
                  else await data.removeItem(open.start)
                  setOpen(undefined)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}
