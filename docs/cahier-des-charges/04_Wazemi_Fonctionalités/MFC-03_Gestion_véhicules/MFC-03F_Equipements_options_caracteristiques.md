# MFC-03F – Équipements, options et caractéristiques

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-03F                                 |
| Domaine     | Gestion des véhicules                   |
| Priorité    | Élevée                                  |
| Acteurs     | Propriétaire, Locataire, Administrateur |
| Dépendances | MFC-03A à MFC-03E                       |

## 2. Objectif

Permettre aux propriétaires de renseigner avec précision les équipements, options et caractéristiques techniques des véhicules afin d'améliorer la recherche, la comparaison et la transparence des annonces.

## 3. Périmètre fonctionnel

- Gestion des caractéristiques techniques.

- Ajout d'équipements de série.

- Ajout d'options payantes ou gratuites.

- Configuration d'accessoires disponibles.

- Gestion des règles d'éligibilité de certaines options.

- Synchronisation avec la fiche véhicule.

## 4. Catégories

- Caractéristiques : marque, modèle, année, transmission, carburant, puissance, nombre de places, volume du coffre.

- Confort : climatisation, GPS, Bluetooth, Apple CarPlay, Android Auto, caméra de recul.

- Sécurité : ABS, ESP, airbags, aide au stationnement.

- Électrique : autonomie, type de prise, puissance de recharge.

- Accessoires : siège bébé, galerie, chaînes neige, porte-vélos.

- Services : livraison, plein effectué, nettoyage premium.

## 5. Workflow

1.  Sélection du véhicule.

2.  Choix des équipements et options.

3.  Ajout des accessoires disponibles.

4.  Validation des informations.

5.  Enregistrement et publication.

## 6. Règles métier

- Les caractéristiques obligatoires doivent être renseignées avant publication.

- Les options payantes doivent être associées à un tarif.

- Les équipements affichés doivent correspondre au véhicule réel.

- Les modifications importantes sont historisées.

- Les filtres de recherche utilisent ces informations.

## 7. Statuts

| Statut      | Description                          |
|-------------|--------------------------------------|
| Brouillon   | Configuration en cours               |
| Publié      | Informations visibles                |
| À compléter | Informations obligatoires manquantes |
| Suspendu    | Éléments temporairement masqués      |

## 8. Cas d'erreur

- Option payante sans tarif.

- Caractéristique obligatoire absente.

- Incohérence entre les données techniques.

- Valeur hors limites autorisées.

## 9. Permissions

| Action                    | Propriétaire | Support    | Administrateur |
|---------------------------|--------------|------------|----------------|
| Ajouter/Modifier          | Oui          | Assistance | Oui            |
| Supprimer une option      | Oui          | Assistance | Oui            |
| Valider une configuration | Non          | Non        | Oui            |
| Corriger une fiche        | Non          | Oui        | Oui            |

## 10. Notifications

- Caractéristiques mises à jour.

- Option ajoutée ou supprimée.

- Informations incomplètes détectées.

## 11. Exigences non fonctionnelles

- Catalogue d'équipements configurable par pays.

- Recherche optimisée sur les caractéristiques.

- Historique des modifications.

- Temps d'enregistrement inférieur à 2 secondes.

## 12. Critères d'acceptation

- Les équipements sélectionnés apparaissent sur la fiche véhicule.

- Les filtres de recherche exploitent les caractéristiques.

- Les options payantes sont intégrées au calcul tarifaire.

- Les champs obligatoires sont contrôlés avant publication.

## 13. KPI

- Nombre moyen d'équipements par véhicule.

- Taux de fiches complètes.

- Utilisation des options payantes.

- Nombre de corrections administratives.

- Taux d'utilisation des filtres avancés.
