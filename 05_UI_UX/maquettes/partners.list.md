# partners.list — Tiers (clients, fournisseurs, déposants)

**Statut : proposée** (maquette cliquable présentée le 13/12/2026, en attente de validation)

| | |
|---|---|
| Application | `partners` (référentiel commun) |
| Écran | `list` + fiche `detail` |
| Lot | 2, étape 2 |
| Modèle de présentation | Écran Produits validé (onglets soulignés, carte d'outils, Tableau / Mosaïque, fiche à onglets validée par « Ajuster ») |
| Disposition de référence | `07_Fournisseurs/02_liste_detail-fournisseur.png` (disposition seulement ; données du client fondateur non reprises) |

## Zones de l'écran

- Onglets du haut : Tous, Clients, Fournisseurs, Déposants. Le caissier et le vendeur n'ont que « Clients » (décision du 13/12/2026).
- En-tête : titre, nombre de tiers, « Importer » (grisé jusqu'à l'étape 7), « + Nouveau tiers » (si droit `partners.create`).
- Cartes chiffrées cliquables : clients, fournisseurs, déposants, fournisseurs sans produit. Masquées pour le caissier.
- Carte d'outils : recherche (nom, code, téléphone, e-mail), Trier, case « Archivés » (si droit de modification), compteur, Tableau / Mosaïque.
- Tableau : Code, Tiers (initiales, nom, pastilles de rôle), Téléphone, E-mail, Ville, Produits rattachés, menu ⋮ (Aperçu, Archiver ou Réactiver).
- Mosaïque : tuile par tiers (initiales, nom, rôles, téléphone, ville, produits).
- Téléphone (390 px) : menu latéral masqué, colonnes Téléphone / E-mail / Produits masquées, cartes chiffrées sur 2 colonnes.

## Fiche d'un tiers

- Carte de gauche : initiales, nom, code · type, pastilles de rôle, téléphone, ville, produits rattachés, « Dépôt-vente » pour un déposant.
- Actions rapides : Nouvelle vente / Fidélité (client) ou Commander / Bon de livraison (fournisseur), grisées « Bientôt disponible » ; « Voir dans Produits » (catalogue filtré sur le fournisseur) ; Appeler.
- Onglets : Identité, Coordonnées, Rôles et conditions, Produits (fournisseur ou déposant), Historique (journal d'audit), Documents (grisé).
- Saisie directe dans les onglets ; « Ajuster » s'active dès une modification ; quitter sans valider demande confirmation (règle de l'écran Produits).
- Retour, Archiver (motif obligatoire, 3 caractères au moins) ; jamais de suppression.

## Champs

| Champ | Type | Obligatoire | Précisions |
|---|---|---|---|
| Type | Société / Personne | oui | `partners.kind` |
| Nom | texte | oui | 2 caractères au moins |
| Code | texte | auto | C001 client, F001 fournisseur ; modifiable, unique par entreprise |
| Rôles | Client, Fournisseur, Déposant, Prospect | au moins un | `is_customer`, `is_supplier`, `is_consignor`, `is_prospect` |
| Téléphone | texte | non | contrôle de doublon |
| E-mail | e-mail | non | |
| Ville, Pays | texte | non | Pays par défaut : pays de l'entreprise |
| N° de compte contribuable | texte | non | `tax_id` |
| Conditions de règlement, solde | — | — | grisés, lot finance |

## Règles

- Doublon : avertissement (non bloquant) si même nom ou même téléphone qu'un tiers existant.
- Droits lus côté serveur : `partners.view` (tous), `partners.customers.view` (clients seulement), `partners.create`, `partners.update`.
- Sites : caissier, magasinier, gérant de boutique limités à leurs sites pour le stock ; les tiers sont communs à l'entreprise.
- Toute création, modification, archivage écrit dans `audit_log`.

## Hors de cette étape

Chiffre d'affaires, marge, bons de livraison (lot achats) ; règlement et solde (lot finance) ; historique d'achats et fidélité (lot ventes) ; import CSV (étape 7).

## Maquette

Maquette cliquable : https://claude.ai/artifact/7j2uzUB4EsiRHysq1Xd7rg (données fictives).
