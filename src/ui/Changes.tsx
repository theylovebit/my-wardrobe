import { useState } from 'react'
import { CHANGES } from '../changes'
import { dateText, VERSION } from '../version'
import { Sheet } from './bits'

/** What is new in this version and all earlier ones. */
function ChangesSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="What’s new" onClose={onClose}>
      <ol className="changes">
        {CHANGES.map((c) => (
          <li key={c.version}>
            <h3>{c.name}</h3>
            <p className="soft small">Version {c.version}, {dateText(c.date)}{c.version === VERSION.number && ' (yours)'}</p>
            <ul>{c.changes.map((text) => <li key={text}>{text}</li>)}</ul>
          </li>
        ))}
      </ol>
    </Sheet>
  )
}

/** Opens the list of changes. */
export function WhatsNew({ text = 'What’s new' }: { text?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="link" onClick={() => setOpen(true)}>{text}</button>
      {open && <ChangesSheet onClose={() => setOpen(false)} />}
    </>
  )
}
