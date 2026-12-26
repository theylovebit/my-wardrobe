-- What lies behind a fit: colors, a pattern or the person's own photo. Empty means a color of the theme.
alter table public.outfits add column background jsonb
  check (background is null or (jsonb_typeof(background) = 'object' and octet_length(background::text) < 1000));

drop function public.save_outfit(uuid, text, boolean, uuid[], jsonb);
create function public.save_outfit(outfit_id uuid, outfit_name text, is_future boolean, item_ids uuid[], arrangement jsonb default null, backdrop jsonb default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.outfits as o (id, name, future, layout, background) values (save_outfit.outfit_id, outfit_name, is_future, arrangement, backdrop)
    on conflict (id) do update set name = excluded.name, future = excluded.future, layout = excluded.layout, background = excluded.background;
  delete from public.outfit_items oi where oi.outfit_id = save_outfit.outfit_id;
  insert into public.outfit_items (outfit_id, item_id, position)
    select save_outfit.outfit_id, x.id, x.n from unnest(item_ids) with ordinality as x (id, n);
end;
$$;
revoke execute on function public.save_outfit from public, anon;
grant execute on function public.save_outfit to authenticated;
