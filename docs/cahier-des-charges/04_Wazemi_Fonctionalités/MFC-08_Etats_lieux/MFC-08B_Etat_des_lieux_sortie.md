# MFC-08B – État des lieux de sortie

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-08B                                 |
| Domaine     | États des lieux                         |
| Priorité    | Critique                                |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-08A, MFC-05E, MFC-05H               |

## 2. Objectif

Documenter l'état du véhicule lors de sa restitution afin de comparer automatiquement les écarts avec l'état d'entrée, d'identifier les dommages éventuels et de clôturer la réservation ou d'ouvrir un litige.

## 3. Périmètre fonctionnel

- Création de l'état des lieux de sortie.

- Inspection intérieure et extérieure.

- Photos et vidéos de restitution.

- Relevé du kilométrage.

- Relevé du carburant ou de la batterie.

- Inventaire des clés, documents et accessoires.

- Déclaration des nouveaux dommages et réserves.

- Signature électronique des parties.

- Comparaison avec l'état des lieux d'entrée.

## 4. Données collectées

- Date, heure et géolocalisation.

- Kilométrage final.

- Niveau de carburant ou batterie.

- État intérieur et extérieur.

- Photos et vidéos horodatées.

- Accessoires restitués.

- Commentaires et réserves.

- Signatures électroniques.

## 5. Workflow principal

1.  Ouverture du check-out.

2.  Inspection guidée du véhicule.

3.  Capture des preuves.

4.  Saisie des relevés et réserves.

5.  Comparaison automatique avec l'état d'entrée.

6.  Validation et signature.

7.  Clôture de la réservation ou ouverture d'un litige.

## 6. Règles métier

- L'état des lieux de sortie est obligatoire pour clôturer la réservation.

- Les preuves doivent être horodatées.

- Les écarts sont automatiquement signalés.

- Après validation, le document devient immuable.

- Les anomalies peuvent déclencher une retenue de caution ou un litige.

## 7. Statuts

| Statut        | Description                    |
|---------------|--------------------------------|
| Brouillon     | En préparation                 |
| À valider     | En attente des signatures      |
| Validé        | État des lieux officiel        |
| Litige ouvert | Écarts nécessitant une analyse |
| Archivé       | Conservé avec la réservation   |

## 8. Cas d'erreur

- Photos obligatoires manquantes.

- Kilométrage incohérent.

- Accessoires manquants.

- Signature absente.

- Synchronisation incomplète.

## 9. Permissions

| Action                    | Locataire | Propriétaire | Administrateur |
|---------------------------|-----------|--------------|----------------|
| Créer                     | Oui       | Oui          | Oui            |
| Ajouter des preuves       | Oui       | Oui          | Oui            |
| Signer                    | Oui       | Oui          | Oui            |
| Modifier après validation | Non       | Non          | Oui            |

## 10. Notifications

- État des lieux de sortie à réaliser.

- Validation requise.

- État des lieux validé.

- Nouveaux dommages détectés.

- Litige ouvert.

## 11. Exigences non fonctionnelles

- Optimisé pour mobile.

- Stockage sécurisé des médias.

- Horodatage et géolocalisation.

- Mode hors ligne avec synchronisation différée (Phase 2).

## 12. Critères d'acceptation

- Tous les champs obligatoires sont complétés.

- Les signatures sont enregistrées.

- Les écarts sont comparés avec l'état d'entrée.

- Les preuves sont archivées et liées à la réservation.

## 13. KPI

- Taux d'états des lieux de sortie réalisés.

- Temps moyen de restitution.

- Nombre moyen de nouveaux dommages détectés.

- Taux de litiges après restitution.

- Taux de signatures complètes.
