# MFC-12F – Paiements & Cautions

## 1. Identification

| Élément          | Description                                                                  |
|------------------|------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12F                                                                      |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                        |
| Objectif         | Permettre au propriétaire de suivre les paiements, cautions et reversements. |
| Priorité         | Critique                                                                     |
| Phase            | MVP                                                                          |

## 2. Objectif

Ce sous-module centralise les flux financiers liés aux réservations afin d'offrir une visibilité complète sur les paiements, les cautions, les retenues, les remboursements et les reversements.

## 3. Fonctionnalités principales

### Paiements

- Paiements reçus

- Paiements en attente

- Paiements échoués

- Historique des transactions

- Détail des commissions

### Cautions

- Montant de la caution

- Statut (préautorisée, bloquée, libérée, retenue)

- Historique des mouvements

- Retenue partielle ou totale

### Reversements

- Montants reversés

- Reversements programmés

- Historique des virements

- Coordonnées bancaires

### Remboursements

- Remboursements au locataire

- Remboursements partiels

- Motifs

- Suivi du traitement

### Reporting

- Tableau de bord financier

- Exports CSV/XLSX/PDF

- Filtres par période, véhicule et réservation

## 4. Workflow principal

- Une réservation est confirmée.

- Le paiement est autorisé et enregistré.

- La caution est préautorisée ou bloquée selon les règles.

- Après la location, la caution est libérée ou retenue en cas de sinistre.

- Le reversement au propriétaire est effectué selon le calendrier défini.

- Toutes les opérations sont historisées et visibles dans le tableau de bord.

## 5. Règles métier

- La caution doit être validée avant le début de la location lorsque requise.

- Les commissions sont calculées automatiquement.

- Un reversement ne peut être effectué qu'après validation des conditions de paiement.

- Toute retenue sur caution doit être justifiée.

- Chaque mouvement financier est journalisé.

## 6. Permissions

| Action                      | Propriétaire | Administrateur   |
|-----------------------------|--------------|------------------|
| Consulter les paiements     | Oui          | Oui              |
| Consulter les cautions      | Oui          | Oui              |
| Consulter les reversements  | Oui          | Oui              |
| Exporter les rapports       | Oui          | Oui              |
| Déclencher un remboursement | Non          | Oui selon droits |

## 7. Critères d'acceptation

- Les paiements sont visibles avec leur statut.

- Le suivi des cautions est disponible.

- Les reversements sont historisés.

- Les rapports financiers sont exportables.

- Les opérations financières sont tracées dans le journal d'audit.

## 8. MVP / Évolutions

### MVP

- Suivi des paiements

- Gestion des cautions

- Historique

- Exports

### Phase 2

- Calendrier des reversements

- Reporting avancé

- Alertes financières

### Phase 3

- Prévisions de trésorerie

- Analyse financière IA

- Détection automatique des anomalies
