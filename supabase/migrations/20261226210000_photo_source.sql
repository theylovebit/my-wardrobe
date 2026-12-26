-- The photo a cut out picture was made from, so that lost parts can be brought back later:
-- {"photo": "<path>", "x": 0.1, "y": 0.2, "w": 0.7, "h": 0.6}. The numbers say where in it the picture lies, from 0 to 1.
alter table public.items add column source jsonb;
alter table public.items add constraint items_source check (
  source is null
  or coalesce(
    jsonb_typeof(source) = 'object'
    and jsonb_typeof(source -> 'photo') = 'string'
    and jsonb_typeof(source -> 'x') = 'number'
    and jsonb_typeof(source -> 'y') = 'number'
    and jsonb_typeof(source -> 'w') = 'number'
    and jsonb_typeof(source -> 'h') = 'number',
    false
  )
);
