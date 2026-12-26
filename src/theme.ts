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

/** Colors the page, and remembers it on this device so that the next start has the right colors at once. */
export function applyColors(change: { look?: string; theme?: Theme } = {}) {
  if (change.look) localStorage.setItem('look', change.look)
  if (change.theme) localStorage.setItem('theme', change.theme)
  const page = document.documentElement
  page.dataset.look = localStorage.getItem('look') ?? 'dark'
  page.dataset.theme = localStorage.getItem('theme') ?? 'berry'
  // The bar of the phone takes the color of the page.
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
}
