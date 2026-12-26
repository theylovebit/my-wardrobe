import { expect, test } from 'vitest'
import { backgroundCss, backgroundSvg, PATTERNS, withoutLink } from '../src/background'

test('only real colors and known patterns end up in the picture', () => {
  const bad = backgroundSvg({ kind: 'pattern', a: '"/><script>', b: 'red', pattern: 'constructor' as never, size: 1 })
  expect(bad).not.toContain('script')
  expect(bad).toContain('circle')
  for (const p of PATTERNS) expect(backgroundSvg({ kind: 'pattern', a: '#112233', b: '#445566', pattern: p.id })).toContain('#445566')
})

test('a photo shows by its link, which is never saved', () => {
  const photo = { kind: 'photo' as const, photo: 'me/a.jpg', photoUrl: 'blob:x', soft: true }
  expect(backgroundCss(photo)).toContain('url("blob:x")')
  expect(withoutLink(photo)).toEqual({ kind: 'photo', photo: 'me/a.jpg', soft: true })
  expect(backgroundCss({ kind: 'plain', a: '#112233' })).toBe('#112233')
})
