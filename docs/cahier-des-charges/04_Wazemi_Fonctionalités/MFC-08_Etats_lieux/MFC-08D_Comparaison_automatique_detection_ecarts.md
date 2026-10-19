# MFC-08D – Comparaison automatique et détection des écarts

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-08D                                          |
| Domaine     | États des lieux                                  |
| Priorité    | Élevée                                           |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur |
| Dépendances | MFC-08A, MFC-08B, MFC-08C, MFC-05H               |

## 2. Objectif

Comparer automatiquement les états des lieux d'entrée et de sortie afin d'identifier les différences, qualifier les anomalies et préparer les dossiers de litige ou de retenue de caution.

## 3. Périmètre fonctionnel

- Comparaison des photos et vidéos.

- Comparaison du kilométrage.

- Comparaison du niveau de carburant ou batterie.

- Contrôle des accessoires.

- Détection des nouveaux dommages.

- Calcul des écarts de kilométrage.

- Génération d'un rapport de comparaison.

- Création automatique d'un dossier d'anomalie.

## 4. Éléments comparés

- Carrosserie et vitrages.

- Jantes et pneumatiques.

- Habitacle.

- Coffre et accessoires.

- Kilométrage.

- Carburant ou batterie.

- Documents et clés.

- Photos, vidéos et annotations.

## 5. Workflow principal

1.  Clôture de l'état des lieux de sortie.

2.  Chargement des preuves d'entrée et de sortie.

3.  Comparaison automatique des données.

4.  Qualification des écarts.

5.  Génération du rapport de comparaison.

6.  Validation ou ouverture d'un litige.

## 6. Règles métier

- Seuls les écarts significatifs génèrent une alerte.

- Les seuils de tolérance sont configurables.

- Les résultats IA sont proposés comme aide à la décision et peuvent être validés ou corrigés par un utilisateur autorisé.

- Chaque anomalie est liée à une réservation.

- Le rapport final est archivé avec les preuves.

## 7. Statuts

| Statut        | Description          |
|---------------|----------------------|
| Aucun écart   | Comparaison conforme |
| Écart détecté | Analyse requise      |
| Validé        | Écart confirmé       |
| Rejeté        | Faux positif         |
| Litige ouvert | Traitement en cours  |

## 8. Cas d'erreur

- Photos insuffisantes pour comparaison.

- Preuves manquantes.

- Échec du moteur de comparaison.

- Écart de données incohérent.

- Rapport non généré.

## 9. Permissions

| Action                  | Locataire | Propriétaire | Support | Administrateur |
|-------------------------|-----------|--------------|---------|----------------|
| Consulter le rapport    | Oui       | Oui          | Oui     | Oui            |
| Valider un écart        | Non       | Oui          | Oui     | Oui            |
| Rejeter un faux positif | Non       | Oui          | Oui     | Oui            |
| Modifier les seuils     | Non       | Non          | Non     | Oui            |

## 10. Notifications

- Comparaison terminée.

- Écart détecté.

- Litige recommandé.

- Rapport disponible.

## 11. Exigences non fonctionnelles

- Comparaison en moins de 30 secondes pour un dossier standard.

- Traçabilité complète des décisions.

- Support IA explicable.

- Archivage sécurisé des rapports.

## 12. Critères d'acceptation

- Les écarts sont correctement identifiés.

- Le rapport est généré automatiquement.

- Chaque anomalie est liée aux preuves correspondantes.

- Les décisions sont historisées.

## 13. KPI

- Taux de détection des écarts.

- Taux de faux positifs.

- Temps moyen de comparaison.

- Nombre de litiges créés automatiquement.

- Taux de validation des détections IA.
