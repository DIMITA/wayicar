# MFC-12N – Exports & Reporting

## 1. Identification

| Élément          | Description                                                                                      |
|------------------|--------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12N                                                                                          |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                            |
| Objectif         | Permettre au propriétaire de générer, exporter et partager les rapports relatifs à son activité. |
| Priorité         | Moyenne                                                                                          |
| Phase            | MVP                                                                                              |

## 2. Objectif

Ce sous-module centralise toutes les fonctions d'export et de reporting afin de faciliter le suivi financier, opérationnel et réglementaire de l'activité du propriétaire.

## 3. Fonctionnalités principales

### Exports

- Export CSV

- Export XLSX

- Export PDF

- Export JSON (API / intégration)

- Téléchargement sécurisé

### Rapports financiers

- Revenus par période

- Commissions

- Reversements

- Cautions

- Remboursements

### Rapports opérationnels

- Réservations

- Disponibilités

- Taux d'occupation

- Performances des véhicules

- Historique des locations

### Rapports de conformité

- Documents expirant

- Historique de maintenance

- Journal d'activité

- Litiges et sinistres

### Planification

- Génération à la demande

- Rapports périodiques

- Envoi automatique par e-mail (Phase 2)

### Filtres

- Par période

- Par véhicule

- Par statut

- Par catégorie

- Par format d'export

## 4. Workflow principal

- Le propriétaire sélectionne le type de rapport.

- Il applique les filtres souhaités.

- Le système génère un aperçu des données.

- L'utilisateur choisit le format d'export.

- Le rapport est généré et mis à disposition au téléchargement.

- L'opération est enregistrée dans le journal d'audit.

## 5. Règles métier

- Seules les données auxquelles le propriétaire est autorisé sont exportables.

- Chaque export est horodaté et tracé.

- Les données sensibles sont masquées lorsque nécessaire.

- Les rapports reflètent uniquement les données validées.

- Les liens de téléchargement expirent automatiquement.

## 6. Permissions

| Action                             | Propriétaire       | Administrateur |
|------------------------------------|--------------------|----------------|
| Générer un rapport                 | Oui                | Oui            |
| Exporter des données               | Oui                | Oui            |
| Planifier un rapport               | Phase 2            | Oui            |
| Consulter l'historique des exports | Oui                | Oui            |
| Supprimer un rapport               | Oui (ses rapports) | Oui            |

## 7. Critères d'acceptation

- Les rapports sont générés sans erreur.

- Les formats CSV, XLSX et PDF sont disponibles.

- Les filtres sont correctement appliqués.

- Les exports sont sécurisés et journalisés.

- Les rapports peuvent être téléchargés par les utilisateurs autorisés.

## 8. MVP / Évolutions

### MVP

- Exports CSV/XLSX/PDF

- Rapports financiers

- Rapports opérationnels

- Filtres

### Phase 2

- Rapports planifiés

- Envoi automatique

- Tableaux de bord personnalisés

### Phase 3

- Rapports prédictifs IA

- Recommandations de pilotage

- Exports vers outils BI
