-- Every row and every photo belongs to one person, and only that person can reach it.

create table public.clothing_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  slot text not null check (slot in ('head', 'base', 'outer', 'bottom', 'extra', 'shoes', 'socks', 'accessories')),
  created_at timestamptz not null default now()
);
create unique index clothing_types_name on public.clothing_types (user_id, lower(name));

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  -- A built-in type such as 'tee', or the id of a row in clothing_types.
  kind text not null,
  -- false = a piece for future fits that is not in the wardrobe.
  owned boolean not null default true,
  -- Brand, size, material and any detail the person makes up.
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'),
  -- Path in the 'clothes' bucket: <user id>/<file>.
  photo text,
  created_at timestamptz not null default now()
);
create index items_by_user on public.items (user_id, created_at desc);

alter table public.clothing_types enable row level security;
alter table public.items enable row level security;

create policy "own types" on public.clothing_types for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own items" on public.items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.clothing_types, public.items from anon;
grant select, insert, update, delete on public.clothing_types, public.items to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clothes', 'clothes', false, 5242880, array['image/webp', 'image/png', 'image/jpeg']);

create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text);
