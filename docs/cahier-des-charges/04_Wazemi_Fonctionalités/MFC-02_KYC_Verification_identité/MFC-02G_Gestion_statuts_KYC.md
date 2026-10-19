# MFC-02G – Gestion des statuts KYC

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                   |
|-------------|-----------------------------------------------|
| Référence   | MFC-02G                                       |
| Domaine     | KYC & Gouvernance                             |
| Priorité    | Critique                                      |
| Acteurs     | Utilisateur, Support, Administrateur, Système |
| Dépendances | MFC-02A à MFC-02F                             |

## 2. Objectif

Définir le cycle de vie des dossiers KYC et les règles de transition entre les différents statuts afin d'assurer un traitement cohérent, traçable et conforme.

## 3. Statuts KYC

| Statut                                | Description                  | Actions autorisées               |
|---------------------------------------|------------------------------|----------------------------------|
| Non commencé                          | Aucun document transmis      | Créer un dossier                 |
| En cours                              | Documents en cours d'analyse | Compléter le dossier             |
| Informations complémentaires requises | Des éléments sont manquants  | Téléverser de nouveaux documents |
| Revue manuelle                        | Analyse par un opérateur     | Attendre la décision             |
| Validé                                | KYC approuvé                 | Accès aux fonctionnalités        |
| Suspendu                              | Validation suspendue         | Accès limité                     |
| Expiré                                | Renouvellement requis        | Soumettre de nouveaux documents  |
| Refusé                                | KYC rejeté                   | Introduire un recours            |
| Révoqué                               | Validation retirée           | Nouveau parcours KYC             |

## 4. Workflow

1.  Création du dossier KYC.

2.  Transmission des documents.

3.  Contrôles automatiques.

4.  Revue manuelle si nécessaire.

5.  Décision (Validation, Refus ou Demande de compléments).

6.  Suivi du statut jusqu'à expiration ou révocation.

## 5. Règles métier

- Chaque dossier possède un statut unique à un instant donné.

- Chaque changement de statut est historisé avec date, heure et auteur.

- Le statut 'Validé' est requis pour publier un véhicule ou effectuer une réservation lorsque le KYC est obligatoire.

- Un statut 'Expiré' déclenche une demande de renouvellement.

- Une révocation entraîne la suspension des fonctionnalités concernées.

## 6. Transitions autorisées

- Non commencé → En cours

- En cours → Informations complémentaires requises

- En cours → Revue manuelle

- En cours → Validé

- Revue manuelle → Validé

- Revue manuelle → Refusé

- Validé → Expiré

- Validé → Suspendu

- Validé → Révoqué

- Refusé → En cours (nouveau dossier)

## 7. Notifications

- Changement de statut.

- Demande de documents complémentaires.

- Validation du KYC.

- Expiration prochaine ou effective.

- Suspension ou révocation.

## 8. Permissions

| Action                     | Utilisateur | Support | Administrateur |
|----------------------------|-------------|---------|----------------|
| Consulter le statut        | Oui         | Oui     | Oui            |
| Changer un statut          | Non         | Non     | Oui            |
| Demander des compléments   | Non         | Oui     | Oui            |
| Révoquer un KYC            | Non         | Non     | Oui            |
| Réactiver après validation | Non         | Non     | Oui            |

## 9. Exigences non fonctionnelles

- Journal d'audit inviolable.

- Synchronisation en temps réel du statut.

- Conservation de l'historique selon la politique de rétention.

- Contrôle d'accès basé sur les rôles.

## 10. Critères d'acceptation

- Chaque transition respecte les règles métier.

- Tout changement de statut est historisé.

- L'utilisateur reçoit une notification à chaque changement significatif.

- Les fonctionnalités sont automatiquement activées ou restreintes selon le statut.

## 11. KPI

- Nombre de dossiers par statut.

- Délai moyen avant validation.

- Taux de dossiers en revue manuelle.

- Taux de renouvellement après expiration.

- Taux de révocation.
