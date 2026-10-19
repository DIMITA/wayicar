# 1. Objectif

Permettre à un nouvel utilisateur de créer un compte Wayicar de manière simple, sécurisée et évolutive. Le processus prépare la vérification KYC et permet à un même utilisateur de devenir conducteur, propriétaire ou les deux.

# 2. Parcours utilisateur

- Écran 1 : Bienvenue (Créer un compte / Se connecter)

- Écran 2 : Choix du rôle (Conducteur, Propriétaire ou Les deux)

- Écran 3 : Saisie du numéro de téléphone

- Écran 4 : Vérification OTP

- Écran 5 : Adresse e-mail

- Écran 6 : Création du mot de passe

- Écran 7 : Informations personnelles

- Écran 8 : Acceptation des CGU et de la politique de confidentialité

- Écran 9 : Confirmation et accès au tableau de bord

# 3. Workflow

Accueil → Créer un compte → Téléphone/Email → OTP → Mot de passe → Informations personnelles → Acceptation des CGU → Compte créé → Tableau de bord →Choix du rôle

# 4. Catalogue des fonctionnalités

| ID           | Nom                  | Priorité | Phase   | Description                                  |
|--------------|----------------------|----------|---------|----------------------------------------------|
| FUNC-ACC-001 | Créer un compte      | Must     | MVP     | Création d'un nouveau compte utilisateur.    |
| FUNC-ACC-002 | Validation OTP       | Must     | MVP     | Vérification du numéro par code OTP.         |
| FUNC-ACC-003 | Unicité téléphone    | Must     | MVP     | Empêche les doublons.                        |
| FUNC-ACC-004 | Validation email     | Must     | MVP     | Contrôle du format et de l'unicité.          |
| FUNC-ACC-005 | Choix du rôle        | Must     | MVP     | Conducteur, propriétaire ou les deux.        |
| FUNC-ACC-006 | Création du profil   | Must     | MVP     | Création automatique du profil et du wallet. |
| FUNC-ACC-007 | Acceptation CGU      | Must     | MVP     | Consentement obligatoire.                    |
| FUNC-ACC-008 | Journalisation       | Should   | MVP     | Traçabilité des inscriptions.                |
| FUNC-ACC-009 | Modification du rôle | Should   | Phase 2 | Ajout du rôle propriétaire ultérieurement.   |
| FUNC-ACC-010 | Bienvenue            | Could    | MVP     | Notification de bienvenue.                   |

# 5. Règles métier

- RM-001 : Un numéro de téléphone ne peut être associé qu'à un seul compte actif.

- RM-002 : L'adresse e-mail doit être unique.

- RM-003 : Le téléphone/E-mail doit être vérifié avant activation.

- RM-004 : Le KYC est obligatoire avant la première réservation ou publication.

- RM-005 : Les CGU doivent être acceptées.

- RM-006 : Un utilisateur peut cumuler les rôles Conducteur et Propriétaire.

# 6. Permissions

| Action                   | Visiteur                                                   | Conducteur | Propriétaire | Admin |
|--------------------------|------------------------------------------------------------|------------|--------------|-------|
| Créer un compte          | ✔                                                          |            |              | ✔     |
| Modifier son profil      |                                                            | ✔          | ✔            | ✔     |
| Modifier un autre compte |                                                            |            |              | ✔     |
| Désactiver un compte     |                                                            | ✔\*        | ✔\*          | ✔     |
| \*                       | Sous condition d’absence de litige ou de location en cours |            |              |       |

# 7. Cas d'erreur

- OTP invalide ou expiré.

- Téléphone déjà utilisé.

- Adresse e-mail déjà enregistrée.

- Mot de passe insuffisamment robuste.

- CGU non acceptées.

# 8. Critères d'acceptation

- Given un visiteur, When il renseigne toutes les informations obligatoires, Then le compte est créé.

- Given un téléphone déjà existant, When une nouvelle inscription est tentée, Then la création est refusée.

- Given un conducteur existant, When il souhaite devenir propriétaire, Then il peut activer ce rôle sans créer un nouveau compte.
