# core.settings-appearance — Paramètres — Personnalisation

**Statut : validée (05/12/2026)** — rubrique ouverte par la tuile « Personnalisation » de Paramètres, **dans la même fenêtre que Paramètres** (décision du 05/12/2026, voir plus bas) ; maquette `05_UI_UX/references/etape7-personnalisation-2026-12-05.html`.

| | |
|---|---|
| Application | `core` |
| Écran | `settings-appearance` |
| Lot | 1 |
| Prototype | — (écran absent du prototype) |
| Maquette Smart Collab | M-22 (page de maquettes du lot 0, adresse dans 00_GOUVERNANCE/PASSATION.md) ; code de démonstration : `src/apps/web/screens/SettingsScreen.tsx` ; règles : `05_UI_UX/ICONES_MODULES.md` § 5 |

## Captures de référence

- [DreamsERP mode-clair/16_Systeme/10_general-settings.png](../../03_SOURCES_REFERENCE/DREAMSERP/captures/mode-clair/16_Systeme/10_general-settings.png) — Paramètres généraux (mise en page des réglages)

Référence visuelle seulement : la maquette Smart Collab reprend la disposition, pas le logo, les couleurs ni les textes de DreamsERP.

## Zones de l'écran

- Accueil de Paramètres : tuile « Personnalisation » (en tête, avant Administration et Sécurité) ; plus de carte « Apparence ».
- Écran « Personnalisation » (code `src/apps/web/screens/PersonalizationScreen.tsx`) : fil « Paramètres › Personnalisation » et menu des rubriques à gauche sur ordinateur ; pastilles qui défilent en haut sur téléphone.
- Rubriques, dans l'ordre validé : **Icônes** (style, palette, taille) · **Texte** · **Couleur principale** (08/12/2026) · **Couleurs d'événements** · **Icônes d'événements** (ces deux-là avec core.settings.manage seulement) · **Menu et barres** (affichage du menu principal : **Mosaïque par défaut** ou Liste, choix de chaque personne, décision du 06/12/2026 ; barre des écrans ouverts) · **Fenêtres** (vue de toutes les fenêtres Alt + Entrée : voile et image ; rappels illustrés non réglables : disposition intelligente, raccourcis) · **Période** (raccourcis, raccourci par défaut avec aperçu réel, premier jour de la semaine) · **Assistant** (proposition 1 ou 2 ; avec core.settings.manage seulement, la phrase « enregistré sur cet appareil pour l'instant » est écrite sous le réglage — décision P1 du 05/12/2026) · **E-mails** (couleurs, aperçu ; avec core.settings.manage seulement) · **Page de connexion** (10/12/2026, avec core.settings.manage seulement : panneau de gauche Actuel / Images / Modules en 3 cartes dessinées ; images en miniatures avec retrait, ajout, compteur x / 10, au moins 5 conseillées, JPG/PNG/WebP 4 Mo ; groupes de modules en pastilles à cocher, 8 groupes de 8 modules au plus, 4 groupes proposés au premier choix ; délai 4 à 20 s et voile 15 à 60 % en boutons ; aperçu réduit de la page ; Enregistrer / Annuler, versionné et tracé ; squelette pendant le chargement).
- L'écran s'ouvre toujours sur **Icônes** (décision P2 du 05/12/2026).
- **Navigation dans Paramètres (décision du 05/12/2026)** : chaque tuile de Paramètres (Personnalisation, Collaborateurs, Profils et droits, Journal d'audit) s'ouvre **dans la même fenêtre** que Paramètres, comme la suite d'un menu, jamais dans une fenêtre ou un onglet séparé. En haut, un fil d'Ariane « Paramètres › nom de la rubrique » ; un clic sur « Paramètres » revient aux tuiles. Si une saisie n'est pas enregistrée, une confirmation « Modifications non enregistrées » est demandée avant de revenir (« Retour » garde la saisie). Les adresses directes (`?ecran=personalization`, `people`, `roles`, `audit`), la recherche et les actions rapides (Inviter, Créer un profil) ouvrent **la fenêtre Paramètres** sur la rubrique (l'adresse devient `?ecran=settings`) ; si Paramètres est déjà ouvert, il passe à la rubrique. Il faut le droit de l'une des rubriques ; Paramètres ne montre que les tuiles permises.
- **Adresse (décision A3 du 06/12/2026)** : l'adresse suit la rubrique (`?ecran=settings&rubrique=audit`) ; recharger la page ou partager le lien garde la rubrique. Revenir aux tuiles retire `rubrique` ; rouvrir Paramètres par le menu **après l'avoir fermé** ramène toujours aux tuiles (P2) ; une fenêtre réduite ou un onglet encore ouvert reprend là où on l'avait laissé, comme toute fenêtre réduite.
- **Téléphone (décision A1 du 06/12/2026)** : le fil d'Ariane commence par une flèche « ← Paramètres » ; pas de flèche sur ordinateur.
- Modifications non enregistrées (décision E3 du 05/12/2026) : changer de rubrique, fermer l'écran (croix, barre, Alt + F, vue d'ensemble), changer d'affichage Liste ↔ Mosaïque, se déconnecter ou quitter la page demande confirmation (« Retour » garde la saisie). Une fenêtre réduite garde sa saisie.
- Chaque choix a son dessin (schémas simples aux jetons Smart Collab, clair et sombre, `screens/settings/illustrations.tsx`) ; style et palette montrent les vraies icônes ; la période montre l'aperçu réel de la barre. Chaque réglage porte une pastille « Pour moi » ou « Entreprise » ; « Par défaut » sous la valeur par défaut. Les dessins des voiles montrent l'image d'arrière-plan choisie.

### Rubrique Texte (maquette « Texte et icônes » du 06/12/2026, onglets 1 à 3)

Deuxième rubrique, après Icônes. Réglages **de chaque personne**, appliqués tout de suite à toute l'application et retenus sur l'appareil (cookies `sc-text-size`, `sc-text-weight`, `sc-text-font`, `sc-contrast`, `sc-contrast-auto`).

- **Taille du texte** : Petite 13, Normale 14 (par défaut), Grande 16, Très grande 18, Maximale 20 px. Toutes les tailles de texte suivent la même proportion ; les marges ne changent pas.
- **Épaisseur** : Normale ou Plus marquée (un cran de plus : 500 / 700 au lieu de 400 / 600 ; Lato, qui n'a pas de 500 ni de 600, passe à 700 / 900, décision T-E du 06/12/2026).
- **Police** : 10 polices rangées dans l'application (@fontsource, aucun appel à Google) : Inter (par défaut), Roboto, Open Sans, Lato, Source Sans 3, IBM Plex Sans, Nunito Sans, DM Sans, Public Sans, Atkinson Hyperlegible Next ; chaque carte est écrite dans sa police, avec sa description.
- **Contraste** : Standard 4,5 : 1 (couleurs d'origine), Renforcé 7 : 1, Maximal 10 : 1 (noir et blanc, fond noir en sombre).
- **Ajustement automatique** (coché par défaut) : texte secondaire, liens or, couleurs d'état foncés ou éclaircis juste assez pour atteindre le niveau. Au niveau Standard, l'or des liens garde sa teinte d'origine (décision A5).
- **Illustration en direct** (fiche produit) : échelle des tailles en px, tableau, alerte, lien, tableau des contrastes obtenus avec icône Lisible / Trop pâle. À droite sur grand écran, en premier sur téléphone.
- Bouton **« Réglages par défaut de Smart Collab »**, avec confirmation.
- Pas encore fait : police choisie par l'entreprise, « Revenir aux réglages de l'entreprise », règle « jamais sous Normale sur la caisse » (pas encore d'écran de caisse).

### Rubriques Couleurs d'événements et Icônes d'événements (maquette « Texte et icônes », onglets T2 et T3)

Troisième et quatrième rubriques. Réglages **de l'entreprise** (droit `core.settings.manage`), enregistrés dans le moteur de configuration (`config_items` thème « events », versions, `audit_log`) par la fonction serveur `set_event_theme` ; lus par `event_theme`. Sans connexion : thème d'origine, l'enregistrement répond « démonstration ».

- **7 rôles** : Action (bleu), Événement (bleu canard), Alerte (ambre), À valider (violet), Succès (vert), Échec (rouge), Neutre (ardoise). Pour chacun : 5 propositions et un sélecteur libre, contraste obtenu en clair et en sombre ; couleurs ajustées par l'« Ajustement automatique » du contraste de chaque personne.
- **Avertissement** quand Succès et Échec ont des teintes trop proches (moins de 45°) : c'est le couple qu'on ne doit jamais confondre.
- **Style des icônes** : Trait, Pastille douce (par défaut), Pastille pleine, Carré plein.
- **38 événements** en 6 groupes (Statuts généraux, Ventes et caisse, Stock et achats, Documents et suivi, Personnes, Sécurité et système) ; pour chacun, une icône Lucide choisie dans une bibliothèque d'environ 87 icônes rangées par catégorie, avec recherche ; un point or signale une icône changée ; « Rétablir » rend l'icône d'origine.
- **Couleur des icônes** liée à celle du texte (par défaut), ou réglée à part.
- **Illustrations en direct** : journal (couleurs), notifications et messages éphémères (icônes).
- Appliqué partout : badges et points du Journal d'audit, icônes des messages éphémères (sonner).
- Boutons **Enregistrer**, **Annuler les modifications** (retour aux valeurs enregistrées, décision E-2) et **Couleurs et icônes d'origine** (avec confirmation) ; alerte en quittant avec des modifications non enregistrées.
- **Téléphone** : toucher un événement ouvre la bibliothèque d'icônes en plein écran, fermée par « Terminé » (décision E-5).

## Champs et filtres

| Champ | Type | Obligatoire | Précisions |
|---|---|---|---|
| Style des icônes | choix | oui | Trait, A à D et E · Pastille douce (rétablie et choisie par défaut, décision T4 du 06/12/2026) ; valeur par défaut fixée par l'entreprise |
| Palette des icônes | choix | oui | Smart Collab (par défaut), Éclat, Ivoire (trois palettes, décision du 02/12/2026) ; aperçu en Multicolore quand le style est Trait. Textes fr / en : « Palette des icônes » / « Icon palette » ; noms des palettes identiques dans les deux langues (Smart Collab, Éclat, Ivoire) |
| Taille des icônes | choix | oui | Petite 44, Moyenne 56, Grande 72 (par défaut), Très grande 88 px |
| Présentation de l'assistant | choix | oui | Proposition 1 (par défaut) ou 2 ; réglage de l'entreprise |

## Actions (ce que fait chaque clic)

- Clic sur un choix : appliqué tout de suite, retenu pour l'utilisateur (profil) ; pour les réglages d'entreprise, réservé à l'administrateur.

## États

- **Vide** : sans objet (valeurs par défaut).
- **Chargement** : squelette de la carte.
- **Erreur** : enregistrement refusé : valeur précédente rétablie, message.
- **Hors ligne** : réglages personnels appliqués localement puis envoyés au retour du réseau.

## Droits nécessaires

- Chacun pour ses réglages personnels ; core.settings.manage pour les valeurs de l'entreprise (le droit core.company.configure n'existe pas au catalogue) (style par défaut, présentation de l'assistant).

Modèle : rôle × module × action × périmètre (02_SPECIFICATIONS/04_ROLES_DROITS.md). Une action non autorisée est masquée, pas grisée.

## Exigences couvertes

Décision du 26/11/2026 (`ICONES_MODULES.md` § 5), ENF-USA-02.

## Version mobile (390 px)

- Choix en 2 colonnes (palettes : 1 colonne, pour garder les 6 icônes et la description lisibles) ; sous 560 px de large, la taille des icônes est ramenée à Moyenne (l'aperçu l'indique).

## Textes fr / en

Principaux textes de l'écran (fichiers de traduction `packages/i18n`).

| Français | English |
|---|---|
| Apparence | Appearance |
| Style des icônes de modules | Module icon style |
| Taille des icônes de modules | Module icon size |
| Présentation de l'assistant de choix des modules | Module selection wizard layout |

## À ne pas reproduire

- Logo, couleurs (vert), textes et illustrations de DreamsERP : remplacés par l'identité Smart Collab (or, bleu marine, Inter) et des textes propres.

## Propre au client fondateur → réglages du moteur de configuration

Rien : écran générique, données de démonstration fictives.
