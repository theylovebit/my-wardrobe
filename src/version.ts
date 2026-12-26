declare const __VERSION__: { number: number; date: string }

/** The version of the app that is running, set when it was built. */
export const VERSION = __VERSION__

const day = new Date(`${VERSION.date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const VERSION_TEXT = `Version ${VERSION.number || 'test'}, ${day}`

/** Asks the website whether there is something newer. Undefined if it cannot be reached. */
export async function newerOnline(): Promise<boolean | undefined> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}version.json?now=${Date.now()}`, { cache: 'no-store' })
    if (!answer.ok) return undefined
    return ((await answer.json()) as { number: number }).number > VERSION.number
  } catch {
    return undefined
  }
}

/** Starts the newest version. The offline copy has to be replaced first, or the old one would open again. */
export async function updateNow() {
  try {
    const worker = navigator.serviceWorker
    const copy = await worker?.getRegistration()
    if (copy) {
      const replaced = new Promise((ok) => worker.addEventListener('controllerchange', ok, { once: true }))
      await copy.update()
      if (copy.installing || copy.waiting) await Promise.race([replaced, new Promise((ok) => setTimeout(ok, 15_000))])
    }
  } catch {
    // Without a connection, or without an offline copy, reloading is all there is to do.
  }
  location.reload()
}
