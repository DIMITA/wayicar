# MFC-12H – Avis & Réputation

## 1. Identification

| Élément          | Description                                                                              |
|------------------|------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12H                                                                                  |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                    |
| Objectif         | Permettre au propriétaire de suivre, gérer et améliorer sa réputation sur la plateforme. |
| Priorité         | Élevée                                                                                   |
| Phase            | MVP                                                                                      |

## 2. Objectif

Ce sous-module centralise les avis, les notes et les indicateurs de réputation afin d'aider le propriétaire à améliorer la qualité de son service et à renforcer la confiance des locataires.

## 3. Fonctionnalités principales

### Gestion des avis

- Consulter les avis reçus

- Répondre aux avis

- Filtrer par note

- Historique des avis

- Signaler un avis litigieux

### Réputation

- Note moyenne

- Évolution de la réputation

- Répartition des notes

- Indice de confiance

### Analyses

- Tendances

- Commentaires récurrents

- Forces et axes d'amélioration

- Comparaison historique

### Notifications

- Nouvel avis

- Réponse à un avis

- Avis signalé

- Décision de modération

### Exports

- Export des avis

- Rapports PDF/CSV/XLSX

## 4. Workflow principal

- Le locataire publie un avis après la réservation.

- L'avis est enregistré et soumis aux règles de modération.

- Le propriétaire reçoit une notification.

- Il consulte l'avis et peut y répondre.

- Les indicateurs de réputation sont recalculés automatiquement.

## 5. Règles métier

- Seuls les utilisateurs ayant effectué une réservation peuvent déposer un avis.

- Les réponses du propriétaire sont publiques.

- Les avis signalés suivent le processus de modération.

- La note moyenne est recalculée après chaque nouvel avis.

- Toutes les actions sont historisées.

## 6. Permissions

| Action               | Propriétaire | Administrateur |
|----------------------|--------------|----------------|
| Consulter les avis   | Oui          | Oui            |
| Répondre à un avis   | Oui          | Oui            |
| Signaler un avis     | Oui          | Oui            |
| Modérer un avis      | Non          | Oui            |
| Exporter les données | Oui          | Oui            |

## 7. Critères d'acceptation

- Les avis sont affichés avec leur note et leur historique.

- Le propriétaire peut répondre aux avis.

- Les indicateurs de réputation sont mis à jour automatiquement.

- Les avis signalés sont pris en charge par la modération.

- Les rapports sont exportables.

## 8. MVP / Évolutions

### MVP

- Consultation des avis

- Réponses

- Note moyenne

- Notifications

### Phase 2

- Analyses avancées

- Tableaux de bord réputation

- Classement des véhicules

### Phase 3

- Analyse sémantique par IA

- Détection des faux avis

- Recommandations d'amélioration automatiques
