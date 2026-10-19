# MFC-12D – Réservations

## 1. Identification

| Élément          | Description                                                                     |
|------------------|---------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12D                                                                         |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                           |
| Objectif         | Permettre au propriétaire de gérer l'ensemble du cycle de vie des réservations. |
| Priorité         | Critique                                                                        |
| Phase            | MVP                                                                             |

## 2. Objectif

Ce sous-module permet au propriétaire de consulter, accepter, refuser, suivre et administrer les réservations de ses véhicules, depuis la demande initiale jusqu'à la clôture de la location.

## 3. Fonctionnalités principales

### Gestion des réservations

- Réservations en attente

- Réservations confirmées

- Locations en cours

- Locations terminées

- Réservations annulées

### Consultation détaillée

- Informations du locataire

- Véhicule concerné

- Dates et horaires

- Montants

- Statut

- Historique

### Actions disponibles

- Accepter une demande

- Refuser une demande

- Annuler selon les règles

- Prolonger une réservation

- Contacter le locataire

### Filtres et recherche

- Par statut

- Par véhicule

- Par période

- Par locataire

- Recherche rapide

### Suivi opérationnel

- Départs du jour

- Retours du jour

- Retards

- Prolongations

- Réservations à préparer

## 4. Workflow principal

- Le propriétaire reçoit une nouvelle demande de réservation.

- Le système vérifie automatiquement les disponibilités et les prérequis.

- Le propriétaire consulte les détails de la demande.

- Il accepte ou refuse la réservation.

- En cas d'acceptation, le calendrier est mis à jour et les notifications sont envoyées.

- Le propriétaire suit la réservation jusqu'à la restitution du véhicule.

- Le dossier est archivé avec son historique complet.

## 5. Règles métier

- Une réservation confirmée bloque automatiquement les dates concernées.

- Une réservation ne peut être acceptée que si le véhicule est disponible.

- Les délais de réponse peuvent être limités par la plateforme.

- Les annulations suivent la politique d'annulation applicable.

- Chaque changement de statut est historisé dans le journal d'audit.

## 6. Permissions

| Action                     | Propriétaire | Administrateur |
|----------------------------|--------------|----------------|
| Consulter les réservations | Oui          | Oui            |
| Accepter / Refuser         | Oui          | Oui            |
| Annuler                    | Selon règles | Oui            |
| Consulter l'historique     | Oui          | Oui            |
| Exporter les réservations  | Oui          | Oui            |

## 7. Critères d'acceptation

- Le propriétaire visualise toutes ses réservations.

- Les filtres permettent une recherche rapide.

- Les changements de statut sont instantanément visibles.

- Les notifications sont envoyées lors des événements importants.

- Chaque réservation possède un historique complet.

## 8. MVP / Évolutions

### MVP

- Gestion des réservations

- Validation

- Annulation

- Historique

- Filtres

### Phase 2

- Validation automatique

- Règles avancées

- Vue calendrier enrichie

- Exports avancés

### Phase 3

- Optimisation IA

- Prévision de la demande

- Recommandations automatiques de disponibilité
