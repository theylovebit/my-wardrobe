import { expect, test } from 'vitest'
import { mayHoldPicture } from '../src/pictures'

test('files and links can hold a picture, and dragged text cannot', () => {
  expect(mayHoldPicture(['Files'])).toBe(true)
  expect(mayHoldPicture(['text/x-moz-url', 'text/uri-list', 'text/html'])).toBe(true)
  expect(mayHoldPicture(['text/plain', 'text/html'])).toBe(false)
})
