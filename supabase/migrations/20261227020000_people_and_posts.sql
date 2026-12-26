-- What people show each other. Everything here is a copy made for others: the wardrobe, the measurements and the
-- original photos stay in their own tables and their own bucket, which only their owner can read.

-- Helpers for the rules below. This schema is not part of the API, so nobody can call them to find out who blocked whom.
create schema private;
grant usage on schema private to authenticated;

-- What everyone who is signed in can see, so that friends can find each other.
create table public.people (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  name text not null default '' check (char_length(name) <= 60),
  -- Path in the "shared" bucket. It must be the person's own, because this row is what lets others read the file.
  photo text check (photo like user_id::text || '/%'),
  is_public boolean not null default false
);
-- What only followers can see while a profile is private.
create table public.bios (
  user_id uuid primary key default auth.uid() references public.people (user_id) on delete cascade,
  about text not null default '' check (char_length(about) <= 300)
);
create table public.follows (
  follower uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  followed uuid not null references public.people (user_id) on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (follower, followed),
  check (follower <> followed)
);
create index follows_by_followed on public.follows (followed);
create table public.blocks (
  blocker uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  blocked uuid not null references public.people (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_by_blocked on public.blocks (blocked);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.people (user_id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  caption text not null default '' check (char_length(caption) <= 500),
  photo text not null check (photo like user_id::text || '/%'),
  -- Where each piece lies on the picture, with its type, color and brand.
  pieces jsonb not null default '[]' check (jsonb_typeof(pieces) = 'array' and jsonb_array_length(pieces) <= 60 and pg_column_size(pieces) <= 20000),
  created_at timestamptz not null default now()
);
create index posts_by_user on public.posts (user_id, created_at desc);
create index posts_by_photo on public.posts (photo);
create index people_by_photo on public.people (photo);

create function private.blocked_between(other uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = auth.uid() and blocked = other) or (blocker = other and blocked = auth.uid()))
$$;
-- Whether the person asking may see what someone shows on their profile.
create function private.can_see(owner uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select owner = auth.uid() or (
    not private.blocked_between(owner)
    and (exists (select 1 from public.people where user_id = owner and is_public)
      or exists (select 1 from public.follows where follower = auth.uid() and followed = owner and accepted)))
$$;

-- Whether a follow needs a yes is decided here, whatever the app sends.
create function private.start_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.accepted := coalesce((select is_public from public.people where user_id = new.followed), false);
  return new;
end $$;
create trigger start_follow before insert on public.follows for each row execute function private.start_follow();
-- Opening a profile answers everyone who was waiting.
create function private.open_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.follows set accepted = true where followed = new.user_id and not accepted;
  return null;
end $$;
create trigger open_profile after update of is_public on public.people for each row when (new.is_public and not old.is_public) execute function private.open_profile();
create function private.end_follows() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where (follower = new.blocker and followed = new.blocked) or (follower = new.blocked and followed = new.blocker);
  return null;
end $$;
create trigger end_follows after insert on public.blocks for each row execute function private.end_follows();

revoke all on all functions in schema private from public;
grant execute on function private.blocked_between(uuid), private.can_see(uuid) to authenticated;

alter table public.people enable row level security;
alter table public.bios enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.posts enable row level security;

create policy "own card" on public.people for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "cards of others" on public.people for select to authenticated using (not private.blocked_between(user_id));
create policy "own bio" on public.bios for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "bios of others" on public.bios for select to authenticated using (private.can_see(user_id));
create policy "own posts" on public.posts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "posts of others" on public.posts for select to authenticated using (private.can_see(user_id));

create policy "own follows" on public.follows for select to authenticated using ((select auth.uid()) in (follower, followed));
create policy "ask to follow" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower and not private.blocked_between(followed));
create policy "answer a follower" on public.follows for update to authenticated
  using ((select auth.uid()) = followed) with check ((select auth.uid()) = followed);
create policy "end a follow" on public.follows for delete to authenticated using ((select auth.uid()) in (follower, followed));
create policy "own blocks" on public.blocks for all to authenticated
  using ((select auth.uid()) = blocker) with check ((select auth.uid()) = blocker);

revoke all on public.people, public.bios, public.follows, public.blocks, public.posts from anon, authenticated;
grant select, insert, update, delete on public.people, public.bios, public.posts to authenticated;
grant select, insert, delete on public.follows, public.blocks to authenticated;
grant update (accepted) on public.follows to authenticated;

-- Pictures made for others. A file can be read by whoever can see the post or the card that uses it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shared', 'shared', false, 5242880, array['image/webp', 'image/png', 'image/jpeg']);
create policy "own shared pictures" on storage.objects for all to authenticated
  using (bucket_id = 'shared' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'shared' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shared pictures of others" on storage.objects for select to authenticated
  using (bucket_id = 'shared' and (
    exists (select 1 from public.posts p where p.photo = objects.name)
    or exists (select 1 from public.people p where p.photo = objects.name)));

-- Saves a profile and, once it has a username, the copy that others see.
create function public.save_profile(new_name text, new_about text, new_photo text, new_username text, new_shared text, new_public boolean)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.profiles (user_id, name, about, photo) values (auth.uid(), new_name, new_about, new_photo)
  on conflict (user_id) do update set name = excluded.name, about = excluded.about, photo = excluded.photo;
  if new_username is null then return; end if;
  insert into public.people (user_id, username, name, photo, is_public) values (auth.uid(), new_username, new_name, new_shared, new_public)
  on conflict (user_id) do update set username = excluded.username, name = excluded.name, photo = excluded.photo, is_public = excluded.is_public;
  insert into public.bios (user_id, about) values (auth.uid(), new_about)
  on conflict (user_id) do update set about = excluded.about;
end $$;
revoke all on function public.save_profile(text, text, text, text, text, boolean) from public, anon;
grant execute on function public.save_profile(text, text, text, text, text, boolean) to authenticated;
