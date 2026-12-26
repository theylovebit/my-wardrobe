-- Hearts and saved posts. Only the author of a post sees who liked it, so nobody can compare numbers.
create table public.likes (
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index likes_by_post on public.likes (post_id);
create table public.saves (
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index saves_by_post on public.saves (post_id);

-- Both stay private unless the person shows them to their followers.
alter table public.people add column show_saved boolean not null default false, add column show_favorites boolean not null default false;
-- The fit a post was made from, to know which posts are favorites. Deleting the fit keeps the post.
alter table public.posts add column outfit_id uuid;
alter table public.posts add foreign key (user_id, outfit_id) references public.outfits (user_id, id) on delete set null (outfit_id);
create index posts_by_outfit on public.posts (user_id, outfit_id);

create function private.shows_to_me(owner uuid, what text) returns boolean language sql stable security definer set search_path = '' as $$
  select owner = auth.uid() or (
    not private.blocked_between(owner)
    and exists (select 1 from public.follows where follower = auth.uid() and followed = owner and accepted)
    and exists (select 1 from public.people where user_id = owner and case what when 'saved' then show_saved when 'favorites' then show_favorites end))
$$;
revoke all on function private.shows_to_me(uuid, text) from public;
grant execute on function private.shows_to_me(uuid, text) to authenticated;

alter table public.likes enable row level security;
alter table public.saves enable row level security;
-- Looking up the post follows the rules for posts, so nobody reaches a post they may not see.
create policy "own likes" on public.likes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
create policy "likes of my posts" on public.likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
create policy "own saves" on public.saves for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (select 1 from public.posts p where p.id = post_id));
create policy "saves people show" on public.saves for select to authenticated
  using (private.shows_to_me(user_id, 'saved') and exists (select 1 from public.posts p where p.id = post_id));
revoke all on public.likes, public.saves from anon, authenticated;
grant select, insert, delete on public.likes, public.saves to authenticated;

-- Which posts of someone are their favorites. The fits themselves stay private.
create function public.favorite_posts(person uuid) returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.posts p join public.outfits o on o.id = p.outfit_id and o.user_id = p.user_id
  where p.user_id = person and o.favorite and private.shows_to_me(person, 'favorites')
$$;
revoke all on function public.favorite_posts(uuid) from public, anon;
grant execute on function public.favorite_posts(uuid) to authenticated;

-- Blocked people are hidden both ways, so this is how someone finds the names of those they blocked.
create function public.blocked_people() returns table (id uuid, username text, name text) language sql stable security definer set search_path = '' as $$
  select p.user_id, p.username, p.name from public.blocks b join public.people p on p.user_id = b.blocked where b.blocker = auth.uid() order by b.created_at desc
$$;
revoke all on function public.blocked_people() from public, anon;
grant execute on function public.blocked_people() to authenticated;
