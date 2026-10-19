# MFC-12C – Calendrier & Disponibilités

## 1. Identification

| Élément          | Description                                                                              |
|------------------|------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12C                                                                                  |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                    |
| Objectif         | Permettre au propriétaire de gérer les disponibilités et le calendrier de ses véhicules. |
| Priorité         | Critique                                                                                 |
| Phase            | MVP                                                                                      |

## 2. Objectif

Centraliser la gestion des disponibilités des véhicules, éviter les conflits de réservation et offrir une vue calendrier intuitive avec synchronisation et règles de blocage.

## 3. Fonctionnalités principales

### Calendrier

- Vue jour, semaine, mois

- Vue par véhicule ou flotte

- Navigation rapide

- Filtres

### Disponibilités

- Définir les périodes disponibles

- Blocage manuel

- Blocage récurrent

- Disponibilités par véhicule

### Synchronisation

- Import/export iCal

- Synchronisation avec calendriers externes (Phase 2)

- Détection des conflits

### Réservations

- Visualisation des réservations

- Départs et retours

- Prolongations

- Annulations

### Maintenance

- Blocage pour entretien

- Indisponibilité technique

- Rappels de maintenance

### Tarification

- Prix par période

- Tarifs saisonniers

- Promotions

- Durée minimale de location

## 4. Workflow principal

- Le propriétaire ouvre le calendrier.

- Sélectionne un véhicule ou l'ensemble de sa flotte.

- Ajoute, modifie ou supprime une période de disponibilité.

- Le système vérifie les conflits avec les réservations existantes.

- Les modifications sont enregistrées et appliquées.

- Le calendrier est mis à jour en temps réel.

## 5. Règles métier

- Une réservation confirmée bloque automatiquement la période correspondante.

- Les périodes de maintenance rendent le véhicule indisponible.

- Les conflits de calendrier sont interdits.

- Les modifications sont historisées.

- Les disponibilités peuvent être planifiées à l'avance.

## 6. Permissions

| Action                      | Propriétaire | Administrateur |
|-----------------------------|--------------|----------------|
| Consulter le calendrier     | Oui          | Oui            |
| Modifier les disponibilités | Oui          | Oui            |
| Bloquer une période         | Oui          | Oui            |
| Synchroniser un calendrier  | Oui          | Oui            |
| Consulter l'historique      | Oui          | Oui            |

## 7. Critères d'acceptation

- Le calendrier affiche les disponibilités en temps réel.

- Les conflits de réservation sont détectés automatiquement.

- Le propriétaire peut gérer plusieurs véhicules.

- Les périodes bloquées sont clairement identifiées.

- Les modifications sont enregistrées dans le journal d'audit.

## 8. MVP / Évolutions

### MVP

- Calendrier interactif

- Blocage manuel

- Gestion des réservations

- Tarification simple

### Phase 2

- Synchronisation iCal

- Tarification avancée

- Vue flotte

### Phase 3

- Optimisation IA des disponibilités

- Prévisions de demande

- Synchronisation multi-plateformes
