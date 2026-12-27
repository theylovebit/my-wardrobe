import { createContext, type ReactNode, useContext, useState } from 'react'
import { areaOf, GUIDED } from '../help'
import type { WardrobeData } from './data'
import { Icon } from './bits'

interface Guides {
  isOpen: (area: string) => boolean
  toggle: (area: string) => void
  /** Puts these guides away. They stay away on every device. */
  read: (areas: string[]) => void
  /** Shows all guides once more, as if nothing was read. */
  again: () => void
}
const Context = createContext<Guides>({ isOpen: () => false, toggle: () => {}, read: () => {}, again: () => {} })
export const useGuides = () => useContext(Context)

/** Remembers which guides were read, for all pages. */
export function GuideProvider({ data, children }: { data: WardrobeData; children: ReactNode }) {
  /** What was opened or closed since the app started. This also counts when it could not be saved. */
  const [now, setNow] = useState<Record<string, boolean>>({})
  const { settings } = data
  const read = settings.guides ?? []
  const isOpen = (area: string) => !!data.items && (now[area] ?? !read.includes(area))
  const set = (areas: string[], open: boolean) => setNow((all) => ({ ...all, ...Object.fromEntries(areas.map((a) => [a, open])) }))
  // It is only a guide, so nobody needs to hear about it if this fails.
  const save = (guides: string[]) => void data.saveSettings({ ...settings, guides }).catch(() => {})
  const close = (areas: string[]) => {
    set(areas, false)
    if (areas.some((a) => !read.includes(a))) save([...new Set([...read, ...areas])])
  }
  return (
    <Context.Provider
      value={{
        isOpen,
        toggle: (area) => (isOpen(area) ? close([area]) : set([area], true)),
        read: close,
        again: () => {
          setNow({})
          save([])
        },
      }}
    >
      {children}
    </Context.Provider>
  )
}

/** The question mark beside the name of a page. It opens and closes the guide. */
export function GuideButton({ area, className = 'icon bare what' }: { area: string; className?: string }) {
  const { isOpen, toggle } = useGuides()
  return <button type="button" className={className} aria-label="About this page" title="About this page" aria-expanded={isOpen(area)} onClick={() => toggle(area)}><Icon name="help" /></button>
}

/** What a page is for, in a few lines. It is there on the first visit, until it is put away. */
export function Guide({ area: id }: { area: string }) {
  const { isOpen, read } = useGuides()
  const area = areaOf(id)!
  if (!isOpen(id)) return null
  return (
    <section className="guide" aria-label={`About ${area.name}`}>
      <h2>{area.about}</h2>
      <ul>{area.points.map(([icon, text]) => <li key={text}><i><Icon name={icon} /></i><span>{text}</span></li>)}</ul>
      <div className="btns">
        <button type="button" className="main" onClick={() => read([id])}>Got it</button>
        <button type="button" className="quiet" onClick={() => { location.hash = `help=${id}` }}>More help</button>
        <button type="button" className="link" onClick={() => read(GUIDED)}>Hide all guides</button>
      </div>
    </section>
  )
}
