# MFC-04B – Recherche avancée et filtres

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                           |
|-------------|---------------------------------------|
| Référence   | MFC-04B                               |
| Domaine     | Recherche & Catalogue                 |
| Priorité    | Critique                              |
| Acteurs     | Locataire, Visiteur, Administrateur   |
| Dépendances | MFC-03 Gestion des véhicules, MFC-04A |

## 2. Objectif

Permettre aux utilisateurs d'affiner leurs recherches grâce à des filtres avancés et des options de tri afin de trouver rapidement le véhicule correspondant à leurs besoins.

## 3. Périmètre fonctionnel

- Filtres multicritères combinables.

- Tri dynamique des résultats.

- Sauvegarde des filtres favoris (utilisateur connecté).

- Réinitialisation rapide des filtres.

- Mise à jour des résultats en temps réel.

- Affichage du nombre de résultats par filtre.

## 4. Filtres disponibles

- Prix minimum / maximum.

- Catégorie (citadine, SUV, berline, utilitaire, etc.).

- Marque et modèle.

- Transmission (manuelle, automatique).

- Carburant (essence, diesel, hybride, électrique).

- Nombre de places.

- Kilométrage inclus.

- Distance par rapport à l'utilisateur.

- Note moyenne et nombre d'avis.

- Équipements (GPS, climatisation, CarPlay, siège bébé, etc.).

- Livraison disponible.

- Annulation gratuite.

- Réservation instantanée.

## 5. Options de tri

- Pertinence.

- Prix croissant / décroissant.

- Distance.

- Note des utilisateurs.

- Nouveautés.

- Popularité.

## 6. Workflow principal

1.  Affichage des résultats de recherche.

2.  Application d'un ou plusieurs filtres.

3.  Recalcul instantané des résultats.

4.  Modification ou suppression des filtres.

5.  Sélection d'un mode de tri.

6.  Consultation d'une fiche véhicule.

## 7. Règles métier

- Tous les filtres sont combinables.

- Le tri s'applique uniquement aux résultats filtrés.

- Les filtres actifs restent visibles.

- Les critères peuvent être sauvegardés pour les utilisateurs connectés.

- Les résultats sont recalculés sans rechargement complet de la page lorsque possible.

## 8. Cas d'erreur

- Aucun résultat ne correspond aux critères.

- Valeurs de prix incohérentes.

- Filtre indisponible.

- Erreur de synchronisation des résultats.

## 9. Permissions

| Action                             | Visiteur | Utilisateur | Administrateur |
|------------------------------------|----------|-------------|----------------|
| Utiliser les filtres               | Oui      | Oui         | Oui            |
| Sauvegarder des filtres            | Non      | Oui         | Oui            |
| Réinitialiser les filtres          | Oui      | Oui         | Oui            |
| Configurer les filtres disponibles | Non      | Non         | Oui            |

## 10. Notifications

- Recherche affinée.

- Aucun résultat trouvé.

- Filtres sauvegardés.

## 11. Exigences non fonctionnelles

- Application des filtres en moins d'une seconde pour les cas courants.

- Interface responsive mobile et web.

- Indexation optimisée pour les recherches multicritères.

- Accessibilité conforme aux bonnes pratiques.

## 12. Critères d'acceptation

- Les filtres réduisent correctement les résultats.

- Le tri modifie l'ordre des annonces conformément au critère choisi.

- Les filtres sauvegardés sont restaurés à la prochaine connexion.

- Le système gère correctement l'absence de résultat.

## 13. KPI

- Taux d'utilisation des filtres.

- Filtres les plus utilisés.

- Temps moyen de réponse.

- Taux de recherches sans résultat.

- Taux de conversion après utilisation des filtres.
