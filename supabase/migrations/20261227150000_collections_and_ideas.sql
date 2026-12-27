-- Collections: groups that a person makes, of pieces or of ideas. Only that person can see them.
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  holds text not null check (holds in ('pieces', 'ideas')),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
alter table public.collections enable row level security;
create policy "own collections" on public.collections for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.collections from anon;
grant select, insert, update, delete on public.collections to authenticated;

create table public.collection_items (
  user_id uuid not null default auth.uid(),
  collection_id uuid not null,
  item_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (collection_id, item_id),
  foreign key (user_id, collection_id) references public.collections (user_id, id) on delete cascade,
  foreign key (user_id, item_id) references public.items (user_id, id) on delete cascade
);
create index collection_items_by_collection on public.collection_items (user_id, collection_id);
create index collection_items_by_item on public.collection_items (user_id, item_id);
alter table public.collection_items enable row level security;
create policy "own collection items" on public.collection_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.collection_items from anon;
grant select, insert, update, delete on public.collection_items to authenticated;

-- Ideas can be favorites, be in collections, and know the fits made from them.
alter table public.ideas
  add column favorite boolean not null default false,
  add constraint ideas_owner_id unique (user_id, id);

create table public.collection_ideas (
  user_id uuid not null default auth.uid(),
  collection_id uuid not null,
  idea_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (collection_id, idea_id),
  foreign key (user_id, collection_id) references public.collections (user_id, id) on delete cascade,
  foreign key (user_id, idea_id) references public.ideas (user_id, id) on delete cascade
);
create index collection_ideas_by_collection on public.collection_ideas (user_id, collection_id);
create index collection_ideas_by_idea on public.collection_ideas (user_id, idea_id);
alter table public.collection_ideas enable row level security;
create policy "own collection ideas" on public.collection_ideas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.collection_ideas from anon;
grant select, insert, update, delete on public.collection_ideas to authenticated;

alter table public.outfits
  add column idea_id uuid,
  add constraint outfits_idea foreign key (user_id, idea_id) references public.ideas (user_id, id) on delete set null (idea_id);
create index outfits_by_idea on public.outfits (user_id, idea_id);

drop function public.save_outfit(uuid, text, boolean, uuid[], jsonb, jsonb, text, text[]);
-- Without a note, tags or an idea, a fit keeps the ones it has. Older versions of the app don't send them.
create function public.save_outfit(outfit_id uuid, outfit_name text, is_future boolean, item_ids uuid[], arrangement jsonb default null, backdrop jsonb default null, about text default null, labels text[] default null, from_idea uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.outfits as o (id, name, future, layout, background, note, tags, idea_id)
    values (save_outfit.outfit_id, outfit_name, is_future, arrangement, backdrop, coalesce(about, ''), labels, from_idea)
    on conflict (id) do update set name = excluded.name, future = excluded.future, layout = excluded.layout, background = excluded.background,
      note = coalesce(about, o.note), tags = coalesce(labels, o.tags), idea_id = coalesce(from_idea, o.idea_id);
  delete from public.outfit_items oi where oi.outfit_id = save_outfit.outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select save_outfit.outfit_id, x.id, x.n from unnest(item_ids) with ordinality as x (id, n);
end;
$$;
revoke execute on function public.save_outfit from public, anon;
grant execute on function public.save_outfit to authenticated;
