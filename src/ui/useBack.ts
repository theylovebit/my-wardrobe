import { useEffect, useRef } from 'react'

/**
 * Makes the phone's back button close an open sheet instead of leaving the page.
 * Each open sheet has its own step in the browser history.
 */
const open = new Set<string>()
let leaving = false
const top = () => (history.state as { sheet?: string } | null)?.sheet
function stepBack() {
  leaving = true
  history.back()
}

addEventListener('popstate', () => {
  leaving = false
  // A step whose sheet is long closed, for example after a page was opened from it.
  const id = top()
  if (id && !open.has(id)) stepBack()
})

/** onBack can give false to stay open. */
export function useBack(onBack: () => unknown) {
  const latest = useRef(onBack)
  latest.current = onBack

  useEffect(() => {
    const id = crypto.randomUUID()
    let entered = false
    const enter = () => {
      if (leaving) return
      removeEventListener('popstate', enter)
      if (entered || !open.has(id)) return
      entered = true
      const under = top()
      if (under && !open.has(under)) history.replaceState({ sheet: id }, '')
      else history.pushState({ sheet: id }, '')
    }
    const follow = () => {
      // An older sheet below this one, or the page itself, is showing now.
      const order = [...open]
      // With three sheets, closing the third shows the second, and the first is still covered.
      const covered = order.indexOf(top() ?? '') > order.indexOf(id)
      if (entered && !leaving && top() !== id && !covered && latest.current() === false) history.pushState({ sheet: id }, '')
    }
    open.add(id)
    // Waits while the step of a sheet that just closed is still being undone.
    addEventListener('popstate', enter)
    addEventListener('popstate', follow)
    enter()
    return () => {
      open.delete(id)
      removeEventListener('popstate', enter)
      removeEventListener('popstate', follow)
      setTimeout(() => top() === id && !leaving && stepBack())
    }
  }, [])
}
