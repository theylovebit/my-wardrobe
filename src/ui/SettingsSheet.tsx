import { useState } from 'react'
import { CUTS, REGIONS, type Settings } from '../sizes'
import { Chip, messageOf, Sheet } from './bits'
import { Measurements } from './Measurements'
import { SizeGuide } from './SizeGuide'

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
  const [open, setOpen] = useState<'guide' | 'body'>()
  const save = (s: Settings) => {
    setProblem('')
    onSave(s).catch((e) => setProblem(messageOf(e)))
  }
  return (
    <Sheet title="Account" onClose={onClose}>
      <div className="btns">
        <button className="quiet" onClick={() => setOpen('body')}>My measurements</button>
        <button className="quiet" onClick={() => setOpen('guide')}>Size guide</button>
      </div>
      <section>
        <h3>Look</h3>
        <div className="wrap">
          {['dark', 'light'].map((l) => <Chip key={l} on={look === l} onClick={() => look !== l && onSwitchLook()}>{l === 'dark' ? 'Dark' : 'Light'}</Chip>)}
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
        <section>
          <p className="soft">Signed in as {account.email}</p>
          <button className="quiet" onClick={account.signOut}>Sign out</button>
        </section>
      )}
      {open === 'body' && <Measurements settings={settings} onSave={onSave} onClose={() => setOpen(undefined)} />}
      {open === 'guide' && <SizeGuide settings={settings} onClose={() => setOpen(undefined)} />}
    </Sheet>
  )
}
