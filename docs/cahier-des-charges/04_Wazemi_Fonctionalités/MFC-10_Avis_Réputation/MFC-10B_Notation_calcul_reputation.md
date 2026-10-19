# MFC-10B – Notation et calcul de réputation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-10B                                          |
| Domaine     | Avis & Réputation                                |
| Priorité    | Critique                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support |
| Dépendances | MFC-10A, MFC-05 Réservations                     |

## 2. Objectif

Calculer une réputation fiable des utilisateurs et des véhicules à partir des évaluations vérifiées, afin d'améliorer la confiance et la qualité des échanges sur la plateforme.

## 3. Périmètre fonctionnel

- Calcul de la note globale.

- Notation multicritères.

- Score de réputation utilisateur.

- Score de réputation du véhicule.

- Badges et niveaux de confiance.

- Prise en compte de la récence des avis.

- Détection des anomalies de notation.

- Recalcul automatique après chaque nouvel avis.

## 4. Critères de notation

- Ponctualité.

- Communication.

- Respect des conditions.

- Propreté.

- État du véhicule.

- Conformité de l'annonce.

- Expérience globale.

## 5. Workflow

1.  Publication d'un avis vérifié.

2.  Validation des critères.

3.  Recalcul des scores.

4.  Attribution des badges éventuels.

5.  Mise à jour des profils et du catalogue.

## 6. Règles métier

- Seuls les avis vérifiés sont pris en compte.

- Les avis récents peuvent avoir une pondération plus importante.

- Les notes extrêmes sont analysées pour détecter les anomalies.

- Les badges sont attribués automatiquement selon des seuils configurables.

- Le recalcul est immédiat après validation d'un avis.

## 7. Badges recommandés

| Badge              | Condition (exemple)                     |
|--------------------|-----------------------------------------|
| Super Propriétaire | Note ≥ 4,8 avec minimum de locations    |
| Locataire Vérifié  | KYC validé et historique positif        |
| Réponse rapide     | Temps de réponse inférieur au seuil     |
| Véhicule Premium   | Excellente satisfaction sur le véhicule |

## 8. Cas d'erreur

- Avis non éligible.

- Recalcul impossible.

- Données incohérentes.

- Anomalie de réputation détectée.

## 9. Permissions

| Action                      | Utilisateur | Support | Administrateur |
|-----------------------------|-------------|---------|----------------|
| Consulter les scores        | Oui         | Oui     | Oui            |
| Voir le détail de ses notes | Oui         | Oui     | Oui            |
| Forcer un recalcul          | Non         | Oui     | Oui            |
| Modifier les pondérations   | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Recalcul en temps réel.

- Algorithme traçable et explicable.

- Protection contre les manipulations.

- Scalabilité pour un grand volume d'avis.

## 11. Critères d'acceptation

- Les scores sont mis à jour après chaque avis valide.

- Les badges sont attribués automatiquement.

- Les pondérations sont correctement appliquées.

- Les anomalies sont détectées.

## 12. KPI

- Note moyenne des propriétaires.

- Note moyenne des locataires.

- Réputation moyenne des véhicules.

- Taux de badges attribués.

- Nombre d'anomalies détectées.
