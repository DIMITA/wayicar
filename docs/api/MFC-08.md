# API MFC-08 · États des lieux

État des lieux d'entrée (check-in) et de sortie (check-out) : photos guidées, relevés, inventaire, dommages, signature des deux parties, comparaison et frais du retour. La validation par les deux parties **déclenche** la remise (`CONFIRMED` → `IN_PROGRESS`) ou la restitution (`IN_PROGRESS` → `COMPLETED`) : les anciennes routes `POST /bookings/:id/check-in` et `/check-out` (MFC-05E) n'existent plus.

Décisions appliquées en attendant validation : 8 photos obligatoires (D-052), carburant facturé par quart manquant (D-053), retard facturé par heure entamée (D-054), frais au-delà de la caution signalés au support (D-055), réponse du locataire sous 48 h (D-056), brouillon et file d'envoi hors ligne côté app (D-057).

`:phase` vaut `check-in` ou `check-out`. Toutes les routes exigent d'être locataire ou propriétaire de la réservation ; la consultation est aussi ouverte au support et à l'administration. Un tiers reçoit `404`.

## Statuts

| `status` | Sens |
|---|---|
| `DRAFT` | En cours de saisie. Toute modification revient ici et efface les signatures. |
| `PENDING_SIGNATURES` | Une partie a validé la version affichée, l'autre doit valider la même. |
| `REFUSED` | Une partie a refusé de valider (`refusal`). La saisie reprend. |
| `VALIDATED` | Validé par les deux parties : immuable, empreinte `contentSha256`. |
| `DISPUTED` | État de sortie dont les frais sont contestés (litige). |
| `ARCHIVED` | Conservé avec la réservation (après un retour sans frais, ou frais réglés). |

## Parcours

1. `POST /bookings/:id/inspections/:phase` : ouvre l'état des lieux, ou renvoie celui déjà ouvert par l'autre partie (`200`). Check-in : réservation `CONFIRMED`, fenêtre ouverte (`409 CHECK_IN_NOT_OPEN`), contrat signé (`409 CONTRACT_NOT_SIGNED`). Check-out : réservation `IN_PROGRESS` et état d'entrée validé.
2. Photos : `POST …/:phase/media`, une par zone obligatoire (`requiredZones`).
3. Relevés : `PUT …/:phase/readings`.
4. Dommages ou réserves : `POST …/:phase/damages`.
5. Chaque partie valide : `POST …/:phase/sign` avec la `version` affichée.

## Vue d'ensemble — `GET /bookings/:id/inspections`

```json
{
  "checkIn": { "...": "vue d'un état des lieux, ou null" },
  "checkOut": null,
  "report": null,
  "requiredZones": ["FRONT", "REAR", "LEFT", "RIGHT", "FRONT_RIGHT", "REAR_LEFT", "INTERIOR", "DASHBOARD"],
  "accessoryCatalog": ["KEYS", "SPARE_KEY", "REGISTRATION", "INSURANCE", "SPARE_WHEEL", "JACK", "WARNING_TRIANGLE", "FIRST_AID_KIT", "CHILD_SEAT", "CHARGING_CABLE"],
  "fuelLevels": ["EMPTY", "QUARTER", "HALF", "THREE_QUARTERS", "FULL"]
}
```

## Vue d'un état des lieux — `GET /bookings/:id/inspections/:phase`

```json
{
  "id": "…", "bookingId": "…", "phase": "CHECK_IN", "status": "PENDING_SIGNATURES", "version": 12,
  "mileageKm": 48210, "fuelLevel": "FULL", "accessories": ["KEYS", "REGISTRATION"],
  "notes": { "OWNER": "Rayure aile avant" },
  "signatures": [{ "party": "OWNER", "signedAt": "…", "version": 12 }],
  "refusal": null,
  "missing": [],
  "media": [{ "id": "…", "zone": "FRONT", "kind": "PHOTO", "mime": "image/jpeg", "width": 1600, "height": 1200,
              "sha256": "…", "capturedAt": "…", "receivedAt": "…", "latitude": 6.3654, "longitude": 2.4183,
              "uploadedBy": "OWNER", "mine": false, "url": "/bookings/…/inspections/check-in/media/…/file" }],
  "damages": [{ "id": "…", "type": "SCRATCH_DENT", "severity": "MINOR", "zone": "FRONT", "description": "…",
                "mediaIds": ["…"], "status": "DECLARED", "declaredBy": "RENTER", "estimatedAmount": null, "mine": true }],
  "firstSignedAt": "…", "validatedAt": null, "archivedAt": null, "contentSha256": null,
  "canEdit": true, "canSign": true, "signedByMe": false
}
```

`missing` : `PHOTO_<ZONE>`, `MILEAGE`, `FUEL_LEVEL`. Repris dans `checkInRequirements` / `checkOutRequirements` de la réservation (code `INSPECTION_COMPLETE`, champ `missing`).

## Photos et vidéos (MFC-08C)

`POST /bookings/:id/inspections/:phase/media` — multipart, en-tête `Idempotency-Key` recommandé (file d'envoi hors ligne) → `201` vue du média.

| Champ | |
|---|---|
| `file` | JPEG, PNG, WebP (photo) ou MP4 (vidéo), reconnus à leur signature. |
| `zone` | `FRONT`, `REAR`, `LEFT`, `RIGHT`, `FRONT_RIGHT`, `REAR_LEFT`, `INTERIOR`, `DASHBOARD`, `TRUNK`, `WHEELS`, `OTHER`. Seules les photos comptent pour les zones obligatoires. |
| `capturedAt` | ISO 8601, heure de prise de vue sur le téléphone (facultatif). L'horodatage serveur `receivedAt` fait foi. |
| `latitude`, `longitude`, `accuracyM`, `device`, `comment` | Facultatifs. |

Contrôles : `415 MEDIA_FORMAT_UNSUPPORTED`, `413 MEDIA_TOO_LARGE` (photo 15 Mo, vidéo 60 Mo), `422 MEDIA_UNREADABLE`, `422 MEDIA_RESOLUTION_TOO_LOW` (plus petit côté < 720 px), `422 MEDIA_CAPTURE_TIME_INVALID` (prise dans le futur ou il y a plus de 24 h), `409 MEDIA_LIMIT_REACHED` (40). Flou et luminosité : guidés dans l'app, analyse IA en phase 2.

- `GET …/media/:mediaId/file` : le fichier, vérifié contre son empreinte (`409 INSPECTION_INTEGRITY_ANOMALY` sinon), `Cache-Control: private, no-store`. Consultation journalisée.
- `DELETE …/media/:mediaId` → `204` : par son auteur, avant validation. `403 INSPECTION_ACTION_FORBIDDEN` pour l'autre partie, `409 MEDIA_IN_USE` si un dommage la cite.

## Relevés — `PUT /bookings/:id/inspections/:phase/readings`

```json
{ "mileageKm": 48210, "fuelLevel": "FULL", "accessories": ["KEYS", "REGISTRATION"], "notes": "…" }
```

Champs facultatifs, appliqués ensemble. `notes` est rangé sous la partie qui écrit. Retour : `422 MILEAGE_INCONSISTENT` (inférieur au départ), `422 ACCESSORY_UNKNOWN`.

## Dommages et réserves (MFC-08E)

`POST /bookings/:id/inspections/:phase/damages` → `201`

```json
{ "type": "SCRATCH_DENT", "severity": "MAJOR", "zone": "REAR", "description": "Rayure de 15 cm",
  "mediaIds": ["…"], "estimatedAmount": 45000 }
```

- `type` : `SCRATCH_DENT`, `GLASS`, `INTERIOR`, `TYRES_WHEELS`, `MISSING_ACCESSORY`, `CLEANING`, `OTHER`. `severity` : `MINOR`, `MAJOR`, `CRITICAL`.
- Au départ, un dommage existant se note **sans montant** : il ne sera pas reproché au retour. Au retour, seul le propriétaire chiffre (`422 DAMAGE_AMOUNT_NOT_ALLOWED`).
- `422 DAMAGE_EVIDENCE_REQUIRED` (au moins une photo de cet état des lieux), `422 DAMAGE_MEDIA_UNKNOWN`, `409 DAMAGE_DUPLICATE` (même type, même zone), `422 DAMAGE_AMOUNT_INVALID` (entier, 5 000 000 FCFA au plus).
- `DELETE …/damages/:damageId` → `204` : par son auteur, avant validation.

Statuts : `DECLARED` → `VALIDATED` (départ validé, ou frais acceptés / appliqués) ; au retour avec frais : `TO_ANALYSE` → `VALIDATED` ou `CONTESTED`.

## Validation

- `POST …/:phase/sign` `{ "version": 12, "latitude"?, "longitude"? }` → `200` vue. `409 INSPECTION_INCOMPLETE` (`details.missing`), `409 INSPECTION_VERSION_CHANGED` (modifié entre-temps : relire), `409 INSPECTION_ALREADY_SIGNED`, `409 INSPECTION_LOCKED`. La seconde signature valide, calcule l'empreinte et démarre ou clôt la location dans la même transaction.
- `POST …/:phase/refuse` `{ "reason" }` → `200` : signatures effacées, `REFUSED`.
- `GET …/:phase/integrity` : `{ intact, contentSha256, alteredMedia, checkedAt }`.

## Comparaison et frais du retour (MFC-08D, 08E, écrans 18, 26, 27)

Générés à la validation du retour. `GET /bookings/:id/inspections/report` (`404 INSPECTION_REPORT_NOT_FOUND` avant) :

```json
{
  "status": "DISCREPANCY_DETECTED",
  "items": [
    { "element": "MILEAGE", "checkIn": 48210, "checkOut": 49120, "delta": 910, "significant": true },
    { "element": "FUEL", "checkIn": "FULL", "checkOut": "HALF", "delta": 2, "significant": true },
    { "element": "PHOTOS", "checkIn": 8, "checkOut": 8, "delta": 0, "significant": false },
    { "element": "ACCESSORIES", "checkIn": 2, "checkOut": 2, "delta": 0, "significant": false, "missing": [] },
    { "element": "DAMAGES", "checkIn": 0, "checkOut": 0, "delta": 0, "significant": false },
    { "element": "RETURN_TIME", "checkIn": null, "checkOut": null, "delta": 0, "significant": false }
  ],
  "lines": [
    { "kind": "EXTRA_MILEAGE", "quantity": 160, "unitAmount": 150, "amount": 24000, "drivenKm": 910 },
    { "kind": "FUEL", "quantity": 2, "unitAmount": 6000, "amount": 12000 }
  ],
  "totalAmount": 36000, "depositAmount": 100000, "retainedAmount": 36000, "refundedAmount": 64000, "outstandingAmount": 0,
  "claim": { "status": "PENDING_RESPONSE", "deadline": "…", "respondedAt": null, "contestReason": null, "canRespond": true },
  "sha256": "…", "generatedAt": "…"
}
```

- Lignes : `EXTRA_MILEAGE` (au-delà du forfait figé, seuil `inspections.mileageToleranceKm`), `FUEL` (quarts manquants), `LATE_RETURN` (`quantity` heures, `lateMinutes` ; le retour est l'heure de la première signature de l'état de sortie), `DAMAGE` (`damageId`, montant estimé par le propriétaire).
- `RETURN_TIME.delta` : minutes de retard. `delta` de `MILEAGE` : kilomètres parcourus.
- `claim` est `null` sans frais : les deux états des lieux sont archivés, la caution suit son cours (restitution 48 h après le retour).
- Avec frais, le locataire répond avant `deadline` (48 h après le retour) :
  - `POST /bookings/:id/return-claim/accept` → `200` rapport : retenue immédiate sur la caution (`deposit.status: SETTLEMENT_REQUESTED`, `retainedAmount`), solde remboursé.
  - `POST /bookings/:id/return-claim/contest` `{ "reason" }` → `200` : litige ouvert (réservation `DISPUTED`, caution gelée, état de sortie `DISPUTED`), décision par l'administration (`/admin/bookings/:id/dispute/resolve`).
  - Sans réponse : à l'échéance, la retenue s'applique (`claim.status: EXPIRED`) lors de la restitution de la caution.
  - `403 CLAIM_RENTER_ONLY`, `409 CLAIM_NOT_PENDING`, `409 CLAIM_RESPONSE_CLOSED`, `404 CLAIM_NOT_FOUND`.
- Frais au-delà de la caution : retenue plafonnée, `outstandingAmount` signalé au support et dans la notification au locataire (D-055).

## Notifications (SMS + e-mail en phase 1)

État des lieux à compléter (ouverture), à valider (première signature), validé, refusé, dommage signalé, frais du retour à vérifier / acceptés / contestés / appliqués. La restitution de caution mentionne la retenue.

## Back-office (`/admin/inspections`, support et administration)

| Méthode | Route | |
|---|---|---|
| GET | `/admin/inspections?phase&status&bookingId&from&to&page&pageSize` | Recherche |
| GET | `/admin/inspections/:id` | Détail et journal (`history`) |
| POST | `/admin/inspections/:id/corrections` | Administration seule. `{ mileageKm?, fuelLevel?, reason }` après validation : nouvelle version, nouvelle empreinte, avant/après journalisés. Le rapport du retour n'est pas recalculé. |
| POST | `/admin/inspections/:id/validate` | `{ reason }` : validation en l'absence d'une partie (état des lieux complet exigé). Démarre ou clôt la location. |
| DELETE | `/admin/inspections/:id/media/:mediaId` | Administration seule. `{ reason }` : suppression tracée, fichier conservé. |
| POST | `/admin/inspections/:id/media/:mediaId/restore` | `{ reason }` |

## Journal et conservation

`inspection_events` en ajout seul (trigger) : ouverture, relevés, médias, dommages, signatures, refus, validation, correction, archivage, consultations (une ligne par lecteur et par fenêtre de 15 min), rapport, réponses aux frais, reste dû, contrôles d'intégrité. Médias dans le stockage privé chiffré (AES-256-GCM), empreinte SHA-256 par fichier.

Non implémenté : purge ou anonymisation à l'échéance de `inspections.retentionYears` (MFC-08F §5-6, à traiter avec la politique de conservation), révision du montant d'un dommage après expertise (passe par la décision de litige), comparaison des photos par IA (phase 2).

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `inspections.requiredZones` | 8 zones (D-052) |
| `inspections.accessoryCatalog` | voir ci-dessus |
| `inspections.photoMaxBytes` / `videoMaxBytes` | 15 Mo / 60 Mo |
| `inspections.minPhotoSide` | 720 px |
| `inspections.maxCaptureAgeMinutes` | 1 440 (D-057) |
| `inspections.maxMediaPerInspection` | 40 |
| `inspections.mileageToleranceKm` / `fuelToleranceQuarters` | 0 / 0 |
| `inspections.fuelFeePerQuarter` | 6 000 FCFA (D-053) |
| `inspections.lateReturnHourlyPercent` | 10 % du prix journalier moyen (D-054) ; tolérance `bookings.lateReturnGraceMinutes` (30) |
| `inspections.claimResponseHours` | 48 (D-056) |
| `inspections.maxDamageAmount` | 5 000 000 FCFA |
| `inspections.retentionYears` | 10 |
| `inspections.viewLogWindowMinutes` | 15 |
