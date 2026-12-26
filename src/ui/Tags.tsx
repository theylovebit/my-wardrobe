import { useState } from 'react'
import { covers, isOn, type SizeRow, tapSize } from '../sizes'
import { holdsMany, partsOf } from '../wardrobe'
import { Chip, Icon } from './bits'

interface Props {
  name: string
  rows: SizeRow[]
  value: string
  /** Shown below the name. */
  hint?: string
  onChange: (value: string) => void
  onRemove?: () => void
  /** Only the tags can be picked, and nothing else can be typed. */
  only?: boolean
}

/** A detail that is picked by tapping. "Other" shows the less common tags, and a field to type anything else. */
export function Tags({ name, rows, value, hint, onChange, onRemove, only }: Props) {
  const many = holdsMany(name)
  const values = many ? partsOf(value) : [value]
  const others = many ? values.filter((v) => !covers(rows, v)) : value ? [value] : []
  const [word, setWord] = useState('')
  function addWord() {
    if (word.trim()) onChange([...values, word.trim()].join(', '))
    setWord('')
  }
  const offered = many ? !others.length : covers(rows.filter((r) => !r.extra), value)
  const [typing, setTyping] = useState(!rows.some((r) => r.options.length))
  return (
    <div className="tags" role="group" aria-label={name}>
      <div className="head">
        <b>{name}</b>
        {onRemove && <button type="button" className="icon bare" aria-label={`Remove ${name}`} onClick={onRemove}><Icon name="close" /></button>}
      </div>
      {hint && <p className="soft small">{hint}</p>}
      {rows.map((r) => r.options.length > 0 && (typing || !r.extra) && (
        <div key={r.title}>
          {r.title !== name && <p className="soft small">{r.title}</p>}
          <div className={r.options.length > 14 ? 'row' : 'wrap'}>
            {r.options.map((o) => (
              <Chip key={o.value} on={many ? values.includes(o.value) : isOn(value, o.value, r)} onClick={() => { onChange(many ? (values.includes(o.value) ? values.filter((v) => v !== o.value) : [...values, o.value]).join(', ') : tapSize(value, o.value, r)); if (!only) setTyping(false) }}>{o.label}</Chip>
            ))}
          </div>
        </div>
      ))}
      {many && others.length > 0 && (
        <div className="wrap">{others.map((v) => <Chip key={v} on onClick={() => onChange(values.filter((x) => x !== v).join(', '))}>{v}</Chip>)}</div>
      )}
      {only ? (
        (rows.some((r) => r.extra) || (value && !offered)) && (
          <div className="wrap">
            {!typing && value && !offered && <Chip on onClick={() => onChange('')}>{value}</Chip>}
            <Chip onClick={() => setTyping(!typing)}>{typing ? 'Fewer sizes' : 'Other sizes…'}</Chip>
          </div>
        )
      ) : typing && many ? (
        <input aria-label={name} maxLength={40} placeholder="Type a word, then press Enter" value={word} onChange={(e) => setWord(e.target.value)} onBlur={addWord} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addWord() } }} />
      ) : typing ? (
        <input autoFocus={rows.some((r) => r.options.length) && !rows.some((r) => r.extra)} aria-label={name} maxLength={120} placeholder="Type it here" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="wrap">
          {!many && value && !offered && <Chip on onClick={() => onChange('')}>{value}</Chip>}
          <Chip onClick={() => { if (!many && offered && !rows.some((r) => r.extra)) onChange(''); setTyping(true) }}>Other…</Chip>
        </div>
      )}
    </div>
  )
}
