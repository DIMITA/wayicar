# MFC-07C – Gestion des avenants

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-07C                                 |
| Domaine     | Contrats                                |
| Priorité    | Élevée                                  |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-05 Réservations, MFC-07A, MFC-07B   |

## 2. Objectif

Gérer les avenants contractuels générés à la suite d'une modification de réservation ou d'une évolution des conditions de location, tout en garantissant la traçabilité juridique.

## 3. Périmètre fonctionnel

- Création automatique ou manuelle d'un avenant.

- Mise à jour des dates, tarifs, options ou lieux.

- Comparaison avec le contrat initial.

- Signature électronique des avenants.

- Versionnement et archivage.

- Historique des modifications.

## 4. Déclencheurs

- Prolongation de réservation.

- Modification des dates ou horaires.

- Ajout ou suppression d'options.

- Modification tarifaire.

- Accord amiable entre les parties.

- Décision administrative exceptionnelle.

## 5. Workflow principal

1.  Modification validée de la réservation.

2.  Détection des impacts contractuels.

3.  Génération automatique de l'avenant.

4.  Notification des parties.

5.  Signature électronique de l'avenant.

6.  Archivage et rattachement au contrat d'origine.

## 6. Règles métier

- Chaque avenant est rattaché à un contrat existant.

- Les avenants sont numérotés séquentiellement.

- Le contrat initial reste inchangé.

- Un avenant signé devient immuable.

- Toutes les versions sont conservées.

## 7. Statuts

| Statut    | Description    |
|-----------|----------------|
| Brouillon | Préparation    |
| À signer  | En attente     |
| Signé     | Applicable     |
| Refusé    | Non applicable |
| Archivé   | Conservé       |

## 8. Cas d'erreur

- Contrat introuvable.

- Conflit de version.

- Échec de génération.

- Signature incomplète.

- Archivage impossible.

## 9. Permissions

| Action             | Locataire | Propriétaire | Administrateur |
|--------------------|-----------|--------------|----------------|
| Consulter          | Oui       | Oui          | Oui            |
| Signer             | Oui       | Oui          | Oui            |
| Télécharger        | Oui       | Oui          | Oui            |
| Créer manuellement | Non       | Non          | Oui            |

## 10. Notifications

- Avenant généré.

- Signature requise.

- Avenant signé.

- Refus d'avenant.

- Nouvelle version disponible.

## 11. Exigences non fonctionnelles

- Traçabilité complète.

- Versionnement automatique.

- Archivage sécurisé.

- Recherche rapide des avenants.

## 12. Critères d'acceptation

- L'avenant est généré à partir des modifications validées.

- Il est correctement lié au contrat initial.

- Les signatures sont enregistrées.

- L'historique des versions est conservé.

## 13. KPI

- Nombre d'avenants générés.

- Délai moyen de signature.

- Taux d'acceptation.

- Nombre moyen d'avenants par réservation.

- Taux d'échec de génération.
