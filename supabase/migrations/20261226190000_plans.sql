-- The calendar: at most one outfit for each day.
create table public.plans (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  outfit_id uuid not null,
  primary key (user_id, day),
  foreign key (user_id, outfit_id) references public.outfits (user_id, id) on delete cascade
);
create index plans_by_outfit on public.plans (user_id, outfit_id);
alter table public.plans enable row level security;
create policy "own plans" on public.plans for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.plans from anon;
grant select, insert, update, delete on public.plans to authenticated;
