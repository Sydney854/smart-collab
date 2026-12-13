# produits.print-window — Fenêtre d'impression des étiquettes

**Statut : validée le 12/12/2026** (maquette cliquable, version 5) · **mise à jour du 8ᵉ tour validée le 13/12/2026** ([maquette du 8ᵉ tour](https://claude.ai/artifact/W6odzEAsLdkdF36wHW3GNp), version 5)

| | |
|---|---|
| Application | `inventory` |
| Écran | `print-window` |
| Lot | 2 (affichage) ; ventes au lot 3 |
| Présentation | Universelle (A et D) |
| Maquette validée | [Produits et stocks, variantes v3](https://claude.ai/artifact/McwjytKhAnkNjSGEFyhCNn) — fait foi pour la disposition, les libellés et les comportements |
| Remplace | — (nouvelle) |

Décision du 12/12/2026 : l'écran Produits et stocks existe en **2 présentations** au choix de l'entreprise (Paramètres → Personnalisation → Présentation du catalogue) : **A · DreamsERP** (par défaut) et **D · Visuel et terrain**. Cet écran est **universel** : identique dans A et D.

Données de la maquette et de la démonstration : fictives (boutique de démonstration, Site A à Site D).

## Zones de la fenêtre

Titre « Aperçu · Planche d'étiquettes », « Fermer » (ou Échap). Trois onglets :

1. **Aperçu** : zoom (100 %, largeur, page entière), pages (précédente, suivante, vignettes).
2. **Imprimer** : lancer l'impression, imprimante et son état, format **A4 (40)** ou **rouleau 50×30**, copies.
3. **Exporter** : Duplicata, Word, Excel, PDF, HTML, XML.

Barre d'état : nombre d'étiquettes, case de départ, produits, pages, imprimante.

En démonstration, l'impression et les exports affichent un message de confirmation « (démonstration) » ; la sortie réelle (fichiers, imprimante) se branche avec le centre d'états (lot 6), sauf l'impression par le navigateur.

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

Modèle du prototype : titre « Prévisualisation · Planche d'étiquettes » avec le zoom ; onglets Aperçu / Imprimer / Exporter / Rechercher / Annoter, ruban de groupes légendés (Zoom, Mode, Affichage, Pages ; Imprimer, Imprimante, Paramètres, Format, 1ʳᵉ étiquette en A4, Pages à imprimer et Copies ; Exporter, Envoyer, Nom du fichier ; Rechercher ; Annotation, À savoir) ; miniatures numérotées ; planche A4 de 40 étiquettes (5 × 8) sur fond gris ; étiquette : entreprise, désignation, code-barres, date à gauche et prix « 20 500 F » à droite ; barre d'état « étiquettes · produits · feuilles ».
