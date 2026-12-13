# produits.product-a — Fiche produit — présentation A · DreamsERP

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `product-a` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | A · DreamsERP (par défaut) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.product |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. La présentation ne change que l'affichage : données, calculs, droits et filtres sont les mêmes (une seule logique, `packages/ui/src/products`).

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. Fil d'Ariane « Produits › nom » ; en-tête : nom, code, catégorie / sous-catégorie ; « ‹ Retour », « Archiver », « Nouveau » et « Ajuster » (actif dès qu'une information a été modifiée).
2. Colonne gauche : grande photo et galerie, statut, classe ABC et rotation, prix de vente, stock total.
3. Colonne droite : **7 onglets** — Identité, Prix et marges, Déclinaisons, Stock par site, Fournisseur et appro, Historique, Documents.

## Onglet Historique

- Période **sans raccourci** (année, Du / au) et choix du site.
- Filtre par nature avec compteurs : Tous, Achats (BL), Ventes, Corrections, Transferts.
- Tableau : date, nature, référence, quantité (+ vert, − rouge), site. Un mouvement ne se modifie jamais.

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

Devient l'**option 1** de la fiche produit (Paramètres → Personnalisation, administrateur). Mise à jour du 13/12/2026 : plus de bouton Modifier ni de bandeau. Les informations se modifient directement dans les onglets (crayon sur les champs modifiables) et la modification prend effet en appuyant sur « Ajuster » ; quitter la fiche avec une modification non validée demande confirmation.
