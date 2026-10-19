# 1. Objectif

Permettre aux utilisateurs autorisés d'accéder à leur compte Wayicar de manière sécurisée tout en protégeant les données personnelles et les transactions.

# 2. Parcours utilisateur

- Écran 1 : Connexion

- Écran 2 : Saisie téléphone ou e-mail

- Écran 3 : Saisie du mot de passe

- Écran 4 : Authentification réussie

- Option : Mot de passe oublié

- Option : Authentification OTP

- Option Phase 2 : Google / Apple

# 3. Workflow

Connexion → Identifiant → Mot de passe → Tableau de bord  
ou  
Connexion → Mot de passe oublié → OTP → Nouveau mot de passe → Connexion

# 4. Catalogue des fonctionnalités

| ID            | Nom                     | Priorité | Phase   | Description                       |
|---------------|-------------------------|----------|---------|-----------------------------------|
| FUNC-AUTH-001 | Connexion               | Must     | MVP     | Connexion par téléphone ou e-mail |
| FUNC-AUTH-002 | Validation identifiant  | Must     | MVP     | Vérifie l'existence du compte     |
| FUNC-AUTH-003 | Validation mot de passe | Must     | MVP     | Contrôle du mot de passe          |
| FUNC-AUTH-004 | Authentification OTP    | Should   | MVP     | Connexion via OTP                 |
| FUNC-AUTH-005 | Mot de passe oublié     | Must     | MVP     | Réinitialisation sécurisée        |
| FUNC-AUTH-006 | Verrouillage temporaire | Must     | MVP     | Blocage après 5 échecs            |
| FUNC-AUTH-007 | Déconnexion             | Must     | MVP     | Fin de session                    |
| FUNC-AUTH-008 | Gestion des sessions    | Should   | Phase 2 | Liste et révocation des sessions  |
| FUNC-AUTH-009 | Connexion Google        | Could    | Phase 2 | OAuth Google                      |
| FUNC-AUTH-010 | Connexion Apple         | Could    | Phase 2 | OAuth Apple                       |

# 5. Règles métier

- RM-AUTH-001 : Le compte est verrouillé 15 minutes après 5 échecs successifs.

- RM-AUTH-002 : Toute connexion est journalisée.

- cRM-AUTH-003 : Les mots de passe sont stockés de manière chiffrée ou haché.

- RM-AUTH-004 : Une session expirée nécessite une nouvelle authentification pour le retrait d’argent et la validation d’une location.

- RM-AUTH-005 : Les utilisateurs suspendus ne peuvent pas se connecter.

# 6. Permissions

| Action                                | Visiteur | Utilisateur | Admin |
|---------------------------------------|----------|-------------|-------|
| Se connecter                          | ✔        | ✔           | ✔     |
| Réinitialiser son mot de passe        |          | ✔           | ✔     |
| Déconnecter un autre utilisateur      |          |             | ✔     |
| Consulter l'historique des connexions |          |             | ✔     |

# 7. Cas d'erreur

- Identifiant inconnu.

- Mot de passe incorrect.

- Compte verrouillé.

- Compte suspendu.

- OTP expiré.

# 8. Critères d'acceptation

- Given un compte valide, When les identifiants sont corrects, Then l'utilisateur accède à son tableau de bord.

- Given 5 échecs successifs, When une nouvelle tentative est effectuée, Then le compte est temporairement verrouillé.

- Given une demande de réinitialisation, When l'OTP est validé, Then un nouveau mot de passe peut être défini.
