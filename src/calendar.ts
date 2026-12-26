/** Which outfit is planned for which day. Days are written like 2026-12-31, in the person's own time zone. */
export type Plans = Record<string, string>

const two = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
/** Midday, so that a change to or from summer time never moves the date. */
export const dateOf = (day: string) => new Date(`${day}T12:00`)
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The days of a month, with an empty place for each weekday before the first. Weeks start on Monday. */
export function monthDays(year: number, month: number): (string | undefined)[] {
  const before = (new Date(year, month, 1).getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  return [...Array<undefined>(before).fill(undefined), ...Array.from({ length: count }, (_, i) => dayKey(new Date(year, month, i + 1)))]
}

export function dayName(day: string, today: string): string {
  const tomorrow = dateOf(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  if (day === today) return 'Today'
  if (day === dayKey(tomorrow)) return 'Tomorrow'
  return dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }).replace(',', '')
}

/** The days from today on for which an outfit is planned, soonest first. */
export const comingDays = (plans: Plans, outfitId: string, today: string) =>
  Object.keys(plans).filter((d) => plans[d] === outfitId && d >= today).sort()

export function withoutOutfit(plans: Plans, outfitId: string): Plans {
  return Object.fromEntries(Object.entries(plans).filter(([, id]) => id !== outfitId))
}
