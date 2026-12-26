-- Only people on the invite list can create a login. Whoever creates the first one looks after that list.
create table private.owners (user_id uuid primary key references auth.users (id) on delete cascade);
insert into private.owners select id from auth.users order by created_at limit 1;

create table public.invites (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  joined boolean not null default false,
  created_at timestamptz not null default now()
);

create function private.is_owner() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where user_id = auth.uid())
$$;
create function private.check_invite() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users) then return new; end if;
  update public.invites set joined = true where email = lower(new.email);
  if not found then raise exception 'This email address is not on the invite list'; end if;
  return new;
end $$;
create trigger check_invite before insert on auth.users for each row execute function private.check_invite();
create function private.first_owner() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.owners select new.id where not exists (select 1 from private.owners);
  return null;
end $$;
create trigger first_owner after insert on auth.users for each row execute function private.first_owner();
revoke all on function private.is_owner(), private.check_invite(), private.first_owner() from public;
grant execute on function private.is_owner() to authenticated;

alter table public.invites enable row level security;
create policy "the owner invites" on public.invites for all to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
revoke all on public.invites from anon, authenticated;
grant select, delete on public.invites to authenticated;
grant insert (email) on public.invites to authenticated;

-- Whether to offer the invite list.
create function public.can_invite() returns boolean language sql stable security invoker set search_path = '' as $$ select private.is_owner() $$;
-- Deletes the login of whoever asks, and with it everything they saved. The app removes their pictures first.
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.is_owner() then raise exception 'The owner of the app cannot delete their login here'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.can_invite(), public.delete_account() from public, anon;
grant execute on function public.can_invite(), public.delete_account() to authenticated;
