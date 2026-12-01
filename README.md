# Jamila

Le site compagnon du jeu de rôle Jamila : encyclopédie avec carte interactive et frise, écriture des histoires (maître du jeu), fiches de personnages avec notes, galerie, inventaire et mode « En jeu ».

Fabriqué avec Next.js (le site), Supabase (comptes, base de données, images) et hébergé gratuitement sur Vercel.

---

## Mettre le site en ligne (gratuit, environ 20 minutes)

Il faut trois comptes gratuits : **GitHub** (où vit le code), **Supabase** (la base de données) et **Vercel** (l'hébergement). Aucune carte bancaire n'est demandée.

### Étape 1. Le code sur GitHub

Le code est dans un dépôt GitHub privé (par exemple `jamila`). Si ce n'est pas encore fait, créez un compte sur <https://github.com>.

### Étape 2. La base de données sur Supabase

1. Créez un compte sur <https://supabase.com> (le plus simple : « Continue with GitHub »).
2. Cliquez sur **New project**.
   - Nom : `jamila`
   - Mot de passe de la base : cliquez sur « Generate a password » et gardez-le dans un coin (il ne servira presque jamais).
   - Région : **Europe (Paris)** ou la plus proche de vos joueurs.
   - Validez, puis attendez une à deux minutes que le projet soit prêt.
3. Dans le menu de gauche, ouvrez **SQL Editor**, puis **New query**.
4. Ouvrez le fichier `supabase/migrations/20261201000000_jamila.sql` de ce dépôt, copiez **tout** son contenu, collez-le dans l'éditeur et cliquez sur **Run**. Le message « Success. No rows returned » doit apparaître.
   Ce script crée toutes les tables, les règles d'accès (qui peut voir et modifier quoi), l'espace de stockage des images, la carte du monde avec ses cinq nations et la page « À propos ».
5. Fermez les inscriptions publiques : **Authentication**, puis **Sign In / Providers**, et désactivez **Allow new users to sign up**. Enregistrez. Les comptes seront créés uniquement par le maître du jeu, depuis le site.
6. Récupérez les trois informations de connexion :
   - **Project Settings** (roue crantée), puis **Data API** : copiez l'**URL** du projet (elle ressemble à `https://abcdefgh.supabase.co`).
   - **Project Settings**, puis **API Keys** : copiez la **Publishable key** (commence par `sb_publishable_`) et la **Secret key** (commence par `sb_secret_`, cliquez sur l'œil pour l'afficher).

> La clé secrète donne tous les droits sur la base. Ne la partagez jamais et ne la collez nulle part ailleurs que dans Vercel.

### Étape 3. Le site sur Vercel

1. Créez un compte sur <https://vercel.com> avec « Continue with GitHub » (offre **Hobby**, gratuite).
2. Cliquez sur **Add New…**, puis **Project**, et choisissez le dépôt `jamila` (autorisez Vercel à y accéder si on vous le demande).
3. Avant de cliquer sur Deploy, ouvrez **Environment Variables** et ajoutez ces trois lignes :

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | l'URL du projet Supabase |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | la clé `sb_publishable_…` |
   | `SUPABASE_SECRET_KEY` | la clé `sb_secret_…` |

4. Cliquez sur **Deploy**. Au bout d'une à deux minutes, Vercel vous donne l'adresse du site, par exemple `https://jamila.vercel.app`.

### Étape 4. Créer le compte du maître du jeu

1. Ouvrez `https://<votre-adresse>.vercel.app/installation`.
2. Choisissez votre identifiant, votre nom affiché et votre mot de passe. Cette page ne fonctionne qu'une seule fois : dès qu'un compte existe, elle renvoie vers la connexion.
3. Connectez-vous depuis la page d'accueil du site.

### Étape 5. Inviter les joueurs

Dans **Compte**, puis **Création de compte**, créez un compte par joueur (identifiant et mot de passe provisoire, bouton « Générer »), choisissez son profil (Invité, Joueur ou Maître du jeu) et, si vous voulez, le personnage qui lui est affilié. Transmettez-lui l'identifiant et le mot de passe : il pourra le changer dans **Compte**, puis **Mot de passe**.

Dans **Gestion des comptes**, vous pouvez changer le profil d'un compte, affilier un personnage, réinitialiser un mot de passe oublié ou supprimer un compte.

---

## Bon à savoir

- **Mises à jour** : chaque modification du code envoyée sur GitHub met le site à jour automatiquement sur Vercel, en une à deux minutes.
- **Mise en veille** : un projet Supabase gratuit se met en pause après **7 jours sans aucune visite**. Il suffit alors d'ouvrir le tableau de bord Supabase et de cliquer sur **Restore project** (rien n'est perdu). Une partie par semaine suffit à le garder éveillé.
- **Limites gratuites** : 500 Mo de base de données et 1 Go d'images chez Supabase, largement assez pour un groupe de jeu. Le site réduit automatiquement les images importées (JPEG, 2 400 px au plus).
- **Nom de domaine** : l'adresse `…vercel.app` est gratuite. Pour une adresse comme `jamila.fr`, il faut acheter le nom (environ 10 € par an) puis l'ajouter dans Vercel, **Settings**, **Domains**.
- **Sauvegarde** : dans Supabase, **Database**, puis **Backups** (l'offre gratuite ne garde pas d'historique : exportez de temps en temps les tables importantes depuis **Table Editor**, bouton « Export to CSV »).

## Qui voit quoi

| | Invité | Joueur | Maître du jeu |
|---|---|---|---|
| Encyclopédie (carte, frise, pages) | lecture | lecture | lecture et écriture |
| Écriture (histoires, script, notes) | non | non | oui |
| Fiches de personnages | lecture | lecture, et modification de la sienne | tout |
| Notes et galerie d'un personnage | non | les siennes (écriture) | lecture |
| Inventaire et bourse | non | les siens | tout |
| Comptes | son mot de passe | son mot de passe | création et gestion |

Ces règles sont appliquées par la base de données elle-même (Row Level Security), pas seulement par l'affichage.

---

## Pour les développeurs

```bash
npm install
cp .env.example .env.local   # puis remplir les trois variables
npm run dev                  # http://localhost:3000
```

Base locale avec la CLI Supabase (Docker requis) : `npx supabase start`, puis `npx supabase db reset` applique `supabase/migrations`. Les clés locales s'affichent avec `npx supabase status`.

- `src/app/` : les pages (App Router). `src/proxy.ts` renvoie les visiteurs non connectés vers la connexion.
- `src/components/` : interface (Shell, carte, frise, fiche, etc.). `src/app/grimoire.css` reprend le style de la maquette validée, `src/app/site.css` ses ajustements.
- `src/lib/` : clients Supabase, droits, calcul des compétences (`skills.ts`), devises (`parts.ts`).
- Images : un seau privé `media`, servi par `/api/media/...` avec la session de la personne connectée, ce qui applique les mêmes règles d'accès.
