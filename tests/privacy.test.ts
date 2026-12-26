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
const db = new PGlite()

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
  await as(OWNER, `insert into items (name, kind) values ('White tee', 'tee')`)
  await as(OWNER, `insert into clothing_types (name, slot) values ('Cardigan', 'outer')`)
  await as(OWNER, `insert into storage.objects (bucket_id, name) values ('clothes', '${OWNER}/a.webp')`)
})

const TABLES = ['items', 'clothing_types', 'storage.objects']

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
  await expect(as(OWNER, `update items set user_id = '${FRIEND}'`)).rejects.toThrow(/row-level security/)
})

test('without a login there is no access', async () => {
  await expect(as(null, 'select * from items')).rejects.toThrow(/permission denied/)
  await expect(as(null, 'select * from clothing_types')).rejects.toThrow(/permission denied/)
  expect((await as(null, 'select * from storage.objects')).rows).toHaveLength(0)
})
