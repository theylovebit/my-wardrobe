import { expect, test } from 'vitest'
import { nextName } from '../src/names'
import { type Outfit, searchFits } from '../src/outfit'
import { fitIdeas, occasionOf, suggestedTags, tagsOf, withTags } from '../src/tags'
import { blankItem, BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const TYPES = BUILT_IN_TYPES
const piece = (id: string, kind: string, details: Record<string, string> = {}): Item => ({ ...blankItem(), id, name: id, kind, details })
const ITEMS = [
  piece('tee', 'tee'), piece('jeans', 'jeans'), piece('coat', 'coat', { Season: 'Fall, Winter' }), piece('shorts', 'shorts', { Season: 'Summer' }),
  piece('suit', 'blazer', { Occasion: 'Formal' }), piece('trousers', 'pants', { Occasion: 'Formal, Work' }), piece('silk', 'shirt', { Occasion: 'Party' }),
]
const fit = (id: string, pieces: string[], more: Partial<Outfit> = {}): Outfit => ({ id, name: id, future: false, pieces, ...more })
const tags = (...ids: string[]) => suggestedTags(ITEMS.filter((i) => ids.includes(i.id)), TYPES)

test('tags come from what most of the pieces are for', () => {
  expect(tags('coat', 'jeans', 'tee')).toEqual(['Fall', 'Winter', 'Everyday'])
  expect(tags('suit', 'trousers')).toEqual(['Formal'])
  expect(tags('silk', 'jeans', 'tee', 'shorts')).toContain('Everyday')
  expect(tags()).toEqual([])
})

test('tags that were chosen replace the suggested ones, also when all are taken away', () => {
  expect(tagsOf(fit('a', ['coat']), ITEMS, TYPES)).toContain('Winter')
  expect(tagsOf(fit('a', ['coat'], { tags: ['Date'] }), ITEMS, TYPES)).toEqual(['Date'])
  expect(tagsOf(fit('a', ['coat'], { tags: [] }), ITEMS, TYPES)).toEqual([])
})

test('a filter takes any of the seasons and any of the occasions', () => {
  const fits = [fit('a', [], { tags: ['Winter', 'Work'] }), fit('b', [], { tags: ['Summer', 'Work'] }), fit('c', [], { tags: ['Winter', 'Party'] })]
  const ids = (...picked: string[]) => withTags(fits, ITEMS, TYPES, picked).map((f) => f.id)
  expect([ids(), ids('Winter'), ids('Winter', 'Summer', 'Work'), ids('Fall')]).toEqual([['a', 'b', 'c'], ['a', 'c'], ['a', 'b'], []])
})

test('the search finds the description and the tags of a fit', () => {
  const fits = [fit('a', ['tee'], { note: 'With the red bag' }), fit('b', ['jeans'], { tags: ['Date'] })]
  expect(searchFits(fits, ITEMS, TYPES, 'red BAG').map((f) => f.id)).toEqual(['a'])
  expect(searchFits(fits, ITEMS, TYPES, 'date').map((f) => f.id)).toEqual(['b'])
})

test('the name of an event says what to wear', () => {
  const of = (name: string, kind: 'event' | 'birthday' = 'event') => occasionOf({ name, kind })
  expect([of('Wedding of a friend'), of('Dinner date'), of('Birthday party'), of('Job interview'), of('Gym'), of('My sister', 'birthday'), of('Dentist')]).toEqual(['Formal', 'Date', 'Party', 'Work', 'Sport', 'Party', undefined])
})

test('ideas for an event start with fits made for it, in the right season', () => {
  const fits = [
    fit('easy', ['tee', 'jeans'], { tags: ['Everyday'] }), fit('summer', ['suit'], { tags: ['Summer', 'Formal'] }), fit('winter', ['suit', 'trousers'], { tags: ['Winter', 'Formal'] }),
    fit('party', ['silk'], { tags: ['Party'] }), fit('empty', [], { tags: ['Formal'] }),
  ]
  const ids = (day: string, occasion?: string) => fitIdeas(fits, ITEMS, TYPES, { day, occasion }).map((f) => f.id)
  expect(ids('2026-12-31', 'Formal')).toEqual(['winter', 'summer', 'party'])
  expect(ids('2027-07-01', 'Formal')[0]).toBe('summer')
  expect(ids('2026-12-31', 'Sport')).toEqual([])
  expect(ids('2026-12-31')).not.toContain('summer')
})

test('another version gets the next free number', () => {
  expect([nextName('Friday dinner', []), nextName('Friday dinner 2', ['friday dinner 3']), nextName('Look 1999', [])]).toEqual(['Friday dinner 2', 'Friday dinner 4', 'Look 1999 2'])
})
