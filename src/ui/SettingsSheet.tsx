import { WhatsNew } from './Changes'
import { useState } from 'react'
import type { Social } from '../data/social'
import type { PhotoChange, Profile } from '../data/store'
import { CUTS, REGIONS, type Settings } from '../sizes'
import { REMIND, REMINDERS } from '../events'
import { THEMES } from '../theme'
import { Legal, Chip, Icon, messageOf, Sheet } from './bits'
import { Backup } from './Backup'
import type { WardrobeData } from './data'
import { DeleteAccount, ShownSwitches } from './Friends'
import { NewPassword } from './NewPassword'

interface Props {
  data: WardrobeData
  social: Social
  settings: Settings
  onSave: (s: Settings) => Promise<void>
  profile: Profile
  onSaveProfile: (p: Profile, photo: PhotoChange) => Promise<void>
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
  onClose: () => void
}

export function SettingsSheet({ data, social, settings, onSave, profile, onSaveProfile, look, onSwitchLook, account, onClose }: Props) {
  const [problem, setProblem] = useState('')
  const [password, setPassword] = useState<'closed' | 'open' | 'saved'>('closed')
  const save = (s: Settings) => {
    setProblem('')
    onSave(s).catch((e) => setProblem(messageOf(e)))
  }
  return (
    <Sheet title="Settings" onClose={onClose}>
      <section>
        <h3>Who can see your profile</h3>
        {profile.username ? (
          <>
            <div className="wrap">
              {[false, true].map((open) => (
                <Chip key={String(open)} on={!!profile.open === open} onClick={() => {
                  setProblem('')
                  if (!!profile.open !== open) onSaveProfile({ ...profile, open }, undefined).catch((e) => setProblem(messageOf(e)))
                }}>{open ? 'Public' : 'Private'}</Chip>
              ))}
            </div>
            <p className="soft small">{profile.open ? 'Everyone signed in to the app can see your posts and your description.' : 'Only followers you accept can see your posts and your description. Everyone signed in can find your name and picture.'} Your wardrobe, measurements and lists are never shown.</p>
            <div className="later"><ShownSwitches social={social} /></div>
          </>
        ) : (
          <p className="soft small">Only you. To post fits and be found by friends, choose a username with the pencil on your profile.</p>
        )}
      </section>
      <section>
        <h3>Look</h3>
        <div className="wrap">
          {['dark', 'light'].map((l) => <Chip key={l} on={look === l} onClick={() => look !== l && onSwitchLook()}>{l === 'dark' ? 'Dark' : 'Light'}</Chip>)}
        </div>
      </section>
      <section>
        <h3>Colors</h3>
        <div className="themes">
          {THEMES.map((t) => (
            <button key={t.id} type="button" data-theme={t.id} aria-pressed={(settings.theme ?? 'berry') === t.id} onClick={() => save({ ...settings, theme: t.id })}>
              <span><i /><i /><i />{(settings.theme ?? 'berry') === t.id && <Icon name="check" />}</span>
              {t.name}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3>My sizes</h3>
        <div className="wrap">
          {CUTS.map((c) => <Chip key={c.id} on={settings.cut === c.id} onClick={() => save({ ...settings, cut: settings.cut === c.id ? undefined : c.id })}>{c.name}</Chip>)}
        </div>
        <p className="soft small">Adds the matching number, such as M (48). Brands differ a little, so check the label.</p>
      </section>
      <section>
        <h3>Sizes from</h3>
        <div className="wrap">
          {REGIONS.map((r) => <Chip key={r.id} on={settings.region === r.id} onClick={() => save({ ...settings, region: r.id })}>{r.name}</Chip>)}
        </div>
      </section>
      <section>
        <h3>Show events on Today</h3>
        <div className="wrap">
          {REMINDERS.map((r) => <Chip key={r.days} on={(settings.remind ?? REMIND) === r.days} onClick={() => save({ ...settings, remind: r.days })}>{r.name}</Chip>)}
        </div>
        <p className="soft small">The calendar always shows everything that is coming up.</p>
      </section>
      <Backup data={data} />
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p><button type="button" className="link" onClick={() => { location.hash = 'help' }}>Help and questions</button></p>
      <p><WhatsNew text="What’s new in the app" /></p>
      {account && (
        <section className="stack">
          <p className="soft">Signed in as {account.email}</p>
          {password === 'open' ? (
            <div className="box"><NewPassword onDone={() => setPassword('saved')} /></div>
          ) : (
            <div className="btns">
              <button className="quiet" onClick={() => setPassword('open')}>Change password</button>
              <button className="quiet" onClick={account.signOut}>Sign out</button>
            </div>
          )}
          {password === 'saved' && <p role="status">Your new password is saved.</p>}
          <Legal />
          <DeleteAccount social={social} onDone={account.signOut} />
        </section>
      )}
    </Sheet>
  )
}
