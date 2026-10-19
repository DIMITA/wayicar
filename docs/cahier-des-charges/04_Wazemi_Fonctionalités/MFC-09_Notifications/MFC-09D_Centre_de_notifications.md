# MFC-09D – Centre de notifications

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                          |
|-------------|--------------------------------------|
| Référence   | MFC-09D                              |
| Domaine     | Notifications                        |
| Priorité    | Élevée                               |
| Acteurs     | Utilisateur, Support, Administrateur |
| Dépendances | MFC-09A, MFC-09B, MFC-09C            |

## 2. Objectif

Fournir un centre de notifications unifié permettant de consulter, rechercher, filtrer et gérer l'ensemble des notifications reçues, quel que soit leur canal d'origine.

## 3. Périmètre fonctionnel

- Boîte de réception intégrée.

- Notifications temps réel.

- Classement par catégorie et priorité.

- Recherche et filtres.

- Marquage lu/non lu.

- Archivage et suppression logique.

- Accès au contexte métier (réservation, paiement, litige…).

- Synchronisation multi-appareils.

## 4. Catégories

- Réservations

- Paiements

- Contrats

- États des lieux

- KYC

- Litiges

- Messagerie

- Marketing

- Sécurité

## 5. Workflow principal

1.  Réception d'une notification.

2.  Affichage dans le centre de notifications.

3.  Consultation par l'utilisateur.

4.  Marquage comme lue ou archivage.

5.  Redirection vers le module concerné.

6.  Synchronisation sur tous les appareils.

## 6. Règles métier

- Les notifications critiques restent visibles jusqu'à traitement ou acquittement.

- Les notifications sont classées par date et priorité.

- Le compteur de notifications non lues est mis à jour en temps réel.

- Les suppressions sont logiques afin de préserver la traçabilité.

- Les notifications expirées suivent la politique de rétention.

## 7. Statuts

| Statut    | Description                  |
|-----------|------------------------------|
| Non lue   | Nouvelle notification        |
| Lue       | Consultée                    |
| Archivée  | Masquée de la vue principale |
| Expirée   | Fin de validité              |
| Supprimée | Suppression logique          |

## 8. Cas d'erreur

- Notification introuvable.

- Synchronisation incomplète.

- Accès refusé.

- Compteur non mis à jour.

- Erreur de chargement.

## 9. Permissions

| Action                   | Utilisateur | Support | Administrateur |
|--------------------------|-------------|---------|----------------|
| Consulter                | Oui         | Oui     | Oui            |
| Marquer lu/non lu        | Oui         | Oui     | Oui            |
| Archiver                 | Oui         | Oui     | Oui            |
| Supprimer définitivement | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Actualisation en temps réel.

- Temps d'affichage inférieur à 2 secondes.

- Synchronisation multi-appareils.

- Journal d'audit des actions utilisateur.

## 11. Critères d'acceptation

- Les notifications apparaissent immédiatement après leur émission.

- Le compteur des non lues est exact.

- Les filtres et la recherche fonctionnent correctement.

- Les actions sont synchronisées entre les appareils.

## 12. KPI

- Nombre moyen de notifications non lues.

- Temps moyen de consultation.

- Taux de lecture.

- Temps de synchronisation.

- Nombre de notifications archivées.
