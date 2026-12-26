-- The to-buy list. An entry is a piece that is not owned yet: {"amount": 2, "got": 0, "note": "Rain proof"}.
-- Once bought, the same piece moves to the wardrobe with its photo and the outfits it is part of.
alter table public.items add column to_buy jsonb;
alter table public.items add constraint items_to_buy check (
  to_buy is null
  or coalesce(
    not owned
    and jsonb_typeof(to_buy) = 'object'
    and jsonb_typeof(to_buy -> 'note') = 'string'
    and (to_buy ->> 'amount')::int between 1 and 99
    and (to_buy ->> 'got')::int between 0 and (to_buy ->> 'amount')::int,
    false
  )
);
