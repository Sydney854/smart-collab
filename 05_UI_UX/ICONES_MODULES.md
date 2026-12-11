# Icônes des modules, mosaïque, App Store et assistant de première connexion

**Statut : validé par la cheffe de projet le 26/11/2026.**

Maquette de référence interactive : `references/icones-modules.html` (s'ouvre dans un navigateur ; boutons Style, Écran, Taille, Thème). Les dessins d'icônes de cette maquette sont des **premières versions** : la géométrie sera affinée, le principe ne change pas.

## 1. Deux familles d'icônes

| Usage | Icônes |
|---|---|
| Interface : boutons, menus, actions, onglets, champs | **Lucide**, inchangé |
| Tuiles des modules : mosaïque du menu, App Store, assistant de première connexion, récapitulatif de l'assistant | **Icônes illustrées Smart Collab** (ce document) |

Les icônes illustrées sont des SVG propres à Smart Collab, dessinés pour le projet. Aucune n'est reprise d'Odoo ni d'une autre suite. Elles n'ajoutent aucune bibliothèque.

## 2. Six styles au choix

Les six styles sont **tous disponibles** (la Pastille, retirée le 01/12/2026, est rétablie le 06/12/2026 sous le nom **E · Pastille douce** et devient le style **par défaut**, décision T4) ; le choix se fait dans **Paramètres → Personnalisation → Icônes**.

| Code | Style | Rendu |
|---|---|---|
| `trait` | Actuel (trait) | Contour à la couleur principale de l'interface (turquoise par défaut depuis le 10/12/2026), fond de la tuile à l'intérieur de chaque forme : la forme de devant cache celle de derrière (décisions du 26/11 et du 01/12/2026) |
| `bi` | A · Plat bicolore | Couleur du module + bleu marine, aplats |
| `multi` | B · Multicolore | Trois couleurs par icône, formes superposées |
| `grad` | C · Dégradé doux | Dégradé léger sur chaque forme |
| `duo` | D · Contour teinté | Contour de la couleur du module, intérieur teinté **opaque** : la forme de devant cache celle de derrière (01/12/2026) |
| `pill` | E · Pastille douce (**par défaut**, 06/12/2026) | Carré arrondi en dégradé de la couleur du module, dessin blanc plus ou moins opaque selon le rôle, trous à la couleur du module ; les traits fins restent blancs (les flèches d'Achats restent visibles) |

- **Un seul dessin par module, six rendus.** Chaque icône est décrite une fois (formes SVG sur une grille de 48 × 48) et chaque forme porte un **rôle** : `p` principal, `s` second, `t` troisième, `n` sombre, `w` blanc (trous, fenêtres). Le style choisi transforme les rôles en couleurs : on ne dessine jamais cinq fois la même icône.
- Chaque module a une **couleur propre** (A, D) et un **trio de couleurs** (B, C), choisis dans une palette tenue, cohérente avec l'or et le bleu marine. La palette fait partie des jetons (`DESIGN_TOKENS.md`), pas du code des écrans.
- **Palettes de marque (01/12/2026)** : Paramètres → Personnalisation propose trois palettes (décision du 02/12/2026) : Smart Collab, Éclat (couleurs des icônes Présences et RH) et Ivoire (**par défaut depuis le 10/12/2026**, Smart Collab avant). Style par défaut : **B · Multicolore** depuis le 10/12/2026 (Pastille douce avant). Une palette redonne une teinte à chaque couleur des icônes ; le dessin ne change pas. Les teintes sont dans `references/icones-modules-valides.json` (`palettes`) et dans les jetons (`ICON_PALETTES`). En Trait, les icônes suivent la couleur principale de l'interface.
- Thème sombre : mêmes dessins ; le bleu marine des rôles `s`/`n` est éclairci pour rester lisible.
- Tout nouveau module livre son icône (géométrie + rôles + couleurs) avec son manifeste (`16_CONTRAT_APPLICATION.md`).

## 3. Taille réglable

Réglée dans **Paramètres → Personnalisation**, appliquée à la mosaïque, à l'App Store et à l'assistant.

| Réglage | Cadre | Dessin |
|---|---|---|
| Petite | 44 px | 30 px |
| Moyenne | 56 px | 40 px |
| **Grande (par défaut)** | 72 px | 52 px |
| Très grande | 88 px | 64 px |

Sur téléphone (moins de 560 px de large), la taille est ramenée à Moyenne pour garder deux tuiles par ligne.

## 4. Les trois écrans

### Mosaïque du menu principal (mode Mosaïque de la coquille)

- Un **cadre carré arrondi qui entoure uniquement l'icône** (fond blanc, bordure fine, ombre légère).
- **Le nom du module seul**, sous le cadre, hors du cadre. Pas de description.
- Survol : bordure or et léger soulèvement du cadre. Clic : ouvre la fenêtre du module (règles du mode Mosaïque inchangées).
- Seuls les modules installés apparaissent.

### App Store (écran Applications)

- Carte : icône dans son cadre, nom, description courte, famille du catalogue, statut.
- Statuts : **Installée** (vert), **Installer** (bouton contour or), **Toujours actif** (modules du socle, gris, non modifiable), **À venir** (module pas encore construit, gris, non cliquable — décision du 26/11/2026).

### Assistant de première connexion : choix des modules

Deux propositions validées, **toutes les deux disponibles** ; le choix se fait dans **Paramètres → Personnalisation**. À la toute première connexion (avant tout réglage), l'assistant utilise la **proposition 1**.

Dans les deux :
- modules regroupés par **famille du catalogue** (`01_DOCUMENTATION/catalogue/CATALOGUE_MODULES.md`), avec le titre de la famille ;
- **cadre net autour de l'icône** + **second cadre plus effacé** (contraste faible) autour de l'icône et du texte ;
- modules du socle (Tableau de bord, Applications, Paramètres) déjà choisis et marqués **Toujours actif** ;
- compteur « N modules choisis » ; texte : « Vous pourrez en ajouter ou en retirer plus tard depuis l'App Store » ;
- chaque tuile se coche au clic, à la touche Espace ou Entrée (rôle `checkbox` pour l'accessibilité).

| Proposition | Présentation |
|---|---|
| **1 · Coche verte sur l'icône** (par défaut) | Tuile horizontale : icône à gauche, nom + description à droite. Module choisi : **coche verte ronde posée sur le coin de l'icône**. Module non choisi : icône **grisée**. |
| **2 · Cartes + récapitulatif** | Cartes carrées (icône + nom), case ronde dorée en haut à droite, bordure or quand le module est choisi. Panneau **« Votre sélection »** à droite (nombre, liste des modules avec leur icône, bouton Continuer) ; passe sous la liste sur téléphone. |

La proposition 3 de la maquette (liste avec interrupteurs) est **écartée**.

## 5. Paramètres → Personnalisation

| Réglage | Valeurs | Par défaut | Portée |
|---|---|---|---|
| Style des icônes de modules | `trait`, `bi`, `multi`, `grad`, `duo`, `pill` | `pill` (E · Pastille douce, décision T4 du 06/12/2026), modifiable par l'entreprise | Par utilisateur ; valeur par défaut fixée par l'entreprise |
| Palette des icônes | `smart`, `eclat`, `ivoire` | `smart` (Smart Collab) | Par utilisateur (cookie `sc-icon-palette`) ; par entreprise avec l'écran Société |
| Taille des icônes de modules | Petite, Moyenne, Grande, Très grande | Grande | Par utilisateur |
| Présentation de l'assistant de choix des modules | Proposition 1, Proposition 2 | Proposition 1 | Par entreprise |

Comme pour le mode Liste / Mosaïque : le choix est d'abord retenu dans le navigateur (liste fermée de valeurs, toute autre valeur est ignorée), puis dans le profil quand la connexion existera (lot 1).

## 7. Dessins validés (01/12 et 02/12/2026)

**Fichier de référence : `references/icones-modules-valides.json`.** Il contient la géométrie exacte de chaque icône validée : formes SVG sur la grille de 48, rôle de couleur de chaque forme, couleur du module et trio de couleurs. Planche visuelle des 23 icônes : `references/icones-a-dessiner-2026-12-01.html` (historique : `references/icones-revision-2026-12-01.html`).

**Règle : reprendre exactement ces dessins et ces couleurs, sans les redessiner.** Toute retouche d'une icône existante, et toute icône d'un nouveau module, est montrée à la cheffe de projet en comparaison et validée avant d'être utilisée. L'agent `coherence-ecran` vérifie que les icônes affichées correspondent au fichier.

| Module | Icône validée | Le |
|---|---|---|
| Tableau de bord, Applications | Dessins de la maquette du 26/11 (inchangés) | 26/11 |
| Ventes | Sac violet avec « % », courbe verte qui monte, caddie bleu, **sans contour blanc** (d'après l'image de la cheffe de projet ; interverti avec Achats le 02/12) | 02/12 |
| Achats | Deux flèches bleues qui tournent, chariot marine, cartons violets pleins, pastille verte cochée (d'après l'image de la cheffe de projet ; interverti avec Ventes le 02/12) | 02/12 |
| Paie | Carte bleue devant une carte violette, pastille verte cochée (d'après l'image ; pièces au poisson-scie écartées) | 02/12 |
| Présences | Trois personnes (orange, violet, turquoise), rayons au-dessus, pastille violette cochée en bas à droite (d'après l'image de la cheffe de projet) | 01/12 |
| RH | Trois personnes dans un anneau violet ouvert terminé en marine (d'après l'image de la cheffe de projet) | 01/12 |
| Tiers | Deux fiches de contact qui se chevauchent | 01/12 |
| CRM & Clients | Carnet de contact (bonhomme : tête et corps en barre), deux barres qui montent hors du cadre | 01/12 |
| Transferts & Sites | Deux cartons et deux flèches qui se croisent | 01/12 |
| Studio | Trois blocs et un crayon | 01/12 |
| Centre de contrôle | Bouclier coché et pastille **rouge** | 01/12 |
| Caisse | Écran tactile et imprimante à tickets sur le tiroir-caisse ; tiroir turquoise, écran marine, ticket or (remplace la caisse enregistreuse) | 01/12 |
| Stock | Carton en perspective avec pastille verte cochée | 01/12 |
| Finance | Banque à colonnes, fronton qui recouvre les colonnes (remplace le portefeuille, jugé trop personnel) | 01/12 |
| Comptabilité SYSCOHADA | Document, balance, et en haut à droite une pièce **verte**, au premier plan, avec une courbe qui monte | 01/12 |
| Paramètres | Trois curseurs (dessin de la maquette du 26/11, confirmé) | 01/12 (tour 1) |
| Sites & Entrepôts | Deux épingles de carte : l'orange, au premier plan avec une maison, recouvre la turquoise | 01/12 (tour 3) |
| Facturation | Facture bleue et avion de papier orange au premier plan | 01/12 (tour 3) |
| Chantier | Cône de signalisation or à bandes blanches, socle marine | 01/12 (tour 3) |
| Rapports & BI | Trois grandes barres rouge, bleu et jaune qui se chevauchent, courbe verte qui monte | 01/12 (tour 2) |
| Projet | Porte-bloc avec sa pince, liste cochée en blanc, crayon au premier plan | 01/12 (tour 4) |
| Feuilles de temps | Calendrier vert à bandeau marine, horloge jaune au premier plan | 01/12 (tour 3) |

**Superposition à la manière d'Odoo** : certaines formes sont marquées `superposition` dans le fichier. Dans les styles Multicolore (B) et Dégradé (C), elles sont rendues avec `mix-blend-mode: multiply` (SVG en `isolation: isolate`) : là où elles recouvrent une autre forme, la couleur fonce. Aucun dessin d'Odoo n'est repris. **Préférence de la cheffe de projet (01/12)** : la forme qui recouvre est souvent voulue au premier plan, opaque (horloge, avion, crayon, pièce, épingle) ; toute nouvelle superposition lui est montrée.

**Écartés** : l'emblème de la BCEAO et le poisson-scie (symbole trop associé à la banque centrale : risque de laisser croire à un agrément) ; le dollar.

**Icônes encore à dessiner** : aucune (23 validées les 01/12 et 02/12 ; planches `references/icones-revision-2026-12-01.html` et `references/icones-a-dessiner-2026-12-01.html`). Tout nouveau module : planche de 4 variantes avant usage.
