/**
 * Phone keyboards cover the page, and most browsers do not tell the layout about it.
 * This keeps two CSS lengths up to date: --seen, the height that is left, and --covered, what is hidden at the bottom.
 */
export function followKeyboard() {
  const view = window.visualViewport
  if (!view) return
  const root = document.documentElement
  let before = view.height
  const update = () => {
    // Zooming in changes the same numbers, but hides nothing.
    if (view.scale > 1.01) return
    root.style.setProperty('--seen', `${view.height}px`)
    root.style.setProperty('--covered', `${Math.max(0, window.innerHeight - view.height - view.offsetTop)}px`)
    if (view.height < before - 80) requestAnimationFrame(showField)
    before = view.height
  }
  view.addEventListener('resize', update)
  view.addEventListener('scroll', update)
  // Moving to another field while the keyboard is already open.
  document.addEventListener('focusin', () => view.height < window.innerHeight - 80 && requestAnimationFrame(showField))
  update()
}

function showField() {
  const field = document.activeElement
  if (field instanceof HTMLInputElement && field.type !== 'file') field.scrollIntoView({ block: 'center' })
}
