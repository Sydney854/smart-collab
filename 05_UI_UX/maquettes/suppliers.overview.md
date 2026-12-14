# suppliers.overview — Module Fournisseurs (Vue d'ensemble + Répertoire fournisseurs)

**Statut : validée le 14/12/2026** par la cheffe de projet (maquette version 10, après tous les commentaires du 14/12/2026). Remplace la fiche « Tiers » du 13/12/2026 (décision du 14/12/2026 : fournisseurs seulement ; les clients vont dans Clients et CRM).

| | |
|---|---|
| Application | `suppliers` (lit la table commune `partners`, lignes `is_supplier` ou `is_consignor`) |
| Écrans | `overview` (Vue d'ensemble), `directory` (Répertoire fournisseurs) et `detail` (fiche, ouverte depuis le répertoire) |
| Lot | 2, étape 2 ; les indicateurs de ventes, d'achats et de règlements s'allument aux lots 3 et 4 (marqués « exemple » d'ici là) |
| Modèle de présentation | Écran Produits validé (onglets soulignés, fiche à onglets validée par « Ajuster ») |
| Écrans liés plus tard | `purchase.supplier-performance`, `purchase.supplier-detail`, `sales.consignment` (leurs indicateurs viendront remplir ce module, sans second écran) |

## Types de fournisseur

- Liste propre à chaque entreprise, réglée dans Paramètres → Fournisseurs (moteur de configuration).
- Chaque type porte un fonctionnement : **achat ferme** (achat puis revente, marge de l'entreprise) ou **dépôt-vente** (point mensuel : ventes du mois, prix de cession reversé au déposant, marge gardée).
- Démo : « Achat ferme » et « Dépôt-vente ».
- Couleurs des graphiques : achat ferme / CA en turquoise, dépôt-vente / valeur reçue en ambre (jetons de graphique).

## Vue d'ensemble

1. En-tête : sélecteur de période de Smart Collab à l'extrême gauche (Raccourci, Du, Au ; « Ce mois-ci » par défaut) ; filtre Tous / Achat ferme / Dépôt-vente à droite.
2. 4 cartes : Chiffre d'affaires, Marge (exemples jusqu'aux ventes), Stock au prix de vente, Références.
3. Classement en barres (top 8), couleur = type ; répartition achat ferme / dépôt-vente.
4. « Comparer trois fournisseurs » : une liste déroulante **au-dessus** de chacun des trois cadres ; dans le cadre : type, « Ouvrir la fiche », références, unités, stock au prix de vente, marge prévue, ruptures (★ meilleur), CA et écoulement (bientôt).
5. Ligne « À traiter » (entre le comparateur et le tableau) : Déposants à régler, Fournisseurs en rupture (plus de 3 références épuisées), Marge faible (taux marge ÷ coût sous 90 %), Sans produit ; chaque bouton filtre le tableau.
6. Tableau de performance triable avec colonne « Taux / coût » ; clic sur un nom = fiche.

## Répertoire fournisseurs (page d'accueil du sous-onglet)

- Titre « Répertoire des fournisseurs » ; filtre Tous / Achat ferme / Dépôt-vente juste à côté de « + Nouveau fournisseur ».
- 5 cartes : Fournisseurs, Actifs sur la période (exemple), Déposants, Stock au prix d'achat, Stock au prix de vente.
- Recherche, compteur, Liste / Mosaïque.
- Tableau classé par CA : rang (3 premiers en doré), initiales + nom + code, type, famille dominante, règlement (« Point mensuel » pour un déposant), réf., CA (exemple), **Écoulement %** (vendus ÷ (vendus + en stock), ambre sous 30 %), marge, taux (rouge sous 90 %), BL.
- Mosaïque : nom, type, famille, taux de marge (ni CA ni nombre de références).
- La fiche ne s'ouvre qu'au clic sur une ligne ou une tuile ; « ‹ Répertoire » pour revenir.

## Fiche fournisseur

- Retour au répertoire, Archiver (motif), Ajuster (pas de « Nouveau fournisseur » dans la fiche).
- Carte de gauche : initiales, nom, code, ville, type, téléphone, références, stock au prix de vente, famille dominante.
- Actions rapides : Commander, Réception ou Point mensuel (grisés), Voir dans Produits, Appeler.
- Onglets : Identité ; Coordonnées ; Conditions (achat ferme : délai, minimum ; dépôt-vente : mode de reversement, jour du point mensuel) ; Historique ; Documents (grisé). Les onglets Produits et Performance sont retirés.

## Performance du fournisseur (section pleine largeur sous la fiche)

Sélecteur de période propre, puis 4 pastilles :

- **Insight** : 6 cartes (CA, Marge dégagée, Commandes reçues / Dépôts reçus, Unités vendues, Transféré en boutique avec A · B · C, Écoulement moyen) ; Saisonnalité (CA vendu en barres verticales + valeur reçue en courbe, 12 mois, mois de la période en gras) ; Rentabilité (CA généré, coût d'achat ou prix de cession, marge, taux sur coût, puis taux sur CA, panier moyen, références dormantes, jamais vendues).
- **Règlement** : Dû / Réglé (Reversé) / Reste à régler ; graphique en **aire** des règlements cumulés avec la ligne du montant dû en pointillé ; encadré « Conditions » qui remplit sa carte (rythme, échéance, délai moyen, en retard) ; tableau des 12 derniers mois (Mois, Pièce, Mode, Statut Payé / Partiel / À payer / En retard, Échéance, Montant, Réglé). Chaque ligne ouvre une fenêtre de détail : une ligne par produit (produit et code, quantité, prix de cession ou prix d'achat, montant), total = somme des lignes, reste à régler.
- **Stock et classement** : anneau du stock transféré par site, classes A / B / C, rotation, stock au prix d'achat et au prix de vente.
- **Best seller** : classement des meilleurs produits (classe, CA, vendus, rotation, stock).

## Droits

- `partners.view` donne l'accès au module ; coûts et marges visibles seulement avec le droit sur `product_variant.cost_price`.
- Création et modification : `partners.create`, `partners.update` (administrateur, acheteur).
- Caissier et vendeur : pas d'accès au module Fournisseurs (leur droit `partners.customers.view` servira à Clients et CRM).

## À construire dans la base (étape 2)

- Table `supplier_types` par entreprise (code, nom fr/en, fonctionnement achat ferme / dépôt-vente, actif) + `partners.supplier_type_id` ; deux types installés par défaut.
- Conditions du dépôt-vente sur le fournisseur (jour du point mensuel, mode de reversement).

## Points à confirmer (réponses proposées, appliquées par défaut si rien n'est dit)

- Reversement au déposant : prix de cession par article.
- Point mensuel : dernier jour du mois ; échéance du reversement : le 10 du mois suivant.
- Seuil « Marge faible » : 90 %, réglable par l'entreprise.
- Écoulement = vendus ÷ (vendus + en stock) ; rotation = ventes ÷ stock moyen ; saisonnalité sur les 12 mois de l'année.

## Maquette

https://claude.ai/artifact/2PzafJnBnq9F9Zqvnmoko6 (données fictives).
