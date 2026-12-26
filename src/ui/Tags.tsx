import { useState } from 'react'
import { covers, isOn, type SizeRow, tapSize } from '../sizes'
import { Chip, Icon } from './bits'

interface Props {
  name: string
  rows: SizeRow[]
  value: string
  onChange: (value: string) => void
  onRemove?: () => void
}

/** A detail that is picked by tapping. "Other" shows the less common tags, and a field to type anything else. */
export function Tags({ name, rows, value, onChange, onRemove }: Props) {
  const offered = covers(rows.filter((r) => !r.extra), value)
  const [typing, setTyping] = useState(!rows.some((r) => r.options.length))
  return (
    <div className="tags" role="group" aria-label={name}>
      <div className="head">
        <b>{name}</b>
        {onRemove && <button type="button" className="icon bare" aria-label={`Remove ${name}`} onClick={onRemove}><Icon name="close" /></button>}
      </div>
      {rows.map((r) => r.options.length > 0 && (typing || !r.extra) && (
        <div key={r.title}>
          {r.title !== name && <p className="soft small">{r.title}</p>}
          <div className={r.options.length > 14 ? 'row' : 'wrap'}>
            {r.options.map((o) => (
              <Chip key={o.value} on={isOn(value, o.value, r)} onClick={() => { onChange(tapSize(value, o.value, r)); setTyping(false) }}>{o.label}</Chip>
            ))}
          </div>
        </div>
      ))}
      {typing ? (
        <input autoFocus={rows.some((r) => r.options.length) && !rows.some((r) => r.extra)} aria-label={name} maxLength={120} placeholder="Type it here" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="wrap">
          {value && !offered && <Chip on onClick={() => onChange('')}>{value}</Chip>}
          <Chip onClick={() => { if (offered && !rows.some((r) => r.extra)) onChange(''); setTyping(true) }}>Other…</Chip>
        </div>
      )}
    </div>
  )
}
