# API MFC-03 · Gestion des véhicules

Contrat pour l'application mobile et le back-office. Sauf mention `Public`, toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF (`currency: "XOF"`), à afficher « 35 000 FCFA ». Dates : `AAAA-MM-JJ` ; instants : ISO 8601 UTC (`2026-11-02T09:00:00.000Z`), à convertir dans le fuseau `location.timezone` du véhicule.

Routes propriétaire sous `/me/vehicles` : rôle `OWNER` requis (`403 FORBIDDEN` sinon). Le véhicule d'un autre propriétaire répond `404 VEHICLE_NOT_FOUND`.
Créer, soumettre et publier exigent un KYC validé : sinon `403 KYC_REQUIRED` (voir [MFC-02](MFC-02.md#erreur-renvoyée-par-les-autres-modules--kyc_required), `purpose: "LISTING"`).

## Double envoi : en-tête `Idempotency-Key`

Sur `POST /me/vehicles` et `POST /me/vehicles/:id/photos` (et sur les dépôts KYC de MFC-02 et `POST /bookings` de MFC-05), l'app peut envoyer `Idempotency-Key: <clé>` : une clé unique par action de l'utilisateur (UUID v4 conseillé), **réutilisée telle quelle** quand l'app renvoie la même requête après une coupure réseau.

- Même clé, même utilisateur, même route (chemin concret, identifiant du véhicule compris) et même requête (corps et contenu des fichiers) dans les 24 h (`idempotency.ttlHours`) : la réponse de la première requête est renvoyée telle quelle (même statut, même corps), avec l'en-tête `Idempotent-Replayed: true`, sans seconde création.
- Une requête en échec (erreur 4xx ou 5xx) n'est pas mémorisée : la même clé peut être réessayée.
- `400 IDEMPOTENCY_KEY_INVALID` : clé vide, de plus de 100 caractères, ou hors `A-Z a-z 0-9 - _ : .`.
- `422 IDEMPOTENCY_KEY_REUSED` : la clé a déjà servi pour une requête différente : en générer une nouvelle.
- `409 IDEMPOTENCY_REQUEST_IN_PROGRESS` : la première requête est encore en cours ; réessayer quelques secondes plus tard (une requête interrompue libère la clé après `idempotency.inProgressTimeoutSeconds`, 120 s).
- Sans en-tête : comportement inchangé.

## Statuts de l'annonce (`status`)

| Statut | Signification | Ce que l'app doit proposer |
|---|---|---|
| `DRAFT` | Brouillon, non soumis (ou dépublié, ou restauré) | Compléter la fiche ; « Soumettre » quand `readiness.ready` |
| `PENDING_REVIEW` | En validation par l'équipe Wayicar | Attente. Fiche, photos et tarifs figés (`409 VEHICLE_LOCKED`) ; documents encore modifiables |
| `CHANGES_REQUESTED` | Corrections demandées | Afficher `decision.message` et `decision.comment`, corriger puis resoumettre |
| `PUBLISHED` | En ligne, réservable si le calendrier le permet | Gérer calendrier, tarifs, maintenances ; mettre en pause ; archiver |
| `PAUSED` | En pause par le propriétaire : hors catalogue, réservations déjà prises maintenues | « Remettre en ligne » ; archiver |
| `SUSPENDED` | Suspendue (administration, ou documents expirés si `decision.code = "DOCUMENTS_EXPIRED"`) | Afficher le motif. Documents expirés : déposer le nouveau document, l'annonce revient en ligne dès sa validation. Sinon : contacter le support. Archivage et suppression impossibles |
| `REJECTED` | Refusée | Afficher le motif ; corriger puis resoumettre, ou archiver |
| `ARCHIVED` | Retirée du catalogue, conservée | Restaurer (repart en `DRAFT`) |
| `DELETED` | Supprimée logiquement (absente de `GET /me/vehicles`) | Restaurable par `POST /me/vehicles/:id/restore` si l'app garde l'identifiant |

`decision` : `null` ou `{ code, message, comment }`. `code` parmi `DOCUMENTS_INVALID`, `DOCUMENTS_EXPIRED`, `PHOTOS_NON_COMPLIANT`, `MISLEADING_INFORMATION`, `OWNER_KYC_SUSPENDED`, `CONFIRMED_REPORT`, `TERMS_VIOLATION` ; `message` = libellé générique ; `comment` = message du modérateur.

Une modification de l'immatriculation ou du VIN d'une annonce `PUBLISHED` la renvoie en `PENDING_REVIEW` (retirée du catalogue le temps de la revalidation). Les autres modifications sont appliquées en ligne. Toute modification est historisée.

Un véhicule est réservable seulement s'il est `PUBLISHED`, que ses documents obligatoires sont validés et en cours de validité, que le KYC du propriétaire est `VERIFIED`, et que la période ne touche ni réservation, ni blocage, ni maintenance (`unavailableReasons` : `VEHICLE_NOT_PUBLISHED`, `VEHICLE_SUSPENDED`, `DOCUMENTS_EXPIRED`, `OWNER_NOT_VERIFIED`, `BOOKED`, `BLOCKED`, `MAINTENANCE`).

## Référentiels — `GET /vehicles/catalog` (Public)

```json
{
  "categories": ["ECONOMY", "SEDAN", "SUV", "PICKUP", "MINIVAN", "VAN", "PREMIUM"],
  "energies": ["PETROL", "DIESEL", "HYBRID", "ELECTRIC", "LPG"],
  "transmissions": ["MANUAL", "AUTOMATIC"],
  "countries": ["BJ", "BF", "CI", "GW", "ML", "NE", "SN", "TG"],
  "equipment": { "COMFORT": ["AIR_CONDITIONING", "GPS", "…"], "SAFETY": ["ABS", "…"] },
  "options": { "ACCESSORY": ["CHILD_SEAT", "…"], "SERVICE": ["ADDITIONAL_DRIVER", "FULL_TANK", "PREMIUM_CLEANING"] },
  "optionUnits": ["PER_DAY", "PER_RENTAL"],
  "photoAngles": ["FRONT", "REAR", "LEFT", "RIGHT", "INTERIOR_FRONT", "INTERIOR_REAR", "TRUNK", "DASHBOARD", "WHEELS", "DAMAGE", "OTHER"],
  "documentTypes": ["REGISTRATION", "INSURANCE", "TECHNICAL_INSPECTION", "RENTAL_AUTHORISATION", "MANDATE"],
  "requiredDocuments": ["REGISTRATION", "INSURANCE"],
  "documentsRequiringExpiry": ["INSURANCE", "TECHNICAL_INSPECTION"],
  "maintenanceTypes": ["PREVENTIVE_MAINTENANCE", "CORRECTIVE_MAINTENANCE", "BREAKDOWN", "ACCIDENT", "EXCEPTIONAL_CLEANING", "MANUFACTURER_RECALL"],
  "limits": { "minPhotos": 5, "maxPhotos": 20, "photoMaxBytes": 8388608, "documentMaxBytes": 8388608, "minDailyPrice": 5000, "maxDailyPrice": 500000, "maxDiscountPercent": 50, "weeklyDiscountMinDays": 7, "monthlyDiscountMinDays": 30, "descriptionMinLength": 30, "calendarHorizonDays": 365, "halfDayMaxHours": 6, "maxDeliveryRadiusKm": 50, "maxDeliveryFee": 50000 }
}
```

Les libellés français des codes sont à la charge de l'app.

## MFC-03A · Fiche véhicule

### `POST /me/vehicles` → `201`

Crée un brouillon. Obligatoires : `brand`, `model`, `year`, `plateNumber`. Tout le reste est facultatif à la création et requis à la soumission (voir `readiness`).

```json
{
  "brand": "Toyota", "model": "Corolla", "version": null, "year": 2019,
  "plateNumber": "AB 1234 RB", "vin": "JTDBR32E720123456",
  "mileageKm": 85000, "energy": "PETROL", "transmission": "AUTOMATIC",
  "seats": 5, "doors": 4, "color": "Gris", "category": "SEDAN",
  "powerHp": 132, "trunkLitres": 470,
  "evRangeKm": null, "evPlugType": null, "evChargingKw": null,
  "description": "30 caractères minimum à la soumission",
  "countryCode": "BJ", "city": "Cotonou", "locationLabel": "Fidjrossè",
  "address": "Rue 12.345, maison bleue", "latitude": 6.35, "longitude": 2.38,
  "handoverStartTime": "08:00", "handoverEndTime": "19:00",
  "instantBooking": false, "rentalRules": "Non-fumeur."
}
```

L'immatriculation est normalisée (`AB1234RB`). `latitude` et `longitude` vont ensemble. Champs électriques uniquement si `energy` vaut `ELECTRIC` ou `HYBRID`.

Réponse (vue propriétaire, aussi renvoyée par la plupart des routes `/me/vehicles/:id…`) :

```json
{
  "id": "uuid", "status": "DRAFT", "decision": null,
  "plateNumber": "AB1234RB", "vin": null,
  "brand": "Toyota", "model": "Corolla", "…": "caractéristiques ci-dessus",
  "equipment": ["AIR_CONDITIONING"], "options": [{ "code": "CHILD_SEAT", "price": 2000, "unit": "PER_DAY" }],
  "location": { "countryCode": "BJ", "city": "Cotonou", "locationLabel": "Fidjrossè", "address": "…", "latitude": 6.35, "longitude": 2.38, "timezone": "Africa/Porto-Novo" },
  "handoverStartTime": null, "handoverEndTime": null, "instantBooking": false, "rentalRules": null,
  "pricing": { "currency": "XOF", "dailyPrice": 35000, "weeklyDiscountPercent": 10, "monthlyDiscountPercent": 20, "minRentalDays": 1, "maxRentalDays": null, "includedKmPerDay": 200, "extraKmPrice": 150 },
  "mainPhotoUrl": "https://…/files/vehicle-photos/uuid.jpg",
  "photos": [{ "id": "uuid", "url": "…", "position": 0, "angle": "FRONT", "status": "PENDING", "rejectionReason": null, "createdAt": "…" }],
  "requiredDocuments": [{ "type": "REGISTRATION", "validity": "VALID", "documentId": "uuid", "expiryDate": null }],
  "readiness": {
    "ready": false,
    "missingFields": ["dailyPrice"],
    "technicalIssues": [],
    "documents": { "missing": ["INSURANCE"], "expired": [], "rejected": [], "inReview": [] },
    "photos": { "count": 2, "min": 5 }
  },
  "submittedAt": null, "publishedAt": null, "archivedAt": null, "deletedAt": null, "createdAt": "…", "updatedAt": "…"
}
```

`readiness` = contrôles automatiques à la soumission ; l'app s'en sert pour la liste « ce qu'il reste à faire ». `missingFields` peut contenir `location` (coordonnées) et `dailyPrice`. `technicalIssues` : `YEAR_IN_FUTURE`, `EV_FIELDS_ON_THERMAL`, `HANDOVER_HOURS_INVALID`, `RENTAL_DURATION_INVALID`, `EXTRA_KM_PRICE_REQUIRED`.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/me/vehicles` | — | `200` `[{ id, status, brand, model, year, plateNumber, city, dailyPrice, mainPhotoUrl, updatedAt }]` (hors supprimés) |
| GET | `/me/vehicles/:id` | — | `200` vue propriétaire |
| PATCH | `/me/vehicles/:id` | champs de la création, tous facultatifs ; `null` efface un champ facultatif | `200` vue propriétaire |
| POST | `/me/vehicles/:id/submit` | — | `200`, `status: "PENDING_REVIEW"` |
| GET | `/me/vehicles/:id/history` | — | `200` `[{ id, action, actorId, fromStatus, toStatus, details, reason, comment, occurredAt }]` |

`history[].action` : `CREATED`, `UPDATED` (`details.changes = { champ: { from, to } }`), les actions de statut (`SUBMIT`, `APPROVE`, `REQUEST_CHANGES`, `REJECT`, `SUSPEND`, `REINSTATE`, `UNPUBLISH`, `REVALIDATE`, `ARCHIVE`, `RESTORE`, `DELETE`), `FEATURES_UPDATED`, `PRICING_UPDATED`, `PRICE_RULE_CREATED|DELETED|SUSPENDED`, `DOCUMENT_UPLOADED|ACCEPTED|REJECTED|WITHDRAWN|REPLACEMENT_REQUESTED`, `PHOTO_ADDED|REMOVED|APPROVED|REJECTED`, `PHOTOS_REORDERED`, `BLOCK_CREATED|REMOVED`, `MAINTENANCE_CREATED|EXTENDED|RESOLVED|CLOSED`, `PURGED`. `actorId: null` = action du système. Historique en ajout seul (trigger base).

## MFC-03B · Documents

Types : `REGISTRATION` (carte grise, `holderName` obligatoire), `INSURANCE` (`expiryDate` obligatoire), `TECHNICAL_INSPECTION` (`expiryDate` obligatoire), `RENTAL_AUTHORISATION`, `MANDATE`.
Obligatoires par défaut : `REGISTRATION` + `INSURANCE` (paramètre `vehicles.requiredDocuments`). Si le titulaire de la carte grise ne correspond pas au nom du propriétaire, `MANDATE` devient obligatoire (MFC-02E) et `requiredDocuments` l'inclut.

| `status` (stocké) | Signification |
|---|---|
| `IN_REVIEW` | Déposé, en analyse |
| `ACCEPTED` | Validé par l'administration |
| `REJECTED` | Refusé (`rejectionReason`, `reviewMessage`) |
| `REPLACED` | Ancienne version, conservée pour l'historique |

| `validity` (affiché) | Signification |
|---|---|
| `ABSENT` | Aucun document (uniquement dans `requiredDocuments`) |
| `IN_REVIEW` | En analyse |
| `VALID` | Validé et en cours de validité |
| `TO_RENEW` | Validé, expire dans 30 jours ou moins (`vehicles.documentExpiryReminderDays`) |
| `EXPIRED` | Date d'expiration dépassée |
| `REJECTED` | Refusé |

Déposer un nouveau document remplace la version en analyse ; la version validée reste en vigueur jusqu'à la validation de la nouvelle (une annonce en ligne le reste pendant un renouvellement). Un document obligatoire expiré rend le véhicule non réservable immédiatement, et la tâche quotidienne suspend l'annonce (`decision.code = "DOCUMENTS_EXPIRED"`) ; l'annonce revient en ligne automatiquement dès que le nouveau document est validé.

Fichiers : JPEG, PNG, WebP ou PDF (type détecté sur le contenu), 8 Mo max. Chiffrés au repos, jamais exposés par URL publique.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/me/vehicles/:id/documents` | `multipart/form-data` : fichiers `front` (requis), `back` (facultatif) ; champs `type`, `documentNumber?`, `holderName?`, `issueDate?`, `expiryDate?`, `issuingAuthority?` | `201` document |
| GET | `/me/vehicles/:id/documents` | — | `200` toutes les versions, plus récentes d'abord |
| GET | `/me/vehicles/:id/documents/:documentId/FRONT\|BACK` | — | Fichier déchiffré (`Cache-Control: no-store`, PDF en téléchargement) |
| DELETE | `/me/vehicles/:id/documents/:documentId` | — | `204`. Uniquement une version `IN_REVIEW` ou `REJECTED` |

Document :

```json
{ "id": "uuid", "type": "INSURANCE", "status": "IN_REVIEW", "validity": "IN_REVIEW", "documentNumber": "POL-123", "holderName": null, "issueDate": null, "expiryDate": "2027-10-20", "issuingAuthority": "NSIA", "sides": ["FRONT"], "rejectionReason": null, "reviewMessage": null, "replacementRequestedAt": null, "createdAt": "…", "reviewedAt": null }
```

`rejectionReason` : `UNREADABLE`, `EXPIRED`, `INCONSISTENT`, `HOLDER_MISMATCH`, `FORGED`, `WRONG_DOCUMENT`. `replacementRequestedAt` non nul : le support demande un nouveau document (message dans `reviewMessage`).

## MFC-03C · Photos

5 photos minimum pour soumettre (`vehicles.minPhotos`), 20 maximum, 8 Mo, JPEG/PNG/WebP. La première (`position: 0`) est la photo principale.
`status` : `PENDING` (en analyse, non visible du public), `APPROVED` (visible), `REJECTED` (refusée, ne compte plus ; `rejectionReason`), `ARCHIVED` (retirée, absente des listes). Les photos `PENDING` passent `APPROVED` à la publication de l'annonce ; une photo ajoutée à une annonce en ligne attend la validation de l'équipe.

Une photo refusée ou retirée **n'est plus servie** à son URL publique (`404`) : le fichier quitte le dossier public pour le stockage privé chiffré (historique conservé). Dans la liste du propriétaire, une photo `REJECTED` a `url: null` (afficher une vignette générique avec `rejectionReason`). Si l'équipe la valide ensuite (`/admin/vehicles/photos/:photoId/approve`), elle est republiée à une **nouvelle** URL. Les photos `PENDING` restent servies à leur URL (non devinable) pour l'aperçu du propriétaire.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/me/vehicles/:id/photos` | `multipart/form-data` : fichier `file`, champ `angle?` | `201` liste des photos |
| GET | `/me/vehicles/:id/photos` | — | `200` liste ordonnée (hors archivées) |
| PUT | `/me/vehicles/:id/photos/order` | `{ "photoIds": ["uuid", …] }` (toutes les photos `PENDING`/`APPROVED`, une fois chacune) | `200` liste |
| POST | `/me/vehicles/:id/photos/:photoId/main` | — | `200` liste, la photo en tête |
| DELETE | `/me/vehicles/:id/photos/:photoId` | — | `200` liste. Interdit sous le minimum pour une annonce `PUBLISHED`/`SUSPENDED` |

## MFC-03D · Calendrier et blocages

Périodes semi-ouvertes `[startAt, endAt[` : une restitution à 9 h et un départ à 9 h ne se chevauchent pas. Horizon : 365 jours.

| Méthode | Route | Corps / requête | Réponse |
|---|---|---|---|
| GET | `/me/vehicles/:id/calendar?from=…&to=…` | instants ISO, 366 jours max | `200` `{ vehicleId, from, to, unavailableReasons, entries: [{ id, type, startAt, endAt, note?, maintenanceType? }] }` ; `type` : `RESERVED`, `BLOCKED`, `MAINTENANCE` |
| POST | `/me/vehicles/:id/blocks` | `{ startAt, endAt, note? }` | `201` `{ id, startAt, endAt, note, createdAt }` |
| DELETE | `/me/vehicles/:id/blocks/:blockId` | — | `204` |
| GET | `/vehicles/:id/availability?from=…&to=…` (Public) | — | `200` `{ vehicleId, from, to, bookable, unavailable: [{ startAt, endAt }] }`, sans motif. `404` si l'annonce n'est pas publiée |

Un blocage ne peut chevaucher ni une réservation (`409 CALENDAR_BOOKING_CONFLICT`, `details.bookingIds`) ni un autre blocage ou une maintenance (`409 CALENDAR_CONFLICT`). Les réservations (MFC-05) apparaîtront en `RESERVED` automatiquement.

## MFC-03E · Tarification

| Méthode | Route | Corps / requête | Réponse |
|---|---|---|---|
| PUT | `/me/vehicles/:id/pricing` | `{ dailyPrice, halfDayPrice?, delivery?, weeklyDiscountPercent?, monthlyDiscountPercent?, minRentalDays?, maxRentalDays?, includedKmPerDay?, extraKmPrice?, depositAmount?, cancellationPolicy? }` (remplace l'ensemble ; absents → 0, 1 ou null ; `depositAmount`, `cancellationPolicy`, `halfDayPrice` et `delivery` absents → valeur actuelle conservée ; `null` retire `halfDayPrice` ou `delivery` = `{ radiusKm, baseFee, feePerKm }`) | `200` vue propriétaire |
| GET | `/me/vehicles/:id/price-rules` | — | `200` `[{ id, kind, label, startDate, endDate, dailyPrice, discountPercent, status, createdAt }]` |
| POST | `/me/vehicles/:id/price-rules` | `{ kind: "SEASONAL", startDate, endDate, dailyPrice, label? }` ou `{ kind: "PROMOTION", startDate, endDate, discountPercent, label? }` | `201` règle |
| DELETE | `/me/vehicles/:id/price-rules/:ruleId` | — | `204` |
| GET | `/me/vehicles/:id/quote?startAt=…&endAt=…&options=CODE,CODE` | simulation du propriétaire, tout statut | `200` devis |
| GET | `/vehicles/:id/quote?startAt=…&endAt=…&options=…` (Public) | annonce publiée uniquement | `200` devis |

Caution (D-001) : `depositAmount` obligatoire pour publier, entier entre `limits.minDepositAmount` (5 000 FCFA par défaut) et `limits.maxDepositAmount` du catalogue (`422 DEPOSIT_OUT_OF_RANGE`). Une annonce déjà en ligne sans caution le reste, mais doit en fixer une pour être soumise ou reprise, encaissée avec la location et restituée après le check-out ([MFC-05](MFC-05.md)). Politique d'annulation (MFC-05D) : `FLEXIBLE`, `MODERATE`, `STRICT`, ou `null` = politique par défaut de la plateforme. Les deux figurent dans `pricing` (vues propriétaire et publique).

Prix journalier entre 5 000 et 500 000 FCFA ; réductions 0 à 50 % (hebdomadaire dès 7 jours, mensuelle dès 30 jours, la mensuelle prime). `includedKmPerDay` null = kilométrage illimité ; s'il est renseigné, `extraKmPrice` est obligatoire.
Règle `status` : `PLANNED`, `ACTIVE`, `EXPIRED`, `SUSPENDED` (désactivée par l'administration). Dates locales incluses. Deux règles de même `kind` ne peuvent pas se chevaucher (une seule promotion à la fois).

Devis :

```json
{
  "vehicleId": "uuid", "startAt": "…", "endAt": "…", "currency": "XOF", "days": 7,
  "dayLines": [{ "date": "2026-11-02", "price": 45000, "promotionPercent": 0 }],
  "baseAmount": 265000, "promotionDiscount": 10500,
  "longDurationDiscountPercent": 10, "longDurationDiscount": 25450,
  "options": [{ "code": "CHILD_SEAT", "unit": "PER_DAY", "unitPrice": 2000, "quantity": 7, "amount": 14000 }],
  "optionsAmount": 14000, "totalAmount": 243050, "includedKm": 1400,
  "available": true, "unavailableReasons": []
}
```

Calcul : jours entamés par tranche de 24 h ; jusqu'à `vehicles.halfDayMaxHours` (6 h), tarif de demi-journée s'il existe, moitié du kilométrage inclus ; prix du jour = tarif saisonnier sinon prix de base ; promotion sur les jours couverts ; réduction longue durée sur le montant après promotion ; arrondi au franc. Frais de service, caution et taxes ne sont **pas** inclus : le devis de réservation `POST /bookings/quote` ([MFC-05](MFC-05.md)) les ajoute. Le montant est figé à la confirmation de la réservation (MFC-05) ; modifier un tarif ne change pas les réservations confirmées.

## MFC-03F · Équipements et options

### `PUT /me/vehicles/:id/features`

```json
{ "equipment": ["AIR_CONDITIONING", "BLUETOOTH", "ABS"], "options": [{ "code": "CHILD_SEAT", "price": 2000, "unit": "PER_DAY" }] }
```

Remplace l'ensemble. Codes pris dans `/vehicles/catalog`. `price` obligatoire (0 = option gratuite). Réponse `200` : vue propriétaire. Les caractéristiques techniques (énergie, transmission, places, puissance, coffre, autonomie…) se modifient par `PATCH /me/vehicles/:id`.

## MFC-03G · Fiche publique

### `GET /vehicles/:id` (Public)

`404 VEHICLE_NOT_FOUND` si l'annonce n'est pas `PUBLISHED`. Ni immatriculation, ni VIN, ni adresse, ni coordonnées exactes, ni documents. `location.approximate` : position publique, calée sur la même grille que la recherche (`search.publicLocationGridDegrees`, ~110 m), identique à `location.approximate` des résultats de MFC-04 ; `null` si la position n'est pas renseignée.

```json
{
  "id": "uuid", "brand": "Toyota", "model": "Corolla", "…": "caractéristiques, equipment, options",
  "location": { "countryCode": "BJ", "city": "Cotonou", "locationLabel": "Fidjrossè", "timezone": "Africa/Porto-Novo",
                "approximate": { "latitude": 6.35, "longitude": 2.38 } },
  "handoverStartTime": "08:00", "handoverEndTime": "19:00", "instantBooking": false, "rentalRules": null,
  "pricing": { "currency": "XOF", "dailyPrice": 35000, "depositAmount": 100000, "…": "…" },
  "cancellation": { "policy": "MODERATE", "tiers": [{ "minHoursBeforeStart": 120, "refundPercent": 100 }] },
  "mainPhotoUrl": "…", "photos": [{ "id": "uuid", "url": "…", "angle": "FRONT" }],
  "owner": { "firstName": "Awa" }, "publishedAt": "…"
}
```

## MFC-03H · Maintenances et incidents

Types : `PREVENTIVE_MAINTENANCE`, `CORRECTIVE_MAINTENANCE`, `BREAKDOWN`, `ACCIDENT`, `EXCEPTIONAL_CLEANING`, `MANUFACTURER_RECALL`, `ADMINISTRATIVE_IMMOBILISATION` (administrateur uniquement).
`status` : `PLANNED` (pas commencée), `IN_PROGRESS`, `IMMOBILIZED` (sans date de fin), `RESOLVED`, `CLOSED`. Tant qu'elle n'est pas `CLOSED`, l'intervention bloque le calendrier sur `[startAt, endAt[` (ou sans fin). Le véhicule redevient réservable à la clôture.
`critical: true` (`ACCIDENT`, `ADMINISTRATIVE_IMMOBILISATION`, `MANUFACTURER_RECALL`) : seule l'administration peut clôturer.
Maintenance préventive et nettoyage ne peuvent pas chevaucher une réservation (`409 CALENDAR_BOOKING_CONFLICT`) ; un incident est accepté et renvoie les réservations touchées (`impactedBookingIds`), dont les locataires sont prévenus.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/me/vehicles/:id/maintenances` | — | `200` liste |
| POST | `/me/vehicles/:id/maintenances` | `{ type, startAt, endAt?, description? }` | `201` intervention + `impactedBookingIds` |
| PATCH | `/me/vehicles/:id/maintenances/:maintenanceId` | `{ endAt }` (prolongation uniquement) | `200` intervention + `impactedBookingIds` |
| POST | `/me/vehicles/:id/maintenances/:maintenanceId/resolve` | `{ resolution }` | `200` |
| POST | `/me/vehicles/:id/maintenances/:maintenanceId/close` | — | `200` |
| PUT | `/me/vehicles/:id/maintenances/:maintenanceId/costs` | `{ cost?, provider?, mileageKm? }`, `null` efface | `200` |
| POST · GET | `/me/vehicles/:id/maintenances/:maintenanceId/invoice` | `file` (multipart, 8 Mo) | `204` · le fichier |

Intervention : `{ id, vehicleId, type, status, startAt, endAt, description, resolution, critical, cost, provider, mileageKm, hasInvoice, resolvedAt, closedAt, createdAt }`.

## MFC-03I · Archivage et suppression

| Méthode | Route | Effet |
|---|---|---|
| POST | `/me/vehicles/:id/pause` | `PUBLISHED` → `PAUSED`, retiré du catalogue ; les réservations prises continuent. `200` vue propriétaire |
| POST | `/me/vehicles/:id/resume` | `PAUSED` → `PUBLISHED`, sans nouvelle validation. KYC et fiche complète exigés (`403 KYC_REQUIRED`, `422 VEHICLE_INCOMPLETE`) |
| POST | `/me/vehicles/:id/archive` | → `ARCHIVED`, retiré du catalogue. `200` vue propriétaire |
| POST | `/me/vehicles/:id/restore` | `ARCHIVED`/`DELETED` → `DRAFT`, même identifiant. `200` |
| DELETE | `/me/vehicles/:id` | Suppression logique → `DELETED`. `204` |

Impossible avec une réservation en cours ou à venir (`409 VEHICLE_HAS_ACTIVE_BOOKINGS`) ou sur une annonce suspendue (`409 VEHICLE_ADMIN_DECISION_PENDING`). La suppression définitive est réservée à l'administration.

## Erreurs

| HTTP | `code` | `message` |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Messages des champs (ex. « Le prix journalier doit être un nombre entier. ») |
| 400 | `FILE_REQUIRED` | « Ajoutez une photo puis réessayez. » / « Ajoutez la photo ou le PDF du document. » |
| 403 | `KYC_REQUIRED` | « Vérifiez votre identité pour publier un véhicule. » |
| 403 | `MAINTENANCE_TYPE_RESERVED` | « Seule l’administration Wayicar peut imposer une immobilisation administrative. » |
| 403 | `MAINTENANCE_ADMIN_REQUIRED` | « Cet incident doit être validé par l’équipe Wayicar avant la remise en ligne du véhicule. » |
| 404 | `VEHICLE_NOT_FOUND` | « Véhicule introuvable. » |
| 404 | `VEHICLE_DOCUMENT_NOT_FOUND` / `PHOTO_NOT_FOUND` / `BLOCK_NOT_FOUND` / `PRICE_RULE_NOT_FOUND` / `MAINTENANCE_NOT_FOUND` | « Document introuvable. » / « Photo introuvable. » / « Blocage introuvable. » / « Règle tarifaire introuvable. » / « Intervention introuvable. » |
| 409 | `VEHICLE_LOCKED` | « Ce véhicule ne peut pas être modifié à son statut actuel (en validation, archivé ou supprimé). » |
| 409 | `VEHICLE_TRANSITION_FORBIDDEN` | « Cette action n'est pas possible au statut actuel du véhicule. » |
| 409 | `VEHICLE_STATUS_CHANGED` | « Le véhicule a été modifié entre-temps. Rechargez-le puis réessayez. » |
| 409 | `VEHICLE_ADMIN_DECISION_PENDING` | « Ce véhicule fait l’objet d’une décision administrative en cours : contactez le support Wayicar. » |
| 409 | `VEHICLE_HAS_ACTIVE_BOOKINGS` | « Ce véhicule a une réservation en cours ou à venir : il ne peut pas être archivé ni supprimé. » |
| 409 | `PLATE_ALREADY_USED` | « Cette immatriculation est déjà enregistrée sur Wayicar. Contactez le support si ce véhicule vous appartient. » |
| 409 | `VIN_ALREADY_USED` | « Ce numéro de châssis (VIN) est déjà enregistré sur Wayicar. » |
| 409 | `VEHICLE_DOCUMENT_LOCKED` | « Un document validé est conservé pour l’historique : déposez une nouvelle version pour le remplacer. » |
| 409 | `PHOTO_DUPLICATE` | « Cette photo figure déjà dans l’annonce. » |
| 409 | `PHOTOS_BELOW_MINIMUM` | « Une annonce en ligne doit garder au moins 5 photos. Ajoutez-en une autre avant de retirer celle-ci. » |
| 409 | `CALENDAR_BOOKING_CONFLICT` | « Cette période chevauche une réservation. Une réservation ne peut être modifiée que par annulation ou par le support. » `details.bookingIds` |
| 409 | `CALENDAR_CONFLICT` | « Cette période chevauche un blocage ou une maintenance déjà enregistré. » |
| 409 | `PRICE_RULE_CONFLICT` | « Une règle du même type couvre déjà une partie de ces dates. Modifiez les dates ou supprimez l’autre règle. » `details.ruleId` |
| 409 | `MAINTENANCE_CLOSED` / `MAINTENANCE_ALREADY_RESOLVED` / `MAINTENANCE_NOT_RESOLVED` | « Cette intervention est close : elle ne peut plus être modifiée. » / « Cette intervention est déjà résolue. » / « Indiquez d’abord la résolution de l’intervention avant de la clôturer. » |
| 413 | `FILE_TOO_LARGE` | « Photo trop volumineuse (8 Mo maximum). Compressez-la puis réessayez. » (documents : « Fichier trop volumineux… ») |
| 415 | `FILE_TYPE_UNSUPPORTED` | « Format de photo non supporté. Utilisez JPEG, PNG ou WebP. » / « Format non supporté. Utilisez une photo JPEG, PNG, WebP ou un PDF. » |
| 422 | `VEHICLE_INCOMPLETE` | « Votre annonce est incomplète. Complétez les éléments manquants avant de la soumettre. » `details` = `readiness` |
| 422 | `VEHICLE_DATA_INCONSISTENT` | « Certaines caractéristiques du véhicule sont incohérentes. Vérifiez les champs signalés. » `details.issues` |
| 422 | `VIN_INVALID` | « Le numéro de châssis (VIN) doit comporter 17 caractères, sans les lettres I, O ni Q. » |
| 422 | `COUNTRY_NOT_SUPPORTED` / `CATEGORY_UNKNOWN` | « Wayicar n’est pas encore disponible dans ce pays. » / « Catégorie de véhicule inconnue. » |
| 422 | `EQUIPMENT_UNKNOWN` / `OPTION_UNKNOWN` / `OPTION_DUPLICATE` / `OPTION_NOT_OFFERED` | « Un des équipements choisis n’existe pas dans le catalogue. » / « Une des options choisies n’existe pas dans le catalogue. » / « Chaque option ne peut être proposée qu’une fois. » / « Une des options choisies n’est pas proposée pour ce véhicule. » |
| 422 | `DOCUMENT_EXPIRED` / `DOCUMENT_DATES_INVALID` | « Ce document est expiré. Envoyez un document en cours de validité. » / « Les dates du document sont incohérentes. … » |
| 422 | `DOCUMENT_EXPIRY_REQUIRED` / `HOLDER_NAME_REQUIRED` | « Indiquez la date d’expiration de ce document. » / « Indiquez le nom du titulaire inscrit sur la carte grise. » |
| 422 | `PHOTO_LIMIT_REACHED` / `PHOTO_ORDER_INVALID` | « Vous avez atteint le nombre maximum de photos (20). » / « L’ordre envoyé doit reprendre toutes les photos de l’annonce, une seule fois. » |
| 422 | `PERIOD_INVALID` / `PERIOD_IN_PAST` / `PERIOD_TOO_FAR` / `CALENDAR_RANGE_TOO_LONG` | « La date de fin doit être postérieure à la date de début. » / « Cette période est déjà passée. » / « Le calendrier se gère sur 365 jours maximum… » / « Consultez le calendrier par tranches de 366 jours au plus. » |
| 422 | `PRICE_OUT_OF_RANGE` | « Le prix journalier doit être compris entre 5 000 FCFA et 500 000 FCFA. » `details: { min, max }` |
| 422 | `DISCOUNT_OUT_OF_RANGE` / `PRICING_INCONSISTENT` / `PRICE_RULE_DATES_INVALID` / `PRICE_NOT_SET` | « La réduction doit être comprise entre 0 et 50 %. » / message selon le cas / « Les dates de la règle sont incohérentes… » / « Le prix journalier de ce véhicule n’est pas encore défini. » |
| 422 | `RENTAL_DURATION_OUT_OF_RANGE` | « Ce véhicule se loue au minimum 3 jour(s). » / « … de 2 à 10 jour(s). » |
| 422 | `MAINTENANCE_EXTENSION_INVALID` | « La nouvelle date de fin doit être postérieure à la date de fin actuelle. » |

### Notifications envoyées (SMS + e-mail en phase 1)

Au propriétaire : annonce soumise, publiée, corrections demandées, refusée, suspendue, rétablie, dépubliée, en revalidation, archivée, restaurée, suppression enregistrée, suppression effectuée ; document reçu, validé, refusé, à remplacer, bientôt expiré ; photo refusée ; incident déclaré par l'équipe ; véhicule de nouveau disponible (clôture par l'équipe). Au locataire : réservation impactée par un incident.

## Back-office (`/admin/vehicles`)

Rôles : `SUPPORT` consulte, suspend (MFC-03 §9), demande le remplacement d'un document, déclare et suit les incidents. `ADMIN` en plus : valide, refuse, demande des corrections, rétablit, dépublie, valide ou refuse documents et photos, désactive une règle tarifaire, impose une immobilisation, clôt un incident critique, supprime définitivement. Personne ne modère son propre véhicule (`403 VEHICLE_SELF_REVIEW_FORBIDDEN`). Toute décision exige `reason` + `message` (sauf validation et rétablissement) et est historisée, journalisée (`VEHICLE_MODERATED`) et notifiée.

| Méthode | Route | Rôles | Corps | Effet |
|---|---|---|---|---|
| GET | `/admin/vehicles?status=PENDING_REVIEW,SUSPENDED` | Support, Admin | — | File (par défaut `PENDING_REVIEW`), plus ancienne d'abord : `[{ id, status, brand, model, year, plateNumber, city, owner, submittedAt }]` |
| GET | `/admin/vehicles/:id` | Support, Admin | — | Dossier : tous les champs, `owner` (dont `kycStatus`), `anomalies`, `requiredDocuments`, `readiness` (niveau publication), `documents[]` avec `files[].url`, `photos[]` avec `duplicateElsewhere`, `history` |
| GET | `/admin/vehicles/:id/history` | Support, Admin | — | Historique, consultable même après suppression définitive |
| GET | `/admin/vehicles/documents/:documentId/FRONT\|BACK` | Support, Admin | — | Fichier déchiffré ; chaque accès journalisé (`VEHICLE_DOCUMENT_VIEWED`) |
| POST | `/admin/vehicles/documents/:documentId/accept` | Admin | — | `IN_REVIEW` → `ACCEPTED`, versions antérieures → `REPLACED` ; rétablit une annonce suspendue pour documents expirés si tout est conforme |
| POST | `/admin/vehicles/documents/:documentId/reject` | Admin | `{ reason, message }` | → `REJECTED` |
| POST | `/admin/vehicles/documents/:documentId/request-replacement` | Support, Admin | `{ message }` | Demande au propriétaire |
| POST | `/admin/vehicles/photos/:photoId/approve` | Admin | — | → `APPROVED` |
| POST | `/admin/vehicles/photos/:photoId/reject` | Admin | `{ message }` | → `REJECTED`, propriétaire prévenu |
| POST | `/admin/vehicles/:id/approve` | Admin | `{ comment? }` | `PENDING_REVIEW` → `PUBLISHED` ; photos en analyse → `APPROVED`. `422 VEHICLE_NOT_COMPLIANT` si documents non validés, photos insuffisantes ou KYC du propriétaire non valide (`details` = `readiness` + `ownerVerified`) |
| POST | `/admin/vehicles/:id/request-changes` | Admin | `{ reason, message }` | → `CHANGES_REQUESTED` |
| POST | `/admin/vehicles/:id/reject` | Admin | `{ reason, message }` | → `REJECTED` |
| POST | `/admin/vehicles/:id/suspend` | Support, Admin | `{ reason, message }` | `PUBLISHED` → `SUSPENDED` |
| POST | `/admin/vehicles/:id/reinstate` | Admin | — | `SUSPENDED` → `PUBLISHED` |
| POST | `/admin/vehicles/:id/unpublish` | Admin | `{ reason, message }` | `PUBLISHED`/`SUSPENDED` → `DRAFT` |
| POST | `/admin/vehicles/price-rules/:ruleId/suspend` | Admin | — | Règle → `SUSPENDED` |
| GET/POST | `/admin/vehicles/:id/maintenances` | Support, Admin | comme côté propriétaire | `ADMINISTRATIVE_IMMOBILISATION` : Admin seul. Le propriétaire est prévenu |
| PATCH | `/admin/vehicles/:id/maintenances/:maintenanceId` | Support, Admin | `{ endAt }` | Prolongation |
| POST | `/admin/vehicles/:id/maintenances/:maintenanceId/resolve` \| `close` | Support, Admin | `{ resolution }` / — | Clôture d'un incident critique : Admin |
| DELETE | `/admin/vehicles/:id` | Admin | — | Suppression définitive d'un véhicule `ARCHIVED`/`DELETED` : ligne, photos et documents effacés, historique conservé. `409 VEHICLE_RETENTION_REQUIRED` (`details.retainUntil`) si des locations ont eu lieu et que la conservation court encore |
| POST | `/admin/vehicles/maintenance/expiry` | Admin | — | Relances avant expiration et suspension des annonces aux documents expirés. `{ reminded, suspended }` (en attendant un planificateur) |

`anomalies` (signalées, jamais bloquantes) : `HOLDER_NAME_MISMATCH` (carte grise à un autre nom : mandat requis), `DUPLICATE_PHOTO_ELSEWHERE` (même fichier sur un autre véhicule), `CONTACT_DETAILS_IN_DESCRIPTION` (téléphone, e-mail ou lien dans la description).
Motifs de décision (`reason`) : `DOCUMENTS_INVALID`, `DOCUMENTS_EXPIRED`, `PHOTOS_NON_COMPLIANT`, `MISLEADING_INFORMATION`, `OWNER_KYC_SUSPENDED`, `CONFIRMED_REPORT`, `TERMS_VIOLATION`.

## Pour les autres modules

- **MFC-04 (recherche)** : `vehicles.status = 'PUBLISHED'`, colonne `location geography(Point, 4326)` indexée GiST, photo principale = `vehicle_photos` `APPROVED` de plus petite `position`. Ne jamais exposer `address` ni les coordonnées exactes.
- **MFC-05 (réservation)** : livré. Le port `VehicleBookings` est implémenté par `BookingsCoreModule` (demandes en attente, paiements attendus, réservations confirmées ou en cours et prolongations en attente occupent le calendrier : entrées `RESERVED`) ; la réservation verrouille la ligne `vehicles` et relit les conflits via `VehicleCalendarService.conflicts(manager, …)` dans sa transaction ; le devis est figé à la demande.

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `vehicles.allowedCountries` | pays de l'UEMOA |
| `vehicles.categories` | `ECONOMY`, `SEDAN`, `SUV`, `PICKUP`, `MINIVAN`, `VAN`, `PREMIUM` |
| `vehicles.vinRequired` | `false` |
| `vehicles.descriptionMinLength` | 30 |
| `vehicles.criticalFields` | `plateNumber`, `vin` |
| `vehicles.requiredDocuments` | `REGISTRATION`, `INSURANCE` |
| `vehicles.documentsRequiringExpiry` | `INSURANCE`, `TECHNICAL_INSPECTION` |
| `vehicles.documentMaxBytes` / `vehicles.photoMaxBytes` | 8 Mo / 8 Mo |
| `vehicles.documentExpiryReminderDays` | 30 |
| `vehicles.minPhotos` / `vehicles.maxPhotos` | 5 (cahier, MFC-03C §7) / 20 |
| `vehicles.minDailyPrice` / `vehicles.maxDailyPrice` | 5 000 / 500 000 FCFA |
| `vehicles.maxDiscountPercent` | 50 |
| `vehicles.weeklyDiscountMinDays` / `vehicles.monthlyDiscountMinDays` | 7 / 30 |
| `vehicles.calendarHorizonDays` | 365 |
| `vehicles.minDepositAmount` / `vehicles.maxDepositAmount` | 5 000 / 1 000 000 FCFA. Minimum réglable par l'administration ([MFC-16](MFC-16.md)) |
| `vehicles.equipmentCatalog` / `vehicles.optionCatalog` | voir `/vehicles/catalog` |
| `vehicles.criticalIncidentTypes` | `ACCIDENT`, `ADMINISTRATIVE_IMMOBILISATION`, `MANUFACTURER_RECALL` |
| `vehicles.purgeRetentionDays` | 3 650 |
