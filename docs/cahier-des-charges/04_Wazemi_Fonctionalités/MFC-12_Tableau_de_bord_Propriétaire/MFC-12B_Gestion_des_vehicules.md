# MFC-12B – Gestion des véhicules

## 1. Identification

| Élément       | Description                                                             |
|---------------|-------------------------------------------------------------------------|
| Code          | MFC-12B                                                                 |
| Module parent | MFC-12 – Tableau de bord Propriétaire                                   |
| Objectif      | Permettre au propriétaire de gérer l'ensemble de son parc de véhicules. |
| Priorité      | Critique                                                                |
| Phase         | MVP                                                                     |

## 2. Objectif

Ce sous-module centralise toutes les opérations liées aux véhicules : création, mise à jour, disponibilité, conformité documentaire, maintenance et suivi des performances.

## 3. Fonctionnalités principales

### Gestion du parc

- Créer un véhicule

- Modifier les informations

- Archiver ou supprimer un véhicule

- Dupliquer une annonce

- Activer / désactiver une annonce

### Informations du véhicule

- Marque, modèle, année

- Immatriculation

- VIN

- Kilométrage

- Transmission, carburant, nombre de places

- Description et équipements

### Photos et médias

- Ajouter, supprimer et réorganiser les photos

- Définir la photo principale

- Contrôle qualité des images

### Disponibilités

- Calendrier de disponibilité

- Blocage manuel

- Synchronisation calendrier

- Indisponibilité pour maintenance

### Documents

- Carte grise

- Assurance

- Contrôle technique

- Permis d'exploitation si applicable

- Alertes d'expiration

### Maintenance

- Historique d'entretien

- Planification

- Rappels automatiques

- Immobilisation du véhicule

### Performance

- Nombre de réservations

- Revenus par véhicule

- Taux d'occupation

- Note moyenne

- Historique des avis

## 4. Workflow principal

- Le propriétaire ouvre la gestion des véhicules.

- Il sélectionne un véhicule existant ou crée un nouveau véhicule.

- Le système vérifie les informations obligatoires.

- Le propriétaire complète les données, photos et documents.

- Le système contrôle la conformité et publie ou met à jour l'annonce.

- Toutes les modifications sont enregistrées dans le journal d'audit.

## 5. Règles métier

- Un véhicule ne peut être publié sans documents obligatoires valides.

- Un véhicule indisponible ne peut pas être réservé.

- Toute modification importante est historisée.

- Les documents expirés génèrent une alerte.

- Un véhicule peut être archivé sans suppression des historiques.

## 6. Permissions

| Action                 | Propriétaire                       | Administrateur |
|------------------------|------------------------------------|----------------|
| Créer un véhicule      | Oui                                | Oui            |
| Modifier               | Oui                                | Oui            |
| Supprimer              | Oui (si aucune réservation active) | Oui            |
| Consulter performances | Oui                                | Oui            |
| Consulter audit        | Non                                | Oui            |

## 7. Critères d'acceptation

- Le propriétaire peut gérer plusieurs véhicules.

- Les photos et documents sont téléversables.

- Les disponibilités sont synchronisées avec le calendrier.

- Les indicateurs de performance sont visibles.

- Les alertes de conformité sont générées automatiquement.

## 8. MVP / Évolutions

### MVP

- Gestion du parc

- Photos

- Documents

- Calendrier

- Maintenance de base

### Phase 2

- Synchronisation multi-calendriers

- Maintenance avancée

- Statistiques détaillées

### Phase 3

- Diagnostic IA

- Tarification dynamique par véhicule

- Maintenance prédictive
