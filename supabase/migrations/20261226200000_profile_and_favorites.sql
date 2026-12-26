-- What a person shows about themselves. Body measurements stay in "settings", apart from this.
alter table public.profiles
  add column name text not null default '' check (char_length(name) <= 60),
  add column about text not null default '' check (char_length(about) <= 300),
  add column photo text;
alter table public.outfits add column favorite boolean not null default false;
