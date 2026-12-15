-- =====================================================================
--  Mode « En jeu » des scénarios (à coller dans Supabase > SQL Editor > New query, puis Run)
--   1. Piste des événements d'une histoire
--   2. Personnages du scénario (PNJ)
--  Réservé au maître du jeu. Le script peut être relancé sans risque.
-- =====================================================================

create table if not exists public.scenario_events (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  title text not null,
  detail text not null default '',
  done boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists scenario_events_story on public.scenario_events (story_id, sort);

create table if not exists public.scenario_characters (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  name text not null,
  role text not null default '',
  notes text not null default '',
  attitude text not null default '' check (attitude in ('', 'allie', 'neutre', 'hostile')),
  dead boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists scenario_characters_story on public.scenario_characters (story_id, sort);

do $$
declare t text;
begin
  foreach t in array array['scenario_events','scenario_characters'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "mj seulement" on public.%I', t);
    execute format('create policy "mj seulement" on public.%I for all to authenticated using (public.is_mj()) with check (public.is_mj())', t);
  end loop;
end $$;
