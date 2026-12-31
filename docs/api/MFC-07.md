# API MFC-07 · Contrats

Contrat pour l'application mobile et le back-office. Toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF, affichés « 35 000 FCFA » dans le document. Instants : ISO 8601 UTC ; les dates écrites dans le contrat sont en heure locale du véhicule.

## Principes

- **Un contrat par réservation** (MFC-07 §6), généré automatiquement quand la réservation devient `CONFIRMED` (paiement vérifié, D-002). Numéro : `CT-` + numéro de réservation sans `WC-` (`WC-7K3M9QXA` → `CT-7K3M9QXA`). Avenants : `CT-7K3M9QXA-A1`, `-A2`…
- **Document = une version figée** : données de la réservation copiées à la génération (parties, véhicule, période, prix, caution, politique d'annulation, règles du propriétaire, version des CGU), modèle publié, PDF reproductible, empreinte SHA-256. Rien n'est recalculé ensuite : un changement de tarif ou d'annonce ne modifie pas un contrat existant.
- **Identité des parties** : nom vérifié par le KYC, type de pièce et **4 derniers chiffres** seulement (jamais le numéro complet), permis du locataire (4 derniers chiffres, catégories, validité).
- **Signature électronique simple** (MFC-07B §16, MVP) : session authentifiée + code SMS à usage unique + case de consentement + empreinte de la version lue, horodatage serveur. Aucun prestataire de signature externe (proposition D-039).
- **Immuable** : le contenu d'un document, son empreinte, son PDF scellé et son statut signé ne peuvent plus changer (triggers PostgreSQL). Journal d'audit et signatures en ajout seul. Fichiers chiffrés (AES-256-GCM) dans le stockage privé, en écriture unique.
- **Modèle par défaut** : tant que l'administration n'a rien publié, un modèle par défaut **« à faire valider par un juriste »** est publié automatiquement. Il ne fait que reprendre les données et les règles déjà appliquées par la plateforme (D-037).
- **Départ** : le check-in (MFC-05E) exige que le contrat **et** chaque avenant en vigueur soient signés par les deux parties, et qu'aucune anomalie d'intégrité ne soit détectée. Les deux cas répondent `409 CONTRACT_NOT_SIGNED` (pré-requis `CONTRACT_SIGNED` non rempli dans `checkInRequirements` de MFC-05) ; l'app distingue l'anomalie par `integrityStatus: "ANOMALY"` du document (ou `fullySigned: false` alors que tous les documents sont `ARCHIVED`) et oriente vers le support.

## Statuts d'un document

| `status` | Signification |
|---|---|
| `TO_SIGN` | Généré, disponible, en attente des deux signatures (« Généré » + « À signer » du cahier : la génération est atomique) |
| `PARTIALLY_SIGNED` | Une partie a signé |
| `SIGNED` | Les deux ont signé ; scellement en cours (transitoire, ou échec d'archivage rattrapé par le balayage) |
| `ARCHIVED` | Signé, scellé (PDF signé + certificat), conservé jusqu'à `retentionUntil` |
| `REFUSED` | Une partie a refusé de signer |
| `EXPIRED` | Délai de signature dépassé (appliqué à la lecture) |
| `CANCELLED` | Processus annulé (réservation annulée, ou décision de l'administration) |
| `SUPERSEDED` | Version obsolète, remplacée par une nouvelle version (ne se signe jamais) |

```
TO_SIGN ──signature──▶ PARTIALLY_SIGNED ──signature──▶ SIGNED ──scellement──▶ ARCHIVED
   │  refus / échéance / annulation          │ idem
   ▼                                         ▼
REFUSED · EXPIRED · CANCELLED          REFUSED · EXPIRED · CANCELLED
TO_SIGN, PARTIALLY_SIGNED, REFUSED, EXPIRED ──nouvelle version──▶ SUPERSEDED
```

`kind` : `CONTRACT` (`sequence: 0`) ou `AMENDMENT` (`sequence` ≥ 1). `version` : 1, 2… pour un même document.

## MFC-07A · Génération et consultation du contrat d'une réservation

### `GET /bookings/:bookingId/contract` → `200`

Parties de la réservation, support, administration (un tiers : `404 CONTRACT_NOT_FOUND`, tentative journalisée). Le contrat est généré à cet appel s'il manque.

```json
{
  "id": "uuid", "number": "CT-7K3M9QXA", "bookingId": "uuid",
  "status": "TO_SIGN", "fullySigned": false, "generationError": null, "role": "RENTER",
  "documents": [{
    "id": "uuid", "contractId": "uuid", "bookingId": "uuid", "bookingReference": "WC-7K3M9QXA",
    "kind": "CONTRACT", "sequence": 0, "version": 1, "number": "CT-7K3M9QXA",
    "title": "Contrat de location de véhicule (modèle par défaut, à faire valider par un juriste)",
    "status": "TO_SIGN", "sha256": "64 hex", "signedSha256": null, "sizeBytes": 4210,
    "generatedAt": "…", "generationReason": "BOOKING_CONFIRMED", "signatureDeadline": "…",
    "signatures": [], "awaiting": ["RENTER", "OWNER"],
    "signedAt": null, "sealedAt": null, "refusedAt": null, "refusalReason": null,
    "expiredAt": null, "cancelledAt": null, "supersededAt": null, "retentionUntil": null,
    "integrityStatus": null, "role": "RENTER", "actions": ["DOWNLOAD", "SIGN", "REFUSE"]
  }],
  "createdAt": "…"
}
```

- `documents` : version active du contrat puis de chaque avenant, dans l'ordre.
- `status` : statut du contrat initial ; `fullySigned` : contrat **et** avenants signés (condition du départ).
- `actions` (à afficher en boutons) : `DOWNLOAD`, `SIGN`, `REFUSE` (partie dont la signature est attendue), `RESEND`, `REGENERATE`, `CANCEL` (staff, selon le rôle).
- `generationReason` : `BOOKING_CONFIRMED`, `BOOKING_CHANGED`, `ADMIN_REGENERATED`, `ADMIN_AMENDMENT`, `REISSUED`.
- `signatures[]` (résumé) : une entrée par signature valable de cette version, dans l'ordre de signature : `{ party: "RENTER" | "OWNER", signerName, signedAt }` (`signerName` : nom figé dans le document au moment de la génération, `signedAt` : horodatage serveur ISO 8601). Le détail de preuve (méthode, empreinte, IP masquée…) est dans `GET /contracts/documents/:id/proof`.
- `retentionUntil` : **date** `AAAA-MM-JJ` (sans heure), fin de conservation, `null` tant que le document n'est pas scellé. Même format dans le résumé, le détail et le dossier de preuve. Les autres champs `…At` sont des instants ISO 8601.
- Erreurs : `404 CONTRACT_NOT_AVAILABLE` (réservation pas encore payée), `503 CONTRACT_GENERATION_FAILED` (`details.reason` : `CONTRACT_TEMPLATE_UNAVAILABLE`, `CONTRACT_DATA_INCOMPLETE`… ; la réservation reste confirmée, le balayage réessaie).

### `GET /contracts/documents/:id` → `200`

Détail d'une version (y compris obsolète, pour l'historique). Les consultations sont journalisées (`VIEWED`) : une ligne par utilisateur et par document par fenêtre de 15 min (`contracts.viewLogWindowMinutes`), pour ne pas créer une ligne à chaque rafraîchissement de l'écran. Ajoute au résumé :

```json
{
  "sections": [{ "title": "Les parties", "body": "Le propriétaire : Koffi Mensah, Passeport (BJ) n° se terminant par 9876…" }],
  "templateVersion": 1,
  "signature": {
    "otpRequired": true,
    "consentText": "J’ai lu le document CT-7K3M9QXA (version 1, empreinte SHA-256 …) et j’accepte de le signer électroniquement."
  },
  "amendment": null,
  "versions": [{ "id": "uuid", "version": 1, "status": "TO_SIGN", "generatedAt": "…", "generationReason": "BOOKING_CONFIRMED", "sha256": "…" }]
}
```

`sections` : texte exact du PDF, pour la prévisualisation avant signature (`body` contient des `\n`). Afficher `sha256` en pied de page de la relecture : il est renvoyé à la signature.

`signature` : ce que la signature exige. `consentText` est le texte **exact** à afficher à côté de la case de consentement (ne pas le recopier en dur dans l'app : il dépend du numéro, de la version et de l'empreinte du document) ; c'est ce texte qui est conservé dans la preuve de signature. `otpRequired` reflète `contracts.signatureOtpRequired` : `false`, l'app ne demande pas de code et `POST …/sign` n'exige pas `code`.

### `GET /contracts/documents/:id/pdf?variant=ORIGINAL|SIGNED` → `200 application/pdf`

Par défaut, le PDF signé s'il existe (document + page « Certificat de signature électronique »), sinon le document présenté. `Content-Disposition: attachment; filename="CT-7K3M9QXA-signe.pdf"` ou `"CT-7K3M9QXA-v1.pdf"`. L'empreinte est revérifiée à chaque téléchargement : un fichier altéré répond `409 CONTRACT_INTEGRITY_ANOMALY` (document bloqué, alerte). Journalisé (`DOWNLOADED`).

Non implémenté : PDF/A (polices standard non incorporées, D-042), multilingue (français seulement).

## MFC-07B · Signature électronique

| Méthode | Route | Corps | Effet |
|---|---|---|---|
| POST | `/contracts/documents/:id/signature-code` | — | `200 { expiresInSeconds, phoneMasked }` : code à 6 chiffres envoyé par SMS au numéro vérifié du signataire |
| POST | `/contracts/documents/:id/sign` | `{ documentSha256, consent: true, code }` | `200` : détail du document après signature |
| POST | `/contracts/documents/:id/refuse` | `{ reason? }` (500 car. max) | `200` : détail complet du document (même forme que `GET /contracts/documents/:id` : `status: "REFUSED"`, `refusedAt`, `refusalReason`, `sections`, `versions`, `signature`…), `actions: ["DOWNLOAD"]` |

Parcours conseillé : afficher `sections`, case de consentement avec `signature.consentText`, bouton « Recevoir le code » (si `signature.otpRequired`), saisie du code, bouton « Signer le contrat ».

- Seules les parties signent (staff : `403 CONTRACT_ACTION_FORBIDDEN`). Ordre libre (signature parallèle).
- La première signature → `PARTIALLY_SIGNED`, l'autre partie est prévenue ; la seconde → `SIGNED` puis aussitôt `ARCHIVED` (PDF scellé, `signedSha256`, `sealedAt`, `retentionUntil`).
- Preuve enregistrée par signature : signataire, rôle, horodatage serveur, empreinte de la version signée, méthode (`SMS_OTP`), téléphone masqué, IP masquée, appareil, session, texte exact du consentement.

| Code | Cas (cahier) |
|---|---|
| `400 OTP_INVALID` | SIG-001 code incorrect (tentatives comptées ; au-delà : `OTP_TOO_MANY_ATTEMPTS`) |
| `400 OTP_EXPIRED` | SIG-002 code expiré (10 min) : redemander un code |
| `429 OTP_RATE_LIMITED` | Un code par minute, 5 par heure ; `details.retryAfterSeconds` : secondes à attendre avant de redemander (compte à rebours du bouton « Recevoir le code ») |
| `422 CONTRACT_SIGNATURE_CODE_REQUIRED` | Code absent |
| `422 CONTRACT_CONSENT_REQUIRED` | `consent` différent de `true` |
| `409 CONTRACT_DOCUMENT_MISMATCH` | `documentSha256` ≠ version à signer : recharger le document |
| `409 CONTRACT_VERSION_OBSOLETE` | SIG-004 version remplacée ; `details.activeDocumentId` = version à charger |
| `409 CONTRACT_SIGNATURE_EXPIRED` | SIG-003 délai dépassé : le support envoie une nouvelle invitation |
| `409 CONTRACT_ALREADY_SIGNED` | Déjà signé par cette partie (ou document signé) |
| `409 CONTRACT_NOT_SIGNABLE` | Document refusé ou annulé |
| `403 KYC_REQUIRED` | SIG-006 identité non vérifiée |
| `409 CONTRACT_SIGNATURE_PHONE_MISSING` | Pas de numéro vérifié |

Les échecs sont journalisés (`SIGNATURE_FAILED`, journal de sécurité `CONTRACT_SIGNATURE_FAILED`), jamais avec le code saisi.

**Délai de signature** (`signatureDeadline`) : contrat et avenant avant départ → départ + 6 h ; avenant pendant la location → génération + 48 h ; au moins 2 h après la génération (D-038). Rappel « Rappel : contrat à signer » 12 h avant l'échéance, aux seules parties qui n'ont pas signé.

**Refus** : le document passe `REFUSED`, les deux parties sont prévenues ; la réservation reste `CONFIRMED`, le départ est impossible, le support reprend le dossier (nouvelle version par `resend`, ou annulation de la réservation : D-041).

**Expiration** : `EXPIRED` à l'échéance (lecture ou balayage), parties prévenues ; même suite que le refus.

**Réservation annulée** : les documents en attente passent `CANCELLED` (sans notification supplémentaire).

## MFC-07C · Avenants

Toute modification appliquée de la réservation (MFC-05C : dates, options, prolongation, une fois acceptée et le complément payé) :

- contrat **pas encore signé** → nouvelle version du contrat (`BOOKING_CHANGED`), l'ancienne est `SUPERSEDED` et ses signatures éventuelles ne valent plus ; notification « Nouvelle version du contrat » ;
- contrat signé → **avenant** `-A1`, `-A2`… (« Avenant à signer ») ; si l'avenant précédent n'est pas encore signé, il est remplacé par une nouvelle version cumulant les modifications.

Le contrat initial reste inchangé. Le détail d'un avenant ajoute :

```json
{
  "amendment": {
    "kind": "EXTENSION",
    "note": null,
    "previousDocumentId": "uuid du dernier document signé",
    "changes": [
      { "field": "period.end", "label": "Fin de location", "before": "04/11/2026 à 09:00", "after": "05/11/2026 à 09:00" },
      { "field": "price.total", "label": "Total payé par le locataire", "before": "175 000 FCFA", "after": "210 000 FCFA" }
    ]
  }
}
```

`kind` : `MODIFICATION`, `EXTENSION`, `ADMIN`. L'avenant se signe exactement comme le contrat. Un avenant en attente bloque le départ ; pendant la location, il se signe sans bloquer le retour.

## MFC-07D · Archivage et conservation

- Archivage automatique à la dernière signature : PDF signé = document présenté + certificat (signataires, horodatages, méthode, IP masquée, empreintes), stocké chiffré, `signedSha256`, `sealedAt`, `retentionUntil` = scellement + 10 ans (`contracts.retentionYears`, D-040).
- Format **PDF/A-2b** : polices et profil de couleurs incorporés, métadonnées XMP. Contrat et document signé contrôlés avec veraPDF. Un ancien document qui n'est pas conforme reste tel quel et ne l'annonce pas.
- Échec d'archivage (SIG-007) : le document reste `SIGNED` (le départ reste possible), alerte `CONTRACT_ARCHIVING_FAILED`, nouvelle tentative au balayage.
- Rien ne se supprime (triggers) ; la suppression ou l'anonymisation en fin de conservation n'est pas implémentée (aucun document n'y arrive avant des années, D-040). Restauration d'archive : sans objet tant que le stockage n'a pas de niveau froid.

## MFC-07E · Consultation et recherche

### `GET /me/contracts` → `{ items, total, page, pageSize }`

Documents en vigueur (version active du contrat et de chaque avenant) dont l'utilisateur est locataire ou propriétaire, du plus récent au plus ancien. Filtres : `kind=CONTRACT|AMENDMENT`, `status=TO_SIGN,PARTIALLY_SIGNED` (liste), `reference` (début du numéro de contrat ou de réservation), `from` / `to` (date de génération, ISO), `page`, `pageSize` (≤ 50). Élément : le résumé de document ci-dessus (`role` : `RENTER` ou `OWNER`).

### Partage par lien temporaire (§3, §6)

| Route | Effet |
|---|---|
| `POST /contracts/documents/:id/shares` | `{ id, url, expiresAt, openings, createdAt }` : `url` n'est rendue qu'ici. Les deux parties sont prévenues |
| `GET /contracts/documents/:id/shares` | Liens encore ouverts que l'on a créés |
| `DELETE /contracts/documents/:id/shares/:shareId` | Ferme un lien |
| `GET /shared/contracts/:token` (public) | Le PDF ; `410 CONTRACT_SHARE_EXPIRED` si le lien est inconnu, fermé ou expiré |

Durée : 72 h (`contracts.shareLinkHours`). Création, ouverture et fermeture sont au journal du contrat.

## MFC-07F · Modèles de contrats (`/admin/contract-templates`)

Support : consultation ; administration : gestion. Chaque action est journalisée (`CONTRACT_TEMPLATE_CHANGED`).

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/admin/contract-templates?type=RENTAL\|AMENDMENT&status=PUBLISHED,DRAFT` | staff | Liste |
| GET | `/admin/contract-templates/variables/:type` | staff | `[{ name, label, required }]` |
| GET | `/admin/contract-templates/:id` | staff | Modèle |
| GET | `/admin/contract-templates/:id/preview` | staff | `{ title, sections }` rendu avec des données fictives |
| POST | `/admin/contract-templates` | admin | `201` brouillon : `{ fromTemplateId }` (nouvelle version d'un modèle) ou `{ type, countryCode?: "BJ" \| "*", language?: "fr" \| "en", title, sections: [{ title, body }] }` |
| PATCH | `/admin/contract-templates/:id` | admin | `{ title?, sections? }`, brouillon seulement (`409 CONTRACT_TEMPLATE_LOCKED`) |
| POST | `/admin/contract-templates/:id/submit` | admin | `DRAFT` → `IN_REVIEW` après vérification des variables |
| POST | `/admin/contract-templates/:id/reject` | admin | `{ comment }` → `DRAFT` |
| POST | `/admin/contract-templates/:id/publish` | admin | `IN_REVIEW` → `PUBLISHED` ; le modèle publié précédent (même type, pays, langue) → `ARCHIVED` |
| POST | `/admin/contract-templates/:id/retire` | admin | `PUBLISHED` → `RETIRED` |
| DELETE | `/admin/contract-templates/:id` | admin | `204`, brouillon seulement |

- Variables : `{{renter.fullName}}`, `{{price.total}}`… (catalogue par type). Variable inconnue ou obligatoire absente : `422 CONTRACT_TEMPLATE_INVALID`, `details: { unknownVariables, missingVariables }`.
- Un seul modèle publié par type, pays et langue. Modèle du pays du véhicule en priorité, sinon `*` (tous pays). Un modèle soumis, publié ou archivé ne se modifie plus (trigger) ; les contrats gardent le lien vers la version utilisée (`templateVersion`).
- Modèle par défaut (`builtIn: true`) publié automatiquement tant qu'aucun modèle n'a jamais été publié pour tous les pays. Si le modèle publié est retiré sans remplaçant, la génération échoue (`503 CONTRACT_GENERATION_FAILED`) jusqu'à la publication d'un nouveau modèle.
- Langue : anglais si les deux parties ont choisi `en` et si `features.englishContracts` est ouvert, sinon français. Un avenant garde la langue du contrat. Les deux textes par défaut sont **à faire valider par un juriste** (D-037).
- Rôle « Juridique » : inexistant, l'administration le tient (D-043). Contrat professionnel, conditions particulières, annexes : non couverts.

## MFC-07G · Preuves et intégrité

| Méthode | Route | Qui | Réponse |
|---|---|---|---|
| GET | `/contracts/documents/:id/proof` | parties, staff | Dossier de preuve : simplifié (parties, support) ou détaillé (administration) |
| GET | `/contracts/documents/:id/integrity` | parties, staff | Empreintes recalculées : `{ status: "VALID" \| "ANOMALY", checkedAt, original: { sha256, status }, signed: { sha256, status } \| null }` |

Dossier de preuve :

```json
{
  "level": "SIMPLIFIED",
  "document": { "id": "uuid", "contractId": "uuid", "number": "CT-7K3M9QXA", "kind": "CONTRACT", "version": 1, "bookingId": "uuid", "bookingReference": "WC-7K3M9QXA", "templateId": "uuid", "templateVersion": 1, "generatedAt": "…", "status": "ARCHIVED" },
  "parties": { "renter": { "fullName": "Awa Koné", "identityVerified": true }, "owner": { "fullName": "Koffi Mensah", "identityVerified": true } },
  "integrity": { "algorithm": "SHA-256", "presentedSha256": "…", "signedSha256": "…", "status": "VALID", "checkedAt": "…" },
  "signatures": [{ "party": "RENTER", "signerName": "Awa Koné", "signedAt": "…", "level": "SIMPLE", "authenticationMethod": "SMS_OTP", "documentSha256": "…" }],
  "timestamps": { "generatedAt": "…", "signedAt": "…", "sealedAt": "…", "signatureDeadline": "…" },
  "retentionUntil": "2036-10-20",
  "events": [{ "type": "SIGNED", "actorRole": "RENTER", "occurredAt": "…" }]
}
```

Version détaillée (administration) : `signatures[]` ajoute `signerId`, `phoneMasked`, `otpVerifiedAt`, `ipMasked`, `userAgent`, `sessionId`, `consentText` ; `events[]` contient tout le journal (dont `SIGNATURE_FAILED`, `PROOF_EXPORTED`, `ACCESS_DENIED`…) avec `actorId`, `ipMasked`, `details`.

Anomalie d'intégrité (PRV-001) : `integrityStatus: "ANOMALY"`, téléchargement refusé, départ bloqué, alerte `CONTRACT_INTEGRITY_ANOMALY`. La clôture d'une anomalie n'est pas implémentée (D-044).

## Back-office (`/admin/contracts`)

Rôles `ADMIN` et `SUPPORT` sauf mention. Chaque accès du staff à un document est journalisé (`CONTRACT_STAFF_ACCESS`), chaque action aussi (`CONTRACT_ADMIN_ACTION`, avec le motif).

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/admin/contracts?userId=&bookingId=&kind=&status=&reference=&from=&to=&page=` | staff | Recherche (mêmes éléments que `/me/contracts`, `role` : `SUPPORT` ou `ADMIN`) |
| GET | `/admin/contracts/:contractId` | staff | Vue du contrat |
| POST | `/admin/contracts/documents/:id/resend` | staff | `{ reason }` : en attente → relance des signataires ; expiré ou refusé → nouvelle version (`REISSUED`, nouveau délai) |
| POST | `/admin/contracts/documents/:id/regenerate` | admin | `{ reason }` : nouvelle version d'un document non signé avec les données et le modèle actuels (`409 CONTRACT_ALREADY_SIGNED` sinon) |
| POST | `/admin/contracts/documents/:id/cancel` | admin | `{ reason }` : annule un processus en attente (« Signature annulée ») |
| POST | `/admin/contracts/:contractId/amendments` | admin | `{ reason, note }` → `201` avenant manuel (`kind: "ADMIN"`, `note` reprise dans le document) ; `409 CONTRACT_NOT_SIGNED` si le contrat n'est pas signé |
| POST | `/admin/contracts/documents/:id/proof/export` | admin | `{ reason }` : dossier détaillé + `exportedAt`, `exportedBy`, `reason` ; tracé (`PROOF_EXPORTED`, `CONTRACT_PROOF_EXPORTED`) |
| POST | `/admin/contracts/maintenance/sweep` | admin | `{ generated, amended, expired, reminded, archived }` |

Le balayage des contrats tourne aussi avec celui des réservations (BullMQ, toutes les 5 min ; `/admin/bookings/maintenance/sweep` renvoie `contracts`) : contrats et avenants manquants (échec de génération), échéances, rappels, archivages en échec.

## Notifications (SMS + e-mail en phase 1)

| Événement | Destinataires | Objet |
|---|---|---|
| Contrat généré | les deux parties | « Contrat à signer » |
| Nouvelle version (modification, régénération, nouvelle invitation) | les deux | « Nouvelle version du contrat » |
| Avenant généré | les deux | « Avenant à signer » |
| Une partie a signé | l'autre | « Contrat signé par le locataire » / « … par le propriétaire » (ou « Avenant … ») |
| Toutes les signatures | les deux | « Contrat signé » / « Avenant signé » |
| Refus | les deux | « Signature refusée » |
| Échéance dépassée | les deux | « Délai de signature dépassé » |
| Rappel, relance du support | parties attendues | « Rappel : contrat à signer » |
| Annulation par l'administration | les deux | « Signature annulée » |
| Code de signature | signataire (SMS) | « Votre code de signature électronique Wayicar : … » |

Notifications aux administrateurs (erreur de génération, modèle en attente de validation…) : pas de canal admin avant MFC-09/MFC-13 ; les alertes sont dans le journal de sécurité et les journaux applicatifs.

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `contracts.signatureOtpRequired` | `true` (MFC-07B §16 MVP ; `false` : signature par session seule, `authenticationMethod: "SESSION"`) |
| `contracts.signatureGraceHoursAfterStart` | 6 (D-038) |
| `contracts.amendmentSignatureHours` | 48 (D-038) |
| `contracts.minSignatureWindowHours` | 2 |
| `contracts.signatureReminderHoursBefore` | 12 |
| `contracts.retentionYears` | 10 (D-040) |
| `contracts.defaultLanguage` | `fr` |
| `contracts.listMaxPageSize` | 50 |
| `contracts.viewLogWindowMinutes` | 15 (journal `VIEWED` : une ligne par utilisateur et document par fenêtre ; 0 = chaque lecture) |
| `otp.ttlMinutes`, `otp.maxAttempts`, `otp.resendCooldownSeconds`, `otp.maxPerHourPerDestination` | partagés avec MFC-01 (10 min, 5, 60 s, 5) |
