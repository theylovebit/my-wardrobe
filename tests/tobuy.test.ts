import { expect, test } from 'vitest'
import { isIdea, moveOne, splitNote, tick, type Wanted, wish } from '../src/tobuy'

const jacket = (amount: number, got = 0): Wanted => ({ id: 'a', name: 'Jacket', kind: 'jacket', owned: false, details: { Color: 'Black' }, photo: 'a.webp', to_buy: { amount, got, note: '' } })

test('ticking counts up to the amount and then starts over', () => {
  expect(tick(jacket(2)).to_buy.got).toBe(1)
  expect(tick(jacket(2, 1)).to_buy.got).toBe(2)
  expect(tick(jacket(2, 2)).to_buy.got).toBe(0)
})

test('the last piece moves as itself, earlier ones as new pieces', () => {
  expect(moveOne(jacket(1, 1), 'b')).toEqual({ piece: { ...jacket(1), owned: true, to_buy: null, details: { Color: 'Black' } } })
  const { piece, rest } = moveOne(jacket(3, 2), 'b')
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
