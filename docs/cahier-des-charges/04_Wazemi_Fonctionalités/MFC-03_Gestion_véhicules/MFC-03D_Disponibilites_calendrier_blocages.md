# MFC-03D – Disponibilités, calendrier et blocages

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-03D                                 |
| Domaine     | Gestion des disponibilités              |
| Priorité    | Critique                                |
| Acteurs     | Propriétaire, Locataire, Administrateur |
| Dépendances | MFC-03A, MFC-04 Réservations            |

## 2. Objectif

Permettre aux propriétaires de gérer les disponibilités de leurs véhicules, de bloquer certaines périodes et de synchroniser automatiquement le calendrier avec les réservations afin d'éviter tout conflit.

## 3. Périmètre fonctionnel

- Calendrier de disponibilité par véhicule.

- Blocages manuels et automatiques.

- Synchronisation avec les réservations.

- Gestion des horaires de prise en charge et restitution.

- Indisponibilités pour maintenance.

- Récurrence des indisponibilités (Phase 2).

- Import/export iCal (Phase 2).

## 4. Types de disponibilité

- Disponible.

- Réservé.

- Bloqué par le propriétaire.

- Maintenance.

- Indisponible pour documents expirés.

- Indisponible suite à une suspension administrative.

## 5. Workflow principal

1.  Le propriétaire ouvre le calendrier.

2.  Il sélectionne une période.

3.  Il choisit Disponible, Bloqué ou Maintenance.

4.  Le système vérifie l'absence de conflit.

5.  Les modifications sont enregistrées.

6.  Les réservations mettent automatiquement le calendrier à jour.

7.  Les utilisateurs voient les créneaux réellement disponibles.

## 6. Règles métier

- Une réservation confirmée bloque automatiquement la période concernée.

- Les périodes réservées ne peuvent pas être modifiées sans annulation ou intervention autorisée.

- Les blocages manuels priment sur les nouvelles demandes de réservation.

- Un véhicule suspendu ou avec des documents expirés devient indisponible.

- Les fuseaux horaires sont gérés de manière cohérente sur tous les appareils.

## 7. Statuts

| Statut      | Description                                 |
|-------------|---------------------------------------------|
| Disponible  | Réservable                                  |
| Réservé     | Occupé par une réservation                  |
| Bloqué      | Indisponibilité définie par le propriétaire |
| Maintenance | Indisponible pour intervention              |
| Suspendu    | Non réservable pour raison administrative   |

## 8. Cas d'erreur

- Conflit avec une réservation existante.

- Période invalide.

- Date de fin antérieure à la date de début.

- Modification interdite sur une réservation active.

## 9. Permissions

| Action                      | Propriétaire | Support    | Administrateur |
|-----------------------------|--------------|------------|----------------|
| Modifier les disponibilités | Oui          | Assistance | Oui            |
| Créer un blocage            | Oui          | Assistance | Oui            |
| Lever un blocage            | Oui          | Assistance | Oui            |
| Suspendre un calendrier     | Non          | Non        | Oui            |
| Consulter le calendrier     | Oui          | Oui        | Oui            |

## 10. Notifications

- Blocage créé ou supprimé.

- Réservation confirmée.

- Conflit de calendrier détecté.

- Fin prochaine d'une période de maintenance.

## 11. Exigences non fonctionnelles

- Mise à jour en temps réel des disponibilités.

- Prévention des doubles réservations.

- Historique des modifications.

- Synchronisation multi-appareils.

## 12. Critères d'acceptation

- Une réservation confirmée bloque automatiquement le véhicule.

- Un propriétaire ne peut pas créer un blocage en conflit avec une réservation active.

- Les modifications du calendrier sont visibles immédiatement.

- Les statuts sont synchronisés avec les réservations.

## 13. KPI

- Taux de conflits évités.

- Nombre de blocages manuels.

- Taux de synchronisation réussie.

- Temps moyen de mise à jour du calendrier.

- Nombre de périodes de maintenance.
