# Jamila

Le site compagnon du jeu de rôle Jamila : encyclopédie avec carte interactive et frise, écriture des histoires (maître du jeu), fiches de personnages avec notes, galerie, inventaire et mode « En jeu ».

Fabriqué avec Next.js (le site), Supabase (comptes, base de données, images) et hébergé gratuitement sur Vercel.

---

## Mettre le site en ligne (gratuit, environ 20 minutes, plus le nom de domaine en option)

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

### Étape 6. Votre nom de domaine : worldofjamila.com

L'adresse `…vercel.app` est gratuite et suffit pour jouer. Pour `worldofjamila.com`, il faut acheter le nom une fois par an.

**Acheter le nom (environ 10 à 11 € par an)**

- **Cloudflare Registrar** (<https://dash.cloudflare.com>, menu **Domain Registration**, puis **Register Domains**) vend le nom au prix coûtant, sans majoration au renouvellement. C'est en général le moins cher sur la durée.
- **Porkbun** (<https://porkbun.com>) est une bonne alternative, au prix proche et très simple.
- Évitez les offres « 1 € la première année » : le renouvellement est souvent bien plus cher. Regardez toujours le **prix de renouvellement**.
- La protection des données personnelles (WHOIS privacy) est gratuite chez les deux : laissez-la activée.

**Relier le nom au site**

1. Dans Vercel, ouvrez le projet, puis **Settings**, **Domains**, et ajoutez `worldofjamila.com`. Acceptez la proposition d'ajouter aussi `www.worldofjamila.com` (redirigé vers l'adresse principale).
2. Vercel affiche alors les enregistrements DNS à créer, en général :
   - un enregistrement **A** pour `@` (le domaine nu) vers l'adresse IP indiquée par Vercel ;
   - un enregistrement **CNAME** pour `www` vers la cible indiquée par Vercel.
   Recopiez **exactement les valeurs affichées par Vercel**, elles peuvent varier d'un projet à l'autre.
3. Chez votre registrar, ouvrez la gestion DNS du domaine et créez ces deux enregistrements.
   - Chez **Cloudflare** : **DNS**, puis **Records**, **Add record**. Mettez le nuage orange sur **DNS only** (nuage gris) pour ces deux lignes, sinon Vercel ne peut pas valider le domaine ni créer le certificat HTTPS.
   - Chez **Porkbun** : **Details**, puis **DNS Records**. Supprimez d'abord les enregistrements de « parking » proposés par défaut sur `@` et `www`.
4. Revenez dans Vercel : au bout de quelques minutes (parfois jusqu'à une heure), le domaine passe en **Valid Configuration** et le cadenas HTTPS est créé automatiquement.

**Indiquer la nouvelle adresse à Supabase**

Dans Supabase, **Authentication**, puis **URL Configuration** :
- **Site URL** : `https://worldofjamila.com`
- **Redirect URLs** : ajoutez `https://worldofjamila.com/**` et `https://www.worldofjamila.com/**`.

Le site n'envoie pas d'e-mails de connexion, donc ce réglage est surtout une précaution, mais il évite toute surprise plus tard. L'ancienne adresse `…vercel.app` continue de fonctionner.

---

## Bon à savoir

- **Mises à jour** : chaque modification du code envoyée sur GitHub met le site à jour automatiquement sur Vercel, en une à deux minutes.
- **Mise en veille** : un projet Supabase gratuit se met en pause après **7 jours sans aucune visite**. Il suffit alors d'ouvrir le tableau de bord Supabase et de cliquer sur **Restore project** (rien n'est perdu). Une partie par semaine suffit à le garder éveillé.
- **Limites gratuites** : 500 Mo de base de données et 1 Go d'images chez Supabase, largement assez pour un groupe de jeu. Le site réduit automatiquement les images importées (JPEG, 2 400 px au plus).
- **Nom de domaine** : voir l'étape 6 pour utiliser `worldofjamila.com` au lieu de l'adresse `…vercel.app`.
- **Sauvegarde** : dans Supabase, **Database**, puis **Backups** (l'offre gratuite ne garde pas d'historique : exportez de temps en temps les tables importantes depuis **Table Editor**, bouton « Export to CSV »).

## Qui voit quoi

| | Invité | Joueur | Maître du jeu |
|---|---|---|---|
| Encyclopédie (carte, frise, pages) | lecture | lecture | lecture et écriture |
| Pages de l'encyclopédie non publiées | non | non | lecture et écriture |
| Écriture (histoires, script, notes) | non | non | oui |
| Galerie d'une histoire | non | les images que le MJ lui a envoyées | oui |
| Fiches de personnages | lecture | lecture, et modification de la sienne | tout |
| Notes et galerie d'un personnage | non | les siennes (écriture) | lecture |
| Inventaire et bourse | non | les siens | tout |
| Comptes | son mot de passe | son mot de passe | création et gestion |
| Journal des modifications des joueurs | non | non | lecture |

Chaque page de l'encyclopédie peut être publiée ou non (bouton « Publiée / Non publiée » en haut de la page, ou dans « Gérer les catégories »). Une nouvelle page reste non publiée tant que le maître du jeu ne la publie pas.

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
