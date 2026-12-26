import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon, messageOf } from './bits'
import { useBack } from './useBack'

export interface Action {
  name: string
  /** The menu closes once this is done, and stays open with a message if it fails. */
  run: () => unknown
  /** Shown instead of the name while it runs. */
  wait?: string
  /** Asked before it runs, for what cannot be undone. */
  ask?: string
  /** Says yes to that, "Delete for good" unless it is something else. */
  yes?: string
  /** Another way to say yes, which does more or less. */
  or?: { name: string; run: () => unknown }
  /** Marks the one that is chosen now. Only for a list to choose from. */
  on?: boolean
}

/** Three dots that open a small list of things to do. describedBy is the id of the name they belong to. */
export function Menu({ actions, describedBy }: { actions: Action[]; describedBy?: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={button} type="button" className="icon bare dots" aria-label="More options" aria-describedby={describedBy} aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="dots" />
      </button>
      {open && <List button={button.current!} actions={actions} onClose={() => setOpen(false)} />}
    </>
  )
}

/** A button that says how things are, and opens what can be done about it. */
export function MenuButton({ actions, children }: { actions: Action[]; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={button} type="button" className="quiet with" aria-expanded={open} onClick={() => setOpen(!open)}>{children}<Icon name="down" /></button>
      {open && <List button={button.current!} actions={actions} onClose={() => setOpen(false)} />}
    </>
  )
}

/** A button that says what is chosen, and opens a small list to choose something else. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (id: T) => void }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const name = options.find((o) => o.id === value)!.name
  return (
    <>
      <button ref={button} type="button" className="choice" aria-label={`${label}: ${name}`} aria-expanded={open} onClick={() => setOpen(!open)}>{name}<Icon name="down" /></button>
      {open && <List button={button.current!} actions={options.map((o) => ({ name: o.name, on: o.id === value, run: () => onChange(o.id) }))} onClose={() => setOpen(false)} />}
    </>
  )
}

function List({ button, actions, onClose }: { button: HTMLElement; actions: Action[]; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null)
  const [asking, setAsking] = useState<Action>()
  const [busy, setBusy] = useState(false)
  const [running, setRunning] = useState<Action>()
  const [problem, setProblem] = useState('')
  useBack(onClose)

  // A popover lies above everything, also above an open sheet, and nothing around it can cut it off.
  useLayoutEffect(() => {
    const el = list.current!
    el.showPopover()
    const at = button.getBoundingClientRect()
    const { offsetWidth: w, offsetHeight: h } = el
    const below = at.bottom + h + 8 < innerHeight
    el.style.left = `${Math.max(8, Math.min(at.right - w, innerWidth - w - 8))}px`
    el.style.top = `${Math.max(8, below ? at.bottom : at.top - h)}px`
    el.querySelector('button')?.focus({ preventScroll: true })
  }, [button, asking, problem])

  // Set when it opens, because the last bit of an earlier scroll can still be on its way.
  const top = useRef(button.getBoundingClientRect().top)
  useEffect(() => {
    const scrolled = () => {
      if (Math.abs(button.getBoundingClientRect().top - top.current) > 12) onClose()
    }
    const outside = (e: Event) => {
      const to = e.target as Node
      if (!list.current!.contains(to) && !button.contains(to)) onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Only the menu closes, and not the sheet below it.
      e.preventDefault()
      e.stopPropagation()
      onClose()
      button.focus()
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('scroll', scrolled, true)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('scroll', scrolled, true)
      document.removeEventListener('keydown', key, true)
    }
  })

  async function run(action: Action) {
    setBusy(true)
    setRunning(action)
    setProblem('')
    try {
      await action.run()
      onClose()
    } catch (e) {
      setProblem(messageOf(e))
      setBusy(false)
    }
  }

  return (
    <div ref={list} popover="manual" className="menu" role="group" aria-label="Options">
      {problem && <p className="problem" role="alert">{problem}</p>}
      {asking ? (
        <>
          <p>{asking.ask}</p>
          <button type="button" onClick={() => setAsking(undefined)}>Keep it</button>
          <button type="button" className="main" disabled={busy} onClick={() => void run(asking)}>{asking.yes ?? 'Delete for good'}</button>
          {asking.or && <button type="button" disabled={busy} onClick={() => void run({ ...asking, ...asking.or })}>{asking.or.name}</button>}
        </>
      ) : (
        actions.map((a) => <button key={a.name} type="button" aria-pressed={a.on} disabled={busy} onClick={() => (a.ask ? setAsking(a) : void run(a))}>{(busy && a.name === running?.name && a.wait) || a.name}{a.on && <Icon name="check" />}</button>)
      )}
    </div>
  )
}
