import { expect, test } from 'vitest'
import { birthdayText, comingUp, daysIn, type Event, eventsOn, MONTHS, withOwn } from '../src/events'

const event = (name: string, day: string, part: Partial<Event> = {}): Event => ({ id: name, name, day, kind: 'event', yearly: false, ...part })
const birthday = { kind: 'birthday', yearly: true } as const

test('yearly days come back, and others do not', () => {
  const all = [event('Wedding', '2026-05-02'), event('Sam', '1999-05-02', birthday)]
  expect(eventsOn(all, '2026-05-02').map((e) => e.name)).toEqual(['Sam', 'Wedding'])
  expect(eventsOn(all, '2027-05-02').map((e) => e.name)).toEqual(['Sam'])
})

test('a birthday on 29 February is never skipped or doubled', () => {
  const all = withOwn([], '02-29')
  const days = (year: number) => ['02-28', '02-29', '03-01'].filter((d) => eventsOn(all, `${year}-${d}`).length)
  expect([days(2027), days(2028)]).toEqual([['02-28'], ['02-29']])
})

test('what comes up goes over the end of the year', () => {
  const all = withOwn([event('Party', '2026-12-31'), event('Later', '2027-03-01')], '01-02')
  expect(comingUp(all, '2026-12-26', 10).map((c) => [c.day, c.event.name])).toEqual([['2026-12-31', 'Party'], ['2027-01-02', 'Your birthday']])
  expect(comingUp(withOwn([]), '2026-12-26', 10)).toEqual([])
})

test('a birthday is a day and a month', () => {
  expect([MONTHS.length, daysIn(1), daysIn(3), birthdayText('03-05')]).toEqual([12, 29, 30, '5 March'])
})
