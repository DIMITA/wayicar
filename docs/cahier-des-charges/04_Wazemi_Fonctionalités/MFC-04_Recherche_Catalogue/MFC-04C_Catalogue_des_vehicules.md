# MFC-04C – Catalogue des véhicules

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-04C                                           |
| Domaine     | Recherche & Catalogue                             |
| Priorité    | Critique                                          |
| Acteurs     | Visiteur, Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-03 Gestion des véhicules, MFC-04A, MFC-04B    |

## 2. Objectif

Présenter les véhicules disponibles dans un catalogue clair, performant et attractif afin de faciliter la découverte des annonces et la conversion vers une réservation.

## 3. Périmètre fonctionnel

- Affichage des véhicules disponibles.

- Vue liste et vue grille.

- Pagination ou défilement infini.

- Mise à jour en temps réel selon les filtres.

- Accès à la fiche détaillée.

- Affichage des favoris.

- Badges (Nouveau, Instantané, Promotion, Super Hôte, etc.).

## 4. Informations affichées

- Photo principale.

- Marque, modèle et année.

- Catégorie du véhicule.

- Prix par jour.

- Localisation.

- Distance par rapport à l'utilisateur.

- Note moyenne et nombre d'avis.

- Transmission, carburant et nombre de places.

- Disponibilité.

- Badges promotionnels et services inclus.

## 5. Workflow principal

1.  Le catalogue est chargé.

2.  Les résultats sont triés selon les critères actifs.

3.  L'utilisateur parcourt les annonces.

4.  Il consulte une fiche détaillée.

5.  Il ajoute éventuellement le véhicule aux favoris ou démarre une réservation.

## 6. Règles métier

- Seuls les véhicules publiés et disponibles sont visibles.

- Les informations tarifaires sont synchronisées avec le moteur de prix.

- Les notes affichées sont calculées à partir des avis validés.

- Les véhicules suspendus ou archivés disparaissent immédiatement du catalogue.

- Les badges sont attribués automatiquement selon les règles de la plateforme.

## 7. États d'affichage

| État                  | Description                               |
|-----------------------|-------------------------------------------|
| Chargement            | Résultats en cours de récupération        |
| Résultats disponibles | Catalogue affiché                         |
| Aucun résultat        | Aucun véhicule ne correspond aux critères |
| Erreur                | Impossible de charger le catalogue        |

## 8. Permissions

| Action                 | Visiteur | Utilisateur | Administrateur |
|------------------------|----------|-------------|----------------|
| Consulter le catalogue | Oui      | Oui         | Oui            |
| Accéder à une fiche    | Oui      | Oui         | Oui            |
| Configurer les badges  | Non      | Non         | Oui            |
| Retirer une annonce    | Non      | Non         | Oui            |

## 9. Notifications

- Aucun résultat disponible.

- Nouveaux véhicules disponibles (Phase 2).

- Catalogue indisponible temporairement.

## 10. Exigences non fonctionnelles

- Temps d'affichage initial inférieur à 2 secondes.

- Chargement progressif des images.

- Optimisation SEO pour la version web.

- Interface responsive et accessible.

## 11. Critères d'acceptation

- Le catalogue affiche uniquement les annonces éligibles.

- Les informations sont cohérentes avec la fiche véhicule.

- Les images sont optimisées pour un chargement rapide.

- Le passage à la fiche détaillée est immédiat.

## 12. KPI

- Temps moyen de chargement du catalogue.

- Nombre de consultations de fiches.

- Taux de clic sur une annonce.

- Taux de conversion catalogue → réservation.

- Taux d'utilisation des vues liste et grille.
