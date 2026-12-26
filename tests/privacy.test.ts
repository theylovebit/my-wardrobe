import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'

// Runs the real migrations in a small Postgres, with stand-ins for the parts Supabase provides.
const SUPABASE = `
create role anon; create role authenticated;
create schema auth; create schema storage;
grant usage on schema auth, storage, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated;
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
`
const OWNER = '00000000-0000-0000-0000-000000000001'
const FRIEND = '00000000-0000-0000-0000-000000000002'
const TEE = '00000000-0000-0000-0000-00000000000a'
const FIT = '00000000-0000-0000-0000-00000000000b'
const db = new PGlite()
const save = (id: string, name: string, ...pieces: string[]) => `select save_outfit('${id}', '${name}', false, array[${pieces.map((p) => `'${p}'`)}]::uuid[])`

const as = (user: string | null, sql: string) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('test.user', $1, true)`, [user ?? ''])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return tx.query<Record<string, unknown>>(sql)
  })

beforeAll(async () => {
  await db.exec(SUPABASE)
  const dir = 'supabase/migrations/'
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(dir + f, 'utf8'))
  await db.exec(`insert into auth.users values ('${OWNER}'), ('${FRIEND}')`)
  await as(OWNER, `insert into items (id, name, kind) values ('${TEE}', 'White tee', 'tee')`)
  await as(OWNER, save(FIT, 'Weekend', TEE))
  await as(OWNER, `insert into clothing_types (name, slot) values ('Cardigan', 'outer')`)
  await as(OWNER, `insert into ideas (name, photo) values ('Rainy day', '${OWNER}/b.jpg')`)
  await as(OWNER, `insert into profiles (settings) values ('{"region":"EU"}')`)
  await as(OWNER, `insert into storage.objects (bucket_id, name) values ('clothes', '${OWNER}/a.webp')`)
})

const TABLES = ['items', 'clothing_types', 'outfits', 'ideas', 'storage.objects']

test('people see their own things', async () => {
  for (const t of TABLES) expect((await as(OWNER, `select * from ${t}`)).rows).toHaveLength(1)
})

test('another person sees and changes nothing', async () => {
  for (const t of TABLES) {
    expect((await as(FRIEND, `select * from ${t}`)).rows).toHaveLength(0)
    expect((await as(FRIEND, `update ${t} set name = 'x'`)).affectedRows).toBe(0)
    expect((await as(FRIEND, `delete from ${t}`)).affectedRows).toBe(0)
  }
})

test('nobody can add things for someone else', async () => {
  await expect(as(FRIEND, `insert into items (name, kind, user_id) values ('x', 'tee', '${OWNER}')`)).rejects.toThrow(/row-level security/)
  await expect(as(FRIEND, `insert into storage.objects (bucket_id, name) values ('clothes', '${OWNER}/b.webp')`)).rejects.toThrow(/row-level security/)
  expect((await as(FRIEND, 'select * from profiles')).rows).toHaveLength(0)
  expect((await as(FRIEND, `update profiles set settings = '{}'`)).affectedRows).toBe(0)
  await expect(as(FRIEND, `insert into profiles (user_id) values ('${OWNER}')`)).rejects.toThrow(/row-level security/)
  await expect(as(OWNER, `update items set user_id = '${FRIEND}'`)).rejects.toThrow(/row-level security/)
})

test('without a login there is no access', async () => {
  await expect(as(null, 'select * from items')).rejects.toThrow(/permission denied/)
  for (const t of ['clothing_types', 'outfits', 'outfit_items']) await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  await expect(as(null, 'select * from profiles')).rejects.toThrow(/permission denied/)
  await expect(as(null, save(FIT, 'x'))).rejects.toThrow(/permission denied/)
  expect((await as(null, 'select * from storage.objects')).rows).toHaveLength(0)
})

test('outfits hold only your own pieces', async () => {
  expect((await as(OWNER, 'select * from outfit_items')).rows).toHaveLength(1)
  expect((await as(FRIEND, 'select * from outfit_items')).rows).toHaveLength(0)
  await expect(as(FRIEND, save('00000000-0000-0000-0000-00000000000c', 'Copycat', TEE))).rejects.toThrow(/foreign key/)
  await expect(as(FRIEND, save(FIT, 'Mine now'))).rejects.toThrow(/row-level security/)
})

test('a to-buy entry is a piece that is not owned, with a sensible amount', async () => {
  const add = (owned: boolean, toBuy: string) => as(OWNER, `insert into items (name, kind, owned, to_buy) values ('Jacket', 'jacket', ${owned}, '${toBuy}') returning id`)
  await expect(add(true, '{"amount":1,"got":0,"note":""}')).rejects.toThrow(/items_to_buy/)
  for (const bad of ['{}', '{"amount":0,"got":0,"note":""}', '{"amount":2,"got":3,"note":""}', '{"amount":2,"got":0}']) await expect(add(false, bad)).rejects.toThrow(/items_to_buy/)
  const { rows } = await add(false, '{"amount":2,"got":1,"note":"Rain","idea":true}')
  await as(OWNER, `update items set owned = true, to_buy = null where id = '${rows[0]!.id}'`)
  await as(OWNER, `delete from items where id = '${rows[0]!.id}'`)
})

test('saving again replaces the pieces, and a removed piece leaves its outfits', async () => {
  const hat = '00000000-0000-0000-0000-00000000000d'
  await as(OWNER, `insert into items (id, name, kind) values ('${hat}', 'Cap', 'cap')`)
  await as(OWNER, save(FIT, 'Sunday', hat, TEE))
  expect((await as(OWNER, 'select name from outfits')).rows).toEqual([{ name: 'Sunday' }])
  expect((await as(OWNER, 'select item_id from outfit_items order by position')).rows).toEqual([{ item_id: hat }, { item_id: TEE }])
  await as(OWNER, `delete from items where id = '${hat}'`)
  expect((await as(OWNER, 'select item_id from outfit_items')).rows).toEqual([{ item_id: TEE }])
})

test('the calendar holds one of your own fits per day, and a deleted fit leaves it', async () => {
  const other = '00000000-0000-0000-0000-00000000000e'
  const plan = (id: string) => `insert into plans (day, outfit_id) values ('2026-12-31', '${id}') on conflict (user_id, day) do update set outfit_id = excluded.outfit_id`
  await as(OWNER, save(other, 'Party', TEE))
  await as(OWNER, plan(FIT))
  await as(OWNER, plan(other))
  expect((await as(OWNER, 'select outfit_id from plans')).rows).toEqual([{ outfit_id: other }])
  expect((await as(FRIEND, 'select * from plans')).rows).toHaveLength(0)
  expect((await as(FRIEND, 'delete from plans')).affectedRows).toBe(0)
  await expect(as(FRIEND, plan(other))).rejects.toThrow(/foreign key/)
  await expect(as(FRIEND, `insert into plans (user_id, day, outfit_id) values ('${OWNER}', '2027-01-01', '${other}')`)).rejects.toThrow(/row-level security/)
  await expect(as(null, 'select * from plans')).rejects.toThrow(/permission denied/)
  await as(OWNER, `delete from outfits where id = '${other}'`)
  expect((await as(OWNER, 'select * from plans')).rows).toHaveLength(0)
})

test('the photo behind a picture is stored in full or not at all', async () => {
  const set = (source: string) => as(OWNER, `update items set source = '${source}' where id = '${TEE}'`)
  await set('{"photo":"a.jpg","x":0,"y":0.1,"w":1,"h":0.5}')
  await expect(set('{"photo":"a.jpg"}')).rejects.toThrow(/items_source/)
})

test('what was worn is private, replaced as a whole, and outlives the outfit', async () => {
  const count = async (user: string) => (await as(user, 'select * from wears')).rows.length
  await as(OWNER, `select save_worn('2026-12-20', array['${TEE}']::uuid[])`)
  await as(OWNER, `select save_worn('2026-12-20', array['${TEE}', '${TEE}']::uuid[])`)
  expect([await count(OWNER), await count(FRIEND)]).toEqual([1, 0])
  await as(FRIEND, `select save_worn('2026-12-20', array[]::uuid[])`)
  await expect(as(FRIEND, `select save_worn('2026-12-20', array['${TEE}']::uuid[])`)).rejects.toThrow(/foreign key/)
  await expect(as(null, `select save_worn('2026-12-20', array[]::uuid[])`)).rejects.toThrow(/permission denied/)
  expect(await count(OWNER)).toBe(1)
  await as(OWNER, `select save_worn('2026-12-20', array[]::uuid[])`)
  expect(await count(OWNER)).toBe(0)
})

test('an arrangement is saved with a fit, and older versions of the app can still save without one', async () => {
  const layout = async () => (await as(OWNER, `select layout from outfits where id = '${FIT}'`)).rows[0]!.layout
  await as(OWNER, `select save_outfit(outfit_id => '${FIT}', outfit_name => 'Weekend', is_future => false, item_ids => '{}'::uuid[], arrangement => '[{"id":"a","x":1}]')`)
  expect(await layout()).toEqual([{ id: 'a', x: 1 }])
  await expect(as(OWNER, `update outfits set layout = '{}'`)).rejects.toThrow()
  await as(OWNER, save(FIT, 'Weekend'))
  expect(await layout()).toBeNull()
  await expect(as(null, save(FIT, 'Mine'))).rejects.toThrow()
})

test('a favorite and what was bought are saved with a piece, and only its owner can change them', async () => {
  await as(OWNER, `update items set favorite = true, bought = '{"on":"2026-12-26","price":59.9}' where id = '${TEE}'`)
  await expect(as(OWNER, `update items set bought = '{"price":5}' where id = '${TEE}'`)).rejects.toThrow(/items_bought/)
  expect((await as(FRIEND, `update items set favorite = false where id = '${TEE}'`)).affectedRows).toBe(0)
  expect((await as(OWNER, `select favorite, bought from items where id = '${TEE}'`)).rows).toEqual([{ favorite: true, bought: { on: '2026-12-26', price: 59.9 } }])
})
