-- Birthdays and events in the calendar. Only the person who added them can see them.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  name text not null check (char_length(trim(name)) between 1 and 80),
  kind text not null default 'event' check (kind in ('event', 'birthday')),
  -- Comes back on the same day of each year.
  yearly boolean not null default false
);
create index events_by_owner on public.events (user_id, day);
alter table public.events enable row level security;
create policy "own events" on public.events for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.events from anon;
grant select, insert, update, delete on public.events to authenticated;
