import { expect, test } from 'vitest'
import { comingDays, dayKey, dayName, monthDays, withoutOutfit } from '../src/calendar'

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
  const plans = { '2026-12-01': 'a', '2027-01-03': 'a', '2026-12-31': 'a', '2027-01-01': 'b' }
  expect(comingDays(plans, 'a', '2026-12-26')).toEqual(['2026-12-31', '2027-01-03'])
  expect(withoutOutfit(plans, 'a')).toEqual({ '2027-01-01': 'b' })
})
