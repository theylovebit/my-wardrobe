import { type FormEvent, useEffect, useState } from 'react'
import type { PhotoChange, Profile as Person } from '../data/store'
import type { Outfit } from '../outfit'
import { squarePhoto } from '../photo'
import { MEASURES, USUAL } from '../sizes'
import { Chip, Icon, messageOf, Sheet } from './bits'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { Measurements } from './Measurements'
import { OutfitSheet } from './Outfits'
import { SettingsSheet } from './SettingsSheet'
import { SizeGuide } from './SizeGuide'

interface Props {
  data: WardrobeData
  onEditFit: (o: Outfit) => void
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
}

export function Avatar({ url }: { url?: string }) {
  return <span className="avatar">{url ? <img src={url} alt="" /> : <Icon name="person" />}</span>
}

export function Profile({ data, onEditFit, look, onSwitchLook, account }: Props) {
  const { profile, settings, types } = data
  const items = data.items ?? []
  const [open, setOpen] = useState<'edit' | 'settings' | 'body' | 'guide'>()
  const [fitId, setFitId] = useState<string>()
  const [tab, setTab] = useState<'fits' | 'favorites' | 'body'>('fits')
  const mine = data.outfits.filter((o) => !o.future)
  const favorites = data.outfits.filter((o) => o.favorite)
  const shown = tab === 'fits' ? mine : favorites
  const fit = data.outfits.find((o) => o.id === fitId)
  const body = settings.body ?? {}
  const stats = [...USUAL.map((u) => ({ ...u, value: body[u.id] })), ...MEASURES.map((m) => ({ ...m, value: body[m.id] && `${body[m.id]} cm` }))].filter((s) => s.value)
  const close = () => setOpen(undefined)

  return (
    <div className="page">
      <header className="person">
        <Avatar url={profile.photoUrl} />
        <div>
          <h1>{profile.name || 'Your profile'}</h1>
          <p className="soft small">{items.filter((i) => i.owned).length} pieces, {mine.length} {mine.length === 1 ? 'fit' : 'fits'}</p>
        </div>
        <button className="icon" aria-label="Settings" onClick={() => setOpen('settings')}><Icon name="gear" /></button>
        <p className={profile.about ? 'about' : 'about soft'}>{profile.about || 'Add a picture and a few words about your style.'}</p>
      </header>
      <div className="btns tools">
        <button className="quiet" disabled={!data.items} onClick={() => setOpen('edit')}>Edit profile</button>
      </div>
      <div className="wrap">
        <Chip on={tab === 'fits'} onClick={() => setTab('fits')}>My fits</Chip>
        <Chip on={tab === 'favorites'} onClick={() => setTab('favorites')}>Favorites{favorites.length ? ` (${favorites.length})` : ''}</Chip>
        <Chip on={tab === 'body'} onClick={() => setTab('body')}>Measurements</Chip>
      </div>
      {tab === 'body' ? (
        <section className="body">
          <p className="soft">{stats.length ? 'Only you can see these.' : 'Save your sizes and measurements here, so you have them with you in a shop. Only you can see them.'}</p>
          {stats.length > 0 && <dl>{stats.map((s) => <div key={s.id}><dt>{s.name}</dt><dd>{s.value}</dd></div>)}</dl>}
          <div className="btns tools">
            <button className="main" disabled={!data.items} onClick={() => setOpen('body')}>Edit measurements</button>
            <button className="quiet" onClick={() => setOpen('guide')}>Size guide</button>
          </div>
        </section>
      ) : (
        <FitGrid fits={shown} items={items} types={types} note={(o) => (o.future ? 'Future fit' : '')} onOpen={setFitId} />
      )}
      {tab !== 'body' && data.items && !shown.length && (
        <div className="center">
          <p className="soft">{tab === 'fits' ? 'The fits you save show up here.' : 'Open a fit and tap the heart to keep it here.'}</p>
        </div>
      )}

      {fit && <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={() => setFitId(undefined)} onEdit={() => onEditFit(fit)} />}
      {open === 'edit' && <EditProfile profile={profile} onSave={data.saveProfile} onClose={close} />}
      {open === 'settings' && <SettingsSheet settings={settings} onSave={data.saveSettings} look={look} onSwitchLook={onSwitchLook} account={account} onClose={close} />}
      {open === 'body' && <Measurements settings={settings} onSave={data.saveSettings} onClose={close} />}
      {open === 'guide' && <SizeGuide settings={settings} onClose={close} />}
    </div>
  )
}

function EditProfile({ profile, onSave, onClose }: { profile: Person; onSave: (p: Person, photo: PhotoChange) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(profile.name)
  const [about, setAbout] = useState(profile.about)
  const [photo, setPhoto] = useState<PhotoChange>()
  const [url, setUrl] = useState(profile.photoUrl)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (photo === undefined) return
    if (!photo) return setUrl(undefined)
    const link = URL.createObjectURL(photo)
    setUrl(link)
    return () => URL.revokeObjectURL(link)
  }, [photo])

  async function pick(file: File) {
    setProblem('')
    try {
      setPhoto(await squarePhoto(file))
    } catch {
      setProblem('This picture could not be opened. Try another one.')
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setProblem('')
    try {
      await onSave({ ...profile, name: name.trim(), about: about.trim() }, photo)
      onClose()
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <form onSubmit={save}>
        <div className="face">
          <Avatar url={url} />
          <div>
            <label className="file">
              {url ? 'Choose another picture' : 'Choose a picture'}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void pick(file)
                }}
              />
            </label>
            {url && <button type="button" className="link" onClick={() => setPhoto(null)}>Remove picture</button>}
          </div>
        </div>
        <label>
          Name
          <input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          About you
          <textarea rows={3} maxLength={300} placeholder="For example, streetwear and old football shirts" value={about} onChange={(e) => setAbout(e.target.value)} />
        </label>
        <p className="soft small">Only you can see your profile.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="btns stick">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Sheet>
  )
}
