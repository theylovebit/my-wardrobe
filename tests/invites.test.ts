import { beforeAll, expect, test } from 'vitest'
import { start } from './database'

const OWNER = '00000000-0000-0000-0000-000000000001'
const FRIEND = '00000000-0000-0000-0000-000000000002'
const NEW = '00000000-0000-0000-0000-000000000003'
let as: Awaited<ReturnType<typeof start>>
const join = (email: string | null) => as.db.query('insert into auth.users (id, email) values ($1, $2)', [NEW, email])
beforeAll(async () => {
  as = await start([OWNER, FRIEND])
})

test('only invited people can create a login, whatever way they write their address', async () => {
  await expect(join('sam@example.com')).rejects.toThrow(/invite list/)
  await expect(join(null)).rejects.toThrow(/invite list/)
  await as(OWNER, `insert into invites (email) values ('sam@example.com')`)
  await join('Sam@Example.com')
  expect((await as(OWNER, `select joined from invites where email = 'sam@example.com'`)).rows).toEqual([{ joined: true }])
})

test('only the owner sees and changes the invite list', async () => {
  expect((await as(OWNER, 'select can_invite()')).rows).toEqual([{ can_invite: true }])
  expect((await as(FRIEND, 'select can_invite()')).rows).toEqual([{ can_invite: false }])
  expect((await as(FRIEND, 'select * from invites')).rows).toHaveLength(0)
  expect((await as(FRIEND, 'delete from invites')).affectedRows).toBe(0)
  await expect(as(FRIEND, `insert into invites (email) values ('x@example.com')`)).rejects.toThrow(/row-level security/)
  await expect(as(null, 'select * from invites')).rejects.toThrow(/permission denied/)
  await expect(as(FRIEND, 'select * from private.owners')).rejects.toThrow(/permission denied/)
})

test('deleting an account takes everything with it, and nothing of anyone else', async () => {
  for (const user of [OWNER, FRIEND]) {
    await as(user, `insert into items (name, kind) values ('Tee', 'tee')`)
    await as(user, `select save_profile('x', '', null, 'user${user.at(-1)}', null, false)`)
    await as(user, `insert into posts (name, photo) values ('Fit', '${user}/a.webp')`)
  }
  await as(FRIEND, `insert into follows (followed) values ('${OWNER}')`)
  await as(FRIEND, 'select delete_account()')
  for (const t of ['items', 'profiles', 'people', 'posts']) expect((await as.db.query(`select user_id from ${t}`)).rows).toEqual([{ user_id: OWNER }])
  expect((await as.db.query('select * from follows')).rows).toHaveLength(0)
  await expect(as(OWNER, 'select delete_account()')).rejects.toThrow(/owner/)
  await expect(as(null, 'select delete_account()')).rejects.toThrow(/permission denied/)
})
