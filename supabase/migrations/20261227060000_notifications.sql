-- Notifications are worked out from follows and likes whenever they are read. There is no list of them, so whatever is
-- taken back, declined, deleted or blocked is gone there too.
alter table public.follows add column answered_at timestamptz;
-- How far someone has read. This table is only ever read by its owner.
alter table public.profiles add column seen_news timestamptz;

-- The times are set here, so nobody can make something look new or keep it on top.
create or replace function private.start_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.accepted := coalesce((select is_public from public.people where user_id = new.followed), false);
  new.created_at := now();
  new.answered_at := null;
  return new;
end $$;
create function private.answer_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.accepted and not old.accepted and old.answered_at is null then new.answered_at := now(); end if;
  return new;
end $$;
revoke all on function private.answer_follow() from public;
create trigger answer_follow before update on public.follows for each row execute function private.answer_follow();
revoke insert on public.likes, public.saves from authenticated;
grant insert (user_id, post_id) on public.likes, public.saves to authenticated;
