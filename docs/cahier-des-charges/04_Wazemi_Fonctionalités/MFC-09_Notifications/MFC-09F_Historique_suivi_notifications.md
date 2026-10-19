# MFC-09F – Historique et suivi des notifications

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                          |
|-------------|--------------------------------------|
| Référence   | MFC-09F                              |
| Domaine     | Notifications                        |
| Priorité    | Élevée                               |
| Acteurs     | Utilisateur, Support, Administrateur |
| Dépendances | MFC-09A à MFC-09E                    |

## 2. Objectif

Assurer la traçabilité complète des notifications émises par la plateforme, leur historique, leur statut de distribution et les actions réalisées par les utilisateurs ou les administrateurs.

## 3. Périmètre fonctionnel

- Historique de toutes les notifications.

- Suivi des statuts d'envoi et de lecture.

- Recherche multicritère.

- Filtres par canal, utilisateur, période et statut.

- Journal des actions (lecture, archivage, suppression logique).

- Export des historiques.

- Tableaux de bord de délivrabilité.

## 4. Données historisées

- Identifiant de notification.

- Événement d'origine.

- Destinataire.

- Canal utilisé.

- Date et heure d'envoi.

- Statut (envoyé, distribué, lu, échec...).

- Date de lecture.

- Relances effectuées.

- Erreurs et codes retour fournisseur.

## 5. Workflow principal

1.  Création d'une notification.

2.  Envoi via le canal sélectionné.

3.  Enregistrement du statut.

4.  Réception des accusés du fournisseur.

5.  Consultation de l'historique.

6.  Archivage selon la politique de rétention.

## 6. Règles métier

- Chaque notification possède un identifiant unique.

- Les changements de statut sont historisés.

- Les historiques sont conservés selon la politique de rétention.

- Les suppressions sont logiques et journalisées.

- Les exports respectent les droits d'accès.

## 7. Statuts

| Statut     | Description              |
|------------|--------------------------|
| En attente | File d'envoi             |
| Envoyé     | Transmis au fournisseur  |
| Distribué  | Reçu par le destinataire |
| Lu         | Ouvert/consulté          |
| Échec      | Non distribué            |
| Archivé    | Conservé                 |

## 8. Cas d'erreur

- Historique introuvable.

- Erreur de synchronisation.

- Code retour fournisseur inconnu.

- Échec d'export.

- Accès non autorisé.

## 9. Permissions

| Action                    | Utilisateur | Support | Administrateur |
|---------------------------|-------------|---------|----------------|
| Consulter son historique  | Oui         | Oui     | Oui            |
| Exporter                  | Non         | Oui     | Oui            |
| Relancer une notification | Non         | Oui     | Oui            |
| Purger selon la politique | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Traçabilité complète.

- Recherche performante.

- Synchronisation avec les fournisseurs.

- Archivage sécurisé.

- Conservation conforme aux exigences réglementaires.

## 11. Critères d'acceptation

- Tous les changements de statut sont historisés.

- Les recherches retournent des résultats cohérents.

- Les exports respectent les droits d'accès.

- Les données sont conservées pendant la durée prévue.

## 12. KPI

- Taux de délivrabilité par canal.

- Taux de lecture.

- Délai moyen de distribution.

- Taux d'échec.

- Nombre de relances.

- Volume d'historique archivé.
