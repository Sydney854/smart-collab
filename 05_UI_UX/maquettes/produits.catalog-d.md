# produits.catalog-d — Catalogue — présentation D · Visuel et terrain

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `catalog-d` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | D · Visuel et terrain |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.catalog |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. La présentation ne change que l'affichage : données, calculs, droits et filtres sont les mêmes (une seule logique, `packages/ui/src/products`).

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. En-tête « Catalogue » : à droite, **choix du site seul** (pas de période), « Scanner », « + Produit ».
2. Bandeau de filtre venu de la vue d'ensemble, avec « Retirer le filtre ».
3. Filtres communs avec A (vues, recherche, famille, sous-famille, rotation, bon de livraison).
4. **Mosaïque seule**.

## Carte de la mosaïque (commune A et D)

Photo, classe ABC (en haut à gauche), rotation (en haut à droite), désignation, sous-famille, prix de vente, stock du site choisi (rouge à zéro). **Pas d'unités vendues.**

## Bulle au survol (commune A et D)

Prix d'achat et de vente, marge (montant et taux), stock par site et total, reçu / vendu par site, rotation, déclinaisons.

## États

- **Chargement** : squelettes à la place des cartes, de la liste ou des champs.
- **Vide** : phrase neutre et action utile (créer un produit, retirer un filtre).
- **Erreur** : bandeau « Données indisponibles — Réessayer » sans bloquer le reste de l'écran.
- **Hors ligne** : bandeau « Hors ligne » ; rien n'est enregistré localement.

## Règles communes

- Français et anglais ; thème clair et sombre ; largeur à partir de 390 px.
- Droits vérifiés côté serveur au branchement (lot 2) : `inventory.product.view`, `.create`, `.update`, `.archive` ; prix d'achat et marges masqués sans le droit.
- Lucide pour les icônes d'interface ; les tuiles de modules gardent les icônes validées (`05_UI_UX/references/icones-modules-valides.json`).

## Mise à jour du 8ᵉ tour (validée le 13/12/2026)

**Remplacée** : la présentation D est retirée (6ᵉ tour). Seule sa fiche reste, en option 2 de la fiche produit (voir produits.product-d).
