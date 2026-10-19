# MFC-08A – État des lieux d'entrée

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                         |
|-------------|-----------------------------------------------------|
| Référence   | MFC-08A                                             |
| Domaine     | États des lieux                                     |
| Priorité    | Critique                                            |
| Acteurs     | Locataire, Propriétaire, Administrateur             |
| Dépendances | MFC-05E Check-in, MFC-03 Véhicules, MFC-07 Contrats |

## 2. Objectif

Documenter de manière fiable l'état du véhicule avant le début de la location afin de constituer une référence incontestable pour la restitution et la gestion des litiges.

## 3. Périmètre fonctionnel

- Création de l'état des lieux d'entrée.

- Inspection extérieure et intérieure.

- Prise de photos et vidéos.

- Relevé du kilométrage.

- Relevé du niveau de carburant ou de batterie.

- Inventaire des clés, documents et accessoires.

- Déclaration des dommages existants.

- Signature électronique des parties.

## 4. Données collectées

- Date et heure.

- Géolocalisation.

- Immatriculation et véhicule.

- Kilométrage.

- Niveau de carburant ou batterie.

- État intérieur et extérieur.

- Photos et vidéos horodatées.

- Commentaires et réserves.

- Signatures des parties.

## 5. Workflow principal

1.  Ouverture du check-in.

2.  Inspection guidée du véhicule.

3.  Capture des preuves (photos/vidéos).

4.  Saisie des relevés et réserves.

5.  Validation par le propriétaire et le locataire.

6.  Signature électronique.

7.  Archivage et démarrage de la location.

## 6. Règles métier

- L'état des lieux doit être réalisé avant le début de la location.

- Les photos obligatoires doivent être présentes avant validation.

- Les données sont horodatées et associées à la réservation.

- Après signature, l'état des lieux devient non modifiable.

- Toute anomalie constatée est reprise dans le dossier de réservation.

## 7. Statuts

| Statut    | Description                  |
|-----------|------------------------------|
| Brouillon | En cours de préparation      |
| À valider | En attente des signatures    |
| Validé    | État des lieux officiel      |
| Refusé    | Validation refusée           |
| Archivé   | Conservé avec la réservation |

## 8. Cas d'erreur

- Photos obligatoires manquantes.

- Kilométrage incohérent.

- Signature absente.

- Connexion interrompue pendant la saisie.

- Données incomplètes.

## 9. Permissions

| Action                    | Locataire | Propriétaire | Administrateur |
|---------------------------|-----------|--------------|----------------|
| Créer                     | Oui       | Oui          | Oui            |
| Ajouter des preuves       | Oui       | Oui          | Oui            |
| Signer                    | Oui       | Oui          | Oui            |
| Modifier après validation | Non       | Non          | Oui            |

## 10. Notifications

- État des lieux à compléter.

- Validation requise.

- État des lieux validé.

- Anomalie détectée.

## 11. Exigences non fonctionnelles

- Fonctionnement optimisé sur mobile.

- Mode hors ligne avec synchronisation différée (Phase 2).

- Horodatage sécurisé.

- Stockage chiffré des médias.

## 12. Critères d'acceptation

- Tous les champs obligatoires sont renseignés.

- Les signatures sont enregistrées.

- Les preuves sont archivées.

- L'état des lieux est lié à la réservation.

## 13. KPI

- Taux d'états des lieux complétés.

- Temps moyen de réalisation.

- Nombre moyen de photos.

- Taux de signatures complètes.

- Nombre d'anomalies détectées avant départ.
