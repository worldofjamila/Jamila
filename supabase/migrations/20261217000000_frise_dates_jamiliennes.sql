-- =====================================================================
--  Frise : date du calendrier jamilien (jour / mois) pour chaque événement
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Le script peut être relancé sans risque.
--  L'année reste la colonne « year » (le nombre de classement).
--  month : 1 à 12 (I à XII), ou 0 pour le jour du renouveau. day : 1 à 30.
-- =====================================================================
alter table public.events add column if not exists month smallint;
alter table public.events add column if not exists day smallint;

alter table public.events drop constraint if exists events_month_check;
alter table public.events add constraint events_month_check check (month is null or month between 0 and 12);
alter table public.events drop constraint if exists events_day_check;
alter table public.events add constraint events_day_check check (day is null or day between 1 and 30);
