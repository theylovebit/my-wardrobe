import { expect, test } from 'vitest'
import { costLeft, history, isIdea, money, moveOne, readPrice, splitNote, tick, type Wanted, wish } from '../src/tobuy'

const jacket = (amount: number, got = 0): Wanted => ({ id: 'a', name: 'Jacket', kind: 'jacket', owned: false, details: { Color: 'Black' }, photo: 'a.webp', to_buy: { amount, got, note: '' } })

test('ticking counts up to the amount and then starts over', () => {
  expect(tick(jacket(2)).to_buy.got).toBe(1)
  expect(tick(jacket(2, 1)).to_buy.got).toBe(2)
  expect(tick(jacket(2, 2)).to_buy.got).toBe(0)
})

test('the last piece moves as itself, earlier ones as new pieces', () => {
  expect(moveOne(jacket(1, 1), 'b', '2026-12-26')).toEqual({ piece: { ...jacket(1), owned: true, to_buy: null, favorite: false, bought: { on: '2026-12-26' } } })
  const { piece, rest } = moveOne(jacket(3, 2), 'b', '2026-12-26')
  expect(piece).toMatchObject({ id: 'b', owned: true, photo: null, to_buy: null })
  expect(rest).toMatchObject({ id: 'a', owned: false, photo: 'a.webp', to_buy: { amount: 2, got: 1 } })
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
