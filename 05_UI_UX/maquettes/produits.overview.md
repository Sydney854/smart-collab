# produits.overview — Vue d'ensemble

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `overview` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | Universelle (A et D) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | inventory.overview |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. Cet écran est **universel** : identique dans A et D.

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de l'écran

1. En-tête « Vue d'ensemble » : nombre de produits et de sites. **Aucun** bouton Imprimer, Exporter ni Ajouter.
2. Barre de période à gauche : année, raccourci (Aujourd'hui, Cette semaine, Ce mois, **Année entière** par défaut), dates Du / au. Choix du site à droite, **seulement en multi-sites**.
3. 6 chiffres clés : chiffre d'affaires, marge, produits vendus, produits classés, classe A, unités vendues.
4. **Santé du stock** : score sur 100 (ruptures, sous le seuil, dormants, sans prix d'achat) ; 4 cartes d'action (Ruptures → Commander, Sous le seuil → Préparer la commande, Dormants → Créer une promotion, Comptages en retard → Lancer l'inventaire) ; les plus vendus (Cette semaine / Ce mois).
5. **Analyses** :
   - Répartition du stock (valeur au prix d'achat) : anneau par **genre** ou par **site**, barres horizontales par **catégorie** ;
   - Rotation du stock (Rapide ≥ 60 %, Moyenne 30 à 60 %, Faible < 30 %, seuils réglables) avec les produits à rotation faible ;
   - Rentabilité par catégorie et par fournisseur (CA, marge HT, taux, produits) ;
   - Croisement rotation × classe ABC : une case cliquée montre ses produits, puis « Ouvrir dans le catalogue ».

## Comportements

- Tout élément est cliquable et ouvre le **catalogue filtré**, avec le bandeau « Catalogue filtré depuis la vue d'ensemble — … · Retirer le filtre ».
- Les chiffres de ventes (CA, marge, unités, plus vendus) arrivent au lot 3 ; d'ici là, données fictives en démonstration.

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

Période au modèle Smart Collab : « Raccourci » (liste réglable dans Paramètres), puis Du / Au au calendrier Smart Collab (année, 12 mois, jours ; jours futurs désactivés) ; site à droite.
