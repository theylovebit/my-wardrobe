import { useState } from 'react'
import { birthdayText, daysIn, MONTHS } from '../events'
import { Chip } from './bits'

const two = (n: number) => String(n).padStart(2, '0')

/** Asks for a day and a month, without a year. */
export function Birthday({ value, onChange }: { value?: string; onChange: (birthday?: string) => void }) {
  const [month, setMonth] = useState<number>()
  const [open, setOpen] = useState(false)
  function finish(birthday?: string) {
    onChange(birthday)
    setOpen(false)
    setMonth(undefined)
  }
  return (
    <div className="tags" role="group" aria-label="Birthday">
      <b>Birthday</b>
      {!open ? (
        <div className="wrap">
          <Chip on={!!value} onClick={() => setOpen(true)}>{value ? birthdayText(value) : '+ Add your birthday'}</Chip>
          {value && <Chip onClick={() => finish()}>Remove</Chip>}
        </div>
      ) : (
        <div className="box">
          <div className="months">
            {MONTHS.map((m, n) => <button key={m} type="button" className="chip" aria-label={m} aria-pressed={n === month} onClick={() => setMonth(n)}>{m.slice(0, 3)}</button>)}
          </div>
          {month !== undefined && (
            <div className="dates">
              {Array.from({ length: daysIn(month) }, (_, n) => <button key={n} type="button" className="chip" aria-pressed={value === `${two(month + 1)}-${two(n + 1)}`} onClick={() => finish(`${two(month + 1)}-${two(n + 1)}`)}>{n + 1}</button>)}
            </div>
          )}
          <button type="button" className="link" onClick={() => setOpen(false)}>Not now</button>
        </div>
      )}
      <p className="soft small">Only you can see it. It gets a mark in your calendar.</p>
    </div>
  )
}
