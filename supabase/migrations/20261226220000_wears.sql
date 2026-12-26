-- What was worn on which day. It lists pieces and not the outfit, so it stays right when an outfit is changed or deleted later.
create table public.wears (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  item_id uuid not null,
  primary key (user_id, day, item_id),
  foreign key (user_id, item_id) references public.items (user_id, id) on delete cascade
);
create index wears_by_item on public.wears (user_id, item_id);
alter table public.wears enable row level security;
create policy "own wears" on public.wears for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.wears from anon;
grant select, insert, update, delete on public.wears to authenticated;

-- Replaces what was worn on a day. An empty list clears it.
create function public.save_worn(worn_day date, item_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.wears w where w.user_id = (select auth.uid()) and w.day = worn_day;
  insert into public.wears (day, item_id) select worn_day, x from unnest(item_ids) as x on conflict do nothing;
end;
$$;
revoke execute on function public.save_worn from public, anon;
grant execute on function public.save_worn to authenticated;
