# MFC-03I – Archivage, suppression et historique des véhicules

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                            |
|-------------|----------------------------------------|
| Référence   | MFC-03I                                |
| Domaine     | Gestion des véhicules - Cycle de vie   |
| Priorité    | Élevée                                 |
| Acteurs     | Propriétaire, Support, Administrateur  |
| Dépendances | MFC-03A à MFC-03H, MFC-04 Réservations |

## 2. Objectif

Définir les règles de fin de vie d'une fiche véhicule, l'archivage, la suppression, la restauration et la conservation de l'historique afin d'assurer la traçabilité et la conformité réglementaire.

## 3. Périmètre fonctionnel

- Archivage manuel ou automatique d'un véhicule.

- Suppression logique (soft delete).

- Suppression définitive selon la politique de rétention.

- Restauration d'un véhicule archivé.

- Consultation de l'historique des modifications.

- Conservation des données liées aux réservations.

## 4. Cas d'utilisation

- Vente du véhicule.

- Fin d'activité du propriétaire.

- Remplacement du véhicule.

- Suppression d'une annonce jamais publiée.

- Archivage après une longue période d'inactivité.

## 5. Workflow principal

1.  Le propriétaire demande l'archivage ou la suppression.

2.  Le système vérifie les réservations en cours et les obligations de conservation.

3.  Le véhicule est archivé ou placé en attente.

4.  Les données sont conservées selon la politique applicable.

5.  Une suppression définitive est exécutée uniquement lorsque les conditions sont remplies.

## 6. Règles métier

- Un véhicule avec une réservation active ne peut pas être supprimé définitivement.

- L'archivage retire immédiatement le véhicule des résultats de recherche.

- L'historique des modifications reste conservé pendant la durée de rétention définie.

- Les données nécessaires aux obligations légales ne sont pas supprimées avant expiration des délais applicables.

- La restauration conserve l'identifiant du véhicule lorsque cela est autorisé.

## 7. Statuts

| Statut                    | Description                              |
|---------------------------|------------------------------------------|
| Actif                     | Véhicule publié ou disponible            |
| Archivé                   | Retiré du catalogue mais conservé        |
| En attente de suppression | Suppression programmée                   |
| Supprimé logiquement      | Invisible mais récupérable               |
| Supprimé définitivement   | Suppression irréversible après rétention |

## 8. Cas d'erreur

- Tentative de suppression avec réservation active.

- Suppression sans droits suffisants.

- Restauration impossible après suppression définitive.

- Archivage refusé pour décision administrative en cours.

## 9. Permissions

| Action                   | Propriétaire       | Support    | Administrateur |
|--------------------------|--------------------|------------|----------------|
| Archiver                 | Oui                | Assistance | Oui            |
| Restaurer                | Oui                | Assistance | Oui            |
| Supprimer définitivement | Non                | Non        | Oui            |
| Consulter l'historique   | Oui (son véhicule) | Oui        | Oui            |

## 10. Notifications

- Véhicule archivé.

- Demande de suppression enregistrée.

- Suppression effectuée.

- Véhicule restauré.

## 11. Exigences non fonctionnelles

- Historique inviolable des modifications.

- Journal d'audit des suppressions et restaurations.

- Conservation conforme à la politique de rétention.

- Temps de restauration inférieur à 30 secondes.

## 12. Critères d'acceptation

- Un véhicule archivé n'apparaît plus dans les résultats de recherche.

- Un véhicule avec réservation active ne peut pas être supprimé définitivement.

- L'historique reste consultable selon les droits d'accès.

- Chaque opération d'archivage ou de suppression est journalisée.

## 13. KPI

- Nombre de véhicules archivés.

- Nombre de suppressions définitives.

- Nombre de restaurations.

- Durée moyenne avant archivage.

- Taux de véhicules inactifs.
