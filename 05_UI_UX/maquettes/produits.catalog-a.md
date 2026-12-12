# produits.catalog-a — Catalogue — présentation A · DreamsERP

**Statut : validée le 12/12/2026** (maquette cliquable, version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `catalog-a` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | A · DreamsERP (par défaut) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.catalog |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. La présentation ne change que l'affichage : données, calculs, droits et filtres sont les mêmes (une seule logique, `packages/ui/src/products`).

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. En-tête « Produits » : nombre affiché ; à droite, **choix du site** puis « + Nouveau produit ». Pas de bouton Imprimer ni Exporter.
2. Bandeau de filtre venu de la vue d'ensemble, avec « Retirer le filtre ».
3. **Première ligne : filtres** (communs avec D) — vue enregistrée avec compteur, recherche, famille, sous-famille (quand une famille est choisie), rotation avec compteurs, nombre de références ; « Filtrer par bon de livraison ».
4. **Deuxième ligne** : tri, bascule **Tableau / Mosaïque**.
5. Tableau : Code, Produit (photo + nom), Catégorie, Quantité (site choisi), Statut (En stock, Stock bas, Rupture), Prix de vente, Prix d'achat, Action (⋮) ; 10 par page. Clic sur une ligne : fiche produit (page à part).
6. Mosaïque : la même carte que D (voir produits.catalog-d).

## Filtres (communs A et D)

- Vues enregistrées proposées **selon les données de l'entreprise** : pas de vue « Dépôt-vente » si l'entreprise n'en fait pas ; personnalisables par l'entreprise.

## États

- **Chargement** : squelettes à la place des cartes, de la liste ou des champs.
- **Vide** : phrase neutre et action utile (créer un produit, retirer un filtre).
- **Erreur** : bandeau « Données indisponibles — Réessayer » sans bloquer le reste de l'écran.
- **Hors ligne** : bandeau « Hors ligne » ; rien n'est enregistré localement.

## Règles communes

- Français et anglais ; thème clair et sombre ; largeur à partir de 390 px.
- Droits vérifiés côté serveur au branchement (lot 2) : `inventory.product.view`, `.create`, `.update`, `.archive` ; prix d'achat et marges masqués sans le droit.
- Lucide pour les icônes d'interface ; les tuiles de modules gardent les icônes validées (`05_UI_UX/references/icones-modules-valides.json`).
