-- One row per person: settings such as the size region.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object')
);
alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

-- Belts and keychains are accessories now, so the place "extra" is gone.
update public.clothing_types set slot = 'accessories' where slot = 'extra';
alter table public.clothing_types drop constraint clothing_types_slot_check;
alter table public.clothing_types add constraint clothing_types_slot_check check (slot in ('head', 'base', 'outer', 'bottom', 'shoes', 'socks', 'accessories'));
