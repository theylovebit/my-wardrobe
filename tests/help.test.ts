import { expect, test } from 'vitest'
import { AREAS, GUIDED, QUESTIONS, searchHelp } from '../src/help'

test('the help finds answers by any of their words', () => {
  const asks = (text: string) => searchHelp(text).groups.flatMap((g) => g.questions.map((q) => q.ask))
  expect(asks('PASSWORD forgot')).toEqual(['I forgot my password.'])
  // Quotes on a keyboard are straight, and in the text they are not.
  expect(asks("isn't cut out")).toHaveLength(1)
  expect(searchHelp('budget').areas.map((a) => a.id)).toContain('buy')
  expect(searchHelp('ruler').signs.map((s) => s.name)).toEqual(['Ruler'])
  expect(searchHelp('zebra')).toEqual({ areas: [], signs: [], groups: [] })
})

test('without a word there is everything, and guides are short', () => {
  const all = searchHelp('  ')
  expect([all.areas.length, all.groups.length]).toEqual([AREAS.length, QUESTIONS.length])
  expect(GUIDED).toHaveLength(8)
  for (const a of AREAS.filter((a) => GUIDED.includes(a.id))) expect(a.points).toHaveLength(3)
})
