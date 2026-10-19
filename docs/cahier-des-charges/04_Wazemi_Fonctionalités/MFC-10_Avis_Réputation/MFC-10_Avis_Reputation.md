# MFC-10 – Avis & Réputation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                       |
|-------------|-------------------------------------------------------------------|
| Référence   | MFC-10                                                            |
| Domaine     | Avis & Réputation                                                 |
| Priorité    | Élevée                                                            |
| Phase       | MVP puis enrichissements                                          |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support                  |
| Dépendances | MFC-05 Réservations, MFC-08 États des lieux, MFC-09 Notifications |

## 2. Objectif

Permettre aux utilisateurs d'évaluer leur expérience de location et de construire un système de réputation fiable favorisant la confiance entre propriétaires et locataires.

## 3. Périmètre fonctionnel

- Évaluation réciproque propriétaire/locataire.

- Notation des véhicules.

- Commentaires textuels.

- Réponses aux avis.

- Calcul des notes moyennes.

- Modération des avis.

- Signalement d'abus.

- Historique des évaluations.

## 4. Sous-modules

| Référence | Description                      |
|-----------|----------------------------------|
| MFC-10A   | Publication des avis             |
| MFC-10B   | Notation et calcul de réputation |
| MFC-10C   | Réponses et modération           |
| MFC-10D   | Signalement et contestation      |
| MFC-10E   | Historique et statistiques       |

## 5. Workflow principal

1.  Fin de la réservation.

2.  Invitation à déposer un avis.

3.  Publication après validation des règles.

4.  Calcul de la réputation.

5.  Consultation publique des notes.

6.  Modération si signalement.

## 6. Règles métier

- Seuls les utilisateurs ayant terminé une réservation peuvent publier un avis.

- Chaque réservation donne droit à un seul avis par partie.

- Les avis peuvent être signalés mais non modifiés après publication (hors délai configurable).

- Les notes sont recalculées automatiquement.

- Les contenus inappropriés peuvent être masqués par les administrateurs.

## 7. Permissions

| Action             | Utilisateur | Support | Administrateur |
|--------------------|-------------|---------|----------------|
| Publier un avis    | Oui         | Non     | Oui            |
| Répondre à un avis | Oui         | Oui     | Oui            |
| Signaler un avis   | Oui         | Oui     | Oui            |
| Modérer/Supprimer  | Non         | Oui     | Oui            |

## 8. Exigences non fonctionnelles

- Calcul des notes en temps réel.

- Protection contre les faux avis.

- Traçabilité des actions de modération.

- Support multilingue.

## 9. Critères d'acceptation

- Les avis sont publiés uniquement après une réservation éligible.

- Les notes sont correctement recalculées.

- Les signalements suivent un workflow de modération.

- Les statistiques sont cohérentes.

## 10. KPI

- Taux de dépôt d'avis.

- Note moyenne des propriétaires.

- Note moyenne des locataires.

- Taux de signalement.

- Délai moyen de modération.
