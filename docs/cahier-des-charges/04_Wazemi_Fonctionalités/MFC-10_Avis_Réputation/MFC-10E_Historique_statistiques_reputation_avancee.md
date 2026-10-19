# MFC-10E – Historique, statistiques et réputation avancée

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-10E                                 |
| Domaine     | Avis & Réputation                       |
| Priorité    | Élevée                                  |
| Acteurs     | Utilisateur, Support, Administrateur    |
| Dépendances | MFC-10A à MFC-10D, MFC-09 Notifications |

## 2. Objectif

Centraliser l'historique des avis et fournir des indicateurs avancés de réputation afin d'améliorer la transparence, la confiance et le pilotage de la plateforme.

## 3. Périmètre fonctionnel

- Historique complet des avis et réponses.

- Historique des notes et évolution de réputation.

- Tableaux de bord utilisateurs.

- Tableaux de bord administrateurs.

- Statistiques et tendances.

- Exports des données.

- Badges et indicateurs de confiance.

- Analyse des performances.

## 4. Données historisées

- Notes globales et multicritères.

- Avis publiés et réponses.

- Historique des modifications.

- Signalements et modérations.

- Badges obtenus.

- Évolution de la réputation.

- Statistiques par période.

## 5. Workflow principal

1.  Publication d'un avis.

2.  Mise à jour du score de réputation.

3.  Archivage de l'événement.

4.  Actualisation des tableaux de bord.

5.  Consultation et export.

6.  Conservation selon la politique de rétention.

## 6. Règles métier

- Tous les changements de réputation sont historisés.

- Les statistiques sont recalculées automatiquement.

- Les badges sont mis à jour après chaque recalcul.

- Les données archivées restent consultables selon les droits.

- Les exports sont tracés dans le journal d'audit.

## 7. Statuts

| Statut              | Description                |
|---------------------|----------------------------|
| Actif               | Profil suivi normalement   |
| Sous surveillance   | Anomalies détectées        |
| Réputation dégradée | Sous un seuil défini       |
| Excellence          | Badge ou score élevé       |
| Archivé             | Compte inactif ou supprimé |

## 8. Cas d'erreur

- Historique indisponible.

- Erreur de recalcul.

- Export impossible.

- Données incohérentes.

- Accès non autorisé.

## 9. Permissions

| Action                              | Utilisateur | Support | Administrateur |
|-------------------------------------|-------------|---------|----------------|
| Consulter ses statistiques          | Oui         | Oui     | Oui            |
| Exporter                            | Non         | Oui     | Oui            |
| Consulter les statistiques globales | Non         | Oui     | Oui            |
| Modifier les paramètres de calcul   | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Tableaux de bord en temps réel.

- Recherche performante.

- Historique infalsifiable.

- Scalabilité pour plusieurs millions d'avis.

- Conservation conforme aux exigences réglementaires.

## 11. Critères d'acceptation

- Les statistiques sont automatiquement mises à jour.

- L'historique est consultable selon les droits.

- Les exports sont complets et traçables.

- Les badges et scores sont cohérents.

## 12. KPI

- Évolution de la note moyenne.

- Taux de satisfaction global.

- Nombre de badges attribués.

- Répartition des notes (1 à 5 étoiles).

- Taux de réponse aux avis.

- Temps moyen de réponse.

- Nombre d'exports réalisés.
