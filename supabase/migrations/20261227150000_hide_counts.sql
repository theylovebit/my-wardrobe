-- People can keep the numbers of hearts and reactions on their posts to themselves.
alter table public.people add column hide_counts boolean not null default false;

create or replace function public.mark_counts(ids uuid[]) returns table (post_id uuid, face smallint, total integer) language sql stable security definer set search_path = '' as $$
  select m.post_id, m.face, count(*)::integer
  from (
    select l.post_id, 0::smallint as face from public.likes l where l.post_id = any (ids)
    union all
    select r.post_id, r.face from public.reactions r where r.post_id = any (ids)
  ) m join public.posts p on p.id = m.post_id join public.people o on o.user_id = p.user_id
  where private.can_see(p.user_id) and (not o.hide_counts or o.user_id = (select auth.uid()))
  group by m.post_id, m.face
$$;
