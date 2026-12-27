import { useEffect, useState } from 'react'
import { newerOnline, updateNow, updateOnOpening, VERSION_TEXT } from '../version'
import { Icon } from './bits'
import { WhatsNew } from './Changes'

export type Update = 'unknown' | 'latest' | 'newer'

const MINUTE = 60_000

/** Whether a newer version of the app is out while this one is open. When the app opens, it starts the newest one by itself. */
export function useUpdate(): Update {
  const [state, setState] = useState<Update>('unknown')
  useEffect(() => {
    const worker = navigator.serviceWorker
    let first = true
    let last = 0
    let replaced = false
    const look = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < MINUTE / 2) return
      last = Date.now()
      const newer = await newerOnline()
      if (first && newer && (await updateOnOpening(newer))) return
      first = false
      if (newer === undefined) last = 0
      if (newer || replaced) setState('newer')
      else if (newer === 0) setState('latest')
    }
    // The newer version is there already. On the first visit this only means that the offline copy is ready.
    const had = !!worker?.controller
    const changed = () => {
      if (!had) return
      replaced = true
      // While the app is still starting, it may be about to start the newer version anyway.
      if (!first) setState('newer')
    }
    void look()
    worker?.addEventListener('controllerchange', changed)
    document.addEventListener('visibilitychange', look)
    // A window that was only behind another one was visible all along, and going to another page is a good moment too.
    const moments = ['focus', 'online', 'hashchange']
    moments.forEach((m) => addEventListener(m, look))
    const timer = setInterval(look, 2 * MINUTE)
    return () => {
      worker?.removeEventListener('controllerchange', changed)
      document.removeEventListener('visibilitychange', look)
      moments.forEach((m) => removeEventListener(m, look))
      clearInterval(timer)
    }
  }, [])
  return state
}

/** Stays in sight wherever the person is on the page. Closing it leaves the button at the end of the page. */
export function UpdateNotice() {
  const [closed, setClosed] = useState(false)
  if (closed) return null
  return (
    <div className="toast newer" role="status">
      <span>A new version is ready.</span>
      <UpdateButton />
      <button type="button" className="icon bare" aria-label="Later" onClick={() => setClosed(true)}><Icon name="close" /></button>
    </div>
  )
}

export function UpdateButton() {
  const [busy, setBusy] = useState(false)
  return (
    <button type="button" className="link" disabled={busy} onClick={() => { setBusy(true); void updateNow() }}>{busy ? 'Updating…' : 'Update'}</button>
  )
}

/** The small line at the end of every page. `wait` says why updating has to wait. */
export function Version({ update, wait, onHelp }: { update: Update; wait?: string; /** Opens the help page, for someone who is signed in. */ onHelp?: () => void }) {
  return (
    <footer className="version">
      <span>{VERSION_TEXT}</span>
      {onHelp && <button type="button" className="link" onClick={onHelp}>Help</button>}
      <WhatsNew />
      {update === 'latest' && <span>Latest version</span>}
      {update === 'newer' && (wait ? <span>{wait}</span> : <UpdateButton />)}
    </footer>
  )
}
