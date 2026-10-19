# MFC-10D – Signalement, contestation et gestion des abus

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                              |
|-------------|----------------------------------------------------------|
| Référence   | MFC-10D                                                  |
| Domaine     | Avis & Réputation                                        |
| Priorité    | Critique                                                 |
| Acteurs     | Utilisateur, Support, Modérateur, Administrateur         |
| Dépendances | MFC-10A à MFC-10C, MFC-05H Litiges, MFC-09 Notifications |

## 2. Objectif

Permettre aux utilisateurs de signaler un avis ou un comportement abusif, de contester une décision de modération et d'assurer un traitement transparent, traçable et équitable.

## 3. Périmètre fonctionnel

- Signalement d'avis ou de réponses.

- Contestation d'une décision.

- Gestion des preuves.

- Workflow d'instruction.

- Sanctions progressives.

- Historique et audit.

- Notifications automatiques.

## 4. Motifs de signalement

- Spam.

- Faux avis.

- Contenu offensant ou haineux.

- Diffamation.

- Informations personnelles.

- Menaces ou harcèlement.

- Conflit d'intérêts.

- Contenu illégal.

## 5. Workflow

1.  Création du signalement.

2.  Contrôle automatique.

3.  Affectation à un modérateur.

4.  Analyse des preuves.

5.  Décision (maintien, masquage, suppression, sanction).

6.  Notification des parties.

7.  Clôture et archivage.

## 6. Règles métier

- Chaque signalement reçoit un identifiant unique.

- Plusieurs signalements peuvent être regroupés.

- Les décisions doivent être motivées.

- Les contestations sont limitées selon une politique configurable.

- Toutes les actions sont journalisées.

## 7. Statuts

| Statut                | Description          |
|-----------------------|----------------------|
| Ouvert                | Signalement créé     |
| En analyse            | Instruction          |
| Informations requises | Compléments demandés |
| Résolu                | Décision rendue      |
| Contesté              | Recours en cours     |
| Clos                  | Dossier terminé      |

## 8. Cas d'erreur

- Signalement en doublon.

- Objet introuvable.

- Preuves insuffisantes.

- Recours hors délai.

- Accès non autorisé.

## 9. Permissions

| Action                 | Utilisateur | Support | Modérateur | Administrateur |
|------------------------|-------------|---------|------------|----------------|
| Créer un signalement   | Oui         | Oui     | Oui        | Oui            |
| Contester              | Oui         | Oui     | Oui        | Oui            |
| Décider                | Non         | Oui     | Oui        | Oui            |
| Appliquer une sanction | Non         | Non     | Oui        | Oui            |
| Lever une sanction     | Non         | Non     | Non        | Oui            |

## 10. Exigences non fonctionnelles

- Traçabilité complète.

- SLA configurables.

- Historique infalsifiable.

- Support multilingue.

- Protection des données.

## 11. Critères d'acceptation

- Les signalements suivent le workflow prévu.

- Chaque décision est motivée.

- Les recours sont historisés.

- Les sanctions sont appliquées conformément aux règles.

## 12. KPI

- Nombre de signalements.

- Délai moyen de traitement.

- Taux de contestation.

- Taux de décisions confirmées.

- Nombre de sanctions par type.
