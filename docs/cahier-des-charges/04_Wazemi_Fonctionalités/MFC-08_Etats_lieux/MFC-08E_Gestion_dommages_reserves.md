# MFC-08E – Gestion des dommages et réserves

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                         |
|-------------|-----------------------------------------------------|
| Référence   | MFC-08E                                             |
| Domaine     | États des lieux                                     |
| Priorité    | Critique                                            |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur    |
| Dépendances | MFC-08A à MFC-08D, MFC-05H Litiges, MFC-06C Caution |

## 2. Objectif

Gérer l'identification, la qualification, la documentation et le suivi des dommages et réserves constatés lors des états des lieux afin de faciliter leur traitement et, si nécessaire, l'ouverture d'un litige ou une retenue sur caution.

## 3. Périmètre fonctionnel

- Déclaration des dommages.

- Ajout de réserves par les parties.

- Classification par type et gravité.

- Association de preuves (photos, vidéos, documents).

- Estimation des coûts de réparation.

- Validation ou contestation.

- Suivi de la résolution.

- Transmission vers les modules Litiges, Paiement et Assurance.

## 4. Types de dommages

- Rayures et bosses.

- Bris de glace.

- Dommages intérieurs.

- Pneumatiques et jantes.

- Accessoires manquants.

- Carburant ou batterie.

- Kilométrage excédentaire.

- Nettoyage insuffisant.

- Autres incidents.

## 5. Workflow principal

1.  Constat du dommage ou formulation d'une réserve.

2.  Ajout des preuves et commentaires.

3.  Qualification de la gravité.

4.  Estimation financière.

5.  Validation ou contestation par les parties.

6.  Ouverture éventuelle d'un litige.

7.  Clôture et archivage.

## 6. Règles métier

- Chaque dommage est lié à une réservation et à un état des lieux.

- Les réserves sont horodatées et signées lorsqu'elles sont acceptées.

- Les dommages peuvent être classés comme mineurs, majeurs ou critiques.

- Les coûts estimés peuvent être révisés après expertise.

- Les dommages validés alimentent automatiquement les workflows de caution, paiement ou assurance.

## 7. Statuts

| Statut     | Description                 |
|------------|-----------------------------|
| Déclaré    | Signalé                     |
| À analyser | En attente de qualification |
| Contesté   | Désaccord entre les parties |
| Validé     | Confirmé                    |
| Résolu     | Traitement terminé          |
| Archivé    | Conservé                    |

## 8. Cas d'erreur

- Preuves insuffisantes.

- Doublon de déclaration.

- Estimation impossible.

- Réserve incomplète.

- Échec de synchronisation.

## 9. Permissions

| Action                  | Locataire | Propriétaire | Support | Administrateur |
|-------------------------|-----------|--------------|---------|----------------|
| Déclarer un dommage     | Oui       | Oui          | Oui     | Oui            |
| Ajouter des preuves     | Oui       | Oui          | Oui     | Oui            |
| Valider un dommage      | Non       | Oui          | Oui     | Oui            |
| Modifier les catégories | Non       | Non          | Non     | Oui            |

## 10. Notifications

- Dommage déclaré.

- Réserve ajoutée.

- Validation requise.

- Litige ouvert.

- Dossier résolu.

## 11. Exigences non fonctionnelles

- Traçabilité complète.

- Intégrité des preuves.

- Compatibilité avec l'analyse IA (Phase 2).

- Archivage sécurisé.

## 12. Critères d'acceptation

- Chaque dommage est documenté avec des preuves.

- Les réserves sont historisées.

- Les statuts évoluent selon le workflow.

- Les modules Litiges et Caution reçoivent les informations nécessaires.

## 13. KPI

- Nombre de dommages déclarés.

- Taux de contestation.

- Temps moyen de résolution.

- Montant moyen estimé des réparations.

- Taux de dossiers clos sans litige.
