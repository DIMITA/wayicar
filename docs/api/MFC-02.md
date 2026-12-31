# API MFC-02 · KYC et vérification d'identité

Contrat pour l'application mobile et le back-office. Toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.

Dépôts de pièces (`POST /me/kyc/documents/identity`, `/driving-licence`, `/selfie`) : en-tête `Idempotency-Key` accepté, pour qu'un envoi répété après une coupure réseau ne crée pas de seconde pièce (règles : [MFC-03](MFC-03.md#double-envoi--en-tête-idempotency-key)).

Phase 1 : vérification **manuelle**. Tout dossier complet transmis passe en `MANUAL_REVIEW` et attend un opérateur (SLA cible 24 h, paramètre `kyc.reviewSlaHours`).

## Statuts du dossier (`status`, et `kycStatus` de `GET /me`)

| Statut | Signification | Ce que l'app doit proposer |
|---|---|---|
| `NOT_STARTED` | Aucun dossier transmis | Démarrer la vérification, déposer les documents |
| `IN_PROGRESS` | Contrôles en cours (transitoire, quasi jamais visible en phase 1) | Attente |
| `MANUAL_REVIEW` | En revue par un opérateur | Attente, « nous vous informerons » |
| `INFO_REQUIRED` | Compléments demandés | Afficher `userMessage`, redemander les documents de `requestedDocuments`, puis renvoyer |
| `VERIFIED` | Identité vérifiée | Réservation / publication ouvertes |
| `SUSPENDED` | Validation suspendue par un administrateur | Accès limité, contacter le support |
| `EXPIRED` | Un document a expiré | Renvoyer les documents listés dans `gaps.expired`, puis renvoyer le dossier |
| `REJECTED` | Refusé | Afficher `rejection.message`. Deux voies : renvoyer de nouveaux documents (puis `submit`) ou contester (`appeal`) si `appeal.allowed` |
| `APPEAL_PENDING` | Recours en cours d'examen | Attente |
| `REVOKED` | Validation retirée | Nouveau parcours complet : tous les documents sont à renvoyer |
| `REJECTED_FINAL` | Refus définitif | Plus aucune action possible, contacter le support |

Un utilisateur ne peut réserver ou publier qu'au statut `VERIFIED` (RM-004).

## Documents

Types : `IDENTITY`, `DRIVING_LICENCE`, `SELFIE`.
Documents requis (`requiredDocuments`) selon les rôles : conducteur → les trois ; propriétaire seul → `IDENTITY` + `SELFIE`.

Statut d'un document (`documents[].status`) :

| Statut | Signification |
|---|---|
| `DRAFT` | Déposé, pas encore transmis |
| `IN_REVIEW` | Transmis, en examen |
| `ACCEPTED` | Validé |
| `REJECTED` | À remplacer (refus, demande de compléments, révocation) |

Déposer un document du même type remplace le précédent (l'ancien est conservé côté serveur pour l'historique).
Le dépôt n'est possible qu'aux statuts `NOT_STARTED`, `INFO_REQUIRED`, `EXPIRED`, `REJECTED`, `REVOKED`.

Fichiers : JPEG, PNG, WebP (détectés par leur contenu, pas l'extension) ; PDF accepté pour la pièce d'identité et le permis, **pas** pour le selfie. 8 Mo maximum par fichier (`kyc.documentMaxBytes`). Les fichiers sont chiffrés au repos et ne sont jamais accessibles par URL publique.

## Endpoints utilisateur

### `GET /me/kyc`

Réponse `200` :

```json
{
  "status": "INFO_REQUIRED",
  "requiredDocuments": ["IDENTITY", "DRIVING_LICENCE", "SELFIE"],
  "documents": [
    {
      "id": "uuid",
      "type": "IDENTITY",
      "kind": "NATIONAL_ID",
      "status": "REJECTED",
      "documentNumberLast4": "7890",
      "issuingCountry": "BJ",
      "nationality": "BJ",
      "firstName": "Awa",
      "lastName": "Koné",
      "birthDate": "1990-04-12",
      "issueDate": "2022-03-01",
      "expiryDate": "2032-02-28",
      "issuingAuthority": null,
      "categories": [],
      "restrictions": null,
      "sides": ["FRONT", "BACK"],
      "createdAt": "2026-10-19T10:00:00.000Z"
    }
  ],
  "gaps": { "missing": [], "expired": [], "toReplace": ["IDENTITY"] },
  "canSubmit": false,
  "rejection": null,
  "requestedDocuments": ["IDENTITY"],
  "userMessage": "Le recto de votre CNI est flou. Reprenez la photo bien à plat.",
  "appeal": { "allowed": false, "deadline": null },
  "lockedUntil": null,
  "submittedAt": "2026-10-19T10:00:00.000Z",
  "verifiedAt": null,
  "expiresOn": null
}
```

- `gaps` : ce qui empêche l'envoi. `missing` = jamais déposé, `expired` = déposé mais expiré, `toReplace` = refusé, à redéposer.
- `canSubmit` : vrai si le statut permet l'envoi, qu'aucun manque n'existe et que le parcours n'est pas verrouillé.
- `rejection` : `{ code, message }` aux statuts `REJECTED` et `REJECTED_FINAL`. Codes possibles : `DOCUMENT_EXPIRED`, `DOCUMENT_UNREADABLE`, `IDENTITY_MISMATCH`, `BIOMETRIC_FAILURE`, `LICENCE_INVALID`, `INSUFFICIENT_PROOF`, `UNABLE_TO_VERIFY` (motif volontairement générique : afficher le message et le contact support).
- `appeal` : `allowed` et `deadline` (date limite du recours, 30 jours après le refus par défaut ; un seul recours par défaut).
- `lockedUntil` : non nul quand le parcours est suspendu après trop d'échecs de selfie (3 par défaut, 24 h). Désactiver les dépôts jusqu'à cette date.
- `expiresOn` : date (AAAA-MM-JJ) d'expiration du premier document du dossier validé. Une relance est envoyée 30 jours avant.

### `GET /kyc/requirements`

Exigences lues dans les paramètres (MFC-16) : l'app les affiche au lieu de les coder en dur. Authentifié.

```json
{
  "reviewSlaHours": 24,
  "acceptedLicenceCategories": ["B"],
  "requiredDocuments": { "driver": ["IDENTITY", "DRIVING_LICENCE", "SELFIE"], "owner": ["IDENTITY", "SELFIE"] },
  "files": {
    "maxBytes": 8388608,
    "documentMimeTypes": ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    "selfieMimeTypes": ["image/jpeg", "image/png", "image/webp"]
  },
  "appeal": { "maxAppeals": 1, "windowDays": 30 }
}
```

- `reviewSlaHours` : délai de revue annoncé (`kyc.reviewSlaHours`), à afficher après la transmission (« réponse sous 24 h »).
- `acceptedLicenceCategories` : le permis doit comporter **au moins une** de ces catégories (`422 LICENCE_CATEGORY_INSUFFICIENT` sinon).
- `files` : taille maximale par fichier (`kyc.documentMaxBytes`, `413 FILE_TOO_LARGE` au-delà) ; types reconnus par leur contenu, pas leur extension (`415 FILE_TYPE_UNSUPPORTED`). Le selfie n'accepte pas le PDF.

### `POST /me/kyc/documents/identity`

`multipart/form-data`. Fichiers : `front` (obligatoire), `back` (obligatoire sauf passeport).

| Champ | Obligatoire | Format |
|---|---|---|
| `kind` | oui | `NATIONAL_ID`, `PASSPORT`, `RESIDENCE_PERMIT` |
| `documentNumber` | oui | 3 à 30 lettres, chiffres, espaces ou tirets |
| `issuingCountry` | oui | ISO 3166 alpha-2 (`BJ`) |
| `nationality` | non | ISO alpha-2 |
| `firstName`, `lastName` | oui | 1 à 100 caractères, tels qu'imprimés sur la pièce |
| `birthDate` | oui | `AAAA-MM-JJ` |
| `issueDate` | non | `AAAA-MM-JJ` |
| `expiryDate` | oui | `AAAA-MM-JJ` |
| `issuingAuthority` | non | 150 caractères max |

Réponse `201` : un objet document (voir `documents[]`). Le numéro complet n'est jamais renvoyé ni stocké en clair.

### `POST /me/kyc/documents/driving-licence`

`multipart/form-data`. Fichiers : `front` et `back` (obligatoires).

| Champ | Obligatoire | Format |
|---|---|---|
| `documentNumber` | oui | comme ci-dessus |
| `issuingCountry` | oui | ISO alpha-2 |
| `firstName`, `lastName` | oui | tels qu'imprimés sur le permis |
| `issueDate` | oui | `AAAA-MM-JJ` |
| `expiryDate` | oui | `AAAA-MM-JJ` |
| `categories` | oui | `"B"` ou `"A,B"` (ou champ répété). La catégorie `B` est exigée |
| `restrictions` | non | 255 caractères max |

Réponse `201` : document.

### `POST /me/kyc/documents/selfie`

`multipart/form-data`, fichier `file` (image uniquement). Réponse `201` : document.

### `POST /me/kyc/submit`

Sans corps. Transmet le dossier. Réponse `200` : même forme que `GET /me/kyc`, en principe `status: "MANUAL_REVIEW"`.

**Pièce ajoutée par un compte vérifié** (un propriétaire qui veut louer ajoute son permis) : au statut `VERIFIED`, les pièces listées dans `gaps` peuvent être déposées puis transmises par cette même route. Le compte **reste `VERIFIED`** pendant l'examen ; seul l'administrateur accepte ou refuse la pièce, et l'usager en est prévenu. Les pièces déjà acceptées ne sont pas modifiables (`409 KYC_DOCUMENTS_LOCKED`).

### `POST /me/kyc/appeal`

Corps : `{ "message": "10 à 1 000 caractères" }`. Possible au statut `REJECTED` si `appeal.allowed`.
Les documents refusés et ceux déposés depuis repartent en examen. Réponse `200` : `status: "APPEAL_PENDING"`.

### Erreurs côté utilisateur

| HTTP | `code` | `message` |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Messages des champs (ex. « Les dates doivent être au format AAAA-MM-JJ. ») |
| 400 | `KYC_DOCUMENT_SIDE_MISSING` | « Ajoutez la photo du recto de votre document. » / « Ajoutez la photo du verso de votre document. » `details.sides` |
| 400 | `FILE_REQUIRED` | « Prenez votre selfie puis réessayez. » |
| 409 | `KYC_DOCUMENTS_LOCKED` | « Votre dossier est en cours d’examen, validé ou clos : vous ne pouvez pas modifier vos documents. » |
| 409 | `KYC_TRANSITION_FORBIDDEN` | « Cette action n'est pas possible au statut actuel du dossier. » |
| 409 | `KYC_APPEAL_LIMIT_REACHED` | « Vous avez déjà utilisé le recours prévu pour ce dossier. » |
| 409 | `KYC_APPEAL_WINDOW_CLOSED` | « Le délai pour contester ce refus est dépassé. » |
| 409 | `KYC_STATUS_CHANGED` | « Le dossier a été modifié entre-temps. Rechargez-le puis réessayez. » |
| 409 | `IDENTITY_LOCKED` | Sur `PATCH /me` : « Votre identité est en cours de vérification ou vérifiée : contactez le support pour modifier vos nom, prénom ou date de naissance. » |
| 413 | `FILE_TOO_LARGE` | « Fichier trop volumineux (8 Mo maximum). Compressez-le puis réessayez. » |
| 415 | `FILE_TYPE_UNSUPPORTED` | « Format non supporté. Utilisez une photo JPEG, PNG, WebP ou un PDF. » (selfie : « Format de selfie non supporté. Utilisez JPEG, PNG ou WebP. ») |
| 422 | `DOCUMENT_EXPIRED` | « Ce document est expiré. Envoyez un document en cours de validité. » |
| 422 | `DOCUMENT_DATES_INVALID` | « Les dates du document sont incohérentes. Vérifiez les dates de délivrance et d’expiration. » |
| 422 | `LICENCE_CATEGORY_INSUFFICIENT` | « Votre permis doit comporter la catégorie B pour louer une voiture. » |
| 422 | `KYC_INCOMPLETE` | « Votre dossier est incomplet. Ajoutez les documents manquants ou expirés avant de l’envoyer. » `details: { missing, expired, toReplace }` |
| 429 | `KYC_TEMPORARILY_LOCKED` | « Trop de tentatives de vérification ont échoué. Votre parcours est suspendu temporairement : réessayez plus tard. » `details.lockedUntil` |

### Erreur renvoyée par les autres modules : `KYC_REQUIRED`

Réservation (MFC-05) et publication (MFC-03) appellent `KycGate.assertVerified`. En cas de refus : `403`, `code: "KYC_REQUIRED"`,
`details: { status, purpose: "BOOKING" | "LISTING", missingDocuments }`. Messages :
« Vérifiez votre identité et votre permis de conduire pour réserver un véhicule. » / « Vérifiez votre identité pour publier un véhicule. »
L'app doit rediriger vers le parcours KYC. `missingDocuments` non vide sur un compte `VERIFIED` = propriétaire validé sans permis qui veut réserver.

### Notifications envoyées (SMS + e-mail en phase 1)

Dossier reçu, compléments requis (avec le message de l'opérateur), identité vérifiée, refus (motif générique), refus définitif, recours reçu / accepté / rejeté, suspension, réactivation, révocation, document expiré, relance avant expiration.

## Back-office (`/admin/kyc`)

Rôles : `SUPPORT` et `ADMIN` consultent et demandent des compléments ; seul `ADMIN` valide, refuse, clôt, suspend, réactive, révoque (MFC-02 §8). Personne ne traite son propre dossier (`403 KYC_SELF_REVIEW_FORBIDDEN`). Toute décision exige un motif (RG-KYC-05).

| Méthode | Route | Rôles | Corps | Effet |
|---|---|---|---|---|
| GET | `/admin/kyc/files?status=MANUAL_REVIEW,APPEAL_PENDING` | Support, Admin | — | File d'attente (par défaut ces deux statuts), du plus ancien au plus récent. `[{ id, userId, firstName, lastName, status, submittedAt, anomalies, overdue }]` |
| GET | `/admin/kyc/files/:id` | Support, Admin | — | Détail : identité du compte, `anomalies`, documents en vigueur et versions remplacées avec `images[].url`, historique complet |
| GET | `/admin/kyc/documents/:documentId/FRONT\|BACK` | Support, Admin | — | Image déchiffrée (`Cache-Control: no-store`, PDF en téléchargement). Chaque accès est journalisé |
| POST | `/admin/kyc/files/:id/request-info` | Support, Admin | `{ documents: ["SELFIE"], message }` | → `INFO_REQUIRED`, documents cités à remplacer, `message` montré à l'utilisateur |
| POST | `/admin/kyc/files/:id/approve` | Admin | `{ comment }` | → `VERIFIED` |
| POST | `/admin/kyc/files/:id/reject` | Admin | `{ reason, comment, final? }` | → `REJECTED`, ou `REJECTED_FINAL` si `final` ou au 3e refus |
| POST | `/admin/kyc/files/:id/close` | Admin | `{ comment }` | `REJECTED` → `REJECTED_FINAL` |
| POST | `/admin/kyc/files/:id/suspend` | Admin | `{ comment }` | `VERIFIED` → `SUSPENDED` |
| POST | `/admin/kyc/files/:id/reactivate` | Admin | `{ comment }` | `SUSPENDED` → `VERIFIED` |
| POST | `/admin/kyc/files/:id/revoke` | Admin | `{ comment }` | `VERIFIED` → `REVOKED`, toutes les pièces à renvoyer |
| POST | `/admin/kyc/maintenance/expiry` | Admin | — | Expire les dossiers échus et envoie les relances. Réponse `{ expired, reminded }` (en attendant un planificateur) |

`reason` : `DOCUMENT_EXPIRED`, `DOCUMENT_UNREADABLE`, `IDENTITY_MISMATCH`, `SUSPECTED_FORGERY`, `BIOMETRIC_FAILURE`, `LICENCE_INVALID`, `INSUFFICIENT_PROOF`, `SUSPECTED_FRAUD`.
`anomalies` (signalées, jamais bloquantes) : `NAME_MISMATCH_PROFILE`, `BIRTH_DATE_MISMATCH_PROFILE`, `NAME_MISMATCH_LICENCE`, `DUPLICATE_DOCUMENT` (même numéro de pièce sur un autre compte actif ; une validation malgré tout vaut dérogation documentée par le motif).
Les réponses des décisions renvoient le détail du dossier. Le statut `IN_PROGRESS` d'un dossier non décidable renvoie `409 KYC_TRANSITION_FORBIDDEN`.

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `kyc.requiredDocuments.driver` | `IDENTITY`, `DRIVING_LICENCE`, `SELFIE` |
| `kyc.requiredDocuments.owner` | `IDENTITY`, `SELFIE` |
| `kyc.requiredLicenceCategories` | `B` |
| `kyc.documentMaxBytes` | 8 Mo |
| `kyc.maxRejectionsBeforeFinal` | 3 |
| `kyc.maxAppeals` | 1 |
| `kyc.appealWindowDays` | 30 |
| `kyc.maxSelfieFailures` / `kyc.selfieFailureLockHours` | 3 / 24 |
| `kyc.expiryReminderDays` | 30 |
| `kyc.reviewSlaHours` | 24 |
