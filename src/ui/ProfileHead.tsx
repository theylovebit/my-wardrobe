import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type Covered, coverId, coverLook, COVERS } from '../covers'
import { widePhoto } from '../photo'
import { Icon, messageOf } from './bits'
import { Avatar } from './Profile'

interface Props {
  person: Covered & { name: string; photoUrl?: string }
  /** Stands beside the name. */
  beside?: ReactNode
  facts?: ReactNode
  about?: ReactNode
  /** Buttons on the cover. */
  children?: ReactNode
}
/** The top of a profile: a cover, the picture that reaches into it, and who it is. */
export function ProfileHead({ person, beside, facts, about, children }: Props) {
  const { img, color } = coverLook(person)
  return (
    <header className="person">
      <div className="banner" style={{ background: color }}>
        {img && <img src={img} alt="" />}
        {children}
      </div>
      <Avatar url={person.photoUrl} />
      <div className="who">
        <h1>{person.name || person.username || 'Your profile'}</h1>
        {beside}
      </div>
      {(person.username || facts) && (
        <div className="handle">
          {person.username && <span className="soft">@{person.username}</span>}
          {facts}
        </div>
      )}
      {about && <div className="about">{about}</div>}
    </header>
  )
}

/** Chooses a cover, or a picture for it. */
export function CoverPicker({ person, onPick }: { person: Covered; onPick: (cover: string | Blob) => Promise<void> }) {
  const box = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => !box.current!.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  async function pick(make: () => Promise<string | Blob> | string) {
    setBusy(true)
    setProblem('')
    try {
      await onPick(await make())
    } catch (e) {
      setProblem(messageOf(e))
    }
    setBusy(false)
  }
  const picture = async (file: File) => {
    try {
      return await widePhoto(file)
    } catch {
      throw new Error('This picture could not be opened. Try another one.')
    }
  }
  return (
    <div className="coverpick" ref={box}>
      <button className="quiet" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="photos" />Cover</button>
      {open && (
        <div className="covers" role="group" aria-label="Pick a cover" aria-busy={busy}>
          <strong>Pick a cover</strong>
          <div>
            {COVERS.map((c) => (
              <button key={c.id} aria-label={c.name} aria-pressed={coverId(person) === c.id} disabled={busy} style={{ background: c.img ? 'var(--field)' : `var(--${c.id})` }} onClick={() => void pick(() => c.id)}>{c.img && <img src={c.img} alt="" />}</button>
            ))}
          </div>
          <label className="file">
            {busy ? 'One moment…' : 'Use my own picture'}
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void pick(() => picture(file))
            }} />
          </label>
          {problem && <p className="problem" role="alert">{problem}</p>}
        </div>
      )}
    </div>
  )
}
