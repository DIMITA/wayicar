# MFC-14 – Reporting & Analytics

## 1. Identification

| Élément          | Description                                                                                          |
|------------------|------------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-14                                                                                               |
| Nom              | Reporting & Analytics                                                                                |
| Objectif         | Fournir des outils d'analyse, de reporting et d'aide à la décision pour l'ensemble de la plateforme. |
| Priorité         | Élevée                                                                                               |
| Phase            | MVP (indicateurs essentiels), enrichissements Phase 2 et 3                                           |

## 2. Objectif

Le module Reporting & Analytics centralise les données opérationnelles, financières et commerciales afin de produire des tableaux de bord, indicateurs, rapports et analyses destinés aux administrateurs, dirigeants et équipes métiers.

## 3. Fonctionnalités principales

### Tableaux de bord

- Vue exécutive

- KPI en temps réel

- Tableaux de bord personnalisables

- Filtres multicritères

### Rapports opérationnels

- Réservations

- Véhicules

- Utilisateurs

- Paiements

- Litiges

- KYC

- Notifications

### Rapports financiers

- Chiffre d'affaires

- Commissions

- Reversements

- Remboursements

- Cautions

- Taxes

### Analytics

- Taux d'occupation

- Taux de conversion

- Taux d'annulation

- Croissance

- Rétention

- Performance des villes et catégories

### Exports

- CSV

- XLSX

- PDF

- JSON

- Rapports planifiés

### Visualisations

- Graphiques

- Heatmaps

- Cartes

- Comparatifs

- Tendances

## 4. Workflow principal

- Le responsable ouvre le module Reporting & Analytics.

- Il sélectionne un tableau de bord ou un rapport.

- Il applique les filtres souhaités.

- Le système calcule les indicateurs et génère les visualisations.

- L'utilisateur consulte, partage ou exporte les résultats.

- Les exports sont journalisés.

## 5. Règles métier

- Les indicateurs sont calculés uniquement à partir de données validées.

- Les droits d'accès limitent les données visibles.

- Les rapports peuvent être générés à la demande ou planifiés.

- Les exports de données sensibles sont tracés.

- Les KPI sont recalculés automatiquement après les événements métier majeurs.

## 6. Permissions

| Action                         | Administrateur | Direction | Analyste |
|--------------------------------|----------------|-----------|----------|
| Consulter les tableaux de bord | Oui            | Oui       | Oui      |
| Créer un rapport               | Oui            | Oui       | Oui      |
| Exporter les données           | Oui            | Oui       | Oui      |
| Planifier un rapport           | Oui            | Oui       | Oui      |
| Configurer les KPI             | Oui            | Lecture   | Non      |

## 7. Critères d'acceptation

- Les KPI sont mis à jour automatiquement.

- Les rapports sont exportables en CSV, XLSX et PDF.

- Les filtres multicritères fonctionnent sur tous les rapports.

- Les tableaux de bord sont responsives.

- Chaque export est enregistré dans le journal d'audit.

## 8. MVP / Évolutions

### MVP

- KPI principaux

- Rapports opérationnels

- Rapports financiers

- Exports CSV/XLSX/PDF

### Phase 2

- Rapports planifiés

- Dashboards personnalisés

- Comparaisons avancées

- Alertes sur KPI

### Phase 3

- Analyses prédictives IA

- Détection d'anomalies

- Benchmark intelligent

- Connecteurs BI (Power BI, Tableau, Looker)
