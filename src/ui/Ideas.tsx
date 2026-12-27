import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import type { Idea } from '../data/store'
import { PhotoField, usePictures } from './Pictures'
import { shrink } from '../photo'
import { splitNote } from '../tobuy'
import type { Outfit } from '../outfit'
import { Chip, Drawn, Icon, messageOf, Sheet } from './bits'
import { Board } from './Board'
import { Card } from './Cards'
import { Collections, CollectSheet, type Picking, SelectBar, usePicking } from './Collections'
import { OutfitSheet } from './Outfits'
import { FitsOf } from './PieceExtras'
import type { WardrobeData } from './data'
import { Guide, GuideButton } from './Guide'
import { type Action, Menu } from './Menu'
import { useBlobUrl } from './usePhoto'

interface Props {
  data: WardrobeData
  /** Starts a fit with the photo in view. A future fit is made from pieces that are not owned. */
  onBuild: (idea: Idea, future: boolean) => void
  onEdit: (o: Outfit) => void
}

/** Photos of whole fits that the person likes. */
export function Ideas({ data, onBuild, onEdit }: Props) {
  const [tab, setTab] = useState<'all' | 'liked' | 'collections'>('all')
  const [collecting, setCollecting] = useState<string>()
  const [fitId, setFitId] = useState<string>()
  const { picking, begin, end } = usePicking()
  const [openId, setOpenId] = useState<string>()
  const [editing, setEditing] = useState<Idea>()
  const open = data.ideas.find((i) => i.id === openId)
  const [dropped, setDropped] = useState<File>()
  const add = (file?: File) => {
    setDropped(file)
    setEditing({ id: crypto.randomUUID(), name: '', note: '', photo: '' })
  }
  usePictures('Drop it here to save it as an idea', ([file]) => add(file), !!data.items)

  const like = (i: Idea) => data.saveIdea({ ...i, favorite: !i.favorite })
  const anyLiked = data.ideas.some((i) => i.favorite)
  const view = tab === 'liked' && !anyLiked ? 'all' : tab
  const to = (t: typeof tab) => () => { end(); setTab(t) }
  const fit = data.outfits.find((o) => o.id === fitId)
  const several = (ids: string[]): Action[] => {
    const some = data.ideas.filter((i) => ids.includes(i.id))
    const liked = some.every((i) => i.favorite)
    return [
      { name: liked ? 'Remove from favorites' : 'Add to favorites', run: async () => { for (const i of some) if (!!i.favorite === liked) await like(i) } },
      { name: 'Delete', wait: 'Deleting…', ask: `Delete ${some.length === 1 ? 'this idea' : `these ${some.length} ideas`}?`, run: async () => { for (const i of some) await data.removeIdea(i); end() } },
    ]
  }
  const board = (some: Idea[], actions?: (i: Idea) => Action[], picking?: Picking) => (
    <Board>
      {some.map((i) => (
        <Card key={i.id} className="idea" name={i.name} liked={i.favorite} actions={actions?.(i)} chosen={picking && picking.chosen.includes(i.id)} onOpen={() => (picking ? picking.onToggle(i.id) : setOpenId(i.id))}>
          <span className="pic">{i.photoUrl && <img src={i.photoUrl} alt="" loading="lazy" decoding="async" />}</span>
        </Card>
      ))}
    </Board>
  )

  const ideaActions = (i: Idea): Action[] => [
    { name: 'Build it with my pieces', run: () => onBuild(i, false) },
    { name: 'Build it as a future fit', run: () => onBuild(i, true) },
    { name: 'Edit', run: () => setEditing(i) },
    { name: i.favorite ? 'Remove from favorites' : 'Add to favorites', run: () => like(i) },
    { name: 'Add to a collection', run: () => setCollecting(i.id) },
    {
      name: 'Delete',
      ask: `Delete “${i.name}”?`,
      run: async () => {
        await data.removeIdea(i)
        setOpenId(undefined)
      },
    },
  ]

  return (
    <div className="page">
      <header className="top">
        <div className="titled"><h1>Ideas</h1><GuideButton area="ideas" /></div>
        {data.ideas.length > 0 && <button className="main" onClick={() => add()}>Add idea</button>}
      </header>
      <Guide area="ideas" />
      {data.ideas.length > 0 && (
        <>
          <div className="wrap">
            <Chip on={view === 'all'} onClick={to('all')}>All ideas</Chip>
            {anyLiked && <Chip on={view === 'liked'} onClick={to('liked')}>Favorites</Chip>}
            <Chip on={view === 'collections'} onClick={to('collections')}>Collections</Chip>
          </div>
          {view === 'collections' ? (
            <Collections
              holds="ideas"
              things={data.ideas}
              data={data}
              cover={(i) => i.photoUrl && <img src={i.photoUrl} alt="" loading="lazy" decoding="async" />}
              show={(some, out) => board(some, (i) => [out(i), ...ideaActions(i)])}
              pick={(some, picking) => board(some, undefined, picking)}
            />
          ) : (
            <>
              {data.ideas.length > 1 && !picking && <div className="sorting end"><button className="choice" onClick={() => begin()}>Select several</button></div>}
              {board(view === 'liked' ? data.ideas.filter((i) => i.favorite) : data.ideas, ideaActions, picking)}
              {picking && <SelectBar holds="ideas" chosen={picking.chosen} actions={several(picking.chosen)} data={data} onDone={end} />}
            </>
          )}
        </>
      )}
      {data.items && !data.ideas.length && (
        <div className="center">
          <Drawn pieces={['coat', 'pullover', 'scarf']} />
          <h2>No ideas yet</h2>
          <p className="soft">Save a photo of a fit you like, from a screenshot or your camera. Then build your own version of it.</p>
          <button className="main" onClick={() => add()}>Add your first idea</button>
        </div>
      )}
      {open && !editing && (
        <IdeaSheet key={open.id} idea={open} onClose={() => setOpenId(undefined)} onEdit={() => setEditing(open)} onBuild={(future) => onBuild(open, future)} onFavorite={() => like(open)} actions={ideaActions(open).slice(-2)}>
          <FitsOf title="Made from this idea" fits={data.outfits.filter((o) => o.madeFrom === open.id)} data={data} onFit={setFitId} />
        </IdeaSheet>
      )}
      {fit && <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={() => setFitId(undefined)} onEdit={onEdit} />}
      {collecting && <CollectSheet holds="ideas" ids={[collecting]} data={data} onClose={() => setCollecting(undefined)} />}
      {editing && (
        <EditIdea
          firstPhoto={editing.photo ? undefined : dropped}
          start={editing}
          onClose={() => setEditing(undefined)}
          onSave={async (idea, photo) => {
            await data.saveIdea(idea, photo)
            setEditing(undefined)
          }}
        />
      )}
    </div>
  )
}

function IdeaSheet({ idea, onClose, onEdit, onBuild, onFavorite, actions, children }: { idea: Idea; onFavorite: () => Promise<void>; children: ReactNode; onClose: () => void; onEdit: () => void; onBuild: (future: boolean) => void; actions: Action[] }) {
  const { text, link } = splitNote(idea.note)
  const [problem, setProblem] = useState('')

  return (
    <Sheet title={idea.name} action={<><button className="icon heart" aria-label="Favorite" aria-pressed={!!idea.favorite} onClick={() => onFavorite().catch((e) => setProblem(messageOf(e)))}><Icon name="heart" /></button><Menu actions={actions} /></>} onClose={onClose}>
      {idea.photoUrl && <img className="look" src={idea.photoUrl} alt={idea.name} />}
      {text && <p className="about">{text}</p>}
      {link && <a className="chip" href={link} target="_blank" rel="noreferrer">Open link</a>}
      <div className="btns">
        <button className="main wide" onClick={() => onBuild(false)}>Build it with my pieces</button>
        <button className="quiet wide" onClick={() => onBuild(true)}>Build it as a future fit</button>
        <button className="quiet wide" onClick={onEdit}>Edit</button>
      </div>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {children}
    </Sheet>
  )
}

function EditIdea({ start, firstPhoto, onClose, onSave }: { start: Idea; firstPhoto?: File; onClose: () => void; onSave: (idea: Idea, photo?: Blob) => Promise<void> }) {
  const [name, setName] = useState(start.name)
  const [note, setNote] = useState(start.note)
  const [photo, setPhoto] = useState<Blob>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const url = useBlobUrl(photo) ?? start.photoUrl

  async function pick(file: File) {
    setProblem('')
    try {
      setPhoto(await shrink(file))
    } catch {
      setProblem('That picture could not be opened. Try a JPG or PNG.')
    }
  }

  useEffect(() => {
    if (firstPhoto) void pick(firstPhoto)
  }, [firstPhoto])

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      await onSave({ ...start, name: name.trim() || 'Fit idea', note: note.trim() }, photo)
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={start.photo ? 'Edit idea' : 'Add an idea'} changed={!!photo} onClose={onClose}>
      <form onSubmit={save}>
        {url && <img className="look" src={url} alt="" />}
        <PhotoField text={url ? 'Choose another photo' : 'Take or upload a photo'} dropText="Drop the photo of the fit here" onPick={(file) => void pick(file)} />
        <label>
          Name
          <input maxLength={120} placeholder="For example, rainy day in grey" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Note or link
          <textarea rows={3} maxLength={500} placeholder="What you like about it, or where it’s from" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <p className="soft small">Only you can see your ideas.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button className="main" disabled={busy || !url}>{busy ? 'Saving…' : 'Save idea'}</button>
        </div>
      </form>
    </Sheet>
  )
}
