# MFC-10C – Réponses et modération des avis

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                  |
|-------------|--------------------------------------------------------------|
| Référence   | MFC-10C                                                      |
| Domaine     | Avis & Réputation                                            |
| Priorité    | Critique                                                     |
| Acteurs     | Locataire, Propriétaire, Support, Modérateur, Administrateur |
| Dépendances | MFC-10A, MFC-10B, MFC-09 Notifications                       |

## 2. Objectif

Permettre aux utilisateurs de répondre aux avis publiés et fournir aux équipes de modération les outils nécessaires pour garantir des contenus fiables, respectueux et conformes aux règles de la plateforme.

## 3. Périmètre fonctionnel

- Réponse publique à un avis.

- Modification de la réponse dans un délai configurable.

- Signalement de contenus inappropriés.

- Workflow de modération.

- Masquage, restauration et suppression logique.

- Historique des décisions de modération.

- Filtrage automatique des contenus offensants ou frauduleux.

## 4. Types de modération

- Automatique (IA et règles métier).

- Assistée par le support.

- Validation par un modérateur.

- Décision administrative finale.

## 5. Workflow principal

1.  Publication d'un avis.

2.  Réponse éventuelle de la partie concernée.

3.  Signalement par un utilisateur ou détection automatique.

4.  Analyse par le moteur de modération.

5.  Décision du modérateur (maintien, masquage, suppression).

6.  Notification des parties et archivage.

## 6. Règles métier

- Une seule réponse est autorisée par avis, modifiable pendant un délai configurable.

- Les avis et réponses restent liés à la réservation concernée.

- Les contenus injurieux, discriminatoires, diffamatoires ou contenant des données personnelles sont automatiquement signalés.

- Les suppressions sont logiques afin de conserver la traçabilité.

- Toutes les décisions de modération sont journalisées avec leur motif.

## 7. Statuts

| Statut        | Description           |
|---------------|-----------------------|
| Publié        | Visible au public     |
| Signalé       | En attente d'analyse  |
| En modération | Examen en cours       |
| Masqué        | Retiré de l'affichage |
| Supprimé      | Suppression logique   |
| Restauré      | Remis en ligne        |

## 8. Cas d'erreur

- Avis introuvable.

- Réponse déjà publiée.

- Contenu non conforme.

- Signalement en doublon.

- Erreur de traitement de modération.

## 9. Permissions

| Action                   | Utilisateur | Support | Modérateur | Administrateur |
|--------------------------|-------------|---------|------------|----------------|
| Répondre à un avis       | Oui         | Oui     | Oui        | Oui            |
| Signaler                 | Oui         | Oui     | Oui        | Oui            |
| Masquer un contenu       | Non         | Oui     | Oui        | Oui            |
| Supprimer définitivement | Non         | Non     | Non        | Oui            |
| Restaurer un contenu     | Non         | Non     | Oui        | Oui            |

## 10. Exigences non fonctionnelles

- Modération quasi temps réel.

- Journal d'audit complet.

- Filtrage IA configurable.

- Support multilingue.

- Traçabilité des décisions.

## 11. Critères d'acceptation

- Les réponses sont publiées conformément aux règles.

- Les contenus signalés suivent un workflow de modération.

- Les décisions sont historisées.

- Les utilisateurs sont notifiés des décisions importantes.

## 12. KPI

- Taux d'avis ayant une réponse.

- Nombre de contenus signalés.

- Délai moyen de modération.

- Taux de faux positifs.

- Nombre de contenus restaurés.
