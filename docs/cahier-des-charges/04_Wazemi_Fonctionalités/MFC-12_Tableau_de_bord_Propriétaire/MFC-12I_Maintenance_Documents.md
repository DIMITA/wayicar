# MFC-12I – Maintenance & Documents

## 1. Identification

| Élément          | Description                                                                                       |
|------------------|---------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12I                                                                                           |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                             |
| Objectif         | Permettre au propriétaire de gérer la maintenance de ses véhicules et les documents obligatoires. |
| Priorité         | Critique                                                                                          |
| Phase            | MVP                                                                                               |

## 2. Objectif

Centraliser les opérations de maintenance, les échéances réglementaires et les documents des véhicules afin d'assurer leur conformité et leur disponibilité sur la plateforme.

## 3. Fonctionnalités principales

### Maintenance

- Planification des entretiens

- Historique des interventions

- Maintenance préventive et corrective

- Immobilisation temporaire

- Rappels automatiques

### Documents

- Carte grise

- Assurance

- Contrôle technique

- Permis ou autorisations

- Factures d'entretien

- Téléversement et téléchargement

### Conformité

- Suivi des dates d'expiration

- Alertes avant échéance

- Blocage automatique si document expiré

- Historique des renouvellements

### Recherche et filtres

- Par véhicule

- Par type de document

- Par statut

- Par date d'expiration

### Exports

- CSV

- XLSX

- PDF

- Rapports de conformité

## 4. Workflow principal

- Le propriétaire sélectionne un véhicule.

- Il ajoute ou met à jour un document ou une intervention de maintenance.

- Le système vérifie les informations obligatoires et les dates de validité.

- Les alertes et rappels sont programmés.

- Le statut de conformité du véhicule est mis à jour automatiquement.

- Toutes les modifications sont enregistrées dans le journal d'audit.

## 5. Règles métier

- Un véhicule ne peut pas être publié avec un document obligatoire expiré.

- Les alertes sont envoyées avant chaque échéance configurable.

- Chaque intervention de maintenance est historisée.

- Les documents supprimés restent archivés selon la politique de conservation.

- Les opérations de maintenance peuvent rendre un véhicule temporairement indisponible.

## 6. Permissions

| Action                         | Propriétaire | Administrateur |
|--------------------------------|--------------|----------------|
| Consulter les documents        | Oui          | Oui            |
| Ajouter / modifier un document | Oui          | Oui            |
| Planifier une maintenance      | Oui          | Oui            |
| Consulter l'historique         | Oui          | Oui            |
| Exporter les rapports          | Oui          | Oui            |

## 7. Critères d'acceptation

- Les documents obligatoires sont centralisés.

- Les échéances génèrent des alertes automatiques.

- Le statut de conformité est visible en temps réel.

- Les opérations de maintenance sont historisées.

- Les rapports sont exportables.

## 8. MVP / Évolutions

### MVP

- Gestion des documents

- Historique de maintenance

- Alertes

- Conformité

### Phase 2

- Planification avancée

- Gestion des ateliers

- Suivi des coûts d'entretien

### Phase 3

- Maintenance prédictive par IA

- Reconnaissance automatique des documents

- Intégration avec garages partenaires
