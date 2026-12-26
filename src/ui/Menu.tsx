import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Icon, messageOf } from './bits'
import { useBack } from './useBack'

export interface Action {
  name: string
  /** The menu closes once this is done, and stays open with a message if it fails. */
  run: () => unknown
  /** Asked before it runs, for what cannot be undone. */
  ask?: string
  /** Says yes to that, "Delete for good" unless it is something else. */
  yes?: string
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

function List({ button, actions, onClose }: { button: HTMLElement; actions: Action[]; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null)
  const [asking, setAsking] = useState<Action>()
  const [busy, setBusy] = useState(false)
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
        </>
      ) : (
        actions.map((a) => <button key={a.name} type="button" disabled={busy} onClick={() => (a.ask ? setAsking(a) : void run(a))}>{a.name}</button>)
      )}
    </div>
  )
}
