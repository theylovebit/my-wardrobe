import { type FormEvent, useEffect, useState } from 'react'
import type { Social } from '../data/social'
import type { PhotoChange, Profile as Person } from '../data/store'
import type { Outfit } from '../outfit'
import { toUsername, USERNAME } from '../post'
import { PhotoField } from './Pictures'
import { squarePhoto } from '../photo'
import { MEASURES, type Settings, USUAL } from '../sizes'
import { Chip, Drawn, Icon, keepPlace, messageOf, Sheet } from './bits'
import { fitActions } from './actions'
import { Birthday } from './Birthday'
import { SavedPosts } from './Person'
import { FitGrid } from './Cards'
import type { WardrobeData } from './data'
import { Measurements } from './Measurements'
import { OutfitSheet } from './Outfits'
import { AsOthers, deletePost, PostGrid } from './Posts'
import { OwnPostSheet } from './OwnPost'
import { SettingsSheet } from './SettingsSheet'
import { SizeGuide } from './SizeGuide'

interface Props {
  data: WardrobeData
  social: Social
  onPerson: (id: string) => void
  onEditFit: (o: Outfit) => void
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
}

export function Avatar({ url }: { url?: string }) {
  return <span className="avatar">{url ? <img src={url} alt="" /> : <Icon name="person" />}</span>
}

export function Profile({ data, social, onPerson, onEditFit, look, onSwitchLook, account }: Props) {
  const { profile, settings, types } = data
  const items = data.items ?? []
  const [open, setOpen] = useState<'edit' | 'settings' | 'body' | 'guide' | 'others'>()
  const [fitId, setFitId] = useState<string>()
  const [postId, setPostId] = useState<string>()
  const [picked, setPicked] = useState<'posts' | 'fits' | 'favorites' | 'saved' | 'body'>()
  const setTab = (next: typeof picked) => {
    keepPlace()
    setPicked(next)
  }
  const tab = picked ?? (data.posts.length ? 'posts' : 'fits')
  const post = data.posts.find((p) => p.id === postId)
  const mine = data.outfits.filter((o) => !o.future)
  const favorites = data.outfits.filter((o) => o.favorite)
  const shown = tab === 'fits' ? mine : favorites
  const fit = data.outfits.find((o) => o.id === fitId)
  const body = settings.body ?? {}
  const stats = [...USUAL.map((u) => ({ ...u, value: body[u.id] })), ...MEASURES.map((m) => ({ ...m, value: body[m.id] && `${body[m.id]} cm` }))].filter((s) => s.value)
  const close = () => setOpen(undefined)

  return (
    <div className="page profile">
      <header className="person">
        <Avatar url={profile.photoUrl} />
        <div className="who">
          <h1>{profile.name || 'Your profile'}</h1>
          <button className="icon bare" aria-label="Edit profile" disabled={!data.items} onClick={() => setOpen('edit')}><Icon name="pencil" /></button>
        </div>
        <button className="icon" aria-label="Settings" onClick={() => setOpen('settings')}><Icon name="gear" /></button>
        {profile.username && (
          <div className="handle">
            <span className="soft">@{profile.username}</span>
            <span className="tag"><Icon name={profile.open ? 'globe' : 'lock'} />{profile.open ? 'Public' : 'Private'}</span>
            <button className="link" onClick={() => setOpen('others')}>How others see you</button>
          </div>
        )}
        {profile.about ? <p className="about">{profile.about}</p> : !profile.photoUrl && <p className="about soft">Add a picture and a few words about your style.</p>}
      </header>
      <div className="wrap">
        <Chip on={tab === 'posts'} onClick={() => setTab('posts')}>Posts</Chip>
        <Chip on={tab === 'fits'} onClick={() => setTab('fits')}>My fits</Chip>
        <Chip on={tab === 'favorites'} onClick={() => setTab('favorites')}>Favorites</Chip>
        {profile.username && <Chip on={tab === 'saved'} onClick={() => setTab('saved')}>Saved</Chip>}
        <Chip on={tab === 'body'} onClick={() => setTab('body')}>Measurements</Chip>
      </div>
      {tab === 'posts' ? (
        data.posts.length ? (
          <PostGrid posts={data.posts} actions={(p) => [deletePost(p, data)]} onOpen={setPostId} />
        ) : (
          data.items && (
            <div className="center">
              <Drawn pieces={['jacket', 'tee', 'sneakers']} />
              <p className="soft">Open one of your fits and press Post. {profile.open ? 'Everyone signed in to the app can see it here.' : 'Only followers you accept can see it here.'}</p>
            </div>
          )
        )
      ) : tab === 'saved' ? (
        <SavedPosts social={social} onPerson={onPerson} />
      ) : tab === 'body' ? (
        <section className="body">
          <p className="soft">{stats.length ? 'Only you can see these.' : 'Save your sizes and measurements here, so you have them with you in a shop. Only you can see them.'}</p>
          {stats.length > 0 && <dl>{stats.map((s) => <div key={s.id}><dt>{s.name}</dt><dd>{s.value}</dd></div>)}</dl>}
          <div className="btns tools">
            <button className="main" disabled={!data.items} onClick={() => setOpen('body')}>Edit measurements</button>
            <button className="quiet" onClick={() => setOpen('guide')}>Size guide</button>
          </div>
        </section>
      ) : (
        <FitGrid fits={shown} posts={data.posts} items={items} types={types} note={(o) => (o.future ? 'Future fit' : '')} actions={(o) => fitActions(o, data, onEditFit)} onOpen={setFitId} />
      )}
      {(tab === 'fits' || tab === 'favorites') && data.items && !shown.length && (
        <div className="center">
          <Drawn pieces={['tee', 'jacket', 'cap']} />
          <p className="soft">{tab === 'fits' ? 'The fits you save show up here.' : 'Open a fit and tap the heart to keep it here.'}</p>
        </div>
      )}

      {fit && <OutfitSheet key={fit.id} outfit={fit} data={data} onClose={() => setFitId(undefined)} onEdit={onEditFit} />}
      {post && <OwnPostSheet key={post.id} post={post} data={data} social={social} onClose={() => setPostId(undefined)} />}
      {open === 'others' && <AsOthers data={data} onClose={close} />}
      {open === 'edit' && <EditProfile data={data} onClose={close} />}
      {open === 'settings' && <SettingsSheet data={data} social={social} settings={settings} onSave={data.saveSettings} profile={profile} onSaveProfile={data.saveProfile} look={look} onSwitchLook={onSwitchLook} account={account} onClose={close} />}
      {open === 'body' && <Measurements settings={settings} onSave={data.saveSettings} onClose={close} />}
      {open === 'guide' && <SizeGuide settings={settings} onClose={close} />}
    </div>
  )
}

interface FormProps {
  profile: Person
  settings: Settings
  intro?: string
  /** Asks for a username before it saves. */
  mustName?: boolean
  /** What the button says that closes without saving. */
  cancel?: string
  onSave: WardrobeData['saveProfile']
  onSettings: WardrobeData['saveSettings']
  onClose: (saved?: boolean) => void
  /** Says whether the picture or the birthday differs from what is saved. */
  onChanged?: (changed: boolean) => void
}
function ProfileForm({ profile, settings, intro, mustName, cancel = 'Cancel', onSave, onSettings, onClose, onChanged }: FormProps) {
  const [username, setUsername] = useState(profile.username ?? '')
  const [name, setName] = useState(profile.name)
  const [about, setAbout] = useState(profile.about)
  const [birthday, setBirthday] = useState(settings.birthday)
  const [photo, setPhoto] = useState<PhotoChange>()
  const [url, setUrl] = useState(profile.photoUrl)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  useEffect(() => onChanged?.(photo !== undefined || birthday !== settings.birthday), [photo, birthday])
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
    const handle = toUsername(username)
    // Posts belong to a username, so it can change but not go away.
    if ((handle || mustName || profile.username) && !USERNAME.test(handle)) return setProblem('A username has 3 to 20 letters without accents, numbers, dots or underscores.')
    setBusy(true)
    setProblem('')
    try {
      if (birthday !== settings.birthday) await onSettings({ ...settings, birthday })
      await onSave({ ...profile, username: handle || undefined, name: name.trim(), about: about.trim() }, photo)
      onClose(true)
    } catch (err) {
      setProblem(messageOf(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save}>
      {intro && <p className="soft">{intro}</p>}
      <div className="face">
        <Avatar url={url} />
        <div>
          <PhotoField text={url ? 'Choose another picture' : 'Choose a picture'} dropText="Drop your profile picture here" onPick={(file) => void pick(file)} />
          {url && <button type="button" className="link" onClick={() => setPhoto(null)}>Remove picture</button>}
        </div>
      </div>
      <label>
        Name
        <input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Username
        <input maxLength={21} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="For example, sam_fits" value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      <label>
        About you
        <textarea rows={3} maxLength={300} placeholder="For example, streetwear and old football shirts" value={about} onChange={(e) => setAbout(e.target.value)} />
      </label>
      <Birthday value={birthday} onChange={setBirthday} />
      <p className="soft small">{username.trim() ? `Everyone signed in to the app can find you by your name, username and picture. ${profile.open ? 'They can also see your description and posts.' : 'Only followers you accept see your description and posts.'}` : 'Only you can see your profile. With a username, friends can find you and you can post fits.'}</p>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <div className="btns stick">
        <button type="button" className="quiet" onClick={() => onClose()}>{cancel}</button>
        <button className="main" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

export function EditProfile({ data, title = 'Edit profile', onClose, ...rest }: { data: WardrobeData; title?: string; intro?: string; mustName?: boolean; onClose: (saved?: boolean) => void }) {
  const [changed, setChanged] = useState(false)
  return (
    <Sheet title={title} changed={changed} onClose={() => onClose()}>
      <ProfileForm {...rest} onChanged={setChanged} profile={data.profile} settings={data.settings} onSave={data.saveProfile} onSettings={data.saveSettings} onClose={onClose} />
    </Sheet>
  )
}

/** What someone sees once, after they signed in for the first time. */
export function FirstProfile({ data, onLater }: { data: WardrobeData; onLater: () => void }) {
  return (
    <main className="page welcome">
      <h1>Welcome to My Wardrobe</h1>
      <ProfileForm intro="Tell your friends who you are. You can change all of this later in your profile." mustName cancel="Later" profile={data.profile} settings={data.settings} onSave={data.saveProfile} onSettings={data.saveSettings} onClose={(saved) => saved || onLater()} />
    </main>
  )
}
