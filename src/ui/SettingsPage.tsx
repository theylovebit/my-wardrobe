import { type ReactNode, useState } from 'react'
import type { Social } from '../data/social'
import { REMIND, REMINDERS } from '../events'
import { CUTS, NUMBERS, REGIONS, type Settings } from '../sizes'
import { THEMES } from '../theme'
import { Backup } from './Backup'
import { Icon, messageOf } from './bits'
import { ChangesSheet } from './Changes'
import type { WardrobeData } from './data'
import { DeleteAccount, ShownSwitches } from './Friends'
import { Measurements } from './Measurements'
import { NewPassword } from './NewPassword'
import { Avatar, EditProfile } from './Profile'
import { Choice, GoRow, Row } from './rows'
import { PlaceForm } from './Weather'

export const SECTIONS = ['look', 'privacy', 'sizes', 'today', 'backup', 'help', 'account'] as const
export type Section = (typeof SECTIONS)[number]

interface Props {
  data: WardrobeData
  social: Social
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
  /** The open section. Without one, a phone shows the list, and a computer the first section beside it. */
  section?: Section
  onSection: (section?: Section) => void
  onBack: () => void
}

export function SettingsPage({ data, social, look, onSwitchLook, account, section, onSection, onBack }: Props) {
  const { profile, settings } = data
  const [problem, setProblem] = useState('')
  const [sheet, setSheet] = useState<'edit' | 'body' | 'news'>()
  const run = (job: Promise<unknown>) => {
    setProblem('')
    job.catch((e) => setProblem(messageOf(e)))
  }
  const save = (change: Partial<Settings>) => run(data.saveSettings({ ...settings, ...change }))
  const ready = !!data.items
  const theme = settings.theme ?? 'berry'
  const remind = settings.remind ?? REMIND
  const city = settings.place?.name.split(',')[0]
  const nameOf = <T,>(list: { id: T; name: string }[], id: T) => list.find((x) => x.id === id)?.name
  const medium = settings.cut ? `M (${NUMBERS[settings.cut][settings.region][3]})` : 'M'

  const all: Record<Section, { title: string; icon: 'palette' | 'lock' | 'ruler' | 'sun' | 'download' | 'help' | 'person'; now: string; lead: string; body: () => ReactNode }> = {
    look: {
      title: 'Look', icon: 'palette', now: `${look === 'dark' ? 'Dark' : 'Light'}, ${nameOf(THEMES, theme)}`, lead: 'How the app looks for you.',
      body: () => (
        <div className="set-group">
          <Row name="Dark or light" note="For this device" below>
            <div className="set-looks" role="group" aria-label="Dark or light">
              {['dark', 'light'].map((l) => (
                <button key={l} type="button" aria-pressed={look === l} onClick={() => look !== l && onSwitchLook()}>
                  <span className={l} data-theme={theme} aria-hidden="true"><i /><i /><i /><i /><i /></span>
                  <b>{l === 'dark' ? 'Dark' : 'Light'}{look === l && <Icon name="check" />}</b>
                </button>
              ))}
            </div>
          </Row>
          <Row name="Color" below>
            <div className="set-dyes" role="group" aria-label="Color">
              {THEMES.map((t) => (
                <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => save({ theme: t.id })}>
                  <span data-theme={t.id} aria-hidden="true" />
                  {t.name}
                </button>
              ))}
            </div>
          </Row>
        </div>
      ),
    },
    privacy: {
      title: 'Privacy', icon: 'lock', now: !profile.username ? 'Only you' : profile.open ? 'Public profile' : 'Private profile', lead: 'Your wardrobe, measurements and lists are never shown to anyone.',
      body: () => (
        <div className="set-group">
          {profile.username ? (
            <>
              <Row name="Who can see your profile" note={profile.open ? 'Everyone signed in to the app can see your posts and your description.' : 'Only followers you accept can see your posts and your description. Everyone signed in can find your name and picture.'}>
                <Choice name="Who can see your profile" value={!!profile.open} options={[[false, 'Private'], [true, 'Public']]} onPick={(open) => !!profile.open !== open && run(data.saveProfile({ ...profile, open }, undefined))} />
              </Row>
              <ShownSwitches social={social} />
            </>
          ) : (
            <Row name="Only you can see your profile" note="To post fits and be found by friends, choose a username.">
              <button type="button" className="quiet" disabled={!ready} onClick={() => setSheet('edit')}>Choose a username</button>
            </Row>
          )}
        </div>
      ),
    },
    sizes: {
      title: 'Sizes', icon: 'ruler', now: [nameOf(CUTS, settings.cut!), nameOf(REGIONS, settings.region)].filter(Boolean).join(', '), lead: 'Used wherever you choose a size.',
      body: () => (
        <div className="set-group">
          <Row name="My sizes" note={settings.cut ? `A medium shows as ${medium}. Brands differ a little, so check the label.` : 'Adds the matching number, such as M (48). Brands differ a little, so check the label.'}>
            <Choice name="My sizes" value={settings.cut} options={CUTS.map((c) => [c.id, c.name])} onPick={(cut) => save({ cut: settings.cut === cut ? undefined : cut })} />
          </Row>
          <Row name="Sizes from">
            <Choice name="Sizes from" value={settings.region} options={REGIONS.map((r) => [r.id, r.name])} onPick={(region) => save({ region })} />
          </Row>
          <GoRow name="My measurements" note="Usual sizes and body measurements, only for you" disabled={!ready} onClick={() => setSheet('body')} />
        </div>
      ),
    },
    today: {
      title: 'Today', icon: 'sun', now: [REMINDERS.find((r) => r.days === remind)?.name, city].filter(Boolean).join(', '), lead: 'What the first page shows you.',
      body: () => (
        <div className="set-group">
          <Row name="Show events" note="The calendar always shows everything that is coming up.">
            <Choice name="Show events" value={remind} options={REMINDERS.map((r) => [r.days, r.name])} onPick={(days) => save({ remind: days })} />
          </Row>
          <City data={data} city={city} />
        </div>
      ),
    },
    backup: { title: 'Backup', icon: 'download', now: 'Everything in one file', lead: 'A copy of everything you saved.', body: () => <Backup data={data} /> },
    help: {
      title: 'Help and about', icon: 'help', now: 'Questions, what’s new', lead: 'Answers, what changed, and how your data is handled.',
      body: () => (
        <div className="set-group">
          <GoRow name="Help and questions" note="What everything does, and answers to common questions" onClick={() => { location.hash = 'help' }} />
          <GoRow name="What’s new in the app" note="The latest changes, version by version" onClick={() => setSheet('news')} />
          <GoRow name="Privacy" note="What is saved, and who can see it" href={`${import.meta.env.BASE_URL}privacy.html`} />
          <GoRow name="Terms" href={`${import.meta.env.BASE_URL}terms.html`} />
        </div>
      ),
    },
    account: {
      title: 'Account', icon: 'person', now: account?.email ?? '', lead: account?.email ? `Signed in as ${account.email}` : '',
      body: () => account && (
        <div className="set-group">
          <Password />
          <Row name="Sign out" note="Only on this device">
            <button type="button" className="quiet" onClick={account.signOut}>Sign out</button>
          </Row>
          <DeleteAccount social={social} onDone={account.signOut} />
        </div>
      ),
    },
  }

  const open = section && (section !== 'account' || account) ? section : undefined
  const shown = all[open ?? 'look']
  const list = (ids: Section[]) => (
    <div className="set-list">
      {ids.map((id) => (
        <button key={id} type="button" aria-current={(open ?? 'look') === id ? 'page' : undefined} onClick={() => {
          setProblem('')
          onSection(id)
        }}>
          <i><Icon name={all[id].icon} /></i>
          <span><strong>{all[id].title}</strong><span className="soft small">{all[id].now}</span></span>
          <Icon name="forward" />
        </button>
      ))}
    </div>
  )

  return (
    <div className={open ? 'page settings opened' : 'page settings'}>
      <div className="set-hub">
        <header className="set-top">
          <button type="button" className="icon bare" aria-label="Back to your profile" onClick={onBack}><Icon name="back" /></button>
          <h1>Settings</h1>
        </header>
        <button type="button" className="set-me" disabled={!ready} onClick={() => setSheet('edit')}>
          <Avatar url={profile.photoUrl} />
          <span><strong>{profile.name || profile.username || 'Your profile'}</strong>{profile.username && <span className="soft small">@{profile.username}</span>}</span>
          <span className="soft small">Edit profile</span>
          <Icon name="forward" />
        </button>
        <div className="set-lists" role="navigation" aria-label="Settings">
          {list(['look', 'privacy', 'sizes', 'today'])}
          {list(account ? ['backup', 'help', 'account'] : ['backup', 'help'])}
        </div>
      </div>
      <section key={open ?? 'look'} className="set-detail" aria-label={shown.title}>
        <header className="set-top">
          <button type="button" className="icon bare" aria-label="Back to settings" onClick={() => onSection()}><Icon name="back" /></button>
          <h1>{shown.title}</h1>
        </header>
        <h2>{shown.title}</h2>
        <p className="soft">{shown.lead}</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {shown.body()}
      </section>
      {sheet === 'edit' && <EditProfile data={data} onClose={() => setSheet(undefined)} />}
      {sheet === 'body' && <Measurements settings={settings} onSave={data.saveSettings} onClose={() => setSheet(undefined)} />}
      {sheet === 'news' && <ChangesSheet onClose={() => setSheet(undefined)} />}
    </div>
  )
}

function City({ data, city }: { data: WardrobeData; city?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Row name="City for the weather" note={city ?? 'None yet. Only you can see it.'} extra={open && (
      <PlaceForm place={data.settings.place} onClose={() => setOpen(false)} onSave={(place) => data.saveSettings({ ...data.settings, place })} />
    )}>
      {!open && <button type="button" className="quiet" disabled={!data.items} aria-label={city ? 'Change your city' : 'Add your city'} onClick={() => setOpen(true)}>{city ? 'Change' : 'Add'}</button>}
    </Row>
  )
}

function Password() {
  const [step, setStep] = useState<'closed' | 'open' | 'saved'>('closed')
  return (
    <Row name="Password" extra={step === 'open' ? (
      <div className="set-ask">
        <NewPassword onDone={() => setStep('saved')} />
        <button type="button" className="quiet" onClick={() => setStep('closed')}>Cancel</button>
      </div>
    ) : step === 'saved' && <p role="status">Your new password is saved.</p>}>
      {step !== 'open' && <button type="button" className="quiet" onClick={() => setStep('open')}>Change password</button>}
    </Row>
  )
}
