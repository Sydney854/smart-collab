# Code source — Smart Collab

Organisation imposée (`02_SPECIFICATIONS/10_ARCHITECTURE_STACK.md`, décisions du 22/11/2026) :

```
src/
  apps/web          application (Next.js + React 19, Tailwind v4, shadcn/ui, Lucide, ApexCharts, TanStack Table, react-hook-form + zod, sonner, date-fns, habillés avec nos jetons, installable hors ligne)
  apps/console      console éditeur
  apps/site         site commercial (Next.js, lot 12)
  apps/<id>/        une application ERP = manifest.ts + migrations + seeds + public.ts (16_CONTRAT_APPLICATION.md)
  packages/ui       composants (05_UI_UX/COMPOSANTS.md)
  packages/rules    moteur de règles partagé navigateur / fonctions serveur
  packages/schemas  schémas Zod partagés
  packages/i18n     traductions fr / en
  supabase/         base PostgreSQL, sécurité par entreprise, connexion, stockage, fonctions serveur (Edge Functions), tâches planifiées
    migrations/     migrations SQL versionnées (dont 02_SPECIFICATIONS/sql/, adaptées à Supabase Auth)
    functions/      fonctions serveur (paiements Stripe / Wave / Orange Money, documents, file d'événements)
```

Mise en ligne : Vercel (préversion par branche, production depuis la branche principale) et Supabase en région Paris. Pas d'installation chez le client : la boîte Docker est abandonnée le 09/12/2026, les coupures d'internet seront couvertes par le mode hors ligne (lots 3, 4, 9 et 10). Les secrets (clé d'administration Supabase, clés Stripe) restent dans les variables secrètes de Vercel et de Supabase, jamais dans le code ni dans le navigateur (`11_SECURITE_NFR.md`, SEC-MO-02).

Après chaque lot, documenter ici : commandes d'installation et de lancement (dont `supabase start` en local), comptes de démonstration, adresse locale, commande des tests.

## Lot 2 (branche `lot-02`) — étape 1 : base des tiers et du stock

```
src/supabase/
  migrations/20261213000200_referentiels_stock.sql  tiers, sites complétés, emplacements, familles, marques, unités, produits,
                                                    déclinaisons, prix par site, mouvements (ajout seul), cache du stock,
                                                    réservations, vues disponible / alertes / coûts, droits du lot 2
  seed/demo_stock.sql                               données FICTIVES sur le modèle d'un commerce multi-sites (après demo.sql)
  tests/99h_referentiels_stock.sql                  isolation, stock = somme des mouvements, disponible, alertes, journal, masques
  tests/99i_donnees_demo_stock.sql                  chargement des données fictives : volumes, codes-barres EAN-13, cohérence
```

Règles : chaque lien entre tables vérifie aussi l'entreprise ; lecture seulement avec `partners.view` / `inventory.view` ;
le prix d'achat (`cost_price`, `unit_cost`) n'est lisible que par les fonctions `variant_costs()` / `stock_move_costs()`, selon les masques du rôle ;
toute création ou modification écrit dans `audit_log` par la base ; mouvements jamais modifiés ni supprimés ; tiers, produits et
déclinaisons archivés, jamais supprimés. Les tables d'inventaire (comptage) viendront avec le lot de l'inventaire.

Données de démonstration (base de développement seulement, réglage `allow_demo_data`) : après `seed/demo.sql`, exécuter
`seed/demo_stock.sql`. Réseau Démo Plateau : entrepôt central + 5 boutiques + transit, 60 fournisseurs dont 15 déposants,
1 200 produits, 1 752 déclinaisons, stock d'ouverture au 01/12/2026. Boutique Démo Cocody : boutique + réserve, 300 produits.

```bash
cd src
pnpm test:db
```

## Lot 1 (branche `lot-01`) — étape 1 : base de données du socle

```
src/supabase/
  migrations/20261126000100_socle_plateforme.sql   tables du socle, sécurité par entreprise (RLS activée et forcée partout)
  tests/00_supabase_local.sql                      imitation minimale de Supabase (rôles, auth.uid(), auth.jwt()) pour les tests
  tests/fixtures.sql                               deux entreprises fictives A et B, quatre personnes fictives
  tests/10_… à 40_….sql                            tests : couverture RLS, isolation A / B, ajout seul, entreprise du jeton
  scripts/test-db.sh                               crée une base jetable, applique les migrations, lance les tests
```

Principes (décisions du 26/11/2026) :
- une personne = un compte de connexion Supabase, reliée à une ou plusieurs entreprises (`memberships`) ;
- l'entreprise courante est ajoutée au jeton par la base (`custom_access_token_hook`), puis revérifiée à chaque requête (`app.current_tenant()` : la personne doit être membre active) ;
- les écrans n'ont que la lecture ; les écritures passeront par des fonctions serveur (étapes suivantes) ;
- journal d'audit et journal des accès en ajout seul, même pour le propriétaire de la base.

Tester la base (PostgreSQL 16 ou plus installé : `initdb`, `pg_ctl`, `psql` ; aucune connexion à Internet ni à Supabase) :

```bash
cd src
pnpm test:db
```

Intégration continue : `.github/workflows/ci.yml` (racine du dépôt) lance à chaque envoi les tests de l'application (types, unitaires, construction, écrans) et ceux de la base.

Supabase en local (`supabase start`) demande Docker : pas encore configuré (le conteneur de développement n'a pas Docker en marche). Les tests utilisent une base PostgreSQL seule qui imite Supabase (écart au prompt du lot 1 accepté le 26/11, décision E2).

Vérification sur le vrai Supabase (projet de développement `smart-collab-dev`, 27/11/2026) :
- migration appliquée sous le nom `socle_plateforme` (même contenu que le fichier, sans les commentaires) ; à l'arrivée du CLI Supabase, aligner l'historique (`supabase migration repair`) ;
- 23 tables, toutes avec RLS activée et forcée, aucune sans règle, aucun droit pour `anon`, aucune écriture pour `authenticated`, clé de licence illisible ;
- le test d'isolation (17 tables d'entreprise), le crochet de connexion et l'ajout seul passent, dans une transaction annulée (aucune donnée laissée) ;
- conseils de sécurité Supabase : un seul avertissement, voulu — `select_tenant` est appelable par une personne connectée (elle vérifie l'appartenance avant d'agir).
- reste à faire à l'étape 2 : brancher le crochet dans Supabase → Authentication → Hooks (`public.custom_access_token_hook`).

## Lot 1 — étape 2 : connexion

Écrans : `/connexion` (e-mail + mot de passe), `/connexion/double-authentification` (code à 6 chiffres), `/connexion/double-authentification/activer`, `/connexion/entreprise` (personne de plusieurs entreprises), `/invitation/<lien>`. Toute autre adresse demande d'être connecté (`apps/web/proxy.ts`).

Règles : message d'erreur unique ; verrouillage après 5 échecs en 15 min (échecs du second facteur compris) ; journal des accès ; double authentification exigée par la base quand elle est activée, obligatoire pour les administrateurs en production (décision L5) ; en-têtes de sécurité (`apps/web/next.config.ts`).

Variables (Vercel ; en local dans `apps/web/.env.local`, jamais envoyé sur GitHub) : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (publiques) et `SUPABASE_SECRET_KEY` (secrète, serveur seulement). Sans elles, l'application refuse de s'ouvrir ; `SC_DEMO_SANS_CONNEXION=1` ouvre la démonstration fictive du lot 0 (tests d'écran seulement, jamais en production).

**Réglages de la plateforme** (table `app.settings`, une par base, modifiée seulement par migration ou par l'éditeur) : `require_admin_mfa` : double authentification imposée par la base aux administrateurs (décision L5) — **obligatoire si le réglage est absent** ; seule une base de démonstration pose `false` ; `allow_demo_data` = `true` seulement sur une base de développement (sinon le script des comptes de démonstration refuse). Base `smart-collab-dev` : `allow_demo_data=true`, `require_admin_mfa=false` (27/11/2026).

**Réglage Supabase à faire une fois** (tableau de bord du projet) : Authentication → Hooks → « Customize Access Token (JWT) Claims » → type Postgres, schéma `public`, fonction `custom_access_token_hook` → Activer. Sans lui, l'entreprise n'est pas ajoutée au jeton et personne n'accède aux données.

### Comptes de démonstration (base de développement `smart-collab-dev` seulement — décision L4)

Tous fictifs, même mot de passe : `Demo-CI6XjDozJi!` — à changer avant de montrer l'aperçu hors de l'équipe.

| Compte | Entreprise | Rôle |
|---|---|---|
| admin@demo-commerce.test | Boutique Démo Cocody (Commerce de détail) | Administrateur |
| caissier@demo-commerce.test | Boutique Démo Cocody | Caissier |
| admin@demo-multisites.test | Réseau Démo Plateau (Multi-sites) | Administrateur |
| comptable@cabinet-demo.test | les deux (choix de l'entreprise à la connexion) | Comptable |

Création : `src/supabase/seed/demo.sql` (remplacer `__DEMO_PASSWORD_HASH__` par l'empreinte bcrypt du mot de passe) ; le script refuse une base qui contient des comptes réels.

## Lot 1 — étapes 3 et 4 : droits et applications

- Rôles préréglés par métier, droits vérifiés par la base, masques de champs, journaux réservés, profils personnalisés : écrans Paramètres → Collaborateurs et Paramètres → Profils et droits.
- App Store réel (écran Applications, une fois connecté) : installer ajoute les dépendances listées avant confirmation ; désinstaller demande un motif, est refusé si une application installée en dépend et garde les données ; le menu ne montre que les applications installées. Chaque action est inscrite au journal d'audit et publiée dans `event_outbox` (`core.app.installed` / `core.app.uninstalled`).
- Démonstration : la boutique a Point de vente (avec Tiers, Produits & Inventaire, Finance) ; Ventes et Achats restent à installer. Le réseau a aussi Transferts et Achats.
- Pas encore : traitement en arrière-plan des événements (`pg_cron` + fonctions serveur), applications « ponts », manifestes complets dans `src/apps/<id>/` (avec chaque lot métier).

## Lot 1 — étape 5 : assistant de première configuration

Une entreprise cliente est créée par l'équipe Smart Collab (jamais depuis l'application), dans l'éditeur SQL de Supabase :

```sql
select app.provision_tenant('Raison sociale', 'multisite', 'business', 'admin@entreprise.ci', 'Prénom Nom');
```

La commande renvoie un jeton : le lien `https://<adresse de l'application>/invitation/<jeton>` est à transmettre au premier
administrateur (valable 7 jours). À sa première connexion, l'assistant (`/configuration`) s'ouvre : entreprise et sites, métier,
modules, équipe, récapitulatif ; « Terminer » complète l'entreprise en une seule opération (`public.complete_setup`).
Tant que l'entreprise n'est pas configurée, l'accueil renvoie vers l'assistant ; les autres membres voient « Votre espace est en préparation ».
En démonstration sans connexion, l'assistant s'essaie à l'adresse `/configuration` (rien n'est enregistré).

Base de développement : l'entreprise « Réseau Démo Treichville » (Multi-sites, formule Business) attend sa configuration ;
son administrateur fictif est `admin@demo-nouveau.test` (lien d'invitation transmis à la cheffe de projet).

## Lot 1 — étape 7 : événements en arrière-plan, journal d'audit, e-mails

**Événements et ponts** (`supabase/migrations/20261202000300_bus_evenements.sql`, `…0400_bus_evenements_garde_fous.sql`) :
chaque action publiée dans `event_outbox` est livrée en arrière-plan à chaque application abonnée et installée
(`event_subscriptions`, `event_deliveries`), avec relances espacées ; après 10 échecs, l'événement est mis de côté, jamais perdu.
Les ponts (ex. `pos_crm`) s'installent seuls quand les deux applications sont présentes et s'archivent à la désinstallation de l'une.
Sur Supabase, `pg_cron` lance `app.process_outbox` toutes les 10 secondes ; la base de test locale l'appelle directement.

**Journal d'audit** (Paramètres → Sécurité → Journal d'audit, administrateur seulement par défaut, droit `core.audit.view`) :
- écran `apps/web/screens/admin/AuditScreen.tsx`, lecture `apps/web/lib/audit/actions.ts` (période de 400 jours au plus, 1 000 lignes) ;
- onglets Actions et Connexions, 4 compteurs cliquables, période « du … au », filtres, détail avant → après ;
- « Par » : profil de l'auteur **au moment de l'action** (`audit_log.actor_roles`, rempli par la base) ;
- connexions : motif des échecs (`access_log.reason` : mot de passe, code, code de secours, blocage) ; chaque blocage garde
  le seuil et la durée appliqués (`lock_max`, `lock_minutes`, valeurs fixées dans `apps/web/lib/auth/actions.ts`, constante `LOCK`) ;
- les échecs écrits avant le choix de l'entreprise sont montrés aux entreprises dont la personne est membre active (`public.audit_access`) ;
- migrations `20261204000100` à `20261205000200` ; tests `supabase/tests/99b_journal_audit.sql`, `apps/web/tests/e2e/audit.spec.ts`.

**E-mails** : Resend, version gratuite sans nom de domaine (expéditeur `onboarding@resend.dev`, envoi possible seulement vers
l'adresse du compte Resend). Branché comme serveur d'envoi de Supabase (Authentication → SMTP : `smtp.resend.com`, port 465,
utilisateur `resend`, mot de passe = clé Resend, saisie directement dans Supabase, jamais dans le code) : il ne sert plus qu'aux
e-mails que Supabase enverrait lui-même (aucun parcours actuel ne le demande). Avant toute démonstration
à un client : acheter un nom de domaine et le vérifier dans Resend.

**E-mails envoyés par Smart Collab** (décision Q1 du 05/12/2026) : invitation (aux couleurs de l'entreprise), mot de passe
oublié et « mot de passe modifié » (communs à toutes les entreprises : palette par défaut, réglable seulement par l'équipe
Smart Collab dans `app.settings`, clé `email_theme`, exemple dans la migration `20261205000500` ; décision R1), tous dans la langue
du compte (R4), modèle C, fabriqués par
`apps/web/lib/email/render.ts` et envoyés par `apps/web/lib/email/send.ts` (API HTTPS de Resend, aucun paquet ajouté).
Variables Vercel, côté serveur seulement :
- `RESEND_API_KEY` (**secrète**, collée par la cheffe de projet dans Vercel ; sans elle, « Mot de passe oublié » répond
  « configuration du serveur incomplète » et l'invitation propose seulement le lien à copier) ;
- `EMAIL_FROM` (facultative ; par défaut `Smart Collab <onboarding@resend.dev>`) ;
- `SC_SITE_URL` (facultative ; adresse des liens des e-mails, sinon l'adresse Vercel de la production ou de la branche).
Pages : `/connexion/mot-de-passe-oublie` (lien valable 1 h, même réponse que l'adresse existe ou non, 3 demandes par
e-mail et 10 par adresse réseau en 15 min, vérifiées et inscrites d'un seul bloc par `claim_password_reset` ; l'e-mail part après la réponse pour que sa durée ne révèle pas l'existence du compte) et `/connexion/nouveau-mot-de-passe` (le lien n'est consommé qu'à
l'enregistrement ; la personne choisit de déconnecter ou non ses autres appareils (R6 ; un appareil déconnecté peut rester ouvert jusqu'à l'expiration de son jeton d'accès, 1 h par défaut dans Supabase) ; la double authentification reste demandée). Événements
`password_reset_requested` et `password_changed` au journal des accès. Jauge de solidité du mot de passe (R2, indicative). **Limite connue (R3)** : les mots de passe connus comme piratés ne sont pas
encore refusés ; l'option « Leaked password protection » de Supabase sera activée avec l'offre Pro, avant la production.
Migrations `20261205000400` et `20261205000500` ; tests
`supabase/tests/99d_mot_de_passe_oublie.sql`, `apps/web/tests/e2e/password-reset.spec.ts`, `apps/web/tests/unit/site-url.test.ts`,
`apps/web/tests/unit/email-send.test.ts`. Un envoi refusé ou impossible n'est écrit que dans les journaux du serveur (jamais la clé
ni le contenu) : la personne voit toujours la même réponse, pour ne pas révéler si un compte existe.

## Lot 1 — Personnalisation, choix par défaut de l'entreprise, page de connexion

- **Paramètres → Personnalisation** (`apps/web/screens/PersonalizationScreen.tsx`, rubriques dans `screens/settings/sections.ts`) :
  Icônes, Texte, Couleur principale, Couleurs et Icônes d'événements, Menu et barres, Fenêtres, Période, Assistant, E-mails,
  Page de connexion. Les rubriques de l'entreprise sont réservées au droit `core.settings.manage`.
- **Valeurs d'origine** (décision du 10/12/2026) : icônes **B · Multicolore**, palette **Ivoire**, couleur principale **Turquoise**
  (`packages/ui/src/icon-settings.ts`, `packages/ui/src/tokens.ts`).
- **Choix par défaut de l'entreprise** : clic droit sur une carte de choix → « Définir comme choix par défaut » (administrateur) ;
  une personne qui a fait son propre choix le garde. Base : `public.set_appearance_default` (versions + journal d'audit).
- **Page de connexion** (décision du 10/12/2026) : seul le panneau de gauche change — Actuel (par défaut), Images (1 à 10 images
  JPG/PNG/WebP de 4 Mo, ordre tiré au hasard, voile réglable) ou Modules (1 à 8 groupes de 1 à 8 modules, un groupe tiré au
  hasard puis les suivants), changement toutes les 4 à 20 s. L'appareil retient la dernière entreprise connectée (cookie
  `sc-login-tenant`, posé par `apps/web/proxy.ts`) et affiche son panneau, son nom et ses icônes par défaut.
  - Base : `public.set_login_page` (administrateur, versions, journal d'audit), lectures publiques limitées `public.login_page`
    et `public.login_brand` (entreprise en essai ou active seulement) ; migrations `20261210000100` à `20261210000400`.
  - Images : stockage Supabase `login-images` (public en lecture), dossier `<identifiant de l'entreprise>/`, dépôt et retrait
    par l'administrateur seulement, noms imposés, 20 fichiers au plus ; dépôt direct depuis le navigateur avec la clé publique
    (`apps/web/lib/supabase/browser.ts`) ; les images retirées sont effacées à l'enregistrement suivant.
  - **Limite connue** : images d'une entreprise suspendue non effacées automatiquement (ménage prévu avec les tâches planifiées).
  - Tests : `supabase/tests/99g_page_connexion.sql`, `apps/web/tests/unit/login-page.test.ts`, `apps/web/tests/e2e/login-page.spec.ts`.

## Lot 1 en bref : installer, migrer, lancer, tester

Prérequis : Node.js 22 ou plus, pnpm 10 (`corepack enable`), PostgreSQL 16 ou plus pour les tests de la base.

**Installer**

```bash
cd src
pnpm install
```

**Migrer** : les 34 fichiers de `supabase/migrations/` s'appliquent dans l'ordre de leur nom (sur Supabase : outil de migration
ou éditeur SQL ; à l'arrivée du CLI Supabase : `supabase db push`). Base de développement `smart-collab-dev` (région Paris) :
à jour au 10/12/2026. Réglage à faire une fois par projet Supabase : le crochet de connexion (voir « étape 2 »).

**Lancer avec la base de développement** (variables dans `apps/web/.env.local`, voir « étape 2 » ; jamais envoyé sur GitHub) :

```bash
cd src
pnpm build
pnpm --filter @smart-collab/web start
```

Puis ouvrir http://localhost:3000 et se connecter avec un compte de démonstration (« étape 2 »).

**Lancer la démonstration fictive, sans connexion** (tests d'écran seulement, jamais en production) :

```bash
cd src/apps/web
SC_DEMO_SANS_CONNEXION=1 NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= pnpm start --port 3100
```

**Tester** — types, vérification du code, tests unitaires, base :

```bash
cd src
pnpm typecheck && pnpm lint && pnpm test && pnpm test:db
```

Tests d'écran (après `pnpm build`, ordinateur 1 440 px et téléphone 390 px) :

```bash
cd src/apps/web
CI=1 npx playwright test --trace off
```

**Intégration continue** : `.github/workflows/ci.yml` relance tout cela à chaque envoi sur GitHub.

**Résultat au 10/12/2026** : 94 tests unitaires (interface 61, application 30, traductions 3), 19 fichiers de tests de la base
(dont l'isolation des entreprises), 234 tests d'écran (42 ignorés selon l'appareil), tous réussis.

**Démonstration de fin de lot** (prompt du lot 1) : deux entreprises (Boutique Démo Cocody, Commerce de détail ; Réseau Démo
Plateau, Multi-sites) ; dans la boutique, installer Point de vente (Produits & Inventaire et Finance s'installent avec), puis le
désinstaller ; se connecter en caissier (`caissier@demo-commerce.test`) et constater que Paramètres est inaccessible, même par
l'adresse `/?ecran=settings`.

## État au lot 0 (branche `lot-00`)

Ce qui existe :

```
src/
  package.json, pnpm-workspace.yaml, turbo.json   dépôt unique pnpm + Turborepo
  apps/web           application Next.js 16 (React 19, Tailwind v4, shadcn/ui, next-intl)
    app/page.tsx     page unique : le cadre à 2 modes (Liste / Mosaïque) affiche les écrans ; écran courant dans l'adresse (/?ecran=…)
    screens/         écrans (écrits une fois, affichés en page ou en fenêtre) : tableau de bord, composants (démo), modules à venir
    tests/unit       test « aucune couleur codée en dur hors des jetons »
    tests/e2e        tests d'écran Playwright (ordinateur + téléphone)
  packages/ui        jetons (tokens.ts = seule source des couleurs), composants shadcn/ui (src/components/ui), composants de COMPOSANTS.md
  packages/i18n      traductions fr / en (messages/fr.json, messages/en.json)
```

Pas encore de base de données ni de connexion : rien à migrer au lot 0 (pas de `supabase start`).

### Prérequis

- Node.js 22 ou plus (Vercel : Node 24)
- pnpm 10 : `corepack enable` (ou `npm install -g pnpm@10`)

### Installer

```bash
cd src
pnpm install
```

### Lancer en développement

```bash
cd src
pnpm dev
```

Puis ouvrir http://localhost:3000 (tableau de bord) ou http://localhost:3000/?ecran=components (les 14 composants ; l'ancienne adresse /demo y mène)

### Construire et lancer comme en production

```bash
cd src
pnpm build
pnpm --filter @smart-collab/web start
```

### Tester

Vérification du code (ESLint, règles recommandées de Next.js et de TypeScript ; lancée aussi par l'intégration continue) :

```bash
pnpm lint
```

Tests unitaires (jetons, montants, traductions, couleurs en dur) :

```bash
cd src
pnpm test
```

Tests d'écran dans un navigateur (après `pnpm build`) :

```bash
cd src
pnpm test:e2e
```

Contrôle des types :

```bash
cd src
pnpm typecheck
```

### Comptes de démonstration

Aucun au lot 0 (pas de connexion). L'utilisatrice affichée « Awa Koné, Administratrice (démo) » et toutes les données de la page sont fictives (`apps/web/lib/demo-data.ts`).

### Thème et langue

- Thème clair / sombre : bouton lune en haut à droite (cookie `sc-theme`). Couleur principale : menu de l'utilisateur ou Paramètres → Personnalisation (Turquoise par défaut depuis le 10/12/2026).
- Langue : bouton FR / EN ; choix mémorisé dans le cookie `NEXT_LOCALE` (français par défaut). Les adresses ne changent pas selon la langue.
- Les couleurs ne s'écrivent que dans `packages/ui/src/tokens.ts` ; Tailwind n'a plus ses couleurs par défaut. Classes disponibles : noms shadcn (`bg-primary` = couleur principale, `text-muted-foreground`, `border-border`, `bg-sidebar`…) et nos couleurs d'état (`text-green`, `bg-amber-l`…). Correspondance : `05_UI_UX/DESIGN_TOKENS.md`.

### Modes d'affichage (Liste / Mosaïque)

- Bouton dans l'en-tête ; choix retenu dans le cookie `sc-layout` (`list` ou `mosaic`).
- Mosaïque (décisions du 26/11/2026) : pas de barre d'onglets ; ouverture à 70 % × 80 % du bureau en cascade ; déplacement par contour (Échap annule), redimensionnement (`react-rnd`), taille minimale 640 × 440, barre de titre toujours attrapable ; fenêtres réduites dans une barre en bas à gauche, affichée seulement s'il y en a ; plein écran sur téléphone ; 6 écrans ouverts au maximum.
- Ajouter un écran : un composant dans `apps/web/screens/`, déclaré dans `apps/web/screens/registry.tsx`. Pour la mise en page, utiliser les requêtes de conteneur (`@md:`, `@xl:`…) et non `sm:` / `lg:` : l'écran suit ainsi la largeur de la page ou de la fenêtre.

### Icônes des modules et Paramètres → Apparence

- Icônes illustrées des tuiles de modules (mosaïque, App Store, assistant) : `packages/ui/src/components/ModuleIcon.tsx` (un dessin par module, rôles de couleur `p s t n w ok`, 5 styles). Couleurs : `MODULE_PALETTE`, `ICON_PALETTES` (palettes de marque) et `ICON_INKS` dans `tokens.ts` ; dessins repris de `05_UI_UX/references/icones-modules-valides.json`. Le reste de l'interface reste en Lucide.
- Réglages (écran Paramètres) : style (`sc-icon-style`), taille (`sc-icon-size`), présentation de l'assistant (`sc-wizard`) ; listes fermées dans `packages/ui/src/icon-settings.ts`.
- Nouveau module : ajouter son dessin dans `MODULE_ICONS` (géométrie 48 × 48 + rôles + couleur + trio), puis `moduleIcon` dans `apps/web/screens/registry.tsx`.
- App Store (`?ecran=apps`) et assistant (`?ecran=setup`) : maquettes du lot 0, données fictives (`apps/web/lib/modules.ts`) ; la version réelle arrive au lot 1.

### Première fenêtre et fenêtres au clavier (étape 6)

- **Première fenêtre après la connexion** : choix de la personne (Collaborateurs → « Rôles et première fenêtre »), sinon celui de son profil (Paramètres → Profils et droits), sinon le dernier écran ouvert sur cet appareil, sinon le Tableau de bord (en Mosaïque sans rien de réglé : le bureau des tuiles). Un écran retiré ou interdit est sauté avec un message. Une adresse `?ecran=` l'emporte. Base : `supabase/migrations/20261202000100_premiere_fenetre.sql` ; logique : `apps/web/lib/first-screen.ts`.
- **Raccourcis (ordinateur)** : Alt+R réduire, Alt+F ou Alt+X fermer, Alt+A agrandir, Alt+N fenêtre suivante, Alt+Entrée toutes les fenêtres, Alt+I les raccourcis, Alt Gr (Ctrl+Alt) + 1re lettre pour ouvrir un écran. Rien pendant la saisie dans un champ. Code : `packages/ui/src/components/workspace/keyboard.ts`.
- **Dispositions (Mosaïque, ordinateur)** : survol du bouton agrandir → Diviser, Partiel, Plein écran, Superposer (une fenêtre en plein écran, l'autre petite en bas à droite), Quart d'écran ; après Diviser ou Partiel, « Choisissez une fenêtre pour ce côté » avec aperçus. Code : `packages/ui/src/components/workspace/layouts.ts`, `LayoutMenu.tsx`.
- **Changer de fenêtre** : Alt maintenu + N affiche l'aperçu des fenêtres, une par une ; relâcher Alt ouvre la fenêtre choisie après 0,15 s. Alt + Entrée : toutes les fenêtres en grand, avec aperçu et ✕. Code : `WindowPreview.tsx`, `KeyboardOverlays.tsx`.
- Tests : `apps/web/tests/e2e/keyboard.spec.ts`, `first-screen.spec.ts`, `layouts.spec.ts`, `packages/ui/tests/keyboard.test.ts`, `apps/web/tests/unit/first-screen.test.ts`, `supabase/tests/98_premiere_fenetre.sql`.

### Ajouter un composant shadcn/ui

```bash
cd src/packages/ui
pnpm dlx shadcn@4.23.0 add <nom-du-composant>
```

Le composant est copié dans `packages/ui/src/components/ui/`. Vérifier ensuite `pnpm test` (le test des couleurs signale toute couleur écrite en dur, par exemple `bg-black/10` à remplacer par `bg-overlay`). Ne pas ajouter de composant qui installe Recharts, `@dnd-kit` ou `vaul` (hors stack).

### Vercel

Projet `smart-collab-web`, dossier racine `src/apps/web` : Vercel détecte pnpm et le dépôt unique, aucune variable n'est nécessaire au lot 0.
