# MFC-12L – Notifications

## 1. Identification

| Élément          | Description                                                           |
|------------------|-----------------------------------------------------------------------|
| Code fonctionnel | MFC-12L                                                               |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                 |
| Objectif         | Centraliser les notifications relatives à l'activité du propriétaire. |
| Priorité         | Élevée                                                                |
| Phase            | MVP                                                                   |

## 2. Objectif

Ce sous-module permet au propriétaire de recevoir, consulter et gérer toutes les notifications liées à ses véhicules, réservations, paiements, documents, litiges et messages depuis un centre unifié.

## 3. Fonctionnalités principales

### Centre de notifications

- Liste chronologique

- Marquer comme lue ou non lue

- Suppression des notifications non critiques

- Archivage

- Recherche et filtres

### Catégories

- Réservations

- Paiements

- Cautions

- Documents

- Maintenance

- Messagerie

- Avis

- Litiges

- Administration

### Canaux

- Notifications in-app

- Push

- E-mail

- SMS (événements critiques)

### Préférences

- Activation/désactivation par catégorie

- Choix des canaux

- Fréquence des notifications

- Heures de silence

### Historique & reporting

- Historique complet

- Statut de lecture

- Exports CSV/XLSX/PDF

## 4. Workflow principal

- Un événement métier survient (réservation, paiement, message, etc.).

- Le système génère une notification selon les règles configurées.

- La notification est envoyée via les canaux autorisés.

- Le propriétaire consulte ou traite la notification.

- Le statut est mis à jour et historisé.

## 5. Règles métier

- Les notifications critiques ne peuvent pas être désactivées.

- Chaque notification est horodatée.

- Les préférences utilisateur sont appliquées avant tout envoi.

- Les notifications liées à un litige sont conservées jusqu'à la clôture du dossier.

- Les notifications importantes restent visibles jusqu'à traitement ou archivage.

## 6. Permissions

| Action                                  | Propriétaire | Administrateur |
|-----------------------------------------|--------------|----------------|
| Consulter les notifications             | Oui          | Oui            |
| Modifier les préférences                | Oui          | Oui            |
| Archiver une notification               | Oui          | Oui            |
| Envoyer une notification administrative | Non          | Oui            |
| Exporter l'historique                   | Oui          | Oui            |

## 7. Critères d'acceptation

- Les notifications sont générées en temps réel.

- Les préférences utilisateur sont respectées.

- Les notifications critiques sont correctement mises en évidence.

- Le statut de lecture est mémorisé.

- L'historique est exportable.

## 8. MVP / Évolutions

### MVP

- Centre de notifications

- Notifications in-app

- Préférences de base

- Historique

### Phase 2

- Notifications push

- Rappels intelligents

- Regroupement automatique

### Phase 3

- Priorisation par IA

- Résumé quotidien intelligent

- Notifications contextuelles prédictives
