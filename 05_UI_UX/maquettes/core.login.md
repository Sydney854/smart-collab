# core.login — Connexion

**Statut : proposée**

| | |
|---|---|
| Application | `core` |
| Écran | `login` |
| Lot | 1 |
| Prototype | — (écran absent du prototype) |
| Maquette Smart Collab | — |

## Captures de référence

- [DreamsERP mode-clair/17_Pages-authentification-erreurs/02_login-illustration.png](../../03_SOURCES_REFERENCE/DREAMSERP/captures/mode-clair/17_Pages-authentification-erreurs/02_login-illustration.png) — Connexion avec illustration
- [DreamsERP mode-clair/17_Pages-authentification-erreurs/01_login-cover.png](../../03_SOURCES_REFERENCE/DREAMSERP/captures/mode-clair/17_Pages-authentification-erreurs/01_login-cover.png) — Connexion plein cadre

Référence visuelle seulement : la maquette Smart Collab reprend la disposition, pas le logo, les couleurs ni les textes de DreamsERP.

## Zones de l'écran

- Panneau gauche (≥ 1 024 px) : fond dégradé bleu marine (`--nav-1` → `--nav-2`), logo et nom de l'entreprise cliente si connus, phrase d'accueil courte. Masqué sur téléphone.
  - **Réglable par l'entreprise (décision du 10/12/2026)**, pour la dernière entreprise connectée sur l'appareil : **Actuel** (ci-dessus, par défaut) ; **Images** (1 à 10 images de l'entreprise, 4 Mo au plus, qui défilent dans un ordre tiré au hasard, sous un voile bleu marine réglable et une ombre fixe derrière le logo et la phrase) ; **Modules** (groupes de 1 à 8 tuiles : icône au style et à la palette par défaut de l'entreprise, sinon Multicolore et Ivoire, nom, courte description ; un groupe tiré au hasard puis les suivants). Points de position en bas ; changement toutes les 4 à 20 s ; pas de défilement automatique si l'appareil demande moins d'animations. Réglage : `core.settings-appearance`, rubrique « Page de connexion ».
- Panneau droit : logo Smart Collab, titre « Connexion », formulaire, lien « Mot de passe oublié ? », choix de la langue FR / EN en haut à droite.
- Pied : mention de version. Le lien vers l'aide n'apparaît qu'à partir du lot 11 (aucun lien sans effet).

## Champs et filtres

| Champ | Type | Obligatoire | Précisions |
|---|---|---|---|
| E-mail | e-mail | oui | format vérifié avant envoi ; espaces retirés |
| Mot de passe | mot de passe | oui | bouton œil pour l'afficher ; majuscules verrouillées signalées |
| Rester connecté sur cet appareil | case à cocher | non | durée de session réglable par l'entreprise (ENF-SEC-02) |

## Actions (ce que fait chaque clic)

- **Se connecter** : vérifie l'e-mail et le mot de passe (Supabase Auth). Si la double authentification est active → `core.two-factor` ; tant que le second facteur n'est pas validé, **la base refuse toute lecture et toute écriture**, pour tout compte qui l'a activée. Un **administrateur ou l'éditeur sans double authentification** est envoyé vers son activation avant tout autre écran, assistant compris : le serveur et la base refusent toute action tant que le second facteur n'est pas validé dans la session (SEC-MO-04). Sinon → dernier écran ouvert, ou l'assistant de première configuration si l'entreprise n'est pas encore configurée. Connexions réussies et échouées inscrites au journal des accès (ENF-TRA-02).
- **Protection contre les robots** : contrôle anti-robot (captcha de Supabase Auth) après 3 échecs depuis un même appareil ou une même adresse réseau ; limitation du nombre de tentatives par adresse réseau et par compte, appliquée par le serveur (SEC-MO-04, SEC-MO-07).
- **Mot de passe oublié ?** → `core.forgot-password`.
- Après connexion : la **première fenêtre** (décision A2 du 02/12/2026) — choix fait pour la personne (`core.users`), sinon celui de son profil (`core.roles`), sinon le dernier écran ouvert sur cet appareil, sinon le Tableau de bord (en Mosaïque : le bureau des tuiles). Un écran retiré ou interdit est sauté, avec le message « L'écran … n'est pas disponible : … s'ouvre à la place ». Une adresse `?ecran=` l'emporte.
- **FR / EN** : change la langue de l'écran (cookie), sans recharger le formulaire.

## États

- **Vide** : formulaire vierge, focus sur l'e-mail.
- **Chargement** : bouton « Connexion… » désactivé avec indicateur ; champs verrouillés.
- **Erreur** : message unique « E-mail ou mot de passe incorrect » (ne dit jamais lequel des deux est faux). Après 5 échecs sur un compte (réglable ; échecs du second facteur compris), le compte est verrouillé 15 minutes **sans que l'écran le dise autrement** : le message reste « Connexion impossible pour le moment. Réessayez plus tard », que l'adresse existe ou non ; le titulaire est prévenu par e-mail. Chaque échec est inscrit au journal des accès (ENF-TRA-02). *Valeurs 5 et 15 min : propositions à valider.*
- **Hors ligne** : « Connexion impossible sans réseau. » Exception : sur un poste de caisse déjà connecté, la session locale reste ouverte jusqu'à la durée maximale hors ligne (EF-OFF-02).

## Droits nécessaires

- Aucun (écran public).

Modèle : rôle × module × action × périmètre (02_SPECIFICATIONS/04_ROLES_DROITS.md). Une action non autorisée est masquée, pas grisée.

## Exigences couvertes

ENF-SEC-02, ENF-TRA-02, SEC-MO-04 (double authentification des administrateurs, protection contre les robots), SEC-MO-07 (limitation des tentatives).

## Version mobile (390 px)

- Panneau gauche masqué ; formulaire pleine largeur avec marges de 16 px ; clavier e-mail sur le premier champ.

## Textes fr / en

Principaux textes de l'écran (fichiers de traduction `packages/i18n`).

| Français | English |
|---|---|
| Connexion | Sign in |
| E-mail | Email |
| Mot de passe | Password |
| Mot de passe oublié ? | Forgot password? |
| Rester connecté sur cet appareil | Stay signed in on this device |
| Se connecter | Sign in |
| E-mail ou mot de passe incorrect. | Incorrect email or password. |
| Connexion impossible pour le moment. Réessayez plus tard. | Unable to sign in right now. Please try again later. |
| Connexion impossible sans réseau. | Cannot sign in without a network connection. |

## À ne pas reproduire

- Lien « Sign up » (inscription libre) : les comptes sont créés par l'administrateur de l'entreprise ; l'essai en ligne relève du site commercial (lot 12).
- Logo, couleurs (vert), textes et illustrations de DreamsERP : remplacés par l'identité Smart Collab (or, bleu marine, Inter) et des textes propres.
- Message d'erreur qui indique si l'e-mail existe : fuite d'information.

## Propre au client fondateur → réglages du moteur de configuration

Rien : écran générique, données de démonstration fictives.
