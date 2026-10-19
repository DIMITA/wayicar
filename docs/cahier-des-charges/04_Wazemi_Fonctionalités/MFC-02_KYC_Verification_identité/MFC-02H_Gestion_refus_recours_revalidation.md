# MFC-02H – Gestion des refus, recours et revalidation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-02H                                                 |
| Domaine     | KYC & Gestion des litiges de vérification               |
| Priorité    | Critique                                                |
| Acteurs     | Utilisateur, Support, Équipe Conformité, Administrateur |
| Dépendances | MFC-02A à MFC-02G                                       |

## 2. Objectif

Définir le processus de gestion des dossiers KYC refusés, des demandes de recours, des compléments documentaires et de la revalidation afin de garantir un traitement équitable, traçable et conforme.

## 3. Périmètre fonctionnel

- Notification des refus.

- Affichage d'un motif générique ou détaillé selon la politique de sécurité.

- Téléversement de documents complémentaires.

- Demande de recours.

- Réexamen manuel du dossier.

- Revalidation après correction ou renouvellement.

## 4. Motifs de refus

- Document expiré.

- Document illisible ou incomplet.

- Incohérence avec l'identité déclarée.

- Suspicion de falsification.

- Échec du contrôle biométrique.

- Permis invalide ou catégorie insuffisante.

- Justificatifs insuffisants.

- Fraude présumée.

## 5. Workflow

1.  Notification du refus.

2.  Consultation du statut par l'utilisateur.

3.  Dépôt de nouveaux documents ou demande de recours.

4.  Analyse automatique puis revue manuelle si nécessaire.

5.  Décision : validation, nouveau refus ou demande d'informations complémentaires.

6.  Mise à jour du statut KYC et notification.

## 6. Règles métier

- Chaque refus doit être historisé.

- Un recours peut être limité en nombre ou dans le temps selon la politique Wayicar.

- Les nouveaux documents remplacent les anciennes versions tout en conservant l'historique.

- La revalidation suit les mêmes contrôles qu'une première validation.

- Les décisions des administrateurs doivent être justifiées.

## 7. Statuts

| Statut                | Description                                       |
|-----------------------|---------------------------------------------------|
| Refusé                | Dossier rejeté                                    |
| Recours en cours      | Réexamen demandé                                  |
| Compléments requis    | Documents supplémentaires attendus                |
| Revalidation en cours | Nouvelle analyse                                  |
| Validé                | Dossier approuvé                                  |
| Refus définitif       | Aucun nouveau recours autorisé selon la politique |

## 8. Permissions

| Action                | Utilisateur | Support    | Administrateur |
|-----------------------|-------------|------------|----------------|
| Consulter le motif    | Oui         | Oui        | Oui            |
| Déposer un recours    | Oui         | Assistance | Non            |
| Ajouter des documents | Oui         | Assistance | Non            |
| Décider du recours    | Non         | Non        | Oui            |
| Clôturer un dossier   | Non         | Non        | Oui            |

## 9. Notifications

- Refus du dossier.

- Documents complémentaires requis.

- Recours reçu.

- Recours accepté.

- Recours rejeté.

- Revalidation terminée.

## 10. Exigences non fonctionnelles

- Journal d'audit complet.

- Traçabilité des versions de documents.

- Protection des données personnelles.

- Contrôle d'accès basé sur les rôles.

## 11. Critères d'acceptation

- Un utilisateur peut déposer un recours après un refus.

- Chaque recours est historisé.

- Les nouveaux documents déclenchent une nouvelle analyse.

- Le statut est mis à jour automatiquement après décision.

## 12. KPI

- Nombre de recours déposés.

- Taux de recours acceptés.

- Délai moyen de traitement d'un recours.

- Taux de revalidation réussie.

- Nombre de refus définitifs.
