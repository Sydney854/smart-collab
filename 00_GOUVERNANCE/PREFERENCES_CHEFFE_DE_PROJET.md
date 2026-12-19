# Préférences de la cheffe de projet

Mémoire des préférences et des choix habituels de la cheffe de projet, tirée de ses échanges avec Claude (prototype RUTHY'S, puis Smart Collab). Sert à l'agent `conseil-validation` (`.claude/agents/conseil-validation.md`) pour proposer des réponses aux questions de validation.

Ce fichier **ne remplace pas** `JOURNAL_DECISIONS.md` : une décision du journal l'emporte toujours. Il est mis à jour par la session de pilotage (documentation) à chaque nouvelle préférence exprimée ; la session de code peut y ajouter une ligne quand la cheffe de projet tranche une question qui révèle une préférence générale.

Dernière mise à jour : 26/11/2026.

## 1. Façon de travailler

| Préférence | Conséquence pour les propositions |
|---|---|
| N'est pas développeuse ; pilote à l'usage (elle regarde, clique, compare) | Questions en français simple, sans code ni jargon ; toujours dire ce qu'elle verra à l'écran |
| Veut une explication **avant** chaque étape et les **ajustements possibles après** (règle d'`AGENTS.md`) | Chaque question porte sur un choix visible, avec « facile maintenant / coûteux plus tard » |
| Choisit mieux **sur pièce** : captures, page de comparaison, maquette cliquable | Pour un choix visuel, proposer de lui montrer les options (captures ou maquette) plutôt que de les décrire |
| Aime qu'on **reformule** sa demande avant de lancer un gros travail | Reformuler les demandes ambiguës ou structurantes avant de coder |
| Valide le plus souvent la **recommandation** quand elle est argumentée | Toujours donner une recommandation claire, avec la raison, pas seulement une liste d'options |
| Préfère des **étapes courtes** avec jalons | Découper ; ne pas livrer un gros lot d'un coup |
| Veut savoir ce qui est **fait et testé** et ce qui ne l'est pas | Synthèse honnête : fait / pas fait / non vérifiable |

## 2. Goûts et choix récurrents sur l'interface

| Préférence | Exemples |
|---|---|
| **Personnalisation dans Paramètres** plutôt qu'un choix imposé : quand plusieurs propositions lui plaisent, elle les garde toutes au choix | 6 styles d'icônes, 4 tailles, 2 présentations d'assistant (26/11) ; couleur de sélection et couleur par écran dans le prototype |
| Rendu **vivant et reconnaissable**, proche d'Odoo / DreamsERP, avec l'identité or et bleu marine | Icônes illustrées pour les modules ; or plein pour l'élément actif |
| **Sobriété** : pas d'éléments inutiles, pas de doublon de cadre, libellés courts | Mosaïque : cadre autour de l'icône seule, nom du module seul, sans description |
| **Pas de bouton qui ne fait rien** : masquer ce qui n'est pas prêt | Exports « bientôt » masqués jusqu'au centre d'états |
| Actions discrètes : le clic droit plutôt que des icônes ajoutées partout | Prototype : personnalisation des cartes au clic droit |
| Fidélité au **prototype RUTHY'S** pour les écrans qui y existent ; DreamsERP pour les autres | Fiches de `05_UI_UX/maquettes/`, captures |
| Grands éléments lisibles | Icônes agrandies (72 px par défaut) |
| Plusieurs fenêtres et modes d'affichage | Modes Liste / Mosaïque, fenêtres déplaçables (6 au maximum) |

## 3. Données, sécurité, outils

- **Sécurité** : des valeurs par défaut prudentes, toujours réglables par l'entreprise ; pas de SMS pour la double authentification (26/11).
- **Écran vide** : « Pas encore de données » plutôt que des zéros (26/11).
- **Vérifier pour de vrai** : essayer sur le vrai service de développement (Supabase en ligne, données fictives) plutôt que seulement sur une imitation, et dire ce qui a été vérifié pour de vrai ; pas de nouvel outil dans l'environnement tant que cette vérification suffit (26/11).
- **Clé de licence ou d'activation** : traitée comme un secret, lisible par le serveur seulement, dès sa création (26/11).
- **Pages partageables** (maquettes, artefacts) : on ne cite pas le nom d'un client ; on écrit « client fondateur » (26/11).

- **Honnêteté sur les données** : jamais de chiffre inventé ; une limite de donnée est affichée, pas cachée.
- **Aucune donnée RUTHY'S** dans Smart Collab ; données de démonstration fictives.
- Ne jamais coller de clé ou de mot de passe dans une conversation ; secrets uniquement dans les variables protégées de Vercel / Supabase.
- Dépôt privé ; code DreamsERP jamais publié seul.
- Pas de nouvel outil sans son accord ; elle accepte un petit outil gratuit et entretenu quand il évite beaucoup de code maison (react-rnd, react-day-picker).
- Travail du lot sur sa branche (`lot-00`…), jamais directement sur `main` ; envoyer souvent pour ne rien perdre.

## 3 bis. Préférence ajoutée le 05/12/2026

| Préférence | Exemples |
|---|---|
| Un journal ou un historique montre les faits **tels qu'ils étaient au moment de l'action** (profil, règle appliquée), pas tels qu'ils sont aujourd'hui | Profil de l'auteur et seuil de blocage gardés dans chaque ligne du journal d'audit (05/12) |
| Un réglage marqué « Entreprise » n'est visible et modifiable que par ceux qui ont le droit ; tant qu'il n'est pas enregistré pour toute l'entreprise, la limite est écrite sous le réglage | Assistant de choix des modules (05/12) |
| Les écrans de réglages s'ouvrent toujours sur leur première rubrique, sans mémoire de la dernière ouverte (comme les fenêtres) | Personnalisation → Icônes (05/12) |
| Un comportement ajouté à une rubrique de Paramètres (clavier, alerte de modifications non enregistrées) vaut pour toutes les rubriques, pas pour une seule | Alerte « non enregistré » et flèches du clavier (05/12) |
| Pour un réglage à plusieurs cases, un aperçu réel qui suit les réglages vaut mieux que des dessins figés | Barre de période (05/12) |
| Ce qui est commun à toutes les entreprises (e-mails envoyés avant de savoir de quelle entreprise il s'agit) garde le modèle par défaut et se règle par l'équipe Smart Collab, pas par une entreprise. Exception : le panneau de gauche de la page de connexion, réglable par l'administrateur de l'entreprise (10/12) | Couleurs des e-mails de mot de passe (05/12) ; page de connexion (10/12) |
| Une page vue avant la connexion reprend les choix par défaut de l'entreprise (style, palette des icônes), jamais ceux d'une personne | Page de connexion (10/12) |
| Les e-mails suivent la langue du compte de la personne, quel que soit le type d'e-mail | R4 (05/12) |
| Un choix qui touche la sécurité de la personne elle-même lui est proposé au moment de l'action plutôt qu'imposé | Déconnecter ou non les autres appareils au changement de mot de passe (05/12) |

- **Chaque ajustement proposé est illustré** (06/12/2026) : pour chaque point du tableau des ajustements, envoyer une capture ou une illustration du rendu « avant / après », pour juger s'il vaut la peine d'être construit.
- **Réponses proposées courtes et triées** (06/12/2026) : pas de longue liste de points à régler. Ne proposer que ce qui est **important ou urgent** (trois points au plus), classé par priorité, avec une réponse intelligente déjà tranchée ; les détails mineurs sont réglés selon la recommandation et simplement signalés.
- **Commentaires sur les pages de captures** (06/12/2026) : elle peut répondre en commentant directement les captures (« je valide ») ; les lire avant de reposer une question.
- **Listes de contrôle honnêtes** (11/12/2026) : une case n'est cochée que pour ce qui est fait et vérifié ; un point reporté reste ouvert avec la date de la décision qui le reporte ; on ne fusionne vers `main` qu'après une clôture écrite.

## 4. Recommandations déjà acceptées (repères)

| Date | Sujet | Choix retenu |
|---|---|---|
| 25/11 | Élément actif | Or plein |
| 25/11 | Menu | 240 px |
| 25/11 | Onglets des écrans ouverts | Gardés |
| 25/11 | Glisser-déposer des lignes | Écarté |
| 25/11 | Menu principal | 2 modes : Liste et Mosaïque (fenêtres) |
| 25/11 | Montants | Décimales selon la devise (0 pour le franc CFA), entiers en plus petite unité |
| 25/11 | Annuler une facture | Rouge pâle pour ouvrir, rouge plein pour confirmer |
| 25/11 | Calendrier | Début puis fin ; un seul mois de calendrier pour chacune, qui se referme après le choix (journal du 25/11) |
| 25/11 | Prototype dans le dépôt | Captures + fiches + jetons, pas le code |
| 25/11 | Organisation | Session principale + agents de contrôle en lecture seule |
| 26/11 | Icônes et assistant | `05_UI_UX/ICONES_MODULES.md` |
| 26/11 | Fenêtres Mosaïque | Comme sa vidéo : grande fenêtre en cascade, contour au déplacement, barre des fenêtres réduites en bas seulement si besoin, pas d'onglets, taille minimale |

## 2 bis. Préférences ajoutées le 26/11/2026

| Préférence | Exemples |
|---|---|
| Un élément de démonstration ou une option pas encore prête ne se mélange pas aux vrais écrans : il reste dans la page de maquettes ou s'affiche comme inactif | Tuile « Assistant (démo) » retirée de la mosaïque ; modules « À venir » non cliquables ; pas de sélecteur de présentation dans l'assistant |
| Les fenêtres s'ouvrent toujours de la même façon, sans mémoire de position | Ouverture au centre à chaque fois, 70 % × 80 % (au centre depuis le 02/12) |
| Les modes d'affichage ont les mêmes limites : changer de mode ne crée jamais de cas particulier | 6 écrans au maximum en Liste comme en Mosaïque |
| Les pages de démonstration technique (composants, assistant) ne figurent dans aucun menu, ni en Liste ni en Mosaïque : on les ouvre depuis la page de maquettes | Décision Q1–Q2 du 26/11 |
| Montrer le comportement voulu par une **vidéo ou une capture** d'un logiciel qu'elle utilise, puis demander de le copier | Vidéo du 26/11 pour les fenêtres |
| Sur téléphone, toute fenêtre (écran, recherche, détail) s'ouvre en plein écran : pas d'exception selon le type de fenêtre | Recherche en plein écran sur téléphone (01/12) |
| Un réglage ou un état personnel est d'abord retenu sur l'appareil, puis enregistré sur le profil quand l'écran correspondant existe ; la limite est dite clairement | Notifications lues (01/12) |
| Une information secondaire qui ne tient pas sur la ligne passe en infobulle plutôt que d'être coupée | Ligne « métier · abonnement » du menu (01/12) |
| Elle préfère voir plusieurs propositions illustrées (artefacts cliquables) avant de choisir, puis commenter directement dessus | Sélecteurs de date, questions illustrées, assistant (29/11–01/12) |
| Icônes : préfère le style Odoo (grandes formes qui se superposent), donne des images de référence, demande 4 variantes avant de valider | Icônes des modules validées le 01/12 |
| Dans une icône, la forme qui recouvre doit être nettement au premier plan (opaque) : elle refuse l'assombrissement là où deux formes se chevauchent | Horloge, avion, crayon, pièce, épingle « en avant-plan » (01/12) |
| Elle corrige les icônes par commentaires sur la planche, forme par forme (couleur, avant / arrière) : toujours lire les commentaires avec sa réponse | Tours 1 à 4 des icônes (01/12) |
| Pas de contour blanc autour des formes qui se superposent (courbe, caddie) : les formes se posent directement les unes sur les autres | Icône Achats (02/12) |
| Les noms de marque (palettes) ne se traduisent pas : mêmes noms en français et en anglais | Éclat, Ivoire (02/12) |
| Ses goûts personnels ne deviennent pas des valeurs par défaut pour les clients : défaut = identité Smart Collab, réglable par l'entreprise puis par la personne | Palette par défaut (02/12) |
| Elle fournit souvent ses propres images de référence pour une icône : les redessiner fidèlement d'abord (variante 1), puis proposer des simplifications | Présences, RH, Ventes, Achats, Paie (01–02/12) |

## 5. Ce qui la fait revenir en arrière

- Un écran qui ne ressemble pas à ce qu'elle a validé (placement, taille, cadre) : elle corrige au détail près.
- Un choix fait à sa place sans le signaler.
- Un élément affiché mais non fonctionnel.
- Un écran dont les couleurs, la vivacité ou le gras s'écartent de la maquette validée (11/12/2026, journal d'audit) : comparer aussi les couleurs exactes et l'épaisseur des textes à la maquette, pas seulement la disposition.
- Les actions secondaires sur un élément (ex. « définir comme choix par défaut ») passent par un **clic droit** (appui long sur téléphone), pas par un bouton de plus sur l'élément (07/12/2026).
- Plusieurs rubriques d'une même fiche : des **onglets sur une seule ligne**, comme la maquette, plutôt que des accordéons empilés (13/12/2026).
- Un style validé sur un écran (onglet actif, bandeau, couleur de sélection) s'applique à tous les écrans ; aucune couleur d'accent figée en dur quand la couleur de sélection est réglable (13/12/2026).
- Un seul bouton pour une même action dans une fenêtre (ex. « Exécuter » seulement en bas) (13/12/2026).
- Modifier une fiche : saisir directement dans les cases, puis valider par un bouton d'action existant, plutôt qu'un mode ou un bandeau de modification à part (13/12/2026).
- Pas d'icône indicatrice superflue (crayon devant les cases) : la sélection de la case suffit à montrer qu'on la modifie (13/12/2026).
- « Retour » ramène toujours à l'écran d'où l'on vient, pas à un écran fixe (13/12/2026).
- Un bouton qui ne fait pas encore vraiment son travail est grisé (avec « Bientôt disponible »), jamais remplacé par un message de démonstration (13/12/2026).
- La quantité d'une déclinaison ne se saisit qu'à la réception, par le bon de livraison, jamais à la création ni dans la fiche du produit (13/12/2026).
- Une fois un écran validé, ne pas reproposer d'ajustements sur cet écran : ne soumettre que les questions indispensables à l'étape suivante (13/12/2026).
- Données inspirées d'un vrai fichier client : on reprend la structure (sites, familles, types de fournisseurs, ordres de grandeur), jamais les valeurs ni les noms ; tout nom qui pourrait correspondre au client lui est soumis avant le chargement (13/12/2026).
- Droits par défaut : chaque rôle ne voit que ce dont il a besoin pour son travail (son site, ses clients) ; l'entreprise élargit dans Profils et droits (13/12/2026).
- Un module = un métier : les fournisseurs dans le module Fournisseurs, les clients dans Clients et CRM, sans écran « Tiers » mélangé ; chaque module a sa vue d'ensemble de performance (classement, comparaison) puis sa fiche (14/12/2026).
- Toute donnée a une place visible : pas de catégorie cachée ; un cas non prévu devient une catégorie nommée et réglable (19/12/2026).
- Les couleurs d'étiquettes (segments, statuts…) sont personnalisables par l'entreprise, avec les couleurs de la maquette par défaut (19/12/2026).
- Graphiques par mois : pas de mise en valeur des mois de la période ; tous les mois ont le même style (19/12/2026).
