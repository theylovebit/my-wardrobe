-- Dresses, overalls and other pieces that cover top and bottoms at once.
alter table public.clothing_types drop constraint clothing_types_slot_check;
alter table public.clothing_types add constraint clothing_types_slot_check check (slot in ('head', 'base', 'outer', 'full', 'bottom', 'shoes', 'socks', 'accessories'));
