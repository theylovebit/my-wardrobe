import { dateOf, dayKey } from './calendar'

/** Something in the person's own calendar. Nobody else can see it. */
export interface Event {
  id: string
  /** The day, or for something yearly any of its days. */
  day: string
  name: string
  kind: 'event' | 'birthday'
  yearly: boolean
}
/** The person's own birthday, which is a setting and not an event. */
export const OWN_BIRTHDAY = 'own-birthday'

/** The day in a year. A birthday on 29 February comes a day early when that day is missing. */
function inYear(monthDay: string, year: number): string {
  const leap = new Date(year, 1, 29).getMonth() === 1
  return `${year}-${monthDay === '02-29' && !leap ? '02-28' : monthDay}`
}
const isOn = (e: Event, day: string) => (e.yearly ? inYear(e.day.slice(5), Number(day.slice(0, 4))) === day : e.day === day)

/** Adds the person's own birthday, written like 03-14, to what they put in the calendar. */
export const withOwn = (events: Event[], birthday?: string): Event[] => (birthday ? [{ id: OWN_BIRTHDAY, day: `2000-${birthday}`, name: 'Your birthday', kind: 'birthday', yearly: true }, ...events] : events)

/** What is on a day, birthdays first. */
export const eventsOn = (events: Event[], day: string) => events.filter((e) => isOn(e, day)).sort((a, b) => Number(b.kind === 'birthday') - Number(a.kind === 'birthday') || a.name.localeCompare(b.name))

/** What comes up from a day on, soonest first. */
export function comingUp(events: Event[], from: string, days: number): { day: string; event: Event }[] {
  const date = dateOf(from)
  return Array.from({ length: days }, () => {
    const day = dayKey(date)
    date.setDate(date.getDate() + 1)
    return eventsOn(events, day).map((event) => ({ day, event }))
  }).flat()
}

/** How many days before an event the first page shows it, unless someone chooses otherwise. */
export const REMIND = 3
export const REMINDERS = [
  { days: 0, name: 'On the day' },
  { days: 1, name: '1 day before' },
  { days: 3, name: '3 days before' },
  { days: 7, name: 'A week before' },
]

export const MONTHS = Array.from({ length: 12 }, (_, n) => new Date(2000, n, 1).toLocaleDateString('en-GB', { month: 'long' }))
/** How many days a birthday can choose from, with 29 in February. */
export const daysIn = (month: number) => new Date(2000, month + 1, 0).getDate()
export const birthdayText = (birthday: string) => `${Number(birthday.slice(3))} ${MONTHS[Number(birthday.slice(0, 2)) - 1]}`
