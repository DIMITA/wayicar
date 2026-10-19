# MFC-05E – Check-in / Check-out (Prise en charge et restitution)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                            |
|-------------|--------------------------------------------------------|
| Référence   | MFC-05E                                                |
| Domaine     | Réservations                                           |
| Priorité    | Critique                                               |
| Acteurs     | Locataire, Propriétaire, Administrateur                |
| Dépendances | MFC-05A à MFC-05D, MFC-06 Messagerie, MFC-07 Paiements |

## 2. Objectif

Encadrer la remise et la restitution du véhicule par un processus numérique garantissant la traçabilité, la sécurité et la collecte des preuves nécessaires en cas de litige.

## 3. Périmètre fonctionnel

- Check-in numérique avant le départ.

- Check-out numérique au retour.

- État des lieux d'entrée et de sortie.

- Prise de photos et vidéos horodatées.

- Relevé du kilométrage et du niveau de carburant ou de batterie.

- Signature électronique des parties.

- Déclaration d'anomalies, dommages ou objets oubliés.

- Synchronisation avec les paiements et les litiges.

## 4. Données collectées

- Date, heure et géolocalisation.

- Photos/vidéos du véhicule.

- Kilométrage.

- Niveau de carburant ou de batterie.

- État intérieur et extérieur.

- Accessoires remis (clés, documents, équipements).

- Signatures électroniques.

- Commentaires et réserves.

## 5. Workflow principal

1.  Ouverture de la réservation le jour du départ.

2.  Réalisation du check-in avec état des lieux.

3.  Validation et signature des deux parties.

4.  Début officiel de la location.

5.  Au retour, réalisation du check-out.

6.  Comparaison automatique des états d'entrée et de sortie.

7.  Clôture de la réservation ou ouverture d'un dossier d'incident.

## 6. Règles métier

- Le check-in est obligatoire avant le démarrage de la location.

- Le check-out est obligatoire pour clôturer la réservation.

- Les photos sont horodatées et associées à la réservation.

- Les dommages constatés au retour sont comparés à l'état initial.

- Les frais supplémentaires éventuels suivent les règles de validation de la plateforme.

## 7. Statuts

| Statut                  | Description                    |
|-------------------------|--------------------------------|
| En attente de check-in  | Avant remise du véhicule       |
| Check-in effectué       | Location prête à démarrer      |
| Location en cours       | Véhicule remis                 |
| En attente de check-out | Restitution attendue           |
| Check-out effectué      | Location terminée              |
| Incident déclaré        | Analyse ou traitement en cours |

## 8. Cas d'erreur

- Photos manquantes ou illisibles.

- Signature absente.

- Écart de kilométrage incohérent.

- Retard de restitution.

- Absence d'une des parties.

## 9. Permissions

| Action                         | Locataire | Propriétaire | Administrateur |
|--------------------------------|-----------|--------------|----------------|
| Effectuer le check-in          | Oui       | Oui          | Oui            |
| Effectuer le check-out         | Oui       | Oui          | Oui            |
| Déclarer un dommage            | Oui       | Oui          | Oui            |
| Valider ou corriger un dossier | Non       | Non          | Oui            |

## 10. Notifications

- Check-in à réaliser.

- Check-in validé.

- Check-out à réaliser.

- Retard de restitution.

- Incident ou dommage déclaré.

## 11. Exigences non fonctionnelles

- Fonctionnement optimisé sur mobile.

- Mode hors ligne avec synchronisation différée (Phase 2).

- Horodatage et géolocalisation sécurisés.

- Stockage sécurisé des médias et signatures.

## 12. Critères d'acceptation

- Le check-in ne peut être clôturé sans les éléments obligatoires.

- Le check-out compare automatiquement les états d'entrée et de sortie.

- Les preuves sont associées à la réservation.

- Les incidents déclenchent le workflow de gestion des litiges.

## 13. KPI

- Taux de check-in réalisés numériquement.

- Taux de check-out réalisés numériquement.

- Nombre d'incidents détectés à la restitution.

- Temps moyen de réalisation d'un état des lieux.

- Taux de litiges après restitution.
