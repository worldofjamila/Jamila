-- Frise chronologique : mise à jour d'après « Frise chronologique.pdf »
-- À coller dans Supabase > SQL Editor puis « Run ». Peut être relancé sans risque.

-- 1. Type d'époque (ère, guerre, règne) pour les ranger en bandes séparées
alter table public.eras add column if not exists kind text not null default 'ere';

begin;

-- 2. Époques : remplacées par celles du document
delete from public.eras;
insert into public.eras (name, start_year, end_year, color, kind) values
  ('L''Exode', -234, -150, '#5f8a4a', 'ere'),
  ('L''Ère des tributs', -149, 1, '#5f8a4a', 'ere'),
  ('L''Étude Magique', 5, 167, '#5f8a4a', 'ere'),
  ('L''Ère des changements', 169, 233, '#5f8a4a', 'ere'),
  ('La Grande Paix', 234, 400, '#5f8a4a', 'ere'),
  ('La Grande Révolte', 401, 435, '#5f8a4a', 'ere'),
  ('La Reconstruction', 436, 620, '#5f8a4a', 'ere'),
  ('La Nouvelle Ère', 621, 700, '#5f8a4a', 'ere'),
  ('Bataille de l''Exode', -156, -106, '#9b2a24', 'guerre'),
  ('La Guerre de la Frontière', -3, 5, '#9b2a24', 'guerre'),
  ('La Guerre du Goulet', 214, 233, '#9b2a24', 'guerre'),
  ('La Grande oppression Udur', 258, 296, '#9b2a24', 'guerre'),
  ('La Bataille des Océans', 376, 417, '#9b2a24', 'guerre'),
  ('La Bataille d''Anagoras', 403, 407, '#9b2a24', 'guerre'),
  ('La Chasse des Nobles', 409, 415, '#9b2a24', 'guerre'),
  ('Les Batailles des Lois', 417, 430, '#9b2a24', 'guerre'),
  ('Guerre des Ouvriers', 522, 560, '#9b2a24', 'guerre'),
  ('Fréderick I', 1, 36, '#b08a3e', 'regne'),
  ('Marghath I', 36, 67, '#b08a3e', 'regne'),
  ('Henri I', 67, 101, '#b08a3e', 'regne'),
  ('Gordain I', 101, 165, '#b08a3e', 'regne'),
  ('Orthas I', 165, 167, '#b08a3e', 'regne'),
  ('Fréderick II', 167, 180, '#b08a3e', 'regne'),
  ('Thobis I', 180, 202, '#b08a3e', 'regne'),
  ('Élise I', 202, 291, '#b08a3e', 'regne'),
  ('Fréderick III', 291, 322, '#b08a3e', 'regne'),
  ('Raja I', 322, 623, '#b08a3e', 'regne'),
  ('Le temps "Sans Roi"', 410, 450, '#8a8580', 'regne'),
  ('La Question', 455, 459, '#8a8580', 'regne'),
  ('???', 623, 700, '#8a8580', 'regne');

-- Corrections d'orthographe (si une version précédente de ce script a déjà été lancée)
update public.events set title = 'Naissance des 8 Sublimés' where title = 'Naissance des 8 Sublimé';
update public.events set title = 'Le Bûcher d''Aagrid' where title = 'Le Bûché d''Aagrid';
update public.events set title = 'Découverte du monde sous-marin' where title = 'Découvert du monde sous-marin';
update public.events set title = 'Naissance d''Igoris' where title = 'Naissance de Igoris';
update public.events set title = 'Naissance d''Amariwik' where title = 'Naissance Amariwik';
update public.events set title = 'Naissance d''Iiomos Udur' where title = 'Naissance Iiomos Udur';
update public.events set title = 'Naissance de Raja Inoski' where title = 'Naissance Raja Inoski';
update public.events set title = 'Alliance entre le Nord et Jamila' where title = 'Alliance entre Le Nord et Jamila';

-- 3. Événements : on met à jour ceux qui existent déjà (même titre : la description, l'image et la page liée sont gardées)
--    et on ajoute les autres. Les événements absents du document ne sont pas supprimés.
create temp table _ev (year int, title text, category text, highlight boolean) on commit drop;
insert into _ev values
  (-289, 'Naissance du Maître', 'Naissance', false),
  (-258, 'Naissance des 8 Sublimés', 'Naissance', false),
  (-256, 'Naissance de Goberul', 'Naissance', false),
  (-246, 'Naissance de Vakrham', 'Naissance', false),
  (-244, 'Naissance de Luxurius', 'Naissance', false),
  (-166, 'Naissance d''Amariwik', 'Naissance', false),
  (-115, 'Renaissance du Maître', 'Naissance', false),
  (-59, 'Naissance de Barus', 'Naissance', false),
  (-10, 'Naissance d''Igoris', 'Naissance', false),
  (-7, 'Naissance d''Achivas', 'Naissance', false),
  (67, 'Naissance de Lyio Keka', 'Naissance', false),
  (75, 'Naissance d''Aagrid', 'Naissance', false),
  (152, 'Naissance de Traguehr', 'Naissance', false),
  (234, 'Naissance d''Iiomos Udur', 'Naissance', false),
  (292, 'Naissance de Raja Inoski', 'Naissance', false),
  (309, 'Naissance de Minio', 'Naissance', false),
  (379, 'Naissance d''Amanda', 'Naissance', false),
  (400, 'Naissance de Noémie Riopsé', 'Naissance', false),
  (440, 'Naissance de Mandragas', 'Naissance', false),
  (516, 'Naissance de Dinas Fukah', 'Naissance', false),
  (540, 'Naissance de Béhéthor', 'Naissance', false),
  (27, 'Création de la Ryme et de l''Anti-Ryme', 'Histoire', false),
  (31, 'Mise en place des lois du Rites', 'Histoire', false),
  (90, 'Le Bûcher d''Aagrid', 'Histoire', false),
  (96, 'La Cristallisation', 'Histoire', false),
  (122, 'Création de la Tour des Créateurs', 'Histoire', false),
  (170, 'Découverte des terres du Nord', 'Histoire', false),
  (185, 'Alliance entre le Nord et Jamila', 'Histoire', false),
  (203, 'Apparition des 5 artéfacts', 'Histoire', false),
  (258, 'Découverte du premier Métamorphe', 'Histoire', false),
  (291, 'Découverte de l''ivoire', 'Histoire', false),
  (348, 'La menace Tim', 'Histoire', false),
  (349, 'Découverte des îles de l''Est', 'Histoire', false),
  (351, 'Le Combat de la Faille', 'Histoire', false),
  (368, 'Mise en place des temples', 'Histoire', false),
  (419, 'Mise en place de l''Ordre du Soleil', 'Histoire', false),
  (469, 'Alliance entre Jamila et le peuple Udur', 'Histoire', false),
  (521, 'Alliance entre Jamila et le peuple Fukah', 'Histoire', false),
  (557, 'Création de l''ordre des Pirates', 'Histoire', false),
  (583, 'Découverte du monde sous-marin', 'Histoire', false),
  (623, 'Mort de Raja Inoski', 'Histoire', false),
  (-234, 'L''Explosion de Codiran', 'Grand événement', false),
  (-105, 'Création des Beaux-Parleurs', 'Grand événement', false),
  (5, 'Réveil des divinités', 'Grand événement', false),
  (93, 'Création de l''ordre des Créateurs', 'Grand événement', false),
  (200, 'Le Grand Conseil', 'Grand événement', false),
  (430, 'Création de la Main Rose', 'Grand événement', false),
  (94, 'Le Combat des Créateurs', 'Combat', false),
  (167, 'L''attaque des Démons', 'Combat', false),
  (348, 'Les 4 Glorieux', 'Combat', false),
  (51, 'Les Grandes Expériences de Goberules', 'Magie', false),
  (154, 'Les Grandes Expériences d''Aagrid', 'Magie', false),
  (1, 'Création de l''Empire de Jamila', 'Politique', true);

update public.events e set year_label = case when e.year = n.year then e.year_label else '' end, year = n.year, category = n.category, highlight = n.highlight
  from _ev n where lower(trim(e.title)) = lower(n.title);

insert into public.events (year, title, category, highlight)
  select n.year, n.title, n.category, n.highlight from _ev n
  where not exists (select 1 from public.events e where lower(trim(e.title)) = lower(n.title));

commit;
