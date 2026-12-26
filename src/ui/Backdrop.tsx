import { useEffect, useRef, useState } from 'react'
import { type Background, backgroundCss, PAIRS, PATTERNS, PLAIN } from '../background'
import type { Outfit } from '../outfit'
import { shrink } from '../photo'
import { Chip, messageOf } from './bits'
import type { WardrobeData } from './data'
import { PhotoField } from './Pictures'

const KINDS: { id: Background['kind']; name: string }[] = [
  { id: 'plain', name: 'Color' },
  { id: 'gradient', name: 'Gradient' },
  { id: 'pattern', name: 'Pattern' },
  { id: 'photo', name: 'Photo' },
]
const TURNS = [
  { turn: 90, name: 'Down' },
  { turn: 0, name: 'Across' },
  { turn: 45, name: 'Slanted' },
]
const SIZES = [
  { size: 0.6, name: 'Small' },
  { size: 1, name: 'Medium' },
  { size: 1.8, name: 'Large' },
]
const FIRST: Record<Exclude<Background['kind'], 'photo'>, Background> = {
  plain: { kind: 'plain', a: PLAIN[1] },
  gradient: { kind: 'gradient', a: PAIRS[0]![0], b: PAIRS[0]![1], turn: 90 },
  pattern: { kind: 'pattern', a: '#fde2e4', b: '#cdb4db', pattern: 'dots', size: 1 },
}

interface Props {
  value?: Background | null
  data: WardrobeData
  onChange: (b: Background | null) => void
  onDone: () => void
}

/** The link of a photo ends with the page it was made on, and an unfinished fit can be older than that. */
export function useFreshBackground(fit: Outfit, data: WardrobeData, onChange: (o: Outfit) => void) {
  const latest = useRef({ fit, onChange })
  latest.current = { fit, onChange }
  useEffect(() => {
    const photo = fit.background?.photo
    if (!photo) return
    let gone = false
    data.openPhoto(photo).then((blob) => {
      const now = latest.current
      if (!gone && now.fit.background?.photo === photo) now.onChange({ ...now.fit, background: { ...now.fit.background, photoUrl: URL.createObjectURL(blob) } })
    }, () => {})
    return () => {
      gone = true
    }
    // Only once, when the page opens.
  }, [])
}

/** Chooses what lies behind a fit. Every tap shows on the fit right away. */
export function Backdrop({ value, data, onChange, onDone }: Props) {
  const [kind, setKind] = useState<Background['kind']>(value?.kind ?? 'plain')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const now = value?.kind === kind ? value : kind === 'photo' ? undefined : FIRST[kind]

  async function pick(file: File) {
    setBusy(true)
    setProblem('')
    try {
      onChange({ kind: 'photo', soft: value?.soft ?? false, ...(await data.addPhoto(await shrink(file))) })
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }

  const swatch = (b: Background, name: string, on: boolean) => (
    <button key={name} type="button" className="swatch" aria-label={name} aria-pressed={on} style={{ background: backgroundCss(b, b.kind === 'pattern' ? '260px' : undefined) }} onClick={() => onChange(b)} />
  )
  const own = (which: 'a' | 'b', name: string) => (
    <label className="paint">
      <input type="color" value={now?.[which] ?? '#ffffff'} onChange={(e) => onChange({ ...now!, [which]: e.target.value })} />
      {name}
    </label>
  )

  return (
    <div className="panel backdrop">
      <div className="switch" role="group" aria-label="Kind of background">
        {KINDS.map((k) => <button key={k.id} type="button" aria-pressed={k.id === kind} onClick={() => setKind(k.id)}>{k.name}</button>)}
      </div>
      <div className="paints">
        {kind === 'plain' && (
          <>
            <div className="swatches">{PLAIN.map((a, n) => swatch({ kind, a }, `Color ${n + 1}`, value?.kind === kind && value.a === a))}</div>
            <div className="wrap">{own('a', 'Your own color')}</div>
          </>
        )}
        {kind === 'pattern' && <div className="swatches">{PATTERNS.map((p) => swatch({ ...now!, pattern: p.id, size: 1 }, p.name, value?.kind === kind && value.pattern === p.id))}</div>}
        {(kind === 'gradient' || kind === 'pattern') && (
          <>
            {kind === 'pattern' && <p className="soft small">Colors</p>}
            <div className="swatches">{PAIRS.map(([a, b], n) => swatch({ ...now!, a, b }, `Colors ${n + 1}`, value?.kind === kind && value.a === a && value.b === b))}</div>
            <div className="wrap">{own('a', 'First color')}{own('b', 'Second color')}</div>
            <div className="wrap">
              {kind === 'gradient'
                ? TURNS.map((t) => <Chip key={t.name} on={(now!.turn ?? 90) === t.turn} onClick={() => onChange({ ...now!, turn: t.turn })}>{t.name}</Chip>)
                : SIZES.map((s) => <Chip key={s.name} on={(now!.size ?? 1) === s.size} onClick={() => onChange({ ...now!, size: s.size })}>{s.name}</Chip>)}
            </div>
          </>
        )}
        {kind === 'photo' && (
          <>
            <PhotoField text={now ? 'Choose another photo' : 'Take or upload a photo'} dropText="Drop the photo for the background here" onPick={(file) => void pick(file)} />
            {busy && <p className="soft small" role="status">Saving the photo…</p>}
            {now && <div className="wrap"><Chip on={!!now.soft} onClick={() => onChange({ ...now, soft: !now.soft })}>Softer photo</Chip></div>}
          </>
        )}
        {problem && <p className="problem" role="alert">{problem}</p>}
      </div>
      <div className="btns">
        <button type="button" className="quiet back" disabled={!value} onClick={() => onChange(null)}>No background</button>
        <button type="button" className="main" onClick={onDone}>Done</button>
      </div>
    </div>
  )
}
