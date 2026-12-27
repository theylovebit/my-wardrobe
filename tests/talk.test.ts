import { beforeAll, expect, test } from 'vitest'
import { start } from './database'

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const [ANA, FRIEND, OTHER, STRANGER] = [1, 2, 3, 4].map(id) as [string, string, string, string]
const FIT = id(8)
const QUESTION = id(9)
let as: Awaited<ReturnType<typeof start>>
const rows = async (user: string, sql: string) => (await as(user, sql)).rows
const say = (user: string, text: string, post = FIT) => as(user, `insert into comments (post_id, text) values ('${post}', '${text}') returning id`)
const vote = (user: string, choice: number, post = QUESTION) => as(user, `insert into votes (post_id, choice) values ('${post}', ${choice}) on conflict (user_id, post_id) do update set post_id = excluded.post_id, choice = excluded.choice`)

beforeAll(async () => {
  as = await start([ANA, FRIEND, OTHER, STRANGER])
  for (const [user, name] of [[ANA, 'ana'], [FRIEND, 'friend'], [OTHER, 'other'], [STRANGER, 'stranger']]) await as(user!, `select save_profile('${name}', '', null, '${name}', null, false)`)
  for (const user of [FRIEND, OTHER]) await as(user, `insert into follows (followed) values ('${ANA}')`)
  await as(ANA, 'update follows set accepted = true')
  for (const file of ['a', 'b', 'unused']) await as(ANA, `insert into storage.objects (bucket_id, name) values ('shared', '${ANA}/${file}.webp')`)
  await as(ANA, `insert into posts (id, name, photo) values ('${FIT}', 'Weekend', '${ANA}/x.webp')`)
  await as(ANA, `insert into posts (id, name, photo, second) values ('${QUESTION}', 'Which one?', '${ANA}/a.webp', '{"photo":"${ANA}/b.webp","names":["One","Two"]}')`)
})

test('both pictures of a question open with the post, and no other file does', async () => {
  const files = 'select name from storage.objects order by name'
  expect(await rows(FRIEND, files)).toEqual([{ name: `${ANA}/a.webp` }, { name: `${ANA}/b.webp` }])
  expect(await rows(STRANGER, files)).toEqual([])
  for (const second of [`{"photo":"${ANA}/unused.webp","names":["a","b"]}`, '{"names":["a","b"]}', `{"photo":"${FRIEND}/a.webp","names":["a"]}`, '[]']) await expect(as(FRIEND, `insert into posts (name, photo, second) values ('x', '${FRIEND}/a.webp', '${second}')`)).rejects.toThrow(/posts_/)
})

test('friends vote once and can change it, and only then see the count', async () => {
  const counts = (user: string) => rows(user, `select first, second from vote_counts(array['${QUESTION}']::uuid[])`)
  await vote(FRIEND, 1)
  expect(await counts(OTHER)).toEqual([])
  await vote(OTHER, 1)
  await vote(OTHER, 2)
  for (const user of [ANA, FRIEND, OTHER]) expect(await counts(user)).toEqual([{ first: 1, second: 1 }])
  expect(await counts(STRANGER)).toEqual([])
  // Who chose what is for the author only.
  expect(await rows(ANA, 'select 1 from votes')).toHaveLength(2)
  expect(await rows(FRIEND, 'select 1 from votes')).toHaveLength(1)
  for (const [user, post, choice] of [[STRANGER, QUESTION, 1], [ANA, QUESTION, 1], [FRIEND, FIT, 1]] as const) await expect(vote(user, choice, post)).rejects.toThrow(/row-level security/)
  await expect(vote(FRIEND, 3)).rejects.toThrow(/votes_choice/)
  await expect(as(FRIEND, `insert into votes (user_id, post_id, choice) values ('${OTHER}', '${QUESTION}', 1)`)).rejects.toThrow(/permission denied/)
})

test('comments are for people who can see the post, and are deleted by their writer or the author', async () => {
  const seen = (user: string) => rows(user, 'select text from comments order by created_at')
  const first = (await say(FRIEND, 'Nice')).rows[0]!.id
  await say(OTHER, 'Love it')
  await say(ANA, 'Thanks')
  for (const user of [ANA, FRIEND, OTHER]) expect(await seen(user)).toHaveLength(3)
  expect(await seen(STRANGER)).toEqual([])
  await expect(say(STRANGER, 'Hi')).rejects.toThrow(/row-level security/)
  for (const bad of ['', '   ', 'x'.repeat(501)]) await expect(say(FRIEND, bad)).rejects.toThrow(/comments_text/)
  await expect(as(FRIEND, `insert into comments (user_id, post_id, text) values ('${OTHER}', '${FIT}', 'x')`)).rejects.toThrow(/permission denied/)
  await expect(as(FRIEND, `update comments set text = 'x'`)).rejects.toThrow(/permission denied/)
  const remove = `delete from comments where id = '${first}'`
  expect((await as(OTHER, remove)).affectedRows).toBe(0)
  expect((await as(ANA, remove)).affectedRows).toBe(1)
  expect((await as(OTHER, `delete from comments where text = 'Love it'`)).affectedRows).toBe(1)
})

test('blocking hides comments both ways, and clears them from each other’s posts', async () => {
  await say(FRIEND, 'From a friend')
  await say(OTHER, 'From the other')
  // Two guests of the same post stop seeing each other, but the author still sees both.
  await as(FRIEND, `insert into blocks (blocked) values ('${OTHER}')`)
  const texts = async (user: string) => (await rows(user, `select text from comments where text like 'From%' order by text`)).map((r) => r.text)
  expect(await texts(FRIEND)).toEqual(['From a friend'])
  expect(await texts(OTHER)).toEqual(['From the other'])
  expect(await texts(ANA)).toHaveLength(2)
  await as(ANA, `insert into blocks (blocked) values ('${FRIEND}')`)
  expect(await texts(ANA)).toEqual(['From the other'])
  expect(await texts(FRIEND)).toEqual([])
  expect(await rows(ANA, 'select choice from votes')).toEqual([{ choice: 2 }])
  await expect(say(FRIEND, 'Again')).rejects.toThrow(/row-level security/)
})

test('without a login there is nothing', async () => {
  for (const t of ['votes', 'comments']) await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  await expect(as(null, `select * from vote_counts('{}')`)).rejects.toThrow(/permission denied/)
})
