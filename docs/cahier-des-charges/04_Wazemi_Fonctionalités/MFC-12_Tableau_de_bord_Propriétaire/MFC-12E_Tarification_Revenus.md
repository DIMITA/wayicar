# MFC-12E – Tarification & Revenus

## 1. Identification

| Élément          | Description                                                                           |
|------------------|---------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12E                                                                               |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                 |
| Objectif         | Permettre au propriétaire de définir sa stratégie tarifaire et de suivre ses revenus. |
| Priorité         | Critique                                                                              |
| Phase            | MVP                                                                                   |

## 2. Objectif

Ce sous-module permet de configurer les tarifs de location, les promotions et les règles tarifaires, tout en donnant une visibilité complète sur les revenus générés par les véhicules.

## 3. Fonctionnalités principales

### Tarification

- Prix journalier

- Prix horaire (si activé)

- Tarifs saisonniers

- Tarifs week-end

- Tarifs longue durée

- Tarification par véhicule

### Promotions

- Réductions

- Codes promotionnels

- Offres limitées

- Remises automatiques

### Revenus

- Revenus par véhicule

- Revenus journaliers, mensuels et annuels

- Commissions

- Revenus nets

- Historique des gains

### Prévisions

- Estimation des revenus

- Simulation tarifaire

- Analyse de rentabilité

### Rapports

- Export CSV, XLSX et PDF

- Historique des paiements

- Synthèse fiscale

## 4. Workflow principal

- Le propriétaire définit ou modifie une règle tarifaire.

- Le système vérifie la cohérence des paramètres.

- Les nouveaux tarifs sont publiés selon la date d'effet.

- Les réservations utilisent automatiquement les tarifs applicables.

- Les revenus sont mis à jour après chaque transaction.

## 5. Règles métier

- Un tarif doit toujours être défini avant la publication d'un véhicule.

- Les promotions ne peuvent pas créer un prix négatif.

- Les commissions sont calculées automatiquement.

- Chaque modification tarifaire est historisée.

- Les revenus affichés sont basés sur les transactions validées.

## 6. Permissions

| Action                | Propriétaire | Administrateur |
|-----------------------|--------------|----------------|
| Modifier les tarifs   | Oui          | Oui            |
| Créer une promotion   | Oui          | Oui            |
| Consulter les revenus | Oui          | Oui            |
| Exporter les rapports | Oui          | Oui            |

## 7. Critères d'acceptation

- Les tarifs sont appliqués correctement aux réservations.

- Les revenus sont calculés automatiquement.

- Les promotions respectent les règles métier.

- Les exports sont disponibles.

- Les modifications sont journalisées.

## 8. MVP / Évolutions

### MVP

- Tarification de base

- Revenus

- Commissions

- Exports

### Phase 2

- Tarification saisonnière

- Promotions avancées

- Prévisions

### Phase 3

- Tarification dynamique par IA

- Optimisation automatique des revenus

- Benchmark marché
