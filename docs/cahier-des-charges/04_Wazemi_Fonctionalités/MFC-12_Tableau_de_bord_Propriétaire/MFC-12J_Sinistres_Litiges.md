# MFC-12J – Sinistres & Litiges

## 1. Identification

| Élément          | Description                                                                                   |
|------------------|-----------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12J                                                                                       |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                         |
| Objectif         | Permettre au propriétaire de gérer les sinistres, réclamations et litiges liés aux locations. |
| Priorité         | Critique                                                                                      |
| Phase            | MVP                                                                                           |

## 2. Objectif

Ce sous-module centralise la déclaration, le suivi et la résolution des sinistres et litiges afin d'assurer une gestion transparente des incidents entre propriétaires, locataires et administrateurs.

## 3. Fonctionnalités principales

### Déclaration des sinistres

- Créer une déclaration

- Décrire les dommages

- Ajouter photos et pièces justificatives

- Déclarer un vol ou une panne

- Suivre le statut

### Gestion des litiges

- Ouvrir un litige

- Consulter les échanges

- Répondre aux demandes

- Suivre la médiation

- Clôturer le dossier

### Gestion des preuves

- Téléverser documents

- Photos avant/après

- Factures

- Rapports d'expertise

- Historique des preuves

### Suivi des indemnisations

- Retenue sur caution

- Indemnisation

- Remboursements

- Historique des décisions

### Recherche & reporting

- Filtres par véhicule, réservation, statut

- Exports CSV/XLSX/PDF

- Rapports d'incidents

## 4. Workflow principal

- Le propriétaire déclare un sinistre ou ouvre un litige.

- Le système enregistre le dossier et attribue un numéro de suivi.

- Les preuves sont ajoutées par les parties concernées.

- L'administrateur ou le médiateur instruit le dossier.

- Une décision est prise (indemnisation, remboursement ou rejet).

- Le dossier est clôturé et archivé avec l'ensemble des échanges.

## 5. Règles métier

- Chaque sinistre est lié à une réservation.

- Les pièces justificatives doivent être horodatées.

- Les retenues sur caution doivent être motivées.

- Toutes les actions sont historisées.

- Seuls les utilisateurs autorisés peuvent consulter les dossiers.

## 6. Permissions

| Action                      | Propriétaire       | Administrateur |
|-----------------------------|--------------------|----------------|
| Déclarer un sinistre        | Oui                | Oui            |
| Consulter un dossier        | Oui (ses dossiers) | Oui            |
| Ajouter des preuves         | Oui                | Oui            |
| Décider d'une indemnisation | Non                | Oui            |
| Exporter les rapports       | Oui                | Oui            |

## 7. Critères d'acceptation

- Chaque dossier possède un identifiant unique.

- Les preuves peuvent être jointes au dossier.

- Le statut du dossier est visible en temps réel.

- Les décisions sont historisées.

- Les rapports sont exportables.

## 8. MVP / Évolutions

### MVP

- Déclaration de sinistre

- Gestion des litiges

- Téléversement de preuves

- Suivi des statuts

### Phase 2

- Médiation intégrée

- Notifications avancées

- Reporting détaillé

### Phase 3

- Détection de fraude par IA

- Évaluation automatique des dommages

- Intégration avec assureurs et experts
