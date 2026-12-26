import { useEffect, useState } from 'react'

/** Whether a newer version of the app was downloaded while this one is open. It starts after a reload. */
export function useUpdate() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const worker = navigator.serviceWorker
    // Without one in charge this is the first visit, and its arrival is not an update.
    if (!worker?.controller) return
    const changed = () => setReady(true)
    const look = () => {
      if (document.visibilityState === 'visible') void worker.getRegistration().then((r) => r?.update()).catch(() => {})
    }
    worker.addEventListener('controllerchange', changed)
    document.addEventListener('visibilitychange', look)
    const timer = setInterval(look, 20 * 60_000)
    return () => {
      worker.removeEventListener('controllerchange', changed)
      document.removeEventListener('visibilitychange', look)
      clearInterval(timer)
    }
  }, [])
  return ready
}
