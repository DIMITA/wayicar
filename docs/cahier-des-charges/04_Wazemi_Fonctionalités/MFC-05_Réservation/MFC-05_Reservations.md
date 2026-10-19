# MFC-05 – Réservation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                                  |
|-------------|------------------------------------------------------------------------------|
| Référence   | MFC-05                                                                       |
| Domaine     | Réservations                                                                 |
| Priorité    | Critique                                                                     |
| Phase       | MVP puis enrichissements                                                     |
| Acteurs     | Locataire, Propriétaire, Administrateur                                      |
| Dépendances | MFC-02 KYC, MFC-03 Gestion des véhicules, MFC-04 Recherche, MFC-07 Paiements |

## 2. Objectif

Permettre aux utilisateurs de réserver un véhicule de manière simple, sécurisée et transparente, tout en garantissant la disponibilité du véhicule, la validation des conditions de location et la synchronisation avec les paiements et le calendrier.

## 3. Périmètre fonctionnel

- Création d'une demande de réservation.

- Validation automatique ou par le propriétaire.

- Calcul du prix final.

- Blocage des disponibilités.

- Modification et annulation.

- Gestion des statuts de réservation.

- Historique des réservations.

- Notifications en temps réel.

## 4. Sous-modules

| Référence | Description                          |
|-----------|--------------------------------------|
| MFC-05A   | Création d'une réservation           |
| MFC-05B   | Validation et acceptation            |
| MFC-05C   | Modification et prolongation         |
| MFC-05D   | Annulation et remboursement          |
| MFC-05E   | Check-in / Check-out                 |
| MFC-05F   | Contrat de location                  |
| MFC-05G   | Historique et suivi des réservations |
| MFC-05H   | Gestion des litiges (Phase 2)        |

## 5. Workflow principal

1.  Le locataire sélectionne un véhicule et les dates.

2.  Le système vérifie la disponibilité et le KYC.

3.  Le prix est calculé et présenté.

4.  Le locataire confirme la demande.

5.  Le propriétaire accepte (ou réservation instantanée).

6.  Le paiement est autorisé.

7.  La réservation est confirmée et le calendrier est mis à jour.

## 6. Données principales

- Identifiant de réservation.

- Locataire et propriétaire.

- Véhicule.

- Dates et heures de début/fin.

- Lieu de prise en charge et restitution.

- Prix détaillé, caution et frais.

- Statut de réservation.

- Références de paiement.

## 7. Règles métier

- Un véhicule indisponible ne peut pas être réservé.

- Le locataire doit satisfaire aux exigences KYC.

- Le prix est figé après confirmation de la réservation.

- Le calendrier est bloqué dès la confirmation.

- Les règles d'annulation dépendent de la politique applicable.

## 8. Statuts

| Statut     | Description                         |
|------------|-------------------------------------|
| Brouillon  | Réservation non finalisée           |
| En attente | Validation propriétaire ou paiement |
| Confirmée  | Réservation validée                 |
| En cours   | Location démarrée                   |
| Terminée   | Location clôturée                   |
| Annulée    | Réservation annulée                 |
| Expirée    | Demande expirée                     |

## 9. Permissions

| Action                  | Locataire | Propriétaire | Administrateur |
|-------------------------|-----------|--------------|----------------|
| Créer une réservation   | Oui       | Non          | Oui            |
| Accepter / Refuser      | Non       | Oui          | Oui            |
| Modifier (selon règles) | Oui       | Oui          | Oui            |
| Annuler                 | Oui       | Oui          | Oui            |
| Consulter l'historique  | Oui       | Oui          | Oui            |

## 10. Exigences non fonctionnelles

- Synchronisation en temps réel avec le calendrier.

- Traçabilité complète des actions.

- Architecture transactionnelle garantissant l'absence de doubles réservations.

- Disponibilité cible de 99,9 %.

## 11. Critères d'acceptation

- Une réservation valide bloque immédiatement le créneau concerné.

- Le montant affiché correspond au montant facturé.

- Chaque changement de statut est historisé et notifié.

- Les réservations annulées libèrent automatiquement les disponibilités selon les règles applicables.

## 12. KPI

- Nombre de réservations créées.

- Taux de conversion recherche → réservation.

- Taux d'annulation.

- Délai moyen d'acceptation.

- Taux de réservations terminées avec succès.
