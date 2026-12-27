import { expect, test } from 'vitest'
import { backOnList, completes, costLeft, costOf, gotOne, history, isIdea, money, readPrice, splitNote, type Wanted, wish } from '../src/tobuy'

const jacket = (amount: number, got = 0): Wanted => ({ id: 'a', name: 'Jacket', kind: 'jacket', owned: false, details: { Color: 'Black' }, photo: 'a.webp', to_buy: { amount, got, note: '' } })

test('a bought piece moves as itself, and more of them stay on the list', () => {
  expect(gotOne(jacket(1, 1), 'b', '2026-12-26')).toEqual({ piece: { ...jacket(1), owned: true, to_buy: null, favorite: false, bought: { on: '2026-12-26' } } })
  const { piece, rest } = gotOne(jacket(3, 2), 'b', '2026-12-26')
  expect(piece).toMatchObject({ id: 'a', owned: true, photo: 'a.webp', to_buy: null })
  expect(rest).toMatchObject({ id: 'b', owned: false, photo: null, to_buy: { amount: 2, got: 1 } })
  // A future piece that was never on the list stays a favorite.
  expect(gotOne({ ...jacket(1), to_buy: null, favorite: true }, 'b', '2026-12-26').piece).toMatchObject({ owned: true, favorite: true })
})

test('a piece completes the future fits that miss nothing else', () => {
  const [a, b, c] = [jacket(1), { ...jacket(1), id: 'b' }, { ...jacket(1), id: 'c', owned: true, to_buy: null }]
  const fit = (id: string, pieces: string[], future = true) => ({ id, name: id, future, pieces })
  const fits = [fit('one', ['a', 'c']), fit('two', ['a', 'b']), fit('normal', ['a'], false), fit('owned', ['c'])]
  expect(completes(a!, fits, [a!, b!, c!]).map((o) => o.id)).toEqual(['one'])
})

test('a future fit adds up the prices it knows', () => {
  expect(costOf([{ ...jacket(1), to_buy: { amount: 2, got: 0, note: '', price: 40 } }, jacket(1), { ...jacket(1), to_buy: null }])).toEqual({ total: 40, unknown: 2 })
})

test('a link is taken out of the note, and only web links count', () => {
  expect(splitNote('Olive https://shop.example/x?a=1 size 32')).toEqual({ text: 'Olive  size 32', link: 'https://shop.example/x?a=1' })
  expect(splitNote('javascript:alert(1)').link).toBeUndefined()
})

test('a piece from future fits is told apart from a plain line on the list', () => {
  const plain = jacket(1)
  const fits = [{ id: 'f', name: 'Fit', future: true, pieces: ['a'] }]
  expect(isIdea(plain, [])).toBe(false)
  expect(isIdea(plain, fits)).toBe(true)
  expect(isIdea(wish({ ...plain, to_buy: null }), [])).toBe(true)
  expect(isIdea({ ...plain, owned: true, to_buy: null }, fits)).toBe(false)
})

test('the total counts what is still to buy, and says what has no price', () => {
  const priced = (price: number | undefined, amount: number, got: number) => ({ ...jacket(amount, got), to_buy: { amount, got, note: '', price } })
  expect(costLeft([priced(60, 2, 1), priced(19.9, 1, 0), priced(100, 1, 1), priced(undefined, 3, 1)])).toEqual({ total: 79.9, unknown: 2 })
})

test('prices are read with a comma, a point or a currency sign', () => {
  expect(['59,90', '€ 59.9', '1200', '60 €', '0'].map(readPrice)).toEqual([59.9, 59.9, 1200, 60, 0])
  expect(['1.299,00', '1.299', '1,299.50', '€ 1 299', '12.345,6', '1299.-'].map(readPrice)).toEqual([1299, 1299, 1299.5, 1299, 12345.6, 1299])
  expect(['', 'cheap', '1.2.3', '12-15'].map(readPrice)).toEqual([undefined, undefined, undefined, undefined])
  expect([money(60, 'EU'), money(59.9, 'UK'), money(1200, 'US')]).toEqual(['€60', '£59.90', '$1,200'])
})

test('the history has only what came from the list, the newest first', () => {
  const item = (id: string, bought?: { on: string; price?: number }) => ({ ...jacket(1), id, owned: true, to_buy: null, bought })
  const { list, spent } = history([item('a', { on: '2026-11-02', price: 20 }), item('b'), item('c', { on: '2026-12-01' }), { ...item('d', { on: '2026-12-05', price: 5 }), owned: false }])
  expect(list.map((i) => i.id)).toEqual(['c', 'a'])
  expect(spent).toBe(20)
})

test('a piece that was marked as bought by mistake goes back as it was', () => {
  const wanted: Wanted = { ...jacket(1), favorite: true, to_buy: { amount: 1, got: 0, note: 'Olive', price: 40, idea: true } }
  const { piece } = gotOne(wanted, 'new', '2026-12-27')
  expect(backOnList(piece)).toMatchObject({ owned: false, bought: null, favorite: true, to_buy: { amount: 1, got: 0, note: 'Olive', price: 40, idea: true } })
  expect(backOnList({ ...piece, bought: { on: '2026-12-01' } }).to_buy).toEqual({ amount: 1, got: 0, note: '' })
})
