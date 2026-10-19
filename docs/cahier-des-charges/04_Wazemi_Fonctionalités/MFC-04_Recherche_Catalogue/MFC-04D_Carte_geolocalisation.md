# MFC-04D – Carte et géolocalisation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-04D                                           |
| Domaine     | Recherche & Géolocalisation                       |
| Priorité    | Critique                                          |
| Acteurs     | Visiteur, Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-03, MFC-04A, MFC-04B, MFC-04C                 |

## 2. Objectif

Permettre aux utilisateurs de rechercher et visualiser les véhicules disponibles sur une carte interactive afin de faciliter le choix d'un véhicule selon sa localisation et sa proximité.

## 3. Périmètre fonctionnel

- Affichage cartographique des véhicules.

- Géolocalisation de l'utilisateur (avec consentement).

- Recherche dans une zone géographique.

- Déplacement et zoom sur la carte.

- Marqueurs interactifs.

- Synchronisation Carte ↔ Liste.

- Calcul de distance et temps estimé.

- Itinéraire vers le point de prise en charge (Phase 2).

## 4. Fonctionnalités

- Recherche autour de ma position.

- Recherche par ville, adresse ou point d'intérêt.

- Rayon de recherche configurable.

- Regroupement des marqueurs (clustering).

- Affichage du prix directement sur les marqueurs.

- Ouverture rapide de la fiche véhicule.

## 5. Workflow principal

1.  Ouverture de la vue Carte.

2.  Autorisation de géolocalisation ou saisie d'une adresse.

3.  Chargement des véhicules disponibles.

4.  Navigation sur la carte (zoom/déplacement).

5.  Sélection d'un marqueur.

6.  Consultation de la fiche détaillée puis réservation.

## 6. Règles métier

- Les coordonnées exactes du véhicule ne sont jamais affichées avant confirmation de la réservation.

- La position publique peut être volontairement approximée pour préserver la confidentialité du propriétaire.

- Les véhicules affichés respectent les filtres de recherche actifs.

- Les distances sont calculées à partir de la position sélectionnée par l'utilisateur.

- Les véhicules indisponibles sont exclus de la carte.

## 7. États

| État                 | Description                         |
|----------------------|-------------------------------------|
| Chargement           | Carte en cours de chargement        |
| Carte disponible     | Marqueurs affichés                  |
| Aucun résultat       | Aucun véhicule dans la zone         |
| Localisation refusée | Recherche manuelle proposée         |
| Erreur               | Service cartographique indisponible |

## 8. Permissions

| Action                                    | Visiteur | Utilisateur                  | Administrateur |
|-------------------------------------------|----------|------------------------------|----------------|
| Consulter la carte                        | Oui      | Oui                          | Oui            |
| Utiliser la géolocalisation               | Oui      | Oui                          | Oui            |
| Afficher les coordonnées exactes          | Non      | Après réservation uniquement | Oui            |
| Configurer les paramètres cartographiques | Non      | Non                          | Oui            |

## 9. Notifications

- Autorisation de géolocalisation requise.

- Aucun véhicule trouvé dans la zone.

- Service de cartographie temporairement indisponible.

## 10. Exigences non fonctionnelles

- Chargement initial de la carte inférieur à 3 secondes.

- Synchronisation temps réel entre la carte et la liste.

- Compatibilité avec Google Maps, Mapbox ou OpenStreetMap.

- Protection des données de localisation conformément à la réglementation.

## 11. Critères d'acceptation

- La carte affiche uniquement les véhicules disponibles.

- Le déplacement sur la carte met à jour les résultats.

- La localisation exacte d'un véhicule reste protégée avant réservation.

- Les marqueurs ouvrent correctement la fiche véhicule.

## 12. KPI

- Temps moyen de chargement de la carte.

- Taux d'utilisation de la vue Carte.

- Nombre moyen d'interactions avec les marqueurs.

- Taux de conversion Carte → Réservation.

- Précision des résultats géographiques.
