# MFC-12G – Performances & Statistiques

## 1. Identification

| Élément          | Description                                                                                               |
|------------------|-----------------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12G                                                                                                   |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                                     |
| Objectif         | Mesurer les performances de l'activité du propriétaire grâce à des indicateurs et statistiques détaillés. |
| Priorité         | Élevée                                                                                                    |
| Phase            | MVP                                                                                                       |

## 2. Objectif

Fournir des tableaux de bord analytiques permettant au propriétaire de suivre l'évolution de son activité, d'identifier les tendances et d'améliorer la rentabilité de son parc.

## 3. Fonctionnalités principales

### Indicateurs clés

- Revenus par période

- Taux d'occupation

- Nombre de réservations

- Taux d'acceptation

- Taux d'annulation

- Note moyenne

- Temps moyen de réponse

### Analyses par véhicule

- Revenus par véhicule

- Nombre de locations

- Taux d'utilisation

- Performance comparative

- Historique

### Graphiques

- Évolution mensuelle

- Comparaison annuelle

- Répartition des revenus

- Occupation par période

### Filtres

- Par véhicule

- Par période

- Par catégorie

- Par statut

### Exports

- CSV

- XLSX

- PDF

- Rapports périodiques

## 4. Workflow principal

- Le propriétaire ouvre le tableau de bord statistique.

- Il sélectionne la période et les filtres souhaités.

- Le système calcule les indicateurs.

- Les graphiques et KPI sont mis à jour.

- Le propriétaire peut exporter les résultats.

## 5. Règles métier

- Les statistiques sont calculées à partir des données validées.

- Les revenus excluent les transactions annulées.

- Les indicateurs sont recalculés automatiquement après chaque événement significatif.

- Les exports respectent les droits d'accès.

- Les historiques restent disponibles même après archivage d'un véhicule.

## 6. Permissions

| Action                          | Propriétaire | Administrateur |
|---------------------------------|--------------|----------------|
| Consulter les statistiques      | Oui          | Oui            |
| Filtrer les données             | Oui          | Oui            |
| Exporter les rapports           | Oui          | Oui            |
| Accéder aux comparatifs globaux | Limité       | Oui            |

## 7. Critères d'acceptation

- Les KPI sont actualisés automatiquement.

- Les graphiques reflètent les filtres sélectionnés.

- Les exports sont disponibles dans les formats prévus.

- Les données sont cohérentes avec les réservations et paiements.

- Les performances sont consultables par véhicule et par période.

## 8. MVP / Évolutions

### MVP

- KPI principaux

- Graphiques de base

- Filtres

- Exports

### Phase 2

- Comparaisons avancées

- Tableaux de bord personnalisés

- Objectifs de performance

### Phase 3

- Analyses prédictives IA

- Benchmark marché

- Recommandations automatiques d'optimisation
