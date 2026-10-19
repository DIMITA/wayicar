# MFC-04A – Recherche simple

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                          |
|-------------|--------------------------------------|
| Référence   | MFC-04A                              |
| Domaine     | Recherche & Catalogue                |
| Priorité    | Critique                             |
| Acteurs     | Locataire, Visiteur, Administrateur  |
| Dépendances | MFC-03 Gestion des véhicules, MFC-04 |

## 2. Objectif

Permettre à un utilisateur de rechercher rapidement des véhicules disponibles en renseignant uniquement les critères essentiels afin de faciliter l'accès aux annonces et d'augmenter le taux de conversion vers une réservation.

## 3. Périmètre fonctionnel

- Recherche par ville, adresse ou point d'intérêt.

- Recherche par dates de début et de fin.

- Détection automatique de la position de l'utilisateur (avec consentement).

- Affichage instantané des résultats disponibles.

- Accès à la fiche détaillée du véhicule.

- Historique des dernières recherches (utilisateur connecté).

## 4. Données de recherche

- Lieu de prise en charge.

- Date et heure de début.

- Date et heure de fin.

- Rayon de recherche configurable.

- Langue et devise de l'utilisateur.

## 5. Workflow principal

1.  L'utilisateur ouvre l'écran de recherche.

2.  Il saisit un lieu ou utilise sa position.

3.  Il sélectionne les dates de location.

4.  Le système vérifie la disponibilité des véhicules.

5.  Les résultats sont affichés par ordre de pertinence.

6.  L'utilisateur sélectionne une annonce pour consulter le détail.

## 6. Règles métier

- Seuls les véhicules publiés et disponibles sont affichés.

- Les résultats tiennent compte des dates demandées.

- Les véhicules suspendus, archivés ou non conformes sont exclus.

- Le rayon de recherche possède une valeur par défaut configurable.

- Une recherche sans résultat propose des alternatives proches.

## 7. Cas d'erreur

- Lieu non reconnu.

- Date de début postérieure à la date de fin.

- Dates dans le passé.

- Aucun véhicule disponible.

- Erreur de géolocalisation.

## 8. Permissions

| Action                                 | Visiteur | Utilisateur | Administrateur |
|----------------------------------------|----------|-------------|----------------|
| Effectuer une recherche                | Oui      | Oui         | Oui            |
| Consulter une fiche véhicule           | Oui      | Oui         | Oui            |
| Enregistrer l'historique               | Non      | Oui         | Oui            |
| Configurer les paramètres de recherche | Non      | Non         | Oui            |

## 9. Notifications

- Aucun résultat trouvé.

- Nouveaux véhicules disponibles (Phase 2).

- Erreur de localisation.

## 10. Exigences non fonctionnelles

- Temps de réponse cible inférieur à 2 secondes.

- Recherche optimisée pour mobile et web.

- Tolérance aux fautes de saisie des lieux.

- Mise à jour en temps réel des disponibilités.

## 11. Critères d'acceptation

- Une recherche valide affiche uniquement les véhicules disponibles.

- Les dates invalides empêchent le lancement de la recherche.

- La géolocalisation est utilisée uniquement avec le consentement de l'utilisateur.

- La sélection d'un résultat ouvre la fiche détaillée correspondante.

## 12. KPI

- Temps moyen d'exécution d'une recherche.

- Nombre moyen de recherches par utilisateur.

- Taux de recherches sans résultat.

- Taux de clic vers une fiche véhicule.

- Taux de conversion recherche → réservation.
