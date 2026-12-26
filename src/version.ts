declare const __VERSION__: { number: number; date: string }

/** The version of the app that is running, set when it was built. */
export const VERSION = __VERSION__

export const dateText = (date: string) => new Date(`${date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const VERSION_TEXT = `Version ${VERSION.number || 'test'}, ${dateText(VERSION.date)}`

/** The number of a newer version, 0 if this is the newest, or undefined if the website cannot be reached. */
export async function newerOnline(): Promise<number | undefined> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}version.json?now=${Date.now()}`, { cache: 'no-store' })
    if (!answer.ok) return undefined
    const { number } = (await answer.json()) as { number: number }
    return number > VERSION.number ? number : 0
  } catch {
    return undefined
  }
}

/** Gets the newest version into the offline copy, or the old one would open again. */
async function replaceCopy() {
  try {
    const worker = navigator.serviceWorker
    const copy = await worker?.getRegistration()
    if (!copy) return
    const replaced = new Promise((ok) => worker.addEventListener('controllerchange', ok, { once: true }))
    await copy.update()
    if (copy.installing || copy.waiting) await Promise.race([replaced, new Promise((ok) => setTimeout(ok, 15_000))])
  } catch {
    // Without a connection, or without an offline copy, reloading is all there is to do.
  }
}

/** Starts the newest version. */
export async function updateNow() {
  await replaceCopy()
  location.reload()
}

// Someone who comes back from Google or from an email is still being signed in, which a reload would break.
const signingIn = /access_token|error|type=|code=/.test(location.hash + location.search)
let touched = false
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (touched = true), { capture: true, once: true })

/**
 * Starts a version that was already out when the app was opened, unless the person is doing something by now.
 * Gives false if it stays. It is tried once for each version, so it can never go round in circles.
 */
export async function updateOnOpening(number: number): Promise<boolean> {
  const tried = 'tried-version'
  if (touched || signingIn || sessionStorage.getItem(tried) === String(number)) return false
  sessionStorage.setItem(tried, String(number))
  await replaceCopy()
  if (touched) return false
  location.reload()
  return true
}
