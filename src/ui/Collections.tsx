import { type FormEvent, type ReactNode, useState } from 'react'
import { checkName, type Collection, collectionsOf, LONGEST_NAME } from '../collections'
import { Drawn, Icon, messageOf, Sheet } from './bits'
import { Card } from './Cards'
import type { WardrobeData } from './data'
import { type Action, Menu } from './Menu'
import { useBack } from './useBack'

const one = { pieces: 'piece', ideas: 'idea' }
/** "1 piece" or "3 pieces". */
export const countOf = (n: number, holds: Collection['holds']) => `${n} ${n === 1 ? one[holds] : holds}`

/** Pieces or ideas that are being marked one after the other. */
export interface Picking {
  chosen: string[]
  onToggle: (id: string) => void
}
export function usePicking() {
  const [chosen, setChosen] = useState<string[]>()
  return {
    picking: chosen && { chosen, onToggle: (id: string) => setChosen((all = []) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id])) },
    begin: (first: string[] = []) => setChosen(first),
    end: () => setChosen(undefined),
  }
}

/** Stays at the bottom while things are being marked. The phone's back button ends it. */
export function PickBar({ text, onClose, children }: { text: string; onClose: () => void; children: ReactNode }) {
  useBack(onClose)
  return (
    <div className="pickbar" role="group" aria-label="What to do with these">
      <span role="status">{text}</span>
      {children}
    </div>
  )
}

/** Marks several pieces or ideas for a collection, the favorites or the bin. */
export function SelectBar({ holds, chosen, actions, data, onDone }: { holds: Collection['holds']; chosen: string[]; actions: Action[]; data: WardrobeData; onDone: () => void }) {
  const [collecting, setCollecting] = useState(false)
  return (
    <PickBar text={chosen.length ? `${countOf(chosen.length, holds)} selected` : `Tap ${holds} to select them`} onClose={onDone}>
      <button className="main" disabled={!chosen.length} onClick={() => setCollecting(true)}><Icon name="folder" />Collection</button>
      {chosen.length > 0 && <Menu actions={actions} />}
      <button className="quiet" onClick={onDone}>Done</button>
      {collecting && <CollectSheet holds={holds} ids={chosen} data={data} onClose={() => setCollecting(false)} />}
    </PickBar>
  )
}

/** Chooses the collections that some pieces or ideas are in. Each tap is saved right away. */
export function CollectSheet({ holds, ids, data, onClose }: { holds: Collection['holds']; ids: string[]; data: WardrobeData; onClose: () => void }) {
  const all = data.collections.filter((c) => c.holds === holds)
  const [naming, setNaming] = useState(!all.length)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const has = (c: Collection) => ids.every((id) => c.members.includes(id))
  async function toggle(c: Collection) {
    setBusy(true)
    setProblem('')
    try {
      await data.collect(c, ids, !has(c))
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  return (
    <Sheet title={ids.length > 1 ? `Collections for ${countOf(ids.length, holds)}` : 'Collections'} onClose={onClose}>
      {all.length > 0 && (
        <>
          <p className="soft small">Tap to add. Tap again to take out.</p>
          <div className="wrap" role="group" aria-label="Your collections">
            {all.map((c) => <button key={c.id} type="button" className="chip with" aria-pressed={has(c)} disabled={busy} onClick={() => void toggle(c)}>{has(c) && <Icon name="check" />}{c.name}</button>)}
            {!naming && <button type="button" className="chip with" onClick={() => setNaming(true)}><Icon name="plus" />New collection</button>}
          </div>
        </>
      )}
      {naming && <NameForm submit="Create and add" others={all} onSave={async (name) => { await data.saveCollection({ id: crypto.randomUUID(), name, holds, members: ids }); setNaming(false) }} />}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns"><button type="button" className={naming ? 'quiet' : 'main'} onClick={onClose}>Done</button></div>
    </Sheet>
  )
}

function NameForm({ first = '', submit, others, onSave }: { first?: string; submit: string; others: Collection[]; onSave: (name: string) => Promise<void> }) {
  const [text, setText] = useState(first)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function save(e: FormEvent) {
    e.preventDefault()
    const checked = checkName(text, others)
    if ('problem' in checked) return setProblem(checked.problem)
    setBusy(true)
    try {
      await onSave(checked.name)
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }
  return (
    <form onSubmit={save}>
      <label>
        Name of the collection
        <input autoFocus maxLength={LONGEST_NAME} placeholder="For example, rainy days" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns"><button className="main" disabled={busy}>{busy ? 'Saving…' : submit}</button></div>
    </form>
  )
}

interface Props<T extends { id: string }> {
  holds: Collection['holds']
  /** What this page shows. A collection can also hold pieces from another page. */
  things: T[]
  data: WardrobeData
  cover: (thing: T) => ReactNode
  /** Shows what is in an open collection. `out` takes one out. */
  show: (things: T[], out: (thing: T) => Action) => ReactNode
  /** Shows everything, to mark what goes in. */
  pick: (things: T[], picking: Picking) => ReactNode
}
/** The person's collections as small boards. One opens right here on the page. */
export function Collections<T extends { id: string }>({ holds, things, data, cover, show, pick }: Props<T>) {
  const [openId, setOpenId] = useState<string>()
  const [naming, setNaming] = useState<Collection>()
  const { picking, begin, end } = usePicking()
  const all = collectionsOf(data.collections, holds, things)
  const collection = data.collections.find((c) => c.id === openId)
  const inside = collection ? things.filter((t) => collection.members.includes(t.id)) : []
  const actions = (c: Collection): Action[] => [
    { name: 'Rename', run: () => setNaming(c) },
    { name: 'Delete', ask: `Delete the collection “${c.name}”? The ${holds} in it stay.`, run: async () => { await data.removeCollection(c.id); if (openId === c.id) setOpenId(undefined) } },
  ]
  const fresh = () => setNaming({ id: crypto.randomUUID(), name: '', holds, members: [] })

  return (
    <>
      {collection ? (
        <Opened
          key={collection.id}
          name={collection.name}
          onBack={() => { end(); setOpenId(undefined) }}
          action={!picking && <><button className="quiet" onClick={() => begin()}><Icon name="plus" />Add {holds}</button><Menu actions={actions(collection)} /></>}
        >
          {picking ? (
            <>
              {pick(things.filter((t) => !inside.includes(t)), picking)}
              <AddBar collection={collection} chosen={picking.chosen} data={data} onDone={end} />
            </>
          ) : inside.length ? (
            show(inside, (t) => ({ name: 'Take out of this collection', run: () => data.collect(collection, [t.id], false) }))
          ) : (
            <p className="center soft">Nothing in here yet. Press “Add {holds}” to choose some.</p>
          )}
        </Opened>
      ) : all.length ? (
        <div className={holds === 'ideas' ? 'grid rows idea-covers' : 'grid rows'}>
          {all.map(({ collection: c, things: some }) => (
            <Card key={c.id} name={c.name} actions={actions(c)} onOpen={() => setOpenId(c.id)}>
              <span className="pic mosaic">{[0, 1, 2].map((n) => <span key={n}>{some[n] && cover(some[n])}</span>)}</span>
            </Card>
          ))}
          <div className="card">
            <button className="tile" onClick={fresh}><span className="pic add"><Icon name="plus" /></span><strong>New collection</strong></button>
          </div>
        </div>
      ) : (
        <div className="center">
          <Drawn pieces={['shirt', 'coat', 'boots']} />
          <h2>No collections yet</h2>
          <p className="soft">Group {holds} that belong together, like “Summer trip” or “Rainy days”. Each can be in several collections.</p>
          <button className="main" onClick={fresh}>Make your first collection</button>
        </div>
      )}
      {naming && (
        <Sheet title={naming.name ? 'Rename collection' : 'New collection'} onClose={() => setNaming(undefined)}>
          <NameForm
            first={naming.name}
            submit="Save"
            others={data.collections.filter((c) => c.holds === holds && c.id !== naming.id)}
            onSave={async (name) => {
              await data.saveCollection({ ...naming, name })
              if (!naming.name) setOpenId(naming.id)
              setNaming(undefined)
            }}
          />
        </Sheet>
      )}
    </>
  )
}

function Opened({ name, action, onBack, children }: { name: string; action: ReactNode; onBack: () => void; children: ReactNode }) {
  useBack(onBack)
  return (
    <section aria-label={name}>
      <div className="opened-top">
        <button className="icon bare" aria-label="Back to the collections" onClick={onBack}><Icon name="back" /></button>
        <h2>{name}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function AddBar({ collection, chosen, data, onDone }: { collection: Collection; chosen: string[]; data: WardrobeData; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function add() {
    setBusy(true)
    try {
      await data.collect(collection, chosen, true)
      onDone()
    } catch (e) {
      setProblem(messageOf(e))
      setBusy(false)
    }
  }
  return (
    <PickBar text={problem || (chosen.length ? `${countOf(chosen.length, collection.holds)} selected` : `Tap what goes in`)} onClose={onDone}>
      <button className="quiet" onClick={onDone}>Cancel</button>
      <button className="main" disabled={!chosen.length || busy} onClick={() => void add()}>Add</button>
    </PickBar>
  )
}
