export type Theme = 'berry' | 'forest' | 'ocean' | 'lavender' | 'honey' | 'mono'
/** The colors themselves are in style.css. */
export const THEMES: { id: Theme; name: string }[] = [
  { id: 'berry', name: 'Berry' },
  { id: 'forest', name: 'Forest' },
  { id: 'ocean', name: 'Ocean' },
  { id: 'lavender', name: 'Lavender' },
  { id: 'honey', name: 'Honey' },
  { id: 'mono', name: 'Mono' },
]

/** Whether the person asked their device for less motion. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Colors the page, and remembers it on this device so that the next start has the right colors at once. */
export function applyColors(change: { look?: string; theme?: Theme } = {}) {
  if (change.look) localStorage.setItem('look', change.look)
  if (change.theme) localStorage.setItem('theme', change.theme)
  const page = document.documentElement
  const look = localStorage.getItem('look') ?? 'dark'
  const theme = localStorage.getItem('theme') ?? 'berry'
  const color = () => {
    page.dataset.look = look
    page.dataset.theme = theme
    // The bar of the phone takes the color of the page.
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
  }
  const same = page.dataset.look === look && page.dataset.theme === theme
  // Only what the person changes by hand fades. At the start, the right colors are there at once.
  if (same || calm() || !document.querySelector('.shell') || !document.startViewTransition) color()
  else document.startViewTransition(color)
}
