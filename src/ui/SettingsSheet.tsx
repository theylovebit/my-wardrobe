import { useState } from 'react'
import { CUTS, REGIONS, type Settings } from '../sizes'
import { THEMES } from '../theme'
import { Chip, Icon, messageOf, Sheet } from './bits'
import { NewPassword } from './NewPassword'

interface Props {
  settings: Settings
  onSave: (s: Settings) => Promise<void>
  look: string
  onSwitchLook: () => void
  account?: { email?: string; signOut: () => void }
  onClose: () => void
}

export function SettingsSheet({ settings, onSave, look, onSwitchLook, account, onClose }: Props) {
  const [problem, setProblem] = useState('')
  const [password, setPassword] = useState<'closed' | 'open' | 'saved'>('closed')
  const save = (s: Settings) => {
    setProblem('')
    onSave(s).catch((e) => setProblem(messageOf(e)))
  }
  return (
    <Sheet title="Settings" onClose={onClose}>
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
      {problem && <p className="problem" role="alert">{problem}</p>}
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
        </section>
      )}
    </Sheet>
  )
}
