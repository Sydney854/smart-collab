# suppliers.overview — Module Fournisseurs (Vue d'ensemble + Fiche fournisseur)

**Statut : proposée** (maquette présentée le 14/12/2026, en attente de validation). Remplace la fiche « Tiers » du 13/12/2026 (décision du 14/12/2026 : fournisseurs seulement ; les clients vont dans Clients et CRM).

| | |
|---|---|
| Application | `suppliers` (lit la table commune `partners`, lignes `is_supplier` ou `is_consignor`) |
| Écrans | `overview` (Vue d'ensemble) et `detail` (Fiche fournisseur) |
| Lot | 2, étape 2 ; les indicateurs de ventes et d'achats s'allument aux lots 3 et 4 |
| Modèle de présentation | Écran Produits validé (onglets soulignés, fiche à onglets validée par « Ajuster ») |
| Écrans liés plus tard | `purchase.supplier-performance`, `purchase.supplier-detail`, `sales.consignment` (leurs indicateurs viendront remplir ce module, sans second écran) |

## Types de fournisseur

- Liste propre à chaque entreprise, réglée dans Paramètres → Fournisseurs (moteur de configuration).
- Chaque type porte un fonctionnement : **achat ferme** (achat puis revente, marge de l'entreprise) ou **dépôt-vente** (point mensuel : ventes du mois, prix de cession reversé au déposant, marge gardée).
- Démo : « Achat ferme » et « Dépôt-vente ».

## Vue d'ensemble

- Filtre Tous / par type ; Période grisée jusqu'aux ventes.
- 8 cartes : fournisseurs actifs, références, stock au prix de vente, marge prévue, ruptures, fournisseurs sans produit ; chiffre d'affaires du mois et montant à reverser aux déposants grisés.
- Classement en barres (top 8), critère = colonne de tri du tableau ; couleur = type (turquoise achat ferme, ambre dépôt-vente), légende.
- Barre de répartition achat ferme / dépôt-vente avec pourcentages et nombre de fournisseurs.
- Comparateur de 3 fournisseurs côte à côte, ★ sur le meilleur de chaque ligne.
- Tableau de performance triable : rang, fournisseur, type, famille dominante, réf., unités, stock au coût, stock au prix de vente, marge prévue, ruptures ; CA et écoulement grisés. Exporter grisé (étape 8).
- Clic sur un nom = Fiche fournisseur.

## Fiche fournisseur

- Sélecteur de fournisseur, Archiver (motif), Ajuster, « + Nouveau fournisseur ».
- Carte de gauche : initiales, nom, code, ville, type, téléphone, références, stock au prix de vente, famille dominante.
- Actions rapides : Commander, Réception ou Point mensuel (grisés), Voir dans Produits, Appeler.
- Onglets : Identité (nom, code, type, n° contribuable) ; Coordonnées ; Conditions (achat ferme : délai, minimum ; dépôt-vente : mode de reversement, jour du point mensuel ; règlement et solde grisés) ; Produits ; Performance ; Historique ; Documents (grisé).

## Droits

- `partners.view` donne l'accès au module ; coûts et marges visibles seulement avec le droit sur `product_variant.cost_price`.
- Création et modification : `partners.create`, `partners.update` (administrateur, acheteur).
- Caissier et vendeur : pas d'accès au module Fournisseurs (leur droit `partners.customers.view` servira à Clients et CRM).

## À prévoir dans la base si la maquette est validée

- Table `supplier_types` par entreprise (code, nom fr/en, fonctionnement achat ferme / dépôt-vente, actif) + `partners.supplier_type_id` ; deux types installés par défaut.
- Conditions du dépôt-vente sur le fournisseur (jour du point mensuel, mode de reversement).

## Maquette

https://claude.ai/artifact/2PzafJnBnq9F9Zqvnmoko6 (données fictives).
