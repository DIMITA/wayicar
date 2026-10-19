# MFC-03H – Maintenance, indisponibilités et incidents

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-03H                                          |
| Domaine     | Gestion des véhicules - Maintenance              |
| Priorité    | Critique                                         |
| Acteurs     | Propriétaire, Locataire, Support, Administrateur |
| Dépendances | MFC-03D, MFC-03G, MFC-04 Réservations            |

## 2. Objectif

Permettre la déclaration, le suivi et la résolution des opérations de maintenance, des périodes d'indisponibilité et des incidents affectant un véhicule, tout en protégeant les réservations et la sécurité des utilisateurs.

## 3. Périmètre fonctionnel

- Planification des maintenances préventives.

- Déclaration des pannes et incidents.

- Blocage automatique des disponibilités.

- Gestion des immobilisations.

- Suivi des réparations.

- Impact sur les réservations existantes.

- Historique des interventions.

## 4. Types d'événements

- Maintenance préventive.

- Maintenance corrective.

- Panne mécanique.

- Accident ou sinistre.

- Immobilisation administrative.

- Nettoyage exceptionnel.

- Rappel constructeur.

## 5. Workflow principal

1.  Création d'un événement de maintenance ou d'incident.

2.  Définition de la période d'indisponibilité.

3.  Blocage automatique du calendrier.

4.  Analyse de l'impact sur les réservations.

5.  Notification des utilisateurs concernés.

6.  Clôture de l'intervention et remise en disponibilité.

## 6. Règles métier

- Un véhicule indisponible ne peut pas être réservé.

- Les réservations impactées doivent être identifiées automatiquement.

- Le propriétaire peut prolonger une immobilisation.

- Chaque incident est historisé.

- Les événements critiques peuvent nécessiter une validation administrative avant remise en ligne.

## 7. Statuts

| Statut     | Description                           |
|------------|---------------------------------------|
| Planifiée  | Intervention programmée               |
| En cours   | Maintenance ou incident en traitement |
| Immobilisé | Véhicule indisponible                 |
| Résolu     | Intervention terminée                 |
| Clos       | Dossier archivé                       |

## 8. Cas d'erreur

- Chevauchement avec une réservation.

- Date de fin incohérente.

- Clôture sans résolution.

- Modification non autorisée d'un incident clôturé.

## 9. Permissions

| Action                    | Propriétaire | Support    | Administrateur |
|---------------------------|--------------|------------|----------------|
| Créer un incident         | Oui          | Oui        | Oui            |
| Planifier une maintenance | Oui          | Assistance | Oui            |
| Clôturer une intervention | Oui          | Assistance | Oui            |
| Forcer une immobilisation | Non          | Non        | Oui            |

## 10. Notifications

- Maintenance planifiée.

- Incident déclaré.

- Réservation impactée.

- Maintenance terminée.

- Véhicule de nouveau disponible.

## 11. Exigences non fonctionnelles

- Synchronisation immédiate avec le calendrier.

- Historique complet des interventions.

- Traçabilité des décisions.

- Disponibilité en temps réel des statuts.

## 12. Critères d'acceptation

- Une maintenance bloque automatiquement les créneaux concernés.

- Les locataires impactés sont notifiés.

- Le véhicule redevient réservable après clôture.

- Chaque intervention est historisée.

## 13. KPI

- Nombre de maintenances préventives.

- Nombre d'incidents déclarés.

- Temps moyen d'immobilisation.

- Réservations impactées.

- Taux de disponibilité des véhicules.
