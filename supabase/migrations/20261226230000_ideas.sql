-- Fit ideas: photos of whole outfits that the person likes, as inspiration.
create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  note text not null default '' check (char_length(note) <= 500),
  photo text not null,
  created_at timestamptz not null default now()
);
create index ideas_by_user on public.ideas (user_id, created_at desc);
alter table public.ideas enable row level security;
create policy "own ideas" on public.ideas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.ideas from anon;
grant select, insert, update, delete on public.ideas to authenticated;
