# produits.product-d — Fiche produit — présentation D · Visuel et terrain

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `product-d` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | D · Visuel et terrain |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.product |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. La présentation ne change que l'affichage : données, calculs, droits et filtres sont les mêmes (une seule logique, `packages/ui/src/products`).

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. Fil d'Ariane ; grande photo, nom, code, catégorie, prix de vente, classe et rotation.
2. **Boutons rapides** : Ajuster, Transférer, Commander, Étiquette (ouvre les étiquettes).
3. Stock par site en barres (vert, orange sous le seuil, rouge en rupture) et seuil d'alerte.
4. « Toutes les informations » : un bloc replié ; ouvert, les **7 rubriques en onglets sur une seule ligne** (mêmes contenus que les onglets de A, même historique filtrable ; décision du 13/12/2026). Photo bord à bord en haut de la carte d'identité ; note du seuil d'alerte dans un encadré gris. Les informations (désignation, catégorie, sous-catégorie, prix, seuil) se modifient directement dans les onglets ; « Ajuster » valide la modification. En-tête : Retour, Archiver, **Nouveau** (plus de bouton Modifier ni de bandeau de modification ; décision du 13/12/2026). Code-barres : un par déclinaison, dans l'onglet Déclinaisons.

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

Devient l'**option 2 de la fiche produit, par défaut** (fiche visuelle), dans la présentation DreamsERP. « Toutes les informations (7 rubriques) » dans la colonne de droite. Sert aussi de modèle à l'Aperçu du catalogue.

## Mise à jour du 13/12/2026 (fiche entièrement modifiable)

- Plus de crayon devant les cases : cliquer la case suffit ; case changée en ambre jusqu'à « Ajuster ».
- Identité et Prix et marges : tout se modifie (coefficient, marge et taux recalculent le prix de vente).
- Déclinaisons : ligne « Attribut · Valeur · Quantité (unité) · Ajouter une déclinaison », code-barres créé sur la ligne.
- Fournisseur : fournisseur et délai modifiables ; quantité minimale et dernière livraison en lecture.
- Documents : zone de dépôt (PDF, JPG, PNG, 10 Mo au plus).
- « ‹ Retour » et le fil d'Ariane ramènent à l'écran précédent réellement parcouru.
