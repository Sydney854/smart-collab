# Jetons de design — thème par défaut Smart Collab

> Valeurs relevées dans le prototype (feuille de style `:root`). Elles forment le **thème par défaut** ; chaque entreprise peut changer couleurs et logo (moteur de configuration). En code : variables CSS dans le bloc `@theme` de Tailwind v4.

## Couleurs

| Jeton | Valeur | Usage |
|-------|--------|-------|
| `--nav-1` | `#0c1e37` | Menu latéral (haut du dégradé) |
| `--nav-2` | `#132a4b` | Menu latéral (bas du dégradé) |
| `--nav-text` | `#a7b6cc` | Texte du menu |
| `--accent` | `#d9a441` | Valeur de base (Or). La couleur principale effective suit le réglage de Personnalisation : Vert `#15803d` par défaut, liste plus bas (fusion du 08/12/2026) |
| `--accent-strong` | `#c08d2e` | Valeur de base, appuyée (survol, liens) ; Vert effectif `#166534` |
| `--ink` | `#16233a` | Texte principal |
| `--ink-2` | `#3d4d66` | Texte secondaire |
| `--muted` | `#7b8aa1` | Libellés discrets |
| `--faint` | `#a8b4c5` | Texte très discret |
| `--bg` | `#f4f7fb` | Fond de page |
| `--card` | `#ffffff` | Cartes |
| `--line` | `#e6ecf4` | Bordures |
| `--blue` / `--blue-l` | `#2563eb` / `#e8f0fe` | Information |
| `--green` / `--green-l` | `#10b981` / `#e6f8f1` | Succès, stock correct |
| `--amber` / `--amber-l` | `#f59e0b` / `#fef4e2` | Alerte, seuil |
| `--red` / `--red-l` | `#ef4444` / `#fdeaea` | Erreur, rupture |
| `--purple` / `--purple-l` | `#7c3aed` / `#f1ecfe` | Catégorie |
| `--teal` / `--teal-l` | `#0d9488` / `#e3f5f3` | Catégorie |
| `--orange` / `--orange-l` / `--orange-strong` | `#ea580c` / `#fff0e6` / `#c2410c` | Étiquette de segment client (Prospect par défaut, 19/12/2026) |
| `--pink` / `--pink-l` / `--pink-strong` | `#db2777` / `#fdebf3` / `#be185d` | Étiquette de segment client (Occasionnel par défaut, 19/12/2026) |
| Thème du centre d'impression | `#1e4d8f` (bleu, défaut) | États et rapports |

Textes verts lisibles en mode clair (décision R5 du 05/12/2026) ; textes or revenus à l'or d'origine (choix A5 du 06/12/2026) :

| Jeton | Clair | Sombre | Usage |
| --- | --- | --- | --- |
| `--green-strong` | `#047857` | `#34d399` | Textes verts (Installée, Payée, hausses, règles cochées) |
| `--sc-accent-text` (classe `text-gold-strong`) | `--accent-strong` (or d'origine ; contraste 2,8 / 1, choix A5 du 06/12/2026) | `--accent-strong` | Textes et liens en or (liens, fil d'Ariane, boutons « lien ») |

Le mode sombre redéfinit ces jetons ; aucune couleur n'est écrite en dur dans un composant.

**En code :** `src/packages/ui/src/tokens.ts` est la seule source des couleurs (variables CSS `--sc-…` et noms attendus par shadcn/ui en sont générés). Un test automatique refuse toute couleur écrite ailleurs.

### Correspondance avec shadcn/ui (lot 0)

shadcn/ui utilise ses propres noms ; ils pointent vers nos jetons :

| Nom shadcn (classe Tailwind) | Notre jeton | Usage |
|------------------------------|-------------|-------|
| `primary` (`bg-primary`) | `--accent` (or) | Bouton principal, élément actif |
| `primary-foreground` | `--on-accent` | Texte sur la couleur principale |
| `background` / `foreground` | `--bg` / `--ink` | Fond de page / texte principal |
| `card`, `popover` | `--card` | Cartes, menus, fenêtres |
| `muted` / `muted-foreground` | `--bg` / `--muted` | Fond discret / texte discret |
| `accent`, `secondary` | `--hover` | Fond de survol (attention : ce n'est pas l'or) |
| `border`, `input` | `--line` | Bordures |
| `ring` | `--accent` | Contour de focus |
| `destructive` | `--red` | Actions dangereuses |
| `sidebar` / `sidebar-foreground` | `--nav-1` / `--nav-text` | Menu latéral (dégradé `--nav-1` → `--nav-2`) |
| `sidebar-primary` | `--accent` | Écran actif du menu |
| `sidebar-accent` / `sidebar-border` | `--nav-hover` / `--nav-line` | Survol et séparateurs du menu |
| `chart-1` … `chart-5` | or, bleu, vert, violet, sarcelle | Graphiques |

### Jetons ajoutés au lot 0 (validés le 25/11/2026)

| Jeton | Clair | Sombre | Usage |
|-------|-------|--------|-------|
| `--on-accent` | `#16233a` | `#16233a` | Valeur de base (texte sur l'Or). Effectif : blanc sur Vert, Bleu, Turquoise, Violet, Corail ; ≥ 4,5 / 1 dans chaque couleur, en clair et en sombre |
| `--nav-text-active` | `#ffffff` | `#ffffff` | Texte du menu au survol |
| `--overlay` | noir bleuté 45 % | noir 60 % | Fond derrière les fenêtres |
| `--hover` | `#eef2f8` | `#1b2639` | Fond de survol (menus, lignes) |
| `--on-strong` | `#ffffff` | `#ffffff` | Texte sur une couleur franche (rouge, bleu…) |
| `--nav-hover` / `--nav-line` | blanc 8 % / blanc 10 % | blanc 8 % / blanc 8 % | Survol et séparateurs du menu latéral |

### Thème sombre (validé le 25/11/2026)

| Jeton | Valeur sombre |
|-------|---------------|
| `--nav-1` / `--nav-2` | `#08152a` / `#0d1d36` |
| `--accent` / `--accent-strong` | `#d9a441` / `#e6b65a` (base ; Vert effectif en sombre `#4ade80`, une teinte sombre par couleur) |
| `--ink` / `--ink-2` | `#e6edf7` / `#b8c4d6` |
| `--muted` / `--faint` | `#8a99b0` / `#5f6f87` |
| `--bg` / `--card` / `--line` | `#0b1220` / `#131c2e` / `#24324a` |
| `--blue` / `--blue-l` | `#60a5fa` / `#13233f` |
| `--green` / `--green-l` | `#34d399` / `#0f2e26` |
| `--amber` / `--amber-l` | `#fbbf24` / `#33270f` |
| `--red` / `--red-l` | `#f87171` / `#3a1717` |
| `--purple` / `--purple-l` | `#a78bfa` / `#241a3d` |
| `--teal` / `--teal-l` | `#2dd4bf` / `#0e2b2a` |
| `--orange` / `--orange-l` / `--orange-strong` | `#fb923c` / `#3a2010` / `#fb923c` |
| `--pink` / `--pink-l` / `--pink-strong` | `#f472b6` / `#3a1428` / `#f472b6` |

### Couleurs principales du sélecteur (validées le 25/11/2026)

Couleur principale, un seul réglage dans Personnalisation (fusion du 08/12/2026) : Vert (défaut) `#15803d` / sombre `#4ade80`, Or `#b5842b` / `#d9a441`, Bleu `#2563eb` / `#60a5fa`, Turquoise `#0f766e` / `#2dd4bf`, Violet `#7c3aed` / `#a78bfa`, Corail `#c2410c` / `#fb923c`. Rouge retiré.

## Couleurs des modules (icônes illustrées, validées le 26/11/2026)

Utilisées **uniquement** par les icônes illustrées des tuiles de modules (`ICONES_MODULES.md`). En code : `MODULE_PALETTE`, `ICON_PALETTES` et `ICON_INKS` dans `src/packages/ui/src/tokens.ts`.

| Jeton | Valeur | | Jeton | Valeur |
|-------|--------|-|-------|--------|
| `module-gold` | `#d9a13b` | | `module-violet` | `#7b5ac8` |
| `module-coral` | `#e2674a` | | `module-pink` | `#d1508a` |
| `module-teal` | `#1e9e8f` | | `module-plum` | `#a24e9a` |
| `module-blue` | `#3478c6` | | `module-sky` | `#2a9fd6` |
| `module-orange` | `#ee8a2a` | | `module-indigo` | `#4a5bd0` |
| `module-green` | `#2f9a5c` | | `module-navy` | `#33467a` |
| `module-sand` | `#f0d49a` | | `module-red` | `#d63c3c` |

**Palettes de marque** (Paramètres → Apparence, 01/12/2026) : `smart` (ces couleurs, par défaut), `eclat`, `ivoire` (trois palettes depuis le 02/12/2026). Chaque palette redonne une teinte à chaque couleur ci-dessus ; valeurs exactes dans `05_UI_UX/references/icones-modules-valides.json` (`palettes`) et `ICON_PALETTES` dans `tokens.ts`. La coche verte (`#1f9d55`) et les encres ne changent pas.

Encres des icônes :

| Jeton | Clair | Sombre | Usage |
|-------|-------|--------|-------|
| `icon-navy` | `#1e2a4a` | `#3b4e7e` | Rôles `s` / `n` du style A (bicolore) |
| `icon-navy-multi` | `#2b3a67` | `#3b4e7e` | Rôle `n` du style B (multicolore) |
| `icon-white` | `#ffffff` | `#ffffff` | Rôle `w` (trous, fenêtres) ; dessin du style E |
| `icon-hole-dark` | — | `#1f2b42` | Rôle `w` du style D en sombre |

Le style « trait » utilise l'or de l'interface (`--accent-strong`), il suit donc la couleur principale choisie.

| Module | Couleur (A, D, E) | Trio (B, C) |
|--------|-------------------|-------------|
| Tableau de bord | gold | gold, coral, teal |
| Ventes | coral | coral, gold, violet |
| Caisse | orange | orange, violet, teal |
| Stock | teal | teal, blue, gold |
| Achats | blue | blue, teal, gold |
| Finance | green | green, gold, coral |
| Applications | violet | violet, teal, gold |
| Paramètres | indigo | indigo, gold, teal |
| Composants (démo) | pink | coral, blue, gold |
| Employés *(à venir)* | plum | violet, gold, teal |
| Présence *(à venir)* | sky | blue, coral, gold |
| Paie *(à venir)* | indigo | gold, teal, violet |

## Forme et typographie

| Jeton | Valeur |
|-------|--------|
| Police | Inter, puis police système |
| Rayon des cartes | 12 px |
| Rayon des champs et boutons | 8 px |
| Ombre des cartes | `0 1px 2px rgba(16,35,64,.04), 0 1px 3px rgba(16,35,64,.06)` |
| Largeur du menu latéral | 240 px (réductible en icônes ; 222 px dans le prototype, élargi le 25/11/2026 pour le nom de l'entreprise) |
| Couleur principale (boutons, liens, écran actif du menu, tout ce qui est choisi) | Un seul réglage « Couleur principale » dans Personnalisation, turquoise par défaut (décision du 10/12/2026 ; vert du 08 au 10/12) : `--accent` et `--sc-selection` ; une teinte claire et une sombre par couleur, l'Or garde les couleurs d'origine |
| Montants | Francs entiers à l'affichage (`12 500 F`), séparateur d'espace, devise de l'entreprise |
