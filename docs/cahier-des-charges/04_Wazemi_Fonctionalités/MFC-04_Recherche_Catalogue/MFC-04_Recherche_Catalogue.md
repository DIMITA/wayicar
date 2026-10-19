# MFC-04 – Recherche & Catalogue

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-04                                            |
| Domaine     | Recherche & Catalogue                             |
| Priorité    | Critique                                          |
| Phase       | MVP puis enrichissements                          |
| Acteurs     | Locataire, Propriétaire, Administrateur           |
| Dépendances | MFC-03 Gestion des véhicules, MFC-05 Réservations |

## 2. Objectif

Permettre aux utilisateurs de rechercher, filtrer, comparer et consulter les véhicules disponibles grâce à un catalogue performant, pertinent et simple d'utilisation.

## 3. Périmètre fonctionnel

- Recherche par localisation.

- Recherche par dates de réservation.

- Catalogue des véhicules disponibles.

- Filtres avancés.

- Tri des résultats.

- Carte interactive.

- Comparaison de véhicules.

- Favoris.

- Suggestions personnalisées (Phase 2).

## 4. Sous-modules

| Référence | Description                         |
|-----------|-------------------------------------|
| MFC-04A   | Recherche simple                    |
| MFC-04B   | Recherche avancée et filtres        |
| MFC-04C   | Catalogue des véhicules             |
| MFC-04D   | Carte et géolocalisation            |
| MFC-04E   | Comparaison des véhicules           |
| MFC-04F   | Favoris                             |
| MFC-04G   | Recommandations et personnalisation |

## 5. Workflow principal

1.  Le locataire saisit un lieu et des dates.

2.  Le système affiche les véhicules disponibles.

3.  L'utilisateur applique des filtres et un tri.

4.  Les résultats sont mis à jour en temps réel.

5.  L'utilisateur consulte la fiche détaillée puis initie une réservation.

## 6. Données de recherche

- Localisation.

- Dates de début et de fin.

- Catégorie du véhicule.

- Prix.

- Transmission.

- Carburant.

- Équipements.

- Distance.

- Disponibilité.

## 7. Règles métier

- Seuls les véhicules publiés et disponibles sont affichés.

- Les résultats tiennent compte des dates sélectionnées.

- Les filtres peuvent être combinés.

- Le tri est configurable (prix, distance, note, pertinence).

- Les véhicules suspendus ou archivés sont exclus.

## 8. Permissions

| Action                | Locataire | Propriétaire | Administrateur |
|-----------------------|-----------|--------------|----------------|
| Rechercher            | Oui       | Oui          | Oui            |
| Utiliser les filtres  | Oui       | Oui          | Oui            |
| Consulter les fiches  | Oui       | Oui          | Oui            |
| Modifier le catalogue | Non       | Non          | Oui            |

## 9. Exigences non fonctionnelles

- Temps de réponse cible inférieur à 2 secondes.

- Pagination et chargement progressif.

- Compatibilité mobile et web.

- Indexation optimisée des recherches.

## 10. Critères d'acceptation

- Une recherche retourne uniquement les véhicules disponibles.

- Les filtres sont appliqués instantanément.

- Le tri modifie correctement l'ordre des résultats.

- Les informations affichées sont synchronisées avec les fiches véhicules.

## 11. KPI

- Temps moyen de recherche.

- Taux d'utilisation des filtres.

- Nombre moyen de recherches par utilisateur.

- Taux de clic sur une fiche véhicule.

- Taux de conversion recherche → réservation.
