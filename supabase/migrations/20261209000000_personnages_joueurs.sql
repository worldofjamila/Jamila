-- =====================================================================
--  Personnages et joueurs (à coller dans Supabase > SQL Editor > New query, puis Run)
--   1. Statut vivant / mort : un personnage mort reste consultable mais n'est plus modifiable
--   2. Notes et galerie rattachées au joueur (et non plus au personnage)
--   3. Un joueur peut avoir plusieurs personnages (déjà permis par la base, rien à changer)
--  Le script peut être relancé sans risque.
-- =====================================================================

-- ---------------------------------------------------------------------
--  1. Statut vivant / mort
-- ---------------------------------------------------------------------
alter table public.characters add column if not exists dead boolean not null default false;

-- Seul le MJ change le joueur, l'histoire et le statut. Un personnage mort est figé :
-- le MJ peut seulement le ramener à la vie, changer son joueur, son histoire ou son ordre.
create or replace function public.protect_character_owner()
returns trigger language plpgsql security definer set search_path = public as $$
declare keep text[] := array['player_id', 'story_id', 'story_name', 'sort', 'dead'];
begin
  if not public.is_mj() then
    new.player_id := old.player_id;
    new.story_id := old.story_id;
    new.story_name := old.story_name;
    new.dead := old.dead;
  end if;
  if old.dead and new.dead and (to_jsonb(new) - keep) is distinct from (to_jsonb(old) - keep) then
    raise exception 'Ce personnage est mort : sa fiche ne peut plus être modifiée.';
  end if;
  return new;
end $$;

-- Bourse et inventaire figés eux aussi
create or replace function public.protect_dead_private()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.characters where id = old.character_id and dead) then
    raise exception 'Ce personnage est mort : son inventaire ne peut plus être modifié.';
  end if;
  return new;
end $$;

drop trigger if exists character_private_dead on public.character_private;
create trigger character_private_dead before update on public.character_private
  for each row execute function public.protect_dead_private();

-- ---------------------------------------------------------------------
--  2. Notes du joueur (un carnet par compte, partagé entre ses personnages)
-- ---------------------------------------------------------------------
create table if not exists public.player_notes (
  player_id uuid primary key references public.profiles (id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.player_notes enable row level security;
drop policy if exists "notes joueur lues" on public.player_notes;
create policy "notes joueur lues" on public.player_notes for select to authenticated
  using (public.is_mj() or player_id = auth.uid());
drop policy if exists "notes joueur creees" on public.player_notes;
create policy "notes joueur creees" on public.player_notes for insert to authenticated
  with check (player_id = auth.uid());
drop policy if exists "notes joueur ecrites" on public.player_notes;
create policy "notes joueur ecrites" on public.player_notes for update to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());

-- Reprise des notes existantes : chaque joueur récupère les notes de ses personnages.
-- S'il en a plusieurs, elles sont mises bout à bout, chacune sous le nom du personnage.
insert into public.player_notes (player_id, content)
select player_id,
  case when count(*) = 1 then max(content)
       else string_agg('<h3>' || name || '</h3>' || content, '' order by sort, created_at) end
from (
  select c.player_id, c.sort, c.created_at, n.content,
    replace(replace(replace(nullif(btrim(c.firstname || ' ' || c.lastname), ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') as name
  from public.characters c
  join public.character_notes n on n.character_id = c.id
  where c.player_id is not null and btrim(n.content) not in ('', '<p></p>')
) x
group by player_id
on conflict (player_id) do nothing;

-- L'ancienne table character_notes est gardée telle quelle, en archive
-- (notamment pour les personnages qui n'avaient pas de joueur).

-- Galerie : rattachée au joueur
alter table public.gallery add column if not exists player_id uuid references public.profiles (id) on delete cascade;
update public.gallery g set player_id = c.player_id
  from public.characters c
  where g.player_id is null and c.id = g.character_id and c.player_id is not null;
alter table public.gallery alter column character_id drop not null;
alter table public.gallery drop constraint if exists gallery_character_id_fkey;
alter table public.gallery add constraint gallery_character_id_fkey
  foreign key (character_id) references public.characters (id) on delete set null;

drop policy if exists "galerie lue" on public.gallery;
create policy "galerie lue" on public.gallery for select to authenticated
  using (public.is_mj() or player_id = auth.uid());
drop policy if exists "galerie ajout" on public.gallery;
create policy "galerie ajout" on public.gallery for insert to authenticated
  with check (player_id = auth.uid());
drop policy if exists "galerie modif" on public.gallery;
create policy "galerie modif" on public.gallery for update to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());
drop policy if exists "galerie suppression" on public.gallery;
create policy "galerie suppression" on public.gallery for delete to authenticated
  using (player_id = auth.uid());

-- Images des notes : notes/<joueur>/... (nouveau) ou notes/<personnage>/... (anciennes images)
create or replace function public.notes_owner(seg text)
returns boolean language sql stable security definer set search_path = public as $$
  select seg <> '' and (seg = auth.uid()::text
    or (seg ~ '^[0-9a-f-]{36}$' and public.is_player_of(seg::uuid)))
$$;

create or replace function public.media_can_read(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case split_part(path, '/', 1)
    when 'public' then public.is_member()
    when 'portraits' then public.is_member()
    when 'notes' then public.is_mj() or public.notes_owner(split_part(path, '/', 2))
    when 'ecriture' then public.is_mj()
    else false end
$$;

create or replace function public.media_can_write(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case split_part(path, '/', 1)
    when 'public' then public.is_mj()
    when 'portraits' then public.is_mj() or public.is_player_of(nullif(split_part(path, '/', 2), '')::uuid)
    when 'notes' then public.notes_owner(split_part(path, '/', 2))
    when 'ecriture' then public.is_mj()
    else false end
$$;

grant select, insert, update, delete on public.player_notes to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
