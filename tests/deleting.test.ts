import { expect, test } from 'vitest'
import { askDelete } from '../src/deleting'
import type { Post } from '../src/post'
import { BUILT_IN_TYPES } from '../src/wardrobe'

const piece = (id: string, kind: string, details = {}) => ({ id, kind, name: id, owned: true, photo: null, details })
const tee = piece('tee', 'tee', { Color: 'White' })
const jeans = piece('jeans', 'jeans')
const cap = piece('cap', 'watch')
const fit = (id: string, pieces: string[]) => ({ id, name: id, future: false, pieces })
const post = (id: string, more: Partial<Post>): Post => ({ id, name: id, caption: '', photo: 'x', pieces: [], created_at: '2026-12-27', ...more })
const outfits = [fit('Easy', ['tee', 'jeans']), fit('Sunday', ['tee', 'cap'])]

test('says that a post goes when several pieces leave nothing in it', () => {
  const data = { outfits, types: BUILT_IN_TYPES, posts: [post('p', { outfit_id: 'Easy' })] }
  expect(askDelete([tee, jeans], data)).toBe('Delete these 2 pieces? They also come out of your fits. Nothing is left to show in the post of: Easy, so that is deleted too.')
  expect(askDelete([tee], data)).toBe('Delete “tee”? It also comes out of: Easy, Sunday. Your posts change too.')
  expect(askDelete([cap], data)).toBe('Delete “cap”? It also comes out of: Sunday.')
})

test('says that a question to friends keeps the piece', () => {
  const second = { photo: 'y', names: ['Easy', 'Sunday'] as [string, string] }
  const ask = (more: Partial<Post>, i = tee) => askDelete([i], { outfits, types: BUILT_IN_TYPES, posts: [post('q', more)] })
  expect(ask({ second: { ...second, pieces: [{ type: 'T-shirt', color: 'White' }] }, pieces: [{ type: 'Watch', x: 0, y: 0, w: 1, h: 1, turn: 0 }] })).toContain('keeps its pictures')
  // Another T-shirt is not this one.
  expect(ask({ second: { ...second, pieces: [{ type: 'T-shirt', color: 'Red' }] }, pieces: [{ type: 'Watch', x: 0, y: 0, w: 1, h: 1, turn: 0 }] })).not.toContain('keeps its pictures')
  // Older questions only know the names of their fits.
  expect(ask({ second })).toContain('keeps its pictures')
  expect(ask({ second }, piece('belt', 'belt'))).not.toContain('keeps its pictures')
})
