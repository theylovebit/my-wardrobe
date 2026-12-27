-- A post can ask which of two fits is better. The second picture and both names are here, and this is empty for other posts.
alter table public.posts add column second jsonb check (
  second is null or coalesce(
    second ->> 'photo' like user_id::text || '/%'
    and jsonb_typeof(second -> 'names') = 'array' and jsonb_array_length(second -> 'names') = 2
    and pg_column_size(second) <= 2000, false)
);
create index posts_by_second_photo on public.posts ((second ->> 'photo')) where second is not null;
create policy "second pictures of others" on storage.objects for select to authenticated
  using (bucket_id = 'shared' and exists (select 1 from public.posts p where p.second is not null and p.second ->> 'photo' = objects.name));

create table public.votes (
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  choice smallint not null check (choice in (1, 2)),
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index votes_by_post on public.votes (post_id);
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  text text not null check (char_length(trim(text)) >= 1 and char_length(text) <= 500),
  created_at timestamptz not null default now()
);
create index comments_by_post on public.comments (post_id, created_at);
create index comments_by_user on public.comments (user_id);

alter table public.votes enable row level security;
alter table public.comments enable row level security;
-- Looking up the post follows the rules for posts, so nobody answers a post they may not see.
create policy "see own votes" on public.votes for select to authenticated using ((select auth.uid()) = user_id);
create policy "votes on my posts" on public.votes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
create policy "vote" on public.votes for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id and p.second is not null and p.user_id <> (select auth.uid())));
create policy "change a vote" on public.votes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id and p.second is not null and p.user_id <> (select auth.uid())));

-- Comments show to everyone who can see the post, except between people of whom one blocked the other.
create policy "read comments" on public.comments for select to authenticated
  using ((select auth.uid()) = user_id or (not private.blocked_between(user_id) and exists (select 1 from public.posts p where p.id = post_id)));
create policy "write a comment" on public.comments for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
create policy "delete a comment" on public.comments for delete to authenticated
  using ((select auth.uid()) = user_id or exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));

-- Times are set here, so nobody can make something look new.
revoke all on public.votes, public.comments from anon, authenticated;
grant select on public.votes, public.comments to authenticated;
grant insert (post_id, choice), update (post_id, choice) on public.votes to authenticated;
grant insert (post_id, text), delete on public.comments to authenticated;

-- How many chose each fit. Only the author and people who answered get to know, so that nobody is led by the others.
create function public.vote_counts(ids uuid[]) returns table (post_id uuid, first integer, second integer) language sql stable security definer set search_path = '' as $$
  select p.id, count(*) filter (where v.choice = 1)::integer, count(*) filter (where v.choice = 2)::integer
  from public.posts p join public.votes v on v.post_id = p.id
  where p.id = any (ids) and private.can_see(p.user_id)
    and (p.user_id = auth.uid() or exists (select 1 from public.votes mine where mine.post_id = p.id and mine.user_id = auth.uid()))
  group by p.id
$$;
revoke all on function public.vote_counts(uuid[]) from public, anon;
grant execute on function public.vote_counts(uuid[]) to authenticated;

-- Blocking someone also takes away what the two left on each other's posts.
create or replace function private.end_follows() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where (follower = new.blocker and followed = new.blocked) or (follower = new.blocked and followed = new.blocker);
  delete from public.comments c using public.posts p where p.id = c.post_id and ((c.user_id = new.blocker and p.user_id = new.blocked) or (c.user_id = new.blocked and p.user_id = new.blocker));
  delete from public.votes v using public.posts p where p.id = v.post_id and ((v.user_id = new.blocker and p.user_id = new.blocked) or (v.user_id = new.blocked and p.user_id = new.blocker));
  return null;
end $$;
