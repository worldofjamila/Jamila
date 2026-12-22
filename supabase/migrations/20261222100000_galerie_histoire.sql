-- =====================================================================
--  Galerie d'images d'une histoire, et envoi d'images aux personnages
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Prérequis : le script « personnages et joueurs » a déjà été lancé.
--  Le script peut être relancé sans risque.
--
--   1. story_images : la galerie d'une histoire, réservée au maître du jeu
--   2. image_sends  : les images envoyées depuis le mode « En jeu »
--   3. send_image   : envoi (maître du jeu seulement). L'image s'ouvre chez le
--      joueur en mode « En jeu » et se range dans la galerie de ses notes.
--   4. Un joueur peut lire le fichier d'une image seulement si elle lui a été
--      envoyée. Le reste du dossier « ecriture » lui reste fermé.
-- =====================================================================

create table if not exists public.story_images (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  path text not null,
  caption text not null default '',      -- titre, vu par le maître du jeu seulement
  created_at timestamptz not null default now()
);
create index if not exists story_images_story on public.story_images (story_id, created_at);

alter table public.story_images enable row level security;
drop policy if exists "mj seulement" on public.story_images;
create policy "mj seulement" on public.story_images for all to authenticated
  using (public.is_mj()) with check (public.is_mj());

create table if not exists public.image_sends (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  player_id uuid not null references public.profiles (id) on delete cascade,
  character_id uuid references public.characters (id) on delete set null,
  comment text not null default '',
  created_at timestamptz not null default now(),
  seen_at timestamptz                    -- le joueur a fermé l'image
);
create index if not exists image_sends_character on public.image_sends (character_id, created_at);
create index if not exists image_sends_path on public.image_sends (path, player_id);

alter table public.image_sends enable row level security;
drop policy if exists "envois lus" on public.image_sends;
create policy "envois lus" on public.image_sends for select to authenticated
  using (public.is_mj() or player_id = auth.uid());
-- Aucune règle d'ajout ni de modification : seules les deux fonctions ci-dessous écrivent dans cette table.

-- Envoie une image de la galerie d'une histoire ; renvoie le nombre de personnages servis.
create or replace function public.send_image(p_image uuid, p_characters uuid[], p_comment text default '')
returns int language plpgsql security definer set search_path = public as $$
declare
  img text;
  txt text := btrim(coalesce(p_comment, ''));
  ch record;
  n int := 0;
begin
  if not public.is_mj() then
    raise exception 'Seul le maître du jeu peut envoyer une image.';
  end if;
  select path into img from public.story_images where id = p_image;
  if img is null then
    raise exception 'Cette image n''est plus dans la galerie.';
  end if;
  for ch in select id, player_id from public.characters where id = any (p_characters) and player_id is not null loop
    insert into public.image_sends (path, player_id, character_id, comment) values (img, ch.player_id, ch.id, txt);
    -- Une seule fois dans la galerie du joueur, même s'il a plusieurs personnages ou si l'envoi est répété à l'identique.
    insert into public.gallery (player_id, character_id, path, caption)
      select ch.player_id, ch.id, img, txt
      where not exists (select 1 from public.gallery g where g.player_id = ch.player_id and g.path = img and g.caption = txt);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Le joueur a vu l'image : elle ne s'ouvrira plus.
create or replace function public.image_seen(p_send uuid)
returns void language sql security definer set search_path = public as $$
  update public.image_sends set seen_at = now() where id = p_send and player_id = auth.uid() and seen_at is null
$$;

create or replace function public.media_can_read(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select case split_part($1, '/', 1)
    when 'public' then public.is_member()
    when 'portraits' then public.is_member()
    when 'notes' then public.is_mj() or public.notes_owner(split_part($1, '/', 2))
    when 'ecriture' then public.is_mj()
      or exists (select 1 from public.image_sends s where s.path = $1 and s.player_id = auth.uid())
    else false end
$$;

grant select, insert, update, delete on public.story_images to authenticated, service_role;
grant select on public.image_sends to authenticated;
grant all on public.image_sends to service_role;
grant execute on function public.send_image(uuid, uuid[], text), public.image_seen(uuid), public.media_can_read(text) to authenticated, service_role;
