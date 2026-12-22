-- =====================================================================
--  Répertoire d'une histoire : objets et lieux
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Les personnages restent dans la table « scenario_characters ».
--  Réservé au maître du jeu. Le script peut être relancé sans risque.
-- =====================================================================
create table if not exists public.scenario_things (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  kind text not null check (kind in ('objet', 'lieu')),
  name text not null,
  category text not null default '',      -- Type : arme, relique… ou ville, auberge…
  country text not null default '',       -- Pays (lieux)
  holder text not null default '',        -- Détenteur (objets)
  description text not null default '',
  state text not null default '',
  notes text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists scenario_things_story on public.scenario_things (story_id, kind, sort);

alter table public.scenario_things enable row level security;
drop policy if exists "mj seulement" on public.scenario_things;
create policy "mj seulement" on public.scenario_things for all to authenticated
  using (public.is_mj()) with check (public.is_mj());
