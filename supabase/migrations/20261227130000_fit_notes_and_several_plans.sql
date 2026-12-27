-- A few words about a fit, and what it is for. No tags at all (null) means that nobody chose any, so the app suggests them.
alter table public.outfits
  add column note text not null default '' check (char_length(note) <= 500),
  add column tags text[] check (tags is null or (cardinality(tags) <= 20 and octet_length(array_to_string(tags, ',')) <= 600));

drop function public.save_outfit(uuid, text, boolean, uuid[], jsonb, jsonb);
-- Without a note or tags, a fit keeps the ones it has. Older versions of the app send neither.
create function public.save_outfit(outfit_id uuid, outfit_name text, is_future boolean, item_ids uuid[], arrangement jsonb default null, backdrop jsonb default null, about text default null, labels text[] default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.outfits as o (id, name, future, layout, background, note, tags)
    values (save_outfit.outfit_id, outfit_name, is_future, arrangement, backdrop, coalesce(about, ''), labels)
    on conflict (id) do update set name = excluded.name, future = excluded.future, layout = excluded.layout, background = excluded.background,
      note = coalesce(about, o.note), tags = coalesce(labels, o.tags);
  delete from public.outfit_items oi where oi.outfit_id = save_outfit.outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select save_outfit.outfit_id, x.id, x.n from unnest(item_ids) with ordinality as x (id, n);
end;
$$;
revoke execute on function public.save_outfit from public, anon;
grant execute on function public.save_outfit to authenticated;

-- A day can hold several fits, each for one of the person's own events if they like.
alter table public.events add constraint events_owner_id unique (user_id, id);
alter table public.plans
  add column event_id uuid,
  add column worn boolean not null default false,
  add column created_at timestamptz not null default now(),
  drop constraint plans_pkey,
  add primary key (user_id, day, outfit_id),
  add constraint plans_event foreign key (user_id, event_id) references public.events (user_id, id) on delete set null (event_id);
create index plans_by_event on public.plans (user_id, event_id);
-- Until now, what was worn on a day was the one fit planned for it.
update public.plans p set worn = true where exists (select 1 from public.wears w where w.user_id = p.user_id and w.day = p.day);
