# MFC-05G – Historique et suivi des réservations

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-05G                                 |
| Domaine     | Réservations                            |
| Priorité    | Élevée                                  |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-05A à MFC-05F, MFC-06, MFC-07       |

## 2. Objectif

Permettre aux utilisateurs de consulter l'historique complet des réservations, de suivre leur progression et d'accéder à toutes les informations, documents et événements associés.

## 3. Périmètre fonctionnel

- Liste des réservations passées, en cours et futures.

- Suivi détaillé du cycle de vie.

- Frise chronologique des événements.

- Recherche et filtres.

- Accès aux contrats, paiements, messages et états des lieux.

- Export de l'historique.

- Tableaux de bord administratifs.

## 4. Données affichées

- Numéro de réservation.

- Véhicule concerné.

- Locataire et propriétaire.

- Dates et durée.

- Montants payés et remboursés.

- Statut actuel.

- Documents associés.

- Journal des événements.

## 5. Workflow principal

1.  Accès au menu Mes réservations.

2.  Affichage des réservations selon leur statut.

3.  Sélection d'une réservation.

4.  Consultation de la chronologie complète.

5.  Téléchargement des documents ou ouverture des actions disponibles.

## 6. Règles métier

- L'historique est conservé selon la politique de rétention.

- Chaque changement de statut est journalisé.

- Les documents restent accessibles selon les droits de l'utilisateur.

- Les données archivées restent consultables tant que la réglementation le permet.

## 7. Statuts suivis

| Statut     | Description         |
|------------|---------------------|
| En attente | Demande en cours    |
| Confirmée  | Réservation validée |
| En cours   | Location active     |
| Terminée   | Location clôturée   |
| Annulée    | Réservation annulée |
| Litige     | Dossier ouvert      |

## 8. Cas d'erreur

- Réservation introuvable.

- Document indisponible.

- Accès non autorisé.

- Historique incomplet suite à une erreur technique.

## 9. Permissions

| Action                         | Locataire | Propriétaire | Administrateur |
|--------------------------------|-----------|--------------|----------------|
| Consulter son historique       | Oui       | Oui          | Oui            |
| Télécharger les documents      | Oui       | Oui          | Oui            |
| Exporter l'historique          | Oui       | Oui          | Oui            |
| Consulter tous les historiques | Non       | Non          | Oui            |

## 10. Notifications

- Nouvelle mise à jour de réservation.

- Document ajouté.

- Changement de statut.

- Clôture de réservation.

## 11. Exigences non fonctionnelles

- Chargement rapide de l'historique.

- Recherche multicritère.

- Journal d'audit inviolable.

- Synchronisation temps réel des statuts.

## 12. Critères d'acceptation

- L'utilisateur accède uniquement à ses réservations.

- Chaque événement est horodaté.

- Les documents associés sont accessibles selon les droits.

- L'historique peut être exporté.

## 13. KPI

- Nombre de réservations par utilisateur.

- Temps moyen de consultation.

- Taux d'utilisation des exports.

- Nombre de recherches effectuées.

- Taux de consultation après notification.
