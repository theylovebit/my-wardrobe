/** How long ago something was, in a few words. */
export function ago(time: string, now = new Date()): string {
  const then = new Date(time)
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (then >= midnight) return `${Math.floor(minutes / 60)} h ago`
  if (then >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)) return 'Yesterday'
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'long', ...(then.getFullYear() !== now.getFullYear() && { year: 'numeric' }) })
}
