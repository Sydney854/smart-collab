# crm.module — Module Clients et CRM (maquette d'ensemble)

**Statut : validée le 15/12/2026** par la cheffe de projet (maquette version 2, sous-onglet Affaires retiré). Construite sur le modèle validé du module Fournisseurs (`suppliers.overview.md`). Elle regroupe et remplace, pour la présentation, les fiches `crm.overview`, `crm.customer-list`, `crm.customer-360`, `crm.segmentation` et `crm.follow-ups`. Ces fiches restent la référence pour les états (chargement, erreur, hors ligne) et les droits.

| | |
|---|---|
| Application | `crm` (lit la table commune `partners`, lignes `is_customer` ou `is_prospect`) |
| Lot | Conception faite en avance pendant le lot 2, à la demande de la cheffe de projet. Construction : la base clients relève de la table `partners` (lot 2) ; les indicateurs de vente arrivent avec le lot 3 ; le CRM (segments, relances, portefeuille) est construit au lot 5 |
| Exigences | EF-CRM-01, EF-CRM-02, EF-CRM-03 (relances et cibles ; pistes et affaires écartées, voir ci-dessous) |

## Sous-onglets

1. **Vue d'ensemble**
   - Sélecteur de période à gauche, filtre Site à droite.
   - 4 cartes : CA clients, Clients actifs, Panier moyen, Taux de réachat.
   - Évolution du portefeuille : barres empilées (clients fidélisés + nouveaux, 12 mois). Anneau du CA par segment.
   - « Comparer trois clients » : une liste déroulante au-dessus de chaque cadre, ★ pour le meilleur.
   - Ligne « À traiter » : Clients à réactiver, Nouveaux à confirmer, Portefeuille non utilisé, Anniversaires du mois. Chaque bouton filtre le tableau.
   - Tableau « Meilleurs clients » triable (15 premiers, lien vers le répertoire).
2. **Répertoire clients** (accueil du sous-onglet)
   - Filtre Segment à côté de « + Nouveau client ».
   - 5 cartes : Clients, Actifs, Nouveaux, VIP, Portefeuille client.
   - Recherche par nom, téléphone ou code. Affichage Liste ou Mosaïque.
   - Tableau : rang, client, segment, téléphone, boutique préférée, visites, CA cumulé, panier moyen, dernier achat (ambre après 60 jours), score.
   - Un clic ouvre la fiche.
3. **Fiche client**
   - Boutons « ‹ Répertoire », Archiver, Ajuster.
   - Carte de gauche : segment, niveau de fidélité, téléphone, boutique, ancienneté, points, score.
   - Actions rapides : Nouvelle vente (grisé), Appeler, Envoyer un message (grisé, Marketing), Créer une relance.
   - Onglets :
     - Identité : le segment est calculé, il ne se saisit pas.
     - Coordonnées.
     - Préférences : consentements SMS, WhatsApp et e-mail.
     - Historique.
     - Documents.
   - **Performance du client**, en 4 pastilles :
     - Insight : 6 cartes, saisonnalité de ses achats, habitudes.
     - Achats : tickets cliquables, avec le détail par produit, la remise et le total.
     - Portefeuille : avoirs, cartes cadeaux, crédit, points, mouvements tracés, règles.
     - Best seller : ses produits préférés.
4. **Segmentation**
   - Répartition des clients et du CA par segment.
   - Règles en vigueur, propres à chaque entreprise, versionnées.
   - Tableau des segments avec l'action recommandée. Un clic ouvre le répertoire filtré sur le segment.
5. **Relances et tâches**
   - 6 cibles (nombre de clients, CA, panier, « Voir les clients », « → Campagne » grisé).
   - Tâches : responsable, échéance, priorité, statut, Terminer.
   - Liste des clients de la cible choisie, avec leurs consentements.

## Écarté

- Sous-onglet **Affaires** (pistes, affaires, pipeline par étapes) : retiré le 15/12/2026 à la demande de la cheffe de projet. Les campagnes et le chiffre d'affaires attribué (EF-CRM-03) relèvent du module Marketing.

## Segments proposés (règles du moteur de configuration, valeurs réglables)

| Segment | Règle |
|---|---|
| VIP | 30 visites ou plus sur 12 mois |
| Fidèle | 12 visites ou plus |
| Régulier | 4 visites ou plus |
| Nouveau | Première visite il y a moins de 90 jours |
| À risque | Ancien régulier sans achat depuis 60 jours |
| Dormant | Sans achat depuis 180 jours |
| Prospect | Aucun achat |

## Maquette

https://claude.ai/artifact/Px6QHNjkiVXY43AfdHx7hW (données fictives).
