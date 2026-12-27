import { expect, test } from 'vitest'
import { comingDays, dayKey, dayName, isReady, monthDays, readPlans, weekOf, withoutEvent, withoutOutfit, withoutPlan, withPlan } from '../src/calendar'

test('months start on the right weekday and have the right length', () => {
  const december = monthDays(2026, 11)
  expect(december.slice(0, 2)).toEqual([undefined, '2026-12-01'])
  expect(december.at(-1)).toBe('2026-12-31')
  expect(monthDays(2028, 1).filter(Boolean)).toHaveLength(29)
  expect(monthDays(2027, 7)[6]).toBe('2027-08-01')
})

test('days have friendly names, also across a new year', () => {
  expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  expect(dayName('2026-12-31', '2026-12-31')).toBe('Today')
  expect(dayName('2027-01-01', '2026-12-31')).toBe('Tomorrow')
  expect(dayName('2027-01-02', '2026-12-31')).toContain('2027')
})

test('plans know the coming days of a fit and forget a deleted one', () => {
  const [a, b] = [{ outfit: 'a' }, { outfit: 'b' }]
  const plans = { '2026-12-01': [a], '2027-01-03': [b, a], '2026-12-31': [a], '2027-01-01': [b] }
  expect(comingDays(plans, 'a', '2026-12-26')).toEqual(['2026-12-31', '2027-01-03'])
  expect(withoutOutfit(plans, 'a')).toEqual({ '2027-01-01': [b], '2027-01-03': [b] })
})

test('a day holds several fits, each once, and a day without any is gone', () => {
  const day = '2026-12-31'
  let plans = withPlan(withPlan({}, day, { outfit: 'a' }), day, { outfit: 'b', event: 'dinner' })
  plans = withPlan(plans, day, { outfit: 'a', worn: true })
  expect(plans).toEqual({ [day]: [{ outfit: 'a', worn: true }, { outfit: 'b', event: 'dinner' }] })
  expect(withoutPlan(withoutPlan(plans, day, 'a'), day, 'b')).toEqual({})
  expect(withoutEvent(plans, 'dinner')[day]![1]).toEqual({ outfit: 'b', event: null })
})

test('an event is ready with a fit of its own, or one that is for nothing special', () => {
  const plans = { '2026-12-31': [{ outfit: 'a', event: 'dinner' }], '2027-01-01': [{ outfit: 'a' }], '2027-01-03': [{ outfit: 'empty' }] }
  const fits = [{ id: 'a', pieces: ['tee'] }, { id: 'empty', pieces: [] }]
  expect(isReady(plans, fits, '2026-12-31', 'dinner')).toBe(true)
  expect(isReady(plans, fits, '2026-12-31', 'party')).toBe(false)
  expect(isReady(plans, fits, '2027-01-01', 'party')).toBe(true)
  expect(isReady(plans, fits, '2027-01-02', 'party')).toBe(false)
  // All pieces of this one are deleted.
  expect(isReady(plans, fits, '2027-01-03', 'party')).toBe(false)
})

test('plans kept by an older version of the app still count', () => {
  expect(readPlans({ '2026-12-01': 'a', '2026-12-02': 'b', '2026-12-03': [{ outfit: 'c' }] }, { '2026-12-01': ['tee'] })).toEqual({ '2026-12-01': [{ outfit: 'a', worn: true }], '2026-12-02': [{ outfit: 'b', worn: false }], '2026-12-03': [{ outfit: 'c' }] })
})

test('a week runs from Monday to Sunday, also across a new year', () => {
  expect(weekOf('2026-12-31')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  expect(weekOf('2027-01-03')[0]).toBe('2026-12-28')
})
