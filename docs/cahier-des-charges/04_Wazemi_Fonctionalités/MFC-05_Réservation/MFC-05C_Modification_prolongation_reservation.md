# MFC-05C – Modification et prolongation de la réservation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-05C                                 |
| Domaine     | Réservations                            |
| Priorité    | Élevée                                  |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-05A, MFC-05B, MFC-03D, MFC-07       |

## 2. Objectif

Permettre la modification ou la prolongation d'une réservation tout en garantissant la disponibilité du véhicule, le recalcul tarifaire et la cohérence des paiements.

## 3. Périmètre fonctionnel

- Modification des dates et heures.

- Prolongation de la durée de location.

- Modification des lieux de prise en charge ou restitution (si autorisé).

- Ajout ou suppression d'options.

- Recalcul automatique du prix.

- Validation automatique ou par le propriétaire.

## 4. Modifications autorisées

- Avant le début de la location : dates, heures, options, lieux.

- Pendant la location : prolongation, options autorisées, restitution (selon règles).

- Après la restitution : aucune modification, uniquement des régularisations.

## 5. Workflow principal

1.  Le locataire demande une modification ou une prolongation.

2.  Le système contrôle la disponibilité et les règles applicables.

3.  Le nouveau montant est calculé.

4.  Le propriétaire valide si nécessaire.

5.  Le paiement complémentaire ou remboursement est traité.

6.  La réservation est mise à jour et le calendrier synchronisé.

## 6. Règles métier

- La prolongation n'est possible que si le véhicule est disponible.

- Les modifications peuvent être soumises à des délais minimum avant le départ.

- Le recalcul du prix tient compte des promotions et règles tarifaires en vigueur.

- Les paiements complémentaires sont requis avant confirmation de certaines modifications.

- Chaque modification est historisée.

## 7. Statuts

| Statut                 | Description                           |
|------------------------|---------------------------------------|
| Modification demandée  | En attente de traitement              |
| En validation          | Contrôles ou décision du propriétaire |
| Modification acceptée  | Réservation mise à jour               |
| Modification refusée   | Aucun changement appliqué             |
| Prolongation confirmée | Durée de location mise à jour         |

## 8. Cas d'erreur

- Véhicule indisponible sur la période demandée.

- Paiement complémentaire refusé.

- Modification interdite par la politique d'annulation.

- Conflit avec une autre réservation.

- Demande hors délai.

## 9. Permissions

| Action                    | Locataire | Propriétaire | Administrateur |
|---------------------------|-----------|--------------|----------------|
| Demander une modification | Oui       | Non          | Oui            |
| Accepter/Refuser          | Non       | Oui          | Oui            |
| Prolonger une réservation | Oui       | Oui          | Oui            |
| Forcer une mise à jour    | Non       | Non          | Oui            |

## 10. Notifications

- Demande de modification créée.

- Modification acceptée ou refusée.

- Paiement complémentaire requis.

- Prolongation confirmée.

## 11. Exigences non fonctionnelles

- Recalcul tarifaire en temps réel.

- Synchronisation immédiate du calendrier.

- Traçabilité complète des changements.

- Prévention des conflits de réservation.

## 12. Critères d'acceptation

- La disponibilité est vérifiée avant toute modification.

- Le nouveau prix est correctement calculé.

- Les paiements sont ajustés automatiquement.

- Les modifications sont historisées et notifiées.

## 13. KPI

- Nombre de demandes de modification.

- Taux de prolongation.

- Délai moyen de traitement.

- Taux d'acceptation des modifications.

- Montant moyen des ajustements tarifaires.
