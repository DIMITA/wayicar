# MFC-04E – Comparaison des véhicules

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                         |
|-------------|-------------------------------------|
| Référence   | MFC-04E                             |
| Domaine     | Recherche & Catalogue               |
| Priorité    | Élevée                              |
| Acteurs     | Visiteur, Locataire, Administrateur |
| Dépendances | MFC-03, MFC-04A à MFC-04D           |

## 2. Objectif

Permettre aux utilisateurs de comparer plusieurs véhicules côte à côte afin de choisir l'offre la plus adaptée selon le prix, les caractéristiques, les équipements et les conditions de location.

## 3. Périmètre fonctionnel

- Comparaison de 2 à 4 véhicules simultanément.

- Ajout et retrait rapide depuis les résultats de recherche ou la fiche véhicule.

- Affichage côte à côte des caractéristiques.

- Mise en évidence des différences.

- Accès direct à la réservation.

## 4. Critères de comparaison

- Prix par jour et coût estimé de la réservation.

- Marque, modèle, année et catégorie.

- Transmission, carburant, autonomie (VE), consommation.

- Nombre de places, coffre, kilométrage inclus.

- Équipements et options.

- Localisation et distance.

- Note moyenne, nombre d'avis et statut du propriétaire.

- Conditions d'annulation, dépôt de garantie et services inclus.

## 5. Workflow principal

1.  Ajout d'un véhicule à la comparaison.

2.  Ajout d'autres véhicules (maximum configurable).

3.  Affichage du tableau comparatif.

4.  Filtrage des critères affichés.

5.  Sélection du véhicule retenu.

6.  Accès à la réservation.

## 6. Règles métier

- Le nombre maximal de véhicules comparés est configurable (4 par défaut).

- Les véhicules indisponibles restent comparables mais sont identifiés comme non réservables.

- Les prix sont recalculés selon les dates sélectionnées.

- Les données affichées sont synchronisées avec les fiches véhicules.

## 7. États

| État            | Description                         |
|-----------------|-------------------------------------|
| Vide            | Aucun véhicule sélectionné          |
| En comparaison  | Comparatif affiché                  |
| Limite atteinte | Nombre maximal de véhicules atteint |
| Erreur          | Impossible de charger le comparatif |

## 8. Permissions

| Action                   | Visiteur | Utilisateur | Administrateur |
|--------------------------|----------|-------------|----------------|
| Ajouter à la comparaison | Oui      | Oui         | Oui            |
| Retirer un véhicule      | Oui      | Oui         | Oui            |
| Lancer une réservation   | Oui      | Oui         | Oui            |
| Configurer les critères  | Non      | Non         | Oui            |

## 9. Notifications

- Limite de comparaison atteinte.

- Un véhicule comparé n'est plus disponible.

- Comparatif mis à jour après modification d'une annonce.

## 10. Exigences non fonctionnelles

- Affichage du comparatif en moins de 2 secondes.

- Responsive sur mobile, tablette et web.

- Synchronisation en temps réel des prix et disponibilités.

- Export du comparatif en PDF (Phase 2).

## 11. Critères d'acceptation

- Le comparatif affiche correctement les différences entre les véhicules.

- Les prix tiennent compte des dates sélectionnées.

- Les données correspondent aux fiches véhicules.

- Un clic sur un véhicule ouvre sa fiche ou la réservation.

## 12. KPI

- Taux d'utilisation du comparateur.

- Nombre moyen de véhicules comparés.

- Taux de conversion Comparaison → Réservation.

- Critères les plus consultés.

- Temps moyen passé sur le comparateur.
