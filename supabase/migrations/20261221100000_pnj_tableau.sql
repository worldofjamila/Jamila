-- =====================================================================
--  Mode « En jeu » des scénarios : tableau des personnages du MJ (PNJ)
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Colonnes du tableau : Domaine, Pays, Nom, Prénom, Description, Groupe, État.
--  Le nom existant reste le « Nom », le rôle existant devient la « Description ».
--  Le script peut être relancé sans risque.
-- =====================================================================
alter table public.scenario_characters add column if not exists firstname text not null default '';
alter table public.scenario_characters add column if not exists domain text not null default '';
alter table public.scenario_characters add column if not exists country text not null default '';
alter table public.scenario_characters add column if not exists grp text not null default '';
alter table public.scenario_characters add column if not exists state text not null default '';
