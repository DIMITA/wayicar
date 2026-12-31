# MFC-01 · Compléments : second facteur, données personnelles

## Second facteur (MFC-13A, équipe seulement)

| Route | Effet |
|---|---|
| `GET /me/mfa` | État |
| `POST /me/mfa` | Secret et adresse `otpauth://` pour une application de codes (TOTP) |
| `POST /me/mfa/confirm` `{ code }` | Active et rend 8 codes de secours, montrés une seule fois |
| `DELETE /me/mfa` | Désactive |

À la connexion, `mfaCode` accompagne `/auth/login` ou `/auth/login/otp/verify`. Erreurs : `401 MFA_REQUIRED`, `401 MFA_CODE_INVALID` (compte dans le verrouillage), `403 MFA_STAFF_ONLY`. Avec `STAFF_MFA_REQUIRED=true` (toujours vrai en production), un membre de l'équipe sans second facteur garde son compte mais perd ses droits d'équipe : `403 MFA_SETUP_REQUIRED`.

## Données personnelles (MFC-12M)

| Route | Effet |
|---|---|
| `POST /me/data-export` `{ password }` | Fichier de toutes ses données |
| `DELETE /me` `{ password }` | Suppression du compte par anonymisation |

La suppression est refusée avec une location ou un litige en cours, de l'argent sur le compte (`409 BALANCE_NOT_EMPTY`), une alerte de conformité ouverte, un gel de preuves ou un rôle d'équipe. Réservations, contrats, factures, écritures et pièces KYC restent le temps légal (D-106).
