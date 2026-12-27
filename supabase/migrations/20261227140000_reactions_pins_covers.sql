-- Quick reactions next to the heart. Like with hearts, only the author of a post sees who sent one.
create table public.reactions (
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  -- 1 is fire, 2 is heart eyes, 3 is applause.
  face smallint not null check (face between 1 and 3),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id, face)
);
create index reactions_by_post on public.reactions (post_id);
alter table public.reactions enable row level security;
create policy "own reactions" on public.reactions for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
create policy "reactions to my posts" on public.reactions for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
revoke all on public.reactions from anon, authenticated;
grant select, insert (post_id, face), delete on public.reactions to authenticated;

-- How many hearts (0) and reactions (1 to 3) a post has, for everyone who can see it. Names stay with the author.
create function public.mark_counts(ids uuid[]) returns table (post_id uuid, face smallint, total integer) language sql stable security definer set search_path = '' as $$
  select m.post_id, m.face, count(*)::integer
  from (
    select l.post_id, 0::smallint as face from public.likes l where l.post_id = any (ids)
    union all
    select r.post_id, r.face from public.reactions r where r.post_id = any (ids)
  ) m join public.posts p on p.id = m.post_id
  where private.can_see(p.user_id)
  group by m.post_id, m.face
$$;
revoke all on function public.mark_counts(uuid[]) from public, anon;
grant execute on function public.mark_counts(uuid[]) to authenticated;

-- Up to three posts can stay at the top of a profile. The time is set here.
alter table public.posts add column pinned_at timestamptz;
create function private.pin_post() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.pinned_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.pinned_at is not null then
    new.pinned_at := old.pinned_at;
    return new;
  end if;
  if (select count(*) from public.posts where user_id = new.user_id and pinned_at is not null and id <> new.id) >= 3 then
    raise exception 'You can pin three posts. Unpin one first.';
  end if;
  new.pinned_at := now();
  return new;
end $$;
revoke all on function private.pin_post() from public;
create trigger pin_post before insert or update on public.posts for each row execute function private.pin_post();

-- The picture along the top of a profile: one of the app's own, or a file in the "shared" bucket.
-- It is kept with the description, so a private profile shows it to followers only.
alter table public.bios add column cover text check (cover ~ '^(rail|dusk|check|t[0-5])$' or cover like user_id::text || '/%');
create index bios_by_cover on public.bios (cover);
create policy "covers of others" on storage.objects for select to authenticated
  using (bucket_id = 'shared' and exists (select 1 from public.bios b where b.cover = objects.name));

-- Everyone sees how many hearts there are now, so blocking someone takes those away too.
create or replace function private.end_follows() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where (follower = new.blocker and followed = new.blocked) or (follower = new.blocked and followed = new.blocker);
  delete from public.comments c using public.posts p where p.id = c.post_id and ((c.user_id = new.blocker and p.user_id = new.blocked) or (c.user_id = new.blocked and p.user_id = new.blocker));
  delete from public.votes v using public.posts p where p.id = v.post_id and ((v.user_id = new.blocker and p.user_id = new.blocked) or (v.user_id = new.blocked and p.user_id = new.blocker));
  delete from public.likes l using public.posts p where p.id = l.post_id and ((l.user_id = new.blocker and p.user_id = new.blocked) or (l.user_id = new.blocked and p.user_id = new.blocker));
  delete from public.reactions r using public.posts p where p.id = r.post_id and ((r.user_id = new.blocker and p.user_id = new.blocked) or (r.user_id = new.blocked and p.user_id = new.blocker));
  return null;
end $$;
