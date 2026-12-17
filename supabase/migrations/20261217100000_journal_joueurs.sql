-- =====================================================================
--  Journal des modifications faites par les joueurs
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Le script peut être relancé sans risque.
--
--  Chaque modification d'un compte « Joueur » est notée automatiquement par
--  la base elle-même : fiche de personnage, bourse et inventaire, notes,
--  galerie. Les changements du maître du jeu ne sont pas notés.
--  Seul le maître du jeu peut lire ce journal (Compte > Journal des joueurs).
--
--  Pour ne pas noyer le journal sous l'enregistrement automatique (une
--  ligne à chaque frappe), les changements d'un même joueur sur la même
--  fiche sont regroupés tant qu'il s'écoule moins de 10 minutes entre deux.
--  Les entrées de plus d'un an sont effacées.
-- =====================================================================

create table if not exists public.journal (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),         -- premier changement du groupe
  last_at timestamptz not null default now(),    -- dernier changement du groupe
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null default '',
  character_id uuid references public.characters (id) on delete set null,
  character_name text not null default '',
  target text not null,          -- fiche | bourse | notes | galerie
  row_key text not null,         -- identifiant de la ligne modifiée
  action text not null,          -- modif | ajout | suppression
  changes jsonb not null default '{}'::jsonb   -- {"hp_cur": {"o": 30, "n": 25}}
);

create index if not exists journal_last_at_idx on public.journal (last_at desc);
create index if not exists journal_group_idx on public.journal (row_key, target, actor_id, last_at desc);

alter table public.journal enable row level security;
drop policy if exists "journal lu par le mj" on public.journal;
create policy "journal lu par le mj" on public.journal for select to authenticated using (public.is_mj());
drop policy if exists "journal vide par le mj" on public.journal;
create policy "journal vide par le mj" on public.journal for delete to authenticated using (public.is_mj());
-- Aucune règle d'ajout ni de modification : seule la fonction ci-dessous écrit dans le journal.

grant select, delete on public.journal to authenticated;
grant all on public.journal to service_role;

create or replace function public.journal_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  ignore text[] := array['updated_at', 'created_at', 'sort'];
  o jsonb;
  n jsonb;
  k text;
  diff jsonb := '{}'::jsonb;
  act text;
  tgt text;
  rkey text;
  cid uuid;
  prev public.journal%rowtype;
  merged jsonb;
  pname text;
  cname text;
begin
  -- Seuls les comptes « Joueur » sont suivis (pas le MJ, ni les actions du serveur)
  if uid is null or coalesce(public.my_role(), '') <> 'joueur' then
    return coalesce(new, old);
  end if;

  if tg_op <> 'INSERT' then o := to_jsonb(old) - ignore; end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new) - ignore; end if;

  if tg_op = 'UPDATE' then
    act := 'modif';
    for k in select jsonb_object_keys(n) loop
      if (n -> k) is distinct from (o -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('o', o -> k, 'n', n -> k));
      end if;
    end loop;
    if diff = '{}'::jsonb then return new; end if;
  elsif tg_op = 'INSERT' then
    act := 'ajout';
    for k in select jsonb_object_keys(n) loop
      diff := diff || jsonb_build_object(k, jsonb_build_object('n', n -> k));
    end loop;
  else
    act := 'suppression';
    for k in select jsonb_object_keys(o) loop
      diff := diff || jsonb_build_object(k, jsonb_build_object('o', o -> k));
    end loop;
  end if;

  case tg_table_name
    when 'characters' then
      tgt := 'fiche'; cid := coalesce(new.id, old.id)::uuid;
      rkey := cid::text;
    when 'character_private' then
      tgt := 'bourse'; cid := (coalesce(n, o) ->> 'character_id')::uuid;
      rkey := cid::text;
    when 'player_notes' then
      tgt := 'notes'; cid := null;
      rkey := coalesce(n, o) ->> 'player_id';
    when 'gallery' then
      tgt := 'galerie'; cid := (coalesce(n, o) ->> 'character_id')::uuid;
      rkey := coalesce(n, o) ->> 'id';
    else
      return coalesce(new, old);
  end case;

  -- Regroupe avec l'entrée précédente du même joueur sur la même ligne (moins de 10 min)
  if act = 'modif' then
    select * into prev from public.journal
      where row_key = rkey and target = tgt and actor_id = uid and action = 'modif'
        and last_at > now() - interval '10 minutes'
      order by last_at desc limit 1;
    if found then
      merged := prev.changes;
      for k in select jsonb_object_keys(diff) loop
        if merged ? k then
          if (merged -> k -> 'o') is not distinct from (diff -> k -> 'n') then
            merged := merged - k;   -- revenu à la valeur de départ
          else
            merged := jsonb_set(merged, array[k, 'n'], diff -> k -> 'n');
          end if;
        else
          merged := merged || jsonb_build_object(k, diff -> k);
        end if;
      end loop;
      if merged = '{}'::jsonb then
        delete from public.journal where id = prev.id;
      else
        update public.journal set changes = merged, last_at = now(),
          character_name = case when tg_table_name = 'characters'
            then btrim((n ->> 'firstname') || ' ' || (n ->> 'lastname')) else character_name end
          where id = prev.id;
      end if;
      return coalesce(new, old);
    end if;
  end if;

  select display_name into pname from public.profiles where id = uid;
  if tg_table_name = 'characters' then
    cname := btrim(coalesce(n, o) ->> 'firstname' || ' ' || (coalesce(n, o) ->> 'lastname'));
  elsif cid is not null then
    select btrim(firstname || ' ' || lastname) into cname from public.characters where id = cid;
  end if;

  insert into public.journal (actor_id, actor_name, character_id, character_name, target, row_key, action, changes)
  values (uid, coalesce(pname, ''), cid, coalesce(cname, ''), tgt, rkey, act, diff);

  -- Ménage : on ne garde qu'un an d'historique
  delete from public.journal where last_at < now() - interval '1 year';

  return coalesce(new, old);
end $$;

drop trigger if exists journal_characters on public.characters;
create trigger journal_characters after update on public.characters
  for each row execute function public.journal_log();

drop trigger if exists journal_character_private on public.character_private;
create trigger journal_character_private after update on public.character_private
  for each row execute function public.journal_log();

drop trigger if exists journal_player_notes on public.player_notes;
create trigger journal_player_notes after insert or update on public.player_notes
  for each row execute function public.journal_log();

drop trigger if exists journal_gallery on public.gallery;
create trigger journal_gallery after insert or update or delete on public.gallery
  for each row execute function public.journal_log();
