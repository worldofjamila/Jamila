-- =====================================================================
--  Jamila : schéma de la base de données
--  À coller une seule fois dans Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------------------------------------------------------------------
--  Profils (un par compte). Rôles : invite, joueur, mj
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  display_name text not null,
  role text not null default 'joueur' check (role in ('invite', 'joueur', 'mj')),
  last_seen timestamptz,
  created_at timestamptz not null default now()
);

-- Fonctions utilitaires (security definer pour éviter la récursion des règles)
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_mj()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'mj' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;

alter table public.profiles enable row level security;

drop policy if exists "profils lisibles par les membres" on public.profiles;
create policy "profils lisibles par les membres" on public.profiles
  for select to authenticated using (public.is_member());

drop policy if exists "profils modifiables par le mj" on public.profiles;
create policy "profils modifiables par le mj" on public.profiles
  for update to authenticated using (public.is_mj()) with check (public.is_mj());

-- Chacun peut mettre à jour sa date de dernière visite (et rien d'autre)
create or replace function public.touch_last_seen()
returns void language sql security definer set search_path = public as $$
  update public.profiles set last_seen = now() where id = auth.uid()
$$;

-- ---------------------------------------------------------------------
--  Post-it de l'accueil (écrit par le MJ, pour un joueur ou pour tous)
--  target = id du joueur, ou 'tous'
-- ---------------------------------------------------------------------
create table if not exists public.postits (
  target text primary key,
  body text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.postits enable row level security;

drop policy if exists "postit lisible" on public.postits;
create policy "postit lisible" on public.postits for select to authenticated
  using (public.is_mj() or (public.my_role() = 'joueur' and (target = 'tous' or target = auth.uid()::text)));

drop policy if exists "postit mj" on public.postits;
create policy "postit mj" on public.postits for all to authenticated
  using (public.is_mj()) with check (public.is_mj());

-- ---------------------------------------------------------------------
--  Encyclopédie : cartes (niveaux de zoom), frise, pages illustrées
-- ---------------------------------------------------------------------
create table if not exists public.maps (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.maps (id) on delete cascade,
  name text not null,
  motto text not null default '',
  description text not null default '',
  color text not null default '#95B1C6',
  image text not null default '',          -- chemin de stockage ou /tex/xxx.jpg
  aspect real not null default 1.7778,     -- largeur / hauteur de l'image
  zone jsonb,                              -- {x1,y1,x2,y2} en fraction (0..1) de la carte parente
  page_slug text,                          -- page de l'encyclopédie liée
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.eras (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_year int not null,
  end_year int not null,
  color text not null default '#E6D3A6'
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  year int not null,
  year_label text not null default '',
  title text not null,
  category text not null default 'Politique',
  description text not null default '',
  image text not null default '',
  page_slug text,
  highlight boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.enc_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null default '',
  hero text not null default '',
  content text not null default '',
  infobox jsonb not null default '[]'::jsonb,   -- [{"k":"Fondation","v":"An 12"}]
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Écriture (MJ seulement) : histoires, script en arborescence, notes
-- ---------------------------------------------------------------------
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status text not null default 'En préparation',
  summary text not null default '',
  cover text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.script_nodes (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  parent_id uuid references public.script_nodes (id) on delete cascade,
  title text not null,
  content text not null default '',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.story_pages (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  node_id uuid references public.script_nodes (id) on delete set null,
  title text not null,
  subtitle text not null default '',
  content text not null default '',
  sort int not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Personnages
-- ---------------------------------------------------------------------
create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  story_id uuid references public.stories (id) on delete set null,
  story_name text not null default '',    -- nom de l'histoire visible par tous
  player_id uuid references public.profiles (id) on delete set null,
  firstname text not null default '',
  lastname text not null default '',
  title text not null default '',         -- ex. « Chevalier déchu »
  birth text not null default '',
  sex text not null default '',
  magic text not null default '',
  religion text not null default '',
  portrait text not null default '',
  history text not null default '',
  stats int[] not null default '{20,20,20,20,20}',   -- Physique, Social, Mental, Observation, Endurance
  exp text[] not null default '{}',                  -- cases « exp. » cochées, ex. {"0-0","1-3"}
  aptitudes jsonb not null default '[]'::jsonb,       -- [{"n":"Commandement","k":"p"}]
  hp_cur int not null default 30,
  hp_max int not null default 30,
  mana_cur int not null default 8,
  mana_max int not null default 8,
  maladies text[] not null default '{}',
  maledictions text[] not null default '{}',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Bourse et inventaire : visibles et modifiables par le joueur et le MJ
create table if not exists public.character_private (
  character_id uuid primary key references public.characters (id) on delete cascade,
  crystal int not null default 0,
  gold int not null default 0,
  silver int not null default 0,
  bronze int not null default 0,
  inventory jsonb not null default '[]'::jsonb        -- [{"n":"Torches","q":3,"d":""}]
);

-- Notes : visibles par le joueur et le MJ, modifiables par le joueur seulement
create table if not exists public.character_notes (
  character_id uuid primary key references public.characters (id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters (id) on delete cascade,
  path text not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.is_player_of(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.characters where id = cid and player_id = auth.uid())
$$;

-- Crée automatiquement la bourse et les notes d'un nouveau personnage
create or replace function public.on_character_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.character_private (character_id) values (new.id) on conflict do nothing;
  insert into public.character_notes (character_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists character_created on public.characters;
create trigger character_created after insert on public.characters
  for each row execute function public.on_character_created();

-- Un joueur ne peut pas changer à qui appartient son personnage
create or replace function public.protect_character_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_mj() then
    new.player_id := old.player_id;
    new.story_id := old.story_id;
    new.story_name := old.story_name;
  end if;
  return new;
end $$;

drop trigger if exists character_owner on public.characters;
create trigger character_owner before update on public.characters
  for each row execute function public.protect_character_owner();

-- ---------------------------------------------------------------------
--  À propos et autres textes du site
-- ---------------------------------------------------------------------
create table if not exists public.site_content (
  key text primary key,
  body jsonb not null default '{}'::jsonb
);

-- ---------------------------------------------------------------------
--  Règles d'accès (RLS)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  -- Lecture pour tous les membres, écriture pour le MJ
  foreach t in array array['maps','eras','events','enc_pages','site_content'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "lecture membres" on public.%I', t);
    execute format('create policy "lecture membres" on public.%I for select to authenticated using (public.is_member())', t);
    execute format('drop policy if exists "ecriture mj" on public.%I', t);
    execute format('create policy "ecriture mj" on public.%I for all to authenticated using (public.is_mj()) with check (public.is_mj())', t);
  end loop;
  -- Lecture et écriture pour le MJ seulement
  foreach t in array array['stories','script_nodes','story_pages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "mj seulement" on public.%I', t);
    execute format('create policy "mj seulement" on public.%I for all to authenticated using (public.is_mj()) with check (public.is_mj())', t);
  end loop;
end $$;

alter table public.characters enable row level security;
drop policy if exists "fiches lisibles" on public.characters;
create policy "fiches lisibles" on public.characters for select to authenticated using (public.is_member());
drop policy if exists "fiches creees par le mj" on public.characters;
create policy "fiches creees par le mj" on public.characters for insert to authenticated with check (public.is_mj());
drop policy if exists "fiches supprimees par le mj" on public.characters;
create policy "fiches supprimees par le mj" on public.characters for delete to authenticated using (public.is_mj());
drop policy if exists "fiches modifiees" on public.characters;
create policy "fiches modifiees" on public.characters for update to authenticated
  using (public.is_mj() or player_id = auth.uid()) with check (public.is_mj() or player_id = auth.uid());

alter table public.character_private enable row level security;
drop policy if exists "bourse lue" on public.character_private;
create policy "bourse lue" on public.character_private for select to authenticated
  using (public.is_mj() or public.is_player_of(character_id));
drop policy if exists "bourse modifiee" on public.character_private;
create policy "bourse modifiee" on public.character_private for update to authenticated
  using (public.is_mj() or public.is_player_of(character_id))
  with check (public.is_mj() or public.is_player_of(character_id));

alter table public.character_notes enable row level security;
drop policy if exists "notes lues" on public.character_notes;
create policy "notes lues" on public.character_notes for select to authenticated
  using (public.is_mj() or public.is_player_of(character_id));
drop policy if exists "notes ecrites" on public.character_notes;
create policy "notes ecrites" on public.character_notes for update to authenticated
  using (public.is_player_of(character_id)) with check (public.is_player_of(character_id));

alter table public.gallery enable row level security;
drop policy if exists "galerie lue" on public.gallery;
create policy "galerie lue" on public.gallery for select to authenticated
  using (public.is_mj() or public.is_player_of(character_id));
drop policy if exists "galerie ajout" on public.gallery;
create policy "galerie ajout" on public.gallery for insert to authenticated
  with check (public.is_player_of(character_id));
drop policy if exists "galerie modif" on public.gallery;
create policy "galerie modif" on public.gallery for update to authenticated
  using (public.is_player_of(character_id)) with check (public.is_player_of(character_id));
drop policy if exists "galerie suppression" on public.gallery;
create policy "galerie suppression" on public.gallery for delete to authenticated
  using (public.is_player_of(character_id));

-- ---------------------------------------------------------------------
--  Stockage des images : un seul espace privé « media »
--    public/...                 lu par tous les membres, écrit par le MJ
--    portraits/<perso>/...      lu par tous, écrit par le joueur du perso et le MJ
--    notes/<perso>/...          lu par le joueur et le MJ, écrit par le joueur
--    ecriture/...               MJ seulement
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 10485760)
on conflict (id) do nothing;

create or replace function public.media_can_read(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case split_part(path, '/', 1)
    when 'public' then public.is_member()
    when 'portraits' then public.is_member()
    when 'notes' then public.is_mj() or public.is_player_of(nullif(split_part(path, '/', 2), '')::uuid)
    when 'ecriture' then public.is_mj()
    else false end
$$;

create or replace function public.media_can_write(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case split_part(path, '/', 1)
    when 'public' then public.is_mj()
    when 'portraits' then public.is_mj() or public.is_player_of(nullif(split_part(path, '/', 2), '')::uuid)
    when 'notes' then public.is_player_of(nullif(split_part(path, '/', 2), '')::uuid)
    when 'ecriture' then public.is_mj()
    else false end
$$;

drop policy if exists "media lecture" on storage.objects;
create policy "media lecture" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.media_can_read(name));
drop policy if exists "media ajout" on storage.objects;
create policy "media ajout" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.media_can_write(name));
drop policy if exists "media modif" on storage.objects;
create policy "media modif" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.media_can_write(name));
drop policy if exists "media suppression" on storage.objects;
create policy "media suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.media_can_write(name));

-- ---------------------------------------------------------------------
--  Contenu de départ : les cartes de Jamila et les textes « À propos »
-- ---------------------------------------------------------------------
insert into public.maps (id, parent_id, name, motto, description, color, image, aspect, zone, sort)
select * from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, null::uuid, 'Le monde de Jamila', '', 'Survolez une nation pour la découvrir, cliquez pour ouvrir sa carte.', '#141414', '/tex/world.jpg', 1.7778::real, null::jsonb, 0),
  ('00000000-0000-4000-8000-000000000011'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'Jamila', 'La Ryme n''est ni Humaine, ni Divine, elle est Magie', 'Plaines et forêts du centre, autour du lac sacré.', '#3d8b3d', '/tex/map-jamila.jpg', (2000.0/1390)::real, '{"x1":0.2875,"y1":0.3933,"x2":0.4988,"y2":0.6522}'::jsonb, 1),
  ('00000000-0000-4000-8000-000000000012'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'Awtara', 'Les guerres passent mais, tel l''Or, nous durons', 'Montagnes du nord, mines et cités fortifiées.', '#3f5fae', '/tex/map-awtara.jpg', (2000.0/1233)::real, '{"x1":0.2719,"y1":0.1411,"x2":0.5006,"y2":0.3933}'::jsonb, 2),
  ('00000000-0000-4000-8000-000000000013'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'Kauh', 'Différents par nature mais unis par savoir', 'Hauts plateaux de l''ouest et cercle de pierres.', '#b0413e', '/tex/map-kauh.jpg', (2000.0/1435)::real, '{"x1":0.0875,"y1":0.3967,"x2":0.2894,"y2":0.6556}'::jsonb, 3),
  ('00000000-0000-4000-8000-000000000014'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'Kidda', 'Grandir sans rompre l''équilibre', 'Collines du sud et citadelle violette.', '#7a4fa8', '/tex/map-kidda.jpg', (2000.0/1310)::real, '{"x1":0.2931,"y1":0.6522,"x2":0.5069,"y2":0.9144}'::jsonb, 4),
  ('00000000-0000-4000-8000-000000000015'::uuid, '00000000-0000-4000-8000-000000000001'::uuid, 'Ost', 'Deux crocs ; une mâchoire', 'Île de l''est, ports et désert doré.', '#b8a21c', '/tex/map-ost.jpg', (2000.0/1441)::real, '{"x1":0.7006,"y1":0.4033,"x2":0.9006,"y2":0.6656}'::jsonb, 5)
) as v
where not exists (select 1 from public.maps);

insert into public.site_content (key, body) values
  ('apropos', '{"intro":"Un jeu de rôle médiéval fantastique et son site compagnon.","contact":"<p>Une question sur le jeu ou un souci de compte : écrivez au maître du jeu.</p>","licence":"<p>L''univers, les textes et les illustrations de Jamila sont © 2026, tous droits réservés. Les joueurs gardent la propriété de leurs notes et des images qu''ils importent.</p>","ia":"<p>Indiquez ici comment l''IA a été utilisée pour le jeu et pour le site.</p>"}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
--  Droits d'accès de l'API (les nouveaux projets Supabase ne les donnent
--  plus automatiquement). Les règles RLS ci-dessus restent le vrai filtre.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;
