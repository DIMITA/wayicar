# MFC-10A – Publication des avis

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-10A                                          |
| Domaine     | Avis & Réputation                                |
| Priorité    | Élevée                                           |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur |
| Dépendances | MFC-05 Réservations, MFC-09 Notifications        |

## 2. Objectif

Permettre aux parties ayant finalisé une réservation de publier un avis authentique et vérifiable afin d'améliorer la confiance au sein de la plateforme.

## 3. Périmètre fonctionnel

- Invitation automatique à déposer un avis.

- Notation par étoiles.

- Commentaires textuels.

- Notation multicritères.

- Publication différée (double avis).

- Modification pendant un délai configurable.

- Gestion des brouillons.

- Affichage public selon les règles de visibilité.

## 4. Données collectées

- Note globale (1 à 5).

- Notes par critère (ponctualité, communication, propreté, état du véhicule, conformité...).

- Commentaire.

- Date et heure.

- Réservation associée.

- Auteur et destinataire de l'avis.

## 5. Workflow principal

1.  Fin de la réservation.

2.  Invitation à publier un avis.

3.  Saisie de la note et du commentaire.

4.  Contrôle des règles d'éligibilité.

5.  Publication après double évaluation ou expiration du délai.

6.  Calcul de la réputation.

## 6. Règles métier

- Une seule évaluation par utilisateur et par réservation.

- Seules les réservations terminées sont éligibles.

- Les avis restent masqués jusqu'à la seconde évaluation ou à l'expiration du délai prévu.

- Les contenus interdits sont filtrés avant publication.

- Les avis modifiés après publication conservent un historique.

## 7. Statuts

| Statut     | Description               |
|------------|---------------------------|
| Brouillon  | En cours de rédaction     |
| En attente | En attente de publication |
| Publié     | Visible                   |
| Signalé    | Sous revue                |
| Masqué     | Retiré de l'affichage     |

## 8. Cas d'erreur

- Réservation non éligible.

- Avis déjà publié.

- Commentaire vide ou trop long.

- Contenu interdit détecté.

- Erreur de publication.

## 9. Permissions

| Action                          | Utilisateur | Support | Administrateur |
|---------------------------------|-------------|---------|----------------|
| Publier un avis                 | Oui         | Non     | Oui            |
| Modifier dans le délai autorisé | Oui         | Oui     | Oui            |
| Consulter                       | Oui         | Oui     | Oui            |
| Masquer un avis                 | Non         | Oui     | Oui            |

## 10. Notifications

- Invitation à publier un avis.

- Avis publié.

- Avis signalé.

- Avis modéré.

## 11. Exigences non fonctionnelles

- Publication en moins de 2 secondes.

- Filtrage automatique des contenus offensants.

- Journalisation des modifications.

- Support multilingue.

## 12. Critères d'acceptation

- Seuls les utilisateurs éligibles peuvent publier.

- Les avis sont liés à une réservation.

- Le système applique les règles de visibilité.

- Les notes alimentent la réputation.

## 13. KPI

- Taux de publication des avis.

- Délai moyen de dépôt.

- Nombre moyen d'avis par réservation.

- Taux de contenus modérés.

- Note moyenne globale.
