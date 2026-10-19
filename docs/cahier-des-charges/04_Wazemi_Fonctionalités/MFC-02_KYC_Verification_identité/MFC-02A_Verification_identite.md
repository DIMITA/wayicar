# MFC-02A – Vérification de l'identité

Documents concernés : Carte Nationale d'Identité (CNI), Passeport, Carte de séjour  
Projet : Wayicar

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-02A                                               |
| Domaine     | KYC & Vérification d'identité                         |
| Priorité    | Critique                                              |
| Acteurs     | Utilisateur, Fournisseur KYC, Support, Administrateur |
| Dépendances | MFC-01A à MFC-01E, MFC-02                             |

## 2. Objectif

Permettre la vérification fiable de l'identité des utilisateurs avant toute activité sensible sur Wayicar afin de limiter la fraude, l'usurpation d'identité et de satisfaire les exigences réglementaires.

## 3. Périmètre

- Téléversement de la CNI, du passeport ou de la carte de séjour.

- Capture recto/verso lorsque nécessaire.

- Contrôle de lisibilité et d'authenticité.

- Extraction automatique des données (OCR).

- Vérification des dates de validité.

- Validation automatique puis revue manuelle si nécessaire.

## 4. Données collectées

- Nom et prénom

- Date de naissance

- Nationalité

- Numéro du document

- Date de délivrance

- Date d'expiration

- Autorité émettrice

- Photographie du document

- Pays d'émission

## 5. Workflow principal

1.  Connexion de l'utilisateur.

2.  Ouverture du parcours KYC.

3.  Choix du type de document.

4.  Capture ou téléchargement des images.

5.  Contrôle qualité (netteté, cadrage, luminosité).

6.  OCR et vérification automatique.

7.  Détection d'altération ou falsification.

8.  Décision : Validé / Revue manuelle / Refusé.

9.  Notification de l'utilisateur.

## 6. Règles métier

- Seuls les documents officiels en cours de validité sont acceptés.

- Les images doivent être en couleur et parfaitement lisibles.

- Les documents expirés sont refusés.

- Un document ne peut être associé qu'à un seul compte actif sauf dérogation documentée.

- Une nouvelle vérification est requise en cas de modification d'identité ou d'expiration.

## 7. Statuts

| Statut              | Description                               |
|---------------------|-------------------------------------------|
| En attente          | Document non soumis                       |
| Analyse automatique | Contrôles en cours                        |
| Revue manuelle      | Décision d'un opérateur requise           |
| Validé              | Identité confirmée                        |
| Refusé              | Document non conforme                     |
| À renouveler        | Document expiré ou proche de l'expiration |

## 8. Cas de rejet

- Document expiré.

- Document illisible.

- Document tronqué.

- Suspicion de falsification.

- Données incohérentes.

- Document non reconnu.

- Doublon détecté.

## 9. Permissions

| Action                       | Utilisateur | Support | Admin |
|------------------------------|-------------|---------|-------|
| Déposer un document          | Oui         | Non     | Non   |
| Consulter le statut          | Oui         | Oui     | Oui   |
| Valider manuellement         | Non         | Non     | Oui   |
| Refuser un dossier           | Non         | Non     | Oui   |
| Demander un nouveau document | Non         | Oui     | Oui   |

## 10. Notifications

- Document reçu.

- Analyse en cours.

- Informations complémentaires requises.

- Identité validée.

- Identité refusée avec motif générique.

- Renouvellement de document nécessaire.

## 11. Exigences non fonctionnelles

- Transmission chiffrée de bout en bout.

- Stockage sécurisé des documents.

- Journalisation complète des décisions.

- Respect des exigences de protection des données.

- Disponibilité cible : 99,9 %.

## 12. Critères d'acceptation

- Un document valide permet d'obtenir le statut 'Validé'.

- Un document expiré est rejeté.

- Une image illisible déclenche une nouvelle demande.

- Toutes les décisions sont historisées.

- L'utilisateur est notifié à chaque changement de statut.

## 13. KPI

- Taux de validation automatique.

- Taux de revue manuelle.

- Taux de refus.

- Délai moyen de validation.

- Nombre de documents expirés.
