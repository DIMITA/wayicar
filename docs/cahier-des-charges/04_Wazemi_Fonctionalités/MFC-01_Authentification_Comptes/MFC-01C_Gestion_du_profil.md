# MFC-01C – Gestion du profil

## 1. Objectif

Permettre à chaque utilisateur de gérer l'ensemble de ses informations personnelles, préférences et documents non sensibles afin de maintenir un profil complet, fiable et à jour.

Le profil doit être unique, partagé entre les rôles Conducteur et Propriétaire, et servir de base aux autres modules (KYC, Réservation, Paiement, Avis, etc.).

## 2. Parcours utilisateur

- Écran 1 : Tableau de bord

- Écran 2 : Mon profil

- Écran 3 : Informations personnelles

- Écran 4 : Coordonnées

- Écran 5 : Photo de profil

- Écran 6 : Langue et préférences

- Écran 7 : Notifications

- Écran 8 : Sauvegarde

- Écran 9 : Confirmation

## 3. Workflow

Connexion

↓

Tableau de bord

↓

Mon Profil

↓

Modifier les informations

↓

Validation

↓

Enregistrement

↓

Confirmation

## 4. Catalogue des fonctionnalités

| **ID**        | **Nom**                          | **Priorité** | **Phase** | **Description**                            |
|---------------|----------------------------------|--------------|-----------|--------------------------------------------|
| FUNC-PROF-001 | Consulter son profil             | Must         | MVP       | Afficher toutes les informations du profil |
| FUNC-PROF-002 | Modifier nom                     | Must         | MVP       | Modifier le nom                            |
| FUNC-PROF-003 | Modifier prénom                  | Must         | MVP       | Modifier le prénom                         |
| FUNC-PROF-004 | Modifier photo                   | Must         | MVP       | Téléverser une photo                       |
| FUNC-PROF-005 | Modifier date de naissance       | Must         | MVP       | Mise à jour contrôlée                      |
| FUNC-PROF-006 | Modifier adresse                 | Must         | MVP       | Adresse complète                           |
| FUNC-PROF-007 | Modifier ville                   | Must         | MVP       | Ville de résidence                         |
| FUNC-PROF-008 | Modifier téléphone secondaire    | Should       | MVP       | Numéro alternatif                          |
| FUNC-PROF-009 | Modifier email                   | Must         | MVP       | Vérification obligatoire                   |
| FUNC-PROF-010 | Préférences de langue            | Should       | MVP       | Français / Anglais                         |
| FUNC-PROF-011 | Préférences de notifications     | Must         | MVP       | Push, SMS, WhatsApp, Email                 |
| FUNC-PROF-012 | Photo de couverture              | Could        | Phase 2   | Personnalisation                           |
| FUNC-PROF-013 | Ajouter une biographie           | Should       | Phase 2   | Présentation utilisateur                   |
| FUNC-PROF-014 | Modifier le mot de passe         | Must         | MVP       | Sécurisation du compte                     |
| FUNC-PROF-015 | Historique des modifications     | Should       | Phase 2   | Journal des changements                    |
| FUNC-PROF-016 | Désactiver son compte            | Must         | MVP       | Désactivation volontaire                   |
| FUNC-PROF-017 | Télécharger ses données          | Should       | Phase 2   | Export des données personnelles            |
| FUNC-PROF-018 | Supprimer son compte             | Must         | Phase 2   | Suppression avec délai de rétractation     |
| FUNC-PROF-019 | Gérer les appareils connectés    | Should       | Phase 2   | Liste des sessions                         |
| FUNC-PROF-020 | Vérifier la complétude du profil | Must         | MVP       | Calcul d'un pourcentage de complétude      |

## 5. Règles métier

- **RM-PROF-001** : Un utilisateur possède un seul profil, quel que soit son rôle.

- **RM-PROF-002** : Toute modification d'email nécessite une nouvelle validation.

- **RM-PROF-003** : Le numéro principal est utilisé pour l'authentification.

- **RM-PROF-004** : Les champs obligatoires doivent être renseignés avant la première réservation.

- **RM-PROF-005** : Les modifications importantes sont journalisées.

- **RM-PROF-006** : La suppression ou desactivation d'un compte est impossible si une réservation est en cours.

## 6. Permissions

| **Action**                                | **Visiteur** | **Conducteur** | **Propriétaire** | **Admin** |
|-------------------------------------------|--------------|----------------|------------------|-----------|
| Consulter son profil                      | ✖            | ✔              | ✔                | ✔         |
| Modifier son profil                       | ✖            | ✔              | ✔                | ✔         |
| Modifier le profil d'un autre utilisateur | ✖            | ✖              | ✖                | ✔         |
| Désactiver son compte                     | ✖            | ✔              | ✔                | ✖         |
| Supprimer son compte                      | ✖            | ✔              | ✔                | ✖         |
| Désactiver un compte                      | ✖            | ✖              | ✖                | ✔         |
| Supprimer un compte                       | ✖            | ✖              | ✖                | ✔         |

## 7. Cas d'erreur

| **ID**       | **Cas**                       | **Résultat**                |
|--------------|-------------------------------|-----------------------------|
| ERR-PROF-001 | Email invalide                | Refus de sauvegarde         |
| ERR-PROF-002 | Téléphone déjà utilisé        | Refus de modification       |
| ERR-PROF-003 | Image trop volumineuse        | Demande de compression      |
| ERR-PROF-004 | Format de photo non supporté  | Refus du fichier            |
| ERR-PROF-005 | Champs obligatoires manquants | Sauvegarde impossible       |
| ERR-PROF-006 | Réseau indisponible           | Nouvelle tentative proposée |

## 8. Critères d'acceptation

- **ACC-PROF-001** : *Given* un utilisateur connecté, *When* il modifie son profil avec des données valides, *Then* les modifications sont enregistrées.

- **ACC-PROF-002** : *Given* une nouvelle adresse email, *When* elle est enregistrée, *Then* une vérification est exigée avant son utilisation.

- **ACC-PROF-003** : *Given* un utilisateur avec un profil incomplet, *When* il tente une première réservation, *Then* le système lui demande de compléter les informations obligatoires.

- **ACC-PROF-004** : *Given* un utilisateur ayant une réservation active, *When* il demande la suppression de son compte, *Then* la demande est refusée jusqu'à la fin de la réservation.

Ce module est conçu pour s'intégrer au **Master Functional Catalogue** et servir de base aux développements, aux tests QA et à la création du backlog Agile.
