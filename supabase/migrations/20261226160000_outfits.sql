-- An outfit is a name and a set of pieces. Where each piece goes follows from its clothing type.

-- These let the links below check that the outfit and the piece belong to the same person.
alter table public.items add unique (user_id, id);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  -- true = a future fit, which may hold pieces that are not owned.
  future boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.outfit_items (
  user_id uuid not null default auth.uid(),
  outfit_id uuid not null,
  item_id uuid not null,
  position smallint not null default 0,
  primary key (outfit_id, item_id),
  foreign key (user_id, outfit_id) references public.outfits (user_id, id) on delete cascade,
  foreign key (user_id, item_id) references public.items (user_id, id) on delete cascade
);
create index outfit_items_by_item on public.outfit_items (user_id, item_id);
create index outfit_items_by_outfit on public.outfit_items (user_id, outfit_id);

alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

create policy "own outfits" on public.outfits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own outfit items" on public.outfit_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.outfits, public.outfit_items from anon;
grant select, insert, update, delete on public.outfits, public.outfit_items to authenticated;

-- Saves an outfit and its pieces together, so a dropped connection can never leave half an outfit.
create function public.save_outfit(outfit_id uuid, outfit_name text, is_future boolean, item_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.outfits as o (id, name, future) values (save_outfit.outfit_id, outfit_name, is_future)
    on conflict (id) do update set name = excluded.name, future = excluded.future;
  delete from public.outfit_items oi where oi.outfit_id = save_outfit.outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select save_outfit.outfit_id, x.id, x.n from unnest(item_ids) with ordinality as x (id, n);
end;
$$;
revoke execute on function public.save_outfit from public, anon;
grant execute on function public.save_outfit to authenticated;
