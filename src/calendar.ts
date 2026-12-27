/** A fit on a day. */
export interface Plan {
  outfit: string
  /** The event it is for, by its id. */
  event?: string | null
  worn?: boolean
}
/** The fits planned for each day. Days are written like 2026-12-31, in the person's own time zone. */
export type Plans = Record<string, Plan[]>

/** Plans from a copy that this device keeps. Older versions of the app kept one outfit for each day. */
export const readPlans = (kept: Record<string, string | Plan[]>, wears: Record<string, string[]>): Plans =>
  Object.fromEntries(Object.entries(kept).map(([day, plan]) => [day, typeof plan === 'string' ? [{ outfit: plan, worn: !!wears[day]?.length }] : plan]))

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

export function daysLater(day: string, by: number): string {
  const date = dateOf(day)
  date.setDate(date.getDate() + by)
  return dayKey(date)
}

/** The seven days around a day, from Monday on. */
export function weekOf(day: string): string[] {
  const monday = daysLater(day, -((dateOf(day).getDay() + 6) % 7))
  return WEEKDAYS.map((_, n) => daysLater(monday, n))
}

export function dayName(day: string, today: string): string {
  if (day === today) return 'Today'
  if (day === daysLater(today, 1)) return 'Tomorrow'
  return dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) }).replace(',', '')
}

/** The same in the middle of a sentence. */
export const dayInText = (day: string, today: string) => dayName(day, today).replace(/^To(day|morrow)/, 'to$1')

/** The days from today on for which an outfit is planned, soonest first. */
export const comingDays = (plans: Plans, outfitId: string, today: string) =>
  Object.keys(plans).filter((d) => d >= today && plans[d]!.some((p) => p.outfit === outfitId)).sort()

/** Sets the plans of a day. A day without any is left out. */
export function withDay(plans: Plans, day: string, fits: Plan[]): Plans {
  const { [day]: _before, ...rest } = plans
  return fits.length ? { ...rest, [day]: fits } : rest
}

/** Adds a fit to a day, or changes the one that is there already. */
export const withPlan = (plans: Plans, day: string, plan: Plan): Plans => {
  const fits = plans[day] ?? []
  return withDay(plans, day, fits.some((p) => p.outfit === plan.outfit) ? fits.map((p) => (p.outfit === plan.outfit ? plan : p)) : [...fits, plan])
}
export const withoutPlan = (plans: Plans, day: string, outfitId: string) => withDay(plans, day, (plans[day] ?? []).filter((p) => p.outfit !== outfitId))

export const withoutOutfit = (plans: Plans, outfitId: string) => Object.keys(plans).reduce((all, day) => withoutPlan(all, day, outfitId), plans)

/** The fits that were for an event stay on their days when it is deleted. */
export const withoutEvent = (plans: Plans, eventId: string): Plans =>
  Object.fromEntries(Object.entries(plans).map(([day, fits]) => [day, fits.map((p) => (p.event === eventId ? { ...p, event: null } : p))]))

/** Whether a fit is there for an event: one for it, or one that is for nothing special. A fit without any pieces left doesn't count. */
export const isReady = (plans: Plans, outfits: { id: string; pieces: string[] }[], day: string, eventId: string) =>
  !!plans[day]?.some((p) => (!p.event || p.event === eventId) && outfits.some((o) => o.id === p.outfit && o.pieces.length))
