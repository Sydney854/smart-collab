# suppliers.overview — Module Fournisseurs (Vue d'ensemble + Répertoire fournisseurs)

**Statut : proposée** (maquette présentée le 14/12/2026, en attente de validation). Remplace la fiche « Tiers » du 13/12/2026 (décision du 14/12/2026 : fournisseurs seulement ; les clients vont dans Clients et CRM).

| | |
|---|---|
| Application | `suppliers` (lit la table commune `partners`, lignes `is_supplier` ou `is_consignor`) |
| Écrans | `overview` (Vue d'ensemble), `directory` (Répertoire fournisseurs) et `detail` (fiche, ouverte depuis le répertoire) |
| Lot | 2, étape 2 ; les indicateurs de ventes et d'achats s'allument aux lots 3 et 4 |
| Modèle de présentation | Écran Produits validé (onglets soulignés, fiche à onglets validée par « Ajuster ») |
| Écrans liés plus tard | `purchase.supplier-performance`, `purchase.supplier-detail`, `sales.consignment` (leurs indicateurs viendront remplir ce module, sans second écran) |

## Types de fournisseur

- Liste propre à chaque entreprise, réglée dans Paramètres → Fournisseurs (moteur de configuration).
- Chaque type porte un fonctionnement : **achat ferme** (achat puis revente, marge de l'entreprise) ou **dépôt-vente** (point mensuel : ventes du mois, prix de cession reversé au déposant, marge gardée).
- Démo : « Achat ferme » et « Dépôt-vente ».

## Vue d'ensemble (commentaires du 14/12/2026 intégrés)

- Sélecteur de période de Smart Collab à l'extrême gauche (Raccourci, Du, Au ; « Ce mois-ci » par défaut) ; filtre Tous / Achat ferme / Dépôt-vente à droite.
- 4 cartes : Chiffre d'affaires, Marge (selon la période ; « — » jusqu'aux ventes), Stock au prix de vente, Références.
- Ligne « À traiter » : Déposants à régler (point du mois à envoyer), Fournisseurs en rupture (plus de 3 références épuisées), Marge faible (taux marge ÷ coût sous 90 %, seuil réglable proposé), Sans produit ; chaque bouton filtre le tableau.
- Classement en barres (top 8), couleur = type ; répartition achat ferme / dépôt-vente ; comparateur de 3 fournisseurs (★ meilleur) ; tableau de performance triable avec colonne « Taux / coût ».
- Clic sur un nom = fiche du fournisseur.

## Répertoire fournisseurs (page d'accueil du sous-onglet)

- Titre « Répertoire des fournisseurs », « Cliquez un fournisseur pour ouvrir sa fiche », « + Nouveau fournisseur ».
- 6 cartes : Fournisseurs, Actifs sur la période, Déposants, Ayant livré (BL), Premier par CA, Sans référence.
- Recherche, Tous / Achat ferme / Dépôt-vente, compteur, Liste / Mosaïque.
- Tableau classé par CA : rang (3 premiers en doré), initiales + nom + code, type, famille dominante, règlement (« Point mensuel » pour un déposant), réf., CA, part, marge, taux (rouge sous 90 %), BL.
- La fiche ne s'ouvre qu'au clic sur une ligne ou une tuile ; « ‹ Répertoire » pour revenir.

## Fiche fournisseur

- Retour au répertoire, Archiver (motif), Ajuster, « + Nouveau fournisseur ».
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
