# produits.create — Création d'un produit (assistant)

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `create` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | Universelle (A et D) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.product-create |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. Cet écran est **universel** : identique dans A et D.

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Assistant en 4 étapes (chaque étape est cliquable)

1. **Scanner ou photographier** : scanner le code-barres ou prendre une photo ; « Saisir à la main ».
2. **Informations** : désignation*, référence (proposée), code-barres, catégorie*, sous-catégorie, genre, fournisseur*, mode d'approvisionnement*, unité*.
3. **Prix et marge** : prix d'achat → prix de vente TTC* (TVA : exonéré, 9 % ou 18 %) = marge HT ; taux de marge et coefficient **calculés** ; prix promotionnel et ses dates.
4. **Stock et déclinaisons** : seuil d'alerte, quantité reçue par site (**crée le mouvement d'ouverture**), déclinaisons.

La dernière étape propose « Créer le produit » et « Créer et imprimer les étiquettes ». Champ obligatoire manquant : message rouge sous le champ.

Les règles de calcul (TVA, marge) passeront par `packages/rules` au branchement.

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

Trois façons au choix de l'administrateur (Paramètres → Personnalisation → Produits et stocks) : option 1 assistant en 4 étapes (Photographier, Informations, Prix et marge, Stock et déclinaisons), option 2 écran court (aperçu en direct, doublon possible, « Plus d'options » replié, Ctrl + Entrée), **option 3 page complète (par défaut)** (Informations de base, Prix et marge, Promotion, Stock et déclinaisons ; Photo et Statut à droite). Mêmes cases partout : prix d'achat, coefficient calculé (TTC ÷ achat) ou ajusté (le prix de vente suit), prix de vente, TVA, marge HT et taux, prix promotionnel et sa période (dates à venir permises), catégorie puis sous-catégorie, seuil. Code-barres non saisi : attribué à l'enregistrement. Unité et déclinaisons dans le même bloc : chaque déclinaison ajoutée est une ligne modifiable (attribut, valeur, unité) ; l'unité suit celle du produit tant qu'on ne la change pas sur la ligne.
