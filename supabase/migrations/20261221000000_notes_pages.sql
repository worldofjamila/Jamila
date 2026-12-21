-- =====================================================================
--  Carnet de notes en plusieurs pages
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Le script peut être relancé sans risque.
--
--  Le carnet de chaque joueur est découpé en pages (onglets) : « Quêtes »,
--  « Personnages », puis des pages libres que le joueur renomme, ajoute ou
--  retire. Les pages sont rangées dans une nouvelle colonne « pages ».
--  Les notes déjà écrites ne sont pas perdues : à la première ouverture,
--  elles se retrouvent dans une page « Notes ». L'ancienne colonne
--  « content » est gardée telle quelle, en archive.
--  Les droits ne changent pas (le joueur écrit, le maître du jeu lit), et
--  le journal des joueurs note toujours les modifications du carnet.
-- =====================================================================

alter table public.player_notes add column if not exists pages jsonb not null default '[]'::jsonb;
