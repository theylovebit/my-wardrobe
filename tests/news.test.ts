import { expect, test } from 'vitest'
import type { News } from '../src/data/social'
import { namesOf, partsOf } from '../src/news'
import { pinnedFirst, type Post } from '../src/post'

const NOW = Date.parse('2026-12-27T12:00:00Z')
const who = (name: string) => ({ id: name, username: name, name, open: true })
const news = (kind: News['kind'], by: string, days: number, more: Partial<News> = {}): News => ({ id: `${kind} ${by} ${more.postId} ${more.face}`, kind, who: who(by), at: new Date(NOW - days * 86_400_000).toISOString(), fresh: days < 1, ...more })

test('the same thing about one post is one line, within its part', () => {
  const parts = partsOf([
    news('like', 'Ana', 0, { postId: 'a' }),
    news('like', 'Bo', 0.1, { postId: 'a' }),
    news('like', 'Bo', 0.2, { postId: 'b' }),
    news('reaction', 'Ana', 2, { postId: 'a', face: 1 }),
    news('reaction', 'Ana', 2, { postId: 'a', face: 2 }),
    news('reaction', 'Bo', 3, { postId: 'a', face: 1 }),
    news('comment', 'Ana', 3, { postId: 'a', text: 'One' }),
    news('comment', 'Ana', 3, { postId: 'a', text: 'Two' }),
    news('vote', 'Ana', 3, { postId: 'q', choice: 1 }),
    news('vote', 'Bo', 3, { postId: 'q', choice: 2 }),
    news('follower', 'Ana', 20),
    news('follower', 'Bo', 21),
    news('like', 'Cy', 30, { postId: 'a' }),
  ], (n) => n.fresh, NOW)
  expect(parts.map((p) => [p.title, p.rows.map((r) => [r.kind, r.who.map((w) => w.id).join(), r.faces.join()])])).toEqual([
    ['New', [['like', 'Ana,Bo', ''], ['like', 'Bo', '']]],
    ['This week', [['reaction', 'Ana,Bo', '1,2'], ['comment', 'Ana', ''], ['comment', 'Ana', ''], ['vote', 'Ana', ''], ['vote', 'Bo', '']]],
    ['Earlier', [['follower', 'Ana', ''], ['follower', 'Bo', ''], ['like', 'Cy', '']]],
  ])
  expect(partsOf([], () => true)).toEqual([])
})

test('names read like a sentence', () => {
  const names = (...all: string[]) => namesOf(all.map(who))
  expect([names('Ana'), names('Ana', 'Bo'), names('Ana', 'Bo', 'Cy'), names('Ana', 'Bo', 'Cy', 'Di')]).toEqual(['Ana', 'Ana and Bo', 'Ana, Bo and Cy', 'Ana, Bo and 2 others'])
})

test('pinned posts come first, and the others keep their order', () => {
  const posts = ['a', 'b', 'c', 'd'].map((id) => ({ id, pinned_at: 'bd'.includes(id) ? '2026-12-27' : null }) as Post)
  expect(pinnedFirst(posts).map((p) => p.id).join('')).toBe('bdac')
})
