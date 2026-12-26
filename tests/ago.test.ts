import { expect, test } from 'vitest'
import { ago } from '../src/ago'

test('times are told in a few words', () => {
  const now = new Date(2027, 0, 2, 9, 30)
  const at = (...t: [number, number, number, number, number]) => ago(new Date(...t).toISOString(), now)
  expect(at(2027, 0, 2, 9, 30)).toBe('Just now')
  // The clock of the server can be a little ahead.
  expect(at(2027, 0, 2, 9, 31)).toBe('Just now')
  expect(at(2027, 0, 2, 9, 5)).toBe('25 min ago')
  expect(at(2027, 0, 2, 0, 10)).toBe('9 h ago')
  expect(at(2027, 0, 1, 23, 50)).toBe('Yesterday')
  expect(at(2026, 11, 31, 12, 0)).toContain('2026')
})
