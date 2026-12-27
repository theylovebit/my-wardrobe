import { beforeAll, expect, test } from 'vitest'
import { start } from './database'

const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const [ANA, FRIEND, OTHER, STRANGER] = [1, 2, 3, 4].map(id) as [string, string, string, string]
const FIT = id(9)
let as: Awaited<ReturnType<typeof start>>
const rows = async (user: string, sql: string) => (await as(user, sql)).rows
const react = (user: string, face: number) => as(user, `insert into reactions (post_id, face) values ('${FIT}', ${face})`)
const counts = (user: string) => rows(user, `select face, total from mark_counts(array['${FIT}']::uuid[]) order by face`)

beforeAll(async () => {
  as = await start([ANA, FRIEND, OTHER, STRANGER])
  for (const [user, name] of [[ANA, 'ana'], [FRIEND, 'friend'], [OTHER, 'other'], [STRANGER, 'stranger']]) await as(user!, `select save_profile('${name}', '', null, '${name}', null, false)`)
  for (const user of [FRIEND, OTHER]) await as(user, `insert into follows (followed) values ('${ANA}')`)
  await as(ANA, 'update follows set accepted = true')
  await as(ANA, `insert into posts (id, name, photo) values ('${FIT}', 'Weekend', '${ANA}/x.webp')`)
})

test('people who see a post can react, and only its author sees who did', async () => {
  await react(FRIEND, 1)
  await react(FRIEND, 2)
  await react(OTHER, 1)
  await as(OTHER, `insert into likes (post_id) values ('${FIT}')`)
  for (const user of [ANA, FRIEND, OTHER]) expect(await counts(user)).toEqual([{ face: 0, total: 1 }, { face: 1, total: 2 }, { face: 2, total: 1 }])
  expect(await counts(STRANGER)).toEqual([])
  expect(await rows(ANA, 'select 1 from reactions')).toHaveLength(3)
  expect(await rows(OTHER, 'select 1 from reactions')).toHaveLength(1)
  await expect(react(STRANGER, 1)).rejects.toThrow(/row-level security/)
  await expect(react(FRIEND, 1)).rejects.toThrow(/duplicate/)
  await expect(react(FRIEND, 4)).rejects.toThrow(/reactions_face/)
  await expect(as(FRIEND, `insert into reactions (user_id, post_id, face) values ('${OTHER}', '${FIT}', 3)`)).rejects.toThrow(/permission denied/)
  expect((await as(FRIEND, `delete from reactions where user_id = '${OTHER}'`)).affectedRows).toBe(0)
})

test('someone can keep the numbers on their posts to themselves', async () => {
  const before = await counts(ANA)
  await as(ANA, `update people set hide_counts = true where user_id = '${ANA}'`)
  expect(await counts(FRIEND)).toEqual([])
  expect(await counts(ANA)).toEqual(before)
  expect((await as(FRIEND, `update people set hide_counts = false where user_id = '${ANA}'`)).affectedRows).toBe(0)
  await as(ANA, `update people set hide_counts = false where user_id = '${ANA}'`)
  expect(await counts(FRIEND)).toEqual(before)
})

test('three posts can be pinned, and a pin keeps its time', async () => {
  const pin = (n: number, on = true) => as(FRIEND, `update posts set pinned_at = ${on ? `'2020-01-01'` : 'null'} where id = '${id(n)}' returning pinned_at`)
  for (const n of [5, 6, 7, 8]) await as(FRIEND, `insert into posts (id, name, photo) values ('${id(n)}', 'Post', '${FRIEND}/x.webp')`)
  const at = (await pin(5)).rows[0]!.pinned_at as Date
  expect(at.getFullYear()).toBeGreaterThan(2024)
  await pin(6)
  await pin(7)
  await expect(pin(8)).rejects.toThrow(/three posts/)
  expect((await pin(5)).rows[0]!.pinned_at).toEqual(at)
  await pin(6, false)
  await pin(8)
  expect((await as(ANA, `update posts set pinned_at = null where user_id = '${FRIEND}'`)).affectedRows).toBe(0)
})

test('a cover is as private as the description, with its picture', async () => {
  const cover = `${ANA}/cover.jpg`
  await as(ANA, `insert into storage.objects (bucket_id, name) values ('shared', '${cover}'), ('shared', '${ANA}/other.jpg')`)
  const files = 'select name from storage.objects'
  expect(await rows(FRIEND, files)).toEqual([])
  await as(ANA, `update bios set cover = '${cover}'`)
  expect(await rows(FRIEND, files)).toEqual([{ name: cover }])
  expect(await rows(STRANGER, files)).toEqual([])
  // Saving the profile leaves the cover alone.
  await as(ANA, `select save_profile('ana', 'Hello', null, 'ana', null, false)`)
  expect(await rows(FRIEND, `select cover from bios where user_id = '${ANA}'`)).toEqual([{ cover }])
  await as(FRIEND, `update bios set cover = 'rail'`)
  for (const bad of ['x', `${ANA}/cover.jpg`, 'https://example.com/a.jpg']) await expect(as(FRIEND, `update bios set cover = '${bad}'`)).rejects.toThrow(/bios_/)
})

test('blocking takes hearts and reactions off each other’s posts', async () => {
  await as(ANA, `insert into blocks (blocked) values ('${OTHER}')`)
  expect(await counts(ANA)).toEqual([{ face: 1, total: 1 }, { face: 2, total: 1 }])
  await expect(as(null, `select * from mark_counts('{}')`)).rejects.toThrow(/permission denied/)
  await expect(as(null, 'select * from reactions')).rejects.toThrow(/permission denied/)
})
