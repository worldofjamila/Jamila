-- =====================================================================
--  Encyclopédie : publier ou masquer une page
--  (à coller dans Supabase > SQL Editor > New query, puis Run)
--  Le script peut être relancé sans risque.
--
--  Chaque page a maintenant un état « publiée » (visible par tous) ou
--  « non publiée » (brouillon, visible seulement par le maître du jeu).
--  Les pages qui existent déjà restent publiées : rien ne change pour les
--  joueurs tant que le maître du jeu ne masque pas une page.
--  La règle est appliquée par la base elle-même : un invité ou un joueur
--  ne peut pas lire une page non publiée, même en tapant son adresse.
-- =====================================================================

alter table public.enc_pages add column if not exists published boolean not null default true;

drop policy if exists "lecture membres" on public.enc_pages;
create policy "lecture membres" on public.enc_pages for select to authenticated
  using (public.is_mj() or (published and public.is_member()));
