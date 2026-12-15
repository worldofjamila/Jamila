-- =====================================================================
--  Mode « En jeu » des scénarios : suivi de la scène en cours
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Le script peut être relancé sans risque.
-- =====================================================================
alter table public.stories
  add column if not exists current_node_id uuid references public.script_nodes (id) on delete set null;
