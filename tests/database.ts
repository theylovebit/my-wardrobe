import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'

// Runs the real migrations in a small Postgres, with stand-ins for the parts Supabase provides.
const SUPABASE = `
create role anon; create role authenticated;
create schema auth; create schema storage;
grant usage on schema auth, storage, public to anon, authenticated;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated;
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
`

/** Starts a fresh database with these people in it, and gives a way to ask it something as one of them, or as nobody. */
export async function start(people: string[]) {
  const db = new PGlite()
  await db.exec(SUPABASE)
  const dir = 'supabase/migrations/'
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(dir + f, 'utf8'))
  // The first one becomes the owner, who invites the others.
  for (const p of people) {
    await db.query('insert into public.invites (email) values ($1)', [`${p}@example.com`])
    await db.query('insert into auth.users (id, email) values ($1, $2)', [p, `${p}@example.com`])
  }
  const as = (user: string | null, sql: string) =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('test.user', $1, true)`, [user ?? ''])
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
      return tx.query<Record<string, unknown>>(sql)
    })
  return Object.assign(as, { db })
}
