-- A favorite in the wardrobe. On the to-buy list, the same mark means "want most".
alter table public.items add column favorite boolean not null default false;
-- Set when a piece came from the to-buy list: {"on": "2026-12-26", "price": 59.9}. The price can be missing.
alter table public.items add column bought jsonb;
alter table public.items add constraint items_bought check (
  bought is null or coalesce(jsonb_typeof(bought) = 'object' and (bought ->> 'on') ~ '^\d{4}-\d{2}-\d{2}$', false)
);
