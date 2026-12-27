import { expect, test } from 'vitest'
import { checkName, type Collection, collectionsOf, withMembers, withoutMember } from '../src/collections'
import { goesWith, similarTo } from '../src/matches'
import { BUILT_IN_TYPES, type Item } from '../src/wardrobe'

const item = (id: string, kind: string, details: Item['details'] = {}, owned = true): Item => ({ id, name: id, kind, owned, details, photo: null })
const now = new Date(2026, 3, 15)
const names = (piece: Item, items: Item[]) => goesWith(piece, items, BUILT_IN_TYPES, { now }).map((i) => i.id)

test('what goes well with a piece fits its type, color and season', () => {
  const tee = item('tee', 'tee', { Color: 'Red' })
  const all = [
    tee, item('other tee', 'tee'), item('jeans', 'jeans'), item('green pants', 'pants', { Color: 'Green' }), item('jacket', 'jacket', { Color: 'Black' }),
    item('sneakers', 'sneakers', { Color: 'White' }), item('bikini', 'swimsuit'), item('tie', 'tie'), item('wish', 'boots', {}, false),
  ]
  expect(new Set(names(tee, all))).toEqual(new Set(['jeans', 'jacket', 'sneakers']))
  expect(names(item('dress', 'dress'), all)).not.toContain('jeans')
  expect(names(item('scarf', 'scarf', { Season: 'Winter' }), [item('shorts', 'shorts', { Season: 'Summer' }), item('coat', 'coat', { Season: 'Winter' })])).toEqual(['coat'])
  expect(names(item('sandals', 'sandals'), [item('socks', 'socks')])).toEqual([])
})

test('one kind never fills the whole list', () => {
  const all = [...Array.from({ length: 9 }, (_, n) => item(`jeans ${n}`, 'jeans')), item('sneakers', 'sneakers')]
  expect(names(item('tee', 'tee'), all)).toHaveLength(3)
})

test('collections take things in and out, and know their names', () => {
  const [a, b]: Collection[] = [{ id: 'a', name: 'Trip', holds: 'pieces', members: ['1'] }, { id: 'b', name: 'Looks', holds: 'ideas', members: [] }]
  const all = withMembers([a!, b!], 'a', ['1', '2'], true)
  expect(all[0]!.members).toEqual(['1', '2'])
  expect(withMembers(all, 'a', ['1'], false)[0]!.members).toEqual(['2'])
  expect(withoutMember(all, '2')[0]!.members).toEqual(['1'])
  expect(collectionsOf(all, 'pieces', [{ id: '2' }]).map((c) => c.things)).toEqual([[{ id: '2' }]])
  // Everything in it belongs to another page.
  expect(collectionsOf(all, 'pieces', [{ id: '9' }])).toEqual([])
  expect(collectionsOf(all, 'ideas', [])).toHaveLength(1)
  expect(checkName('  My   trip ', all)).toEqual({ name: 'My trip' })
  expect(checkName('trip', all)).toHaveProperty('problem')
  expect(checkName(' ', all)).toHaveProperty('problem')
})

test('similar pieces are the same kind in nearly the same color', () => {
  const of = (id: string, kind: string, Color?: string, owned = true): Item => ({ id, name: id, kind, owned, details: Color ? { Color } : {}, photo: null })
  const mine = [of('navy', 'jeans', 'Navy'), of('blue', 'jeans', 'Blue'), of('black', 'jeans', 'Black'), of('tee', 't-shirt', 'Blue'), of('wish', 'jeans', 'Blue', false)]
  expect(similarTo(of('new', 'jeans', 'Blue', false), mine).map((i) => i.id)).toEqual(['blue', 'navy'])
})

test('in a larger wardrobe, no piece is on every list and none is left out', () => {
  const of = (kind: string, ...colors: string[]) => colors.map((Color) => item(`${Color} ${kind}`, kind, { Color }))
  const all = [...of('tee', 'Black', 'White', 'Blue', 'Red', 'Grey'), ...of('jacket', 'Black', 'Brown', 'Blue', 'Grey'), ...of('jeans', 'Black', 'Blue', 'Grey', 'White'), ...of('sneakers', 'White', 'Black', 'Blue', 'Brown')]
  const lists = all.map((i) => names(i, all))
  for (const i of all) {
    const times = lists.filter((l) => l.includes(i.id)).length
    expect([i.id, times > 0, times < all.length * 0.8]).toEqual([i.id, true, true])
  }
  expect(names(all[0]!, all)).toEqual(lists[0])
})
