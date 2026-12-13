# produits.labels — Étiquettes

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `labels` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | Universelle (A et D) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.labels |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. Cet écran est **universel** : identique dans A et D.

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. En-tête « Impression de codes-barres » ; « Réinitialiser », « Imprimer (n) ».
2. « 1ʳᵉ étiquette · Marquage » (cases déjà utilisées) ; marges haute, gauche et droite (mm).
3. **Ligne de saisie** : produit (code ou désignation, suggestions), code prérempli, prix de vente prérempli et modifiable, quantité, n° de lot, date de péremption, puis **+** ou la touche **Entrée**.
4. File d'impression (tableau) ; options : nom du produit, prix (boutique ou promotionnel), date d'étiquetage, nom de l'entreprise.

## Comportements

- Suppression d'une ligne : la sélectionner (clic, **Ctrl + clic** pour plusieurs) puis **Suppr**, ou clic droit → Supprimer. **Pas de bouton corbeille.**
- Un prix saisi sur la ligne remplace le prix du catalogue pour cette étiquette.
- L'aperçu s'affiche **seulement dans la fenêtre d'impression** (produits.print-window), format d'étiquette DreamsERP.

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

Options : Nom du produit, **Prix boutique** et **Prix promotionnel** sur deux cases (jamais les deux ; aucune = pas de prix), **N° de lot** (décoché : ni saisie, ni colonne, ni lot sur l'étiquette), Date d'étiquetage, Nom de l'entreprise. Dates au calendrier Smart Collab (péremption : dates à venir permises).
