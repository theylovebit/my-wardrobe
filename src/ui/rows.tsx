import type { ReactNode } from 'react'
import { Icon } from './bits'

interface RowProps {
  name: string
  note?: string
  /** What the setting is changed with, beside its name. */
  children?: ReactNode
  /** Puts it below the name instead, over the whole width. */
  below?: boolean
  /** What opens under the row. */
  extra?: ReactNode
}
/** One setting: its name and a short explanation, and what changes it. */
export function Row({ name, note, children, below, extra }: RowProps) {
  return (
    <div className={below ? 'set-row below' : 'set-row'}>
      <div className="set-say"><strong>{name}</strong>{note && <p className="soft small">{note}</p>}</div>
      {children}
      {extra && <div className="set-extra">{extra}</div>}
    </div>
  )
}

/** A row that leads somewhere else, as a whole. */
export function GoRow({ name, note, href, disabled, onClick }: { name: string; note?: string; href?: string; disabled?: boolean; onClick?: () => void }) {
  const inside = <><span className="set-say"><strong>{name}</strong>{note && <span className="soft small">{note}</span>}</span><Icon name="forward" /></>
  return <div className="set-row">{href ? <a className="set-go" href={href}>{inside}</a> : <button type="button" className="set-go" disabled={disabled} onClick={onClick}>{inside}</button>}</div>
}

/** A few options in one bar, of which one is on. */
export function Choice<T extends string | number | boolean>({ name, value, options, onPick }: { name: string; value?: T; options: [T, string][]; onPick: (value: T) => void }) {
  return (
    <div className={options.length > 3 ? 'set-choice many' : 'set-choice'} role="group" aria-label={name}>
      {options.map(([id, text]) => <button key={String(id)} type="button" aria-pressed={value === id} onClick={() => onPick(id)}>{text}</button>)}
    </div>
  )
}

/** A setting that is on or off. */
export function SwitchRow({ name, note, on, onFlip }: { name: string; note?: string; on: boolean; onFlip: () => void }) {
  return <Row name={name} note={note}><button type="button" className="set-switch" role="switch" aria-checked={on} aria-label={name} onClick={onFlip}><i /></button></Row>
}
