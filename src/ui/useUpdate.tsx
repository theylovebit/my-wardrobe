import { useEffect, useState } from 'react'
import { newerOnline, updateNow, VERSION_TEXT } from '../version'

export type Update = 'unknown' | 'latest' | 'newer'

/** Whether a newer version of the app is out while this one is open. */
export function useUpdate(): Update {
  const [state, setState] = useState<Update>('unknown')
  useEffect(() => {
    const worker = navigator.serviceWorker
    const look = async () => {
      if (document.visibilityState !== 'visible') return
      const newer = await newerOnline()
      if (newer !== undefined) setState((was) => (newer || was === 'newer' ? 'newer' : 'latest'))
    }
    // The newer version is there already. On the first visit this only means that the offline copy is ready.
    const had = !!worker?.controller
    const changed = () => had && setState('newer')
    void look()
    worker?.addEventListener('controllerchange', changed)
    document.addEventListener('visibilitychange', look)
    const timer = setInterval(look, 20 * 60_000)
    return () => {
      worker?.removeEventListener('controllerchange', changed)
      document.removeEventListener('visibilitychange', look)
      clearInterval(timer)
    }
  }, [])
  return state
}

export function UpdateButton() {
  const [busy, setBusy] = useState(false)
  return (
    <button type="button" className="link" disabled={busy} onClick={() => { setBusy(true); void updateNow() }}>{busy ? 'Updating…' : 'Update'}</button>
  )
}

/** The small line at the end of every page. `wait` says why updating has to wait. */
export function Version({ update, wait }: { update: Update; wait?: string }) {
  return (
    <footer className="version">
      <span>{VERSION_TEXT}</span>
      {update === 'latest' && <span>Latest version</span>}
      {update === 'newer' && (wait ? <span>{wait}</span> : <UpdateButton />)}
    </footer>
  )
}
