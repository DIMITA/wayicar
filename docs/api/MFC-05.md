# API MFC-05 · Réservation

Contrat pour l'application mobile et le back-office. Sauf mention `Public`, toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF (`currency: "XOF"`), à afficher « 35 000 FCFA ». Instants : ISO 8601 UTC, à convertir dans le fuseau du véhicule (`vehicle.timezone` de la vue d'une réservation, IANA : `Africa/Porto-Novo`, `Africa/Dakar`…, déduit du pays du véhicule ; `bookings.defaultTimezone` = `Africa/Porto-Novo` si le pays manquait, cas théorique puisque le pays est exigé à la publication).

Une réservation est visible par son locataire, son propriétaire, le support et l'administration. Pour tout autre compte, elle répond `404 BOOKING_NOT_FOUND`. Une action réservée à l'autre partie répond `403 BOOKING_ACTION_FORBIDDEN`.

## Cycle de vie

Décisions appliquées : paiement **après** l'accord du propriétaire (D-002), délai de réponse du propriétaire de 2 h (D-003), caution encaissée avec la location et restituée après le check-out (D-001).

| `status` | Signification | Occupe le calendrier |
|---|---|---|
| `PENDING_OWNER` | Demande envoyée, le propriétaire a jusqu'à `deadlines.response` pour répondre | oui |
| `PENDING_PAYMENT` | Acceptée (ou réservation instantanée) : le locataire paie avant `deadlines.payment` | oui |
| `CONFIRMED` | Payée. Adresse exacte et immatriculation communiquées au locataire | oui |
| `IN_PROGRESS` | Check-in validé par les deux parties | oui |
| `COMPLETED` | Check-out validé. Caution restituée après le délai de contestation | non |
| `DISPUTED` | Litige ouvert après la restitution : caution gelée | non |
| `REFUSED` | Refusée par le propriétaire | non |
| `EXPIRED` | Pas de réponse, ou pas de paiement, dans le délai | non |
| `CANCELLED` | Annulée | non |

```
PENDING_OWNER ──accept──▶ PENDING_PAYMENT ──paiement vérifié──▶ CONFIRMED ──check-in──▶ IN_PROGRESS ──check-out──▶ COMPLETED ⇄ DISPUTED
      │ refuse / échéance / annulation      │ échéance / annulation          │ annulation
      ▼                                     ▼                                ▼
 REFUSED · EXPIRED · CANCELLED         EXPIRED · CANCELLED               CANCELLED
```

Réservation instantanée (véhicule `instantBooking: true`) : la demande naît en `PENDING_PAYMENT`.

Les échéances sont appliquées à la lecture : une demande échue apparaît `EXPIRED` et ne bloque plus le calendrier, même si la tâche planifiée n'est pas encore passée. Chaque réponse contient `actions`, la liste des actions proposées à l'utilisateur courant : `ACCEPT`, `REFUSE`, `PAY`, `CANCEL`, `REQUEST_CHANGE`, `CHECK_IN`, `CHECK_OUT`, `OPEN_DISPUTE`. L'app affiche les boutons d'après cette liste.

Deux réservations qui occupent le calendrier ne peuvent jamais se chevaucher pour un même véhicule (BR-03) : verrou de la ligne du véhicule, revérification sous verrou, puis contrainte d'exclusion PostgreSQL en dernier recours. Un créneau qui commence à l'heure de retour de la réservation précédente est libre (`[startAt, endAt[`).

## MFC-05A · Devis et demande

### `POST /bookings/quote` (Public) → `200`

Corps : `{ vehicleId, startAt, endAt, options?: ["CHILD_SEAT"] }`.

```json
{
  "vehicleId": "uuid", "startAt": "…", "endAt": "…", "instantBooking": false,
  "available": true, "unavailableReasons": [],
  "quote": { "days": 2, "dayLines": [{ "date": "2026-11-02", "price": 35000, "promotionPercent": 0 }],
             "baseAmount": 70000, "promotionDiscount": 0, "longDurationDiscountPercent": 0,
             "longDurationDiscount": 0, "options": [], "includedKm": null, "extraKmPrice": null },
  "price": {
    "currency": "XOF", "rentalAmount": 70000, "optionsAmount": 0, "subtotal": 70000,
    "serviceFeeAmount": 0, "depositAmount": 100000, "totalAmount": 170000,
    "lines": [{ "kind": "RENTAL", "amount": 70000 }, { "kind": "DEPOSIT", "amount": 100000 }]
  },
  "cancellation": { "policy": "MODERATE", "tiers": [{ "minHoursBeforeStart": 120, "refundPercent": 100 }, { "minHoursBeforeStart": 24, "refundPercent": 50 }] },
  "ownerResponseHours": 2,
  "paymentDeadlineMinutes": 60
}
```

`totalAmount` = location + options + frais de service + caution. Lignes : `RENTAL`, `OPTIONS`, `SERVICE_FEE`, `DEPOSIT` (seule `RENTAL` figure toujours). La politique d'annulation est affichée avant la demande (RG-BOOK-06) : un palier rembourse `refundPercent` % de la location si l'annulation intervient au moins `minHoursBeforeStart` heures avant le départ ; en deçà du dernier palier, rien. La caution est toujours rendue.

### `POST /bookings` → `201` (rôle `DRIVER`)

```json
{
  "vehicleId": "uuid",
  "startAt": "2026-11-02T09:00:00.000Z",
  "endAt": "2026-11-04T09:00:00.000Z",
  "options": ["CHILD_SEAT"],
  "message": "Bonjour, j'arrive de l'aéroport.",
  "acceptRentalTerms": true,
  "expectedTotalAmount": 170000
}
```

- En-tête `Idempotency-Key` accepté : une demande renvoyée après une coupure réseau renvoie la même réservation, sans seconde demande (règles : [MFC-03](MFC-03.md#double-envoi--en-tête-idempotency-key)). Sans en-tête, un second envoi sur le même créneau répond `409 VEHICLE_UNAVAILABLE` (créneau déjà tenu par la première demande).
- `acceptRentalTerms` doit valoir `true` (acceptation horodatée des conditions de location affichées ; le contrat électronique MFC-07 est signé après le paiement).
- `expectedTotalAmount` (conseillé) : total affiché au locataire. S'il ne correspond plus au tarif, `409 BOOKING_PRICE_CHANGED` avec `details.totalAmount` : réafficher le nouveau prix.
- `message` : premier message au propriétaire (réservation par conversation), joint à sa notification. La messagerie complète viendra avec MFC-09.

Prérequis : KYC `VERIFIED` avec permis (`403 KYC_REQUIRED`, `purpose: "BOOKING"`), profil complet (`422 PROFILE_INCOMPLETE`, `details.missing` parmi `firstName`, `lastName`, `emailVerified`, `phone`, `birthDate`, `address`, `city`), pas son propre véhicule (`422 BOOKING_OWN_VEHICLE`), annonce publiée (`404 VEHICLE_NOT_FOUND`), durée dans les limites du véhicule (`422 RENTAL_DURATION_OUT_OF_RANGE`), départ au moins 1 h à l'avance et au plus 365 jours (`422 BOOKING_START_TOO_SOON`, `422 BOOKING_START_TOO_FAR`), créneau libre (`409 VEHICLE_UNAVAILABLE`, `details.reasons` parmi les motifs de MFC-03 : `BOOKED`, `BLOCKED`, `MAINTENANCE`, `VEHICLE_SUSPENDED`…).

Attention : la date de naissance se renseigne **avant** la transmission du dossier KYC (elle est ensuite verrouillée, MFC-02A §6).

Réponse : la réservation (voir « Vue d'une réservation »). Le prix est figé à la demande : un changement de tarif ultérieur ne la modifie pas. La commission (25 % par défaut, `payments.commissionPercent`) et les frais de service (`payments.renterServiceFeePercent`, 0 par défaut) sont figés aussi (RG-PAY-03).

## MFC-05B · Décision du propriétaire et paiement

| Méthode | Route | Qui | Effet |
|---|---|---|---|
| POST | `/bookings/:id/accept` | propriétaire | `{ message? }` → `PENDING_PAYMENT`, `deadlines.payment` = accord + 60 min (sans dépasser le départ) |
| POST | `/bookings/:id/refuse` | propriétaire | `{ reason?: "VEHICLE_UNAVAILABLE" \| "DATES_NOT_SUITABLE" \| "RENTER_PROFILE" \| "OTHER", message? }` → `REFUSED`, créneau libéré |
| POST | `/bookings/:id/payment` | locataire | `{ operator: "MTN" \| "MOOV", phone? }` : lance le paiement Mobile Money attendu ; un second appel renvoie la demande en cours (voir MFC-06A) |

Accepter revérifie le KYC du locataire (`409 RENTER_KYC_INVALID`) et l'état du véhicule (`409 VEHICLE_UNAVAILABLE`). Une seconde décision répond `409 BOOKING_TRANSITION_FORBIDDEN`. Payer avant l'accord : `409 PAYMENT_NOT_EXPECTED`.

`POST /bookings/:id/payment` → `200`. Corps obligatoire : `{ operator, phone? }` (numéro du compte si `phone` est absent). Erreurs du moyen de paiement : `422 PAYMENT_OPERATOR_UNSUPPORTED`, `422 PAYER_PHONE_INVALID`, `422 PAYMENT_DECLINED`, `502 PAYMENT_PROVIDER_UNAVAILABLE` (détail : `docs/api/MFC-06.md`).

```json
{
  "id": "uuid", "kind": "CHARGE", "purpose": "BOOKING", "status": "PENDING",
  "amount": 170000, "currency": "XOF",
  "lines": [{ "kind": "RENTAL", "amount": 70000 }, { "kind": "DEPOSIT", "amount": 100000 }],
  "changeId": null, "providerReference": "FAKE-CH-uuid", "failureReason": null,
  "createdAt": "…", "settledAt": null
}
```

Le locataire valide sur son téléphone (« Paiement en attente »). MFC-06 confirme après vérification de la transaction auprès du prestataire, jamais sur le seul webhook (RG-PAY-01). Le paiement confirmé fait passer la réservation en `CONFIRMED` ; un paiement refusé laisse le locataire réessayer jusqu'à l'échéance ; un paiement reçu après l'échéance est remboursé et la réservation expire. Prestataire réel : KKiaPay, avec sa fenêtre de paiement dans l'app ([MFC-06](MFC-06.md)). En développement : `PAYMENTS_PROVIDER=fake`, piloté par les routes de simulation (voir Back-office).

## MFC-05C · Modification et prolongation

| Méthode | Route | Qui | Corps |
|---|---|---|---|
| POST | `/bookings/:id/changes` | locataire ; propriétaire (prolongation seulement) | `{ startAt?, endAt?, options?, message? }` → `201` demande |
| POST | `/bookings/:id/changes/:changeId/accept` | l'autre partie | — |
| POST | `/bookings/:id/changes/:changeId/refuse` | l'autre partie | — |
| POST | `/bookings/:id/changes/:changeId/payment` | locataire | `{ operator, phone? }` → `200` paiement du complément |
| POST | `/bookings/:id/changes/:changeId/withdraw` | l'auteur de la demande | — → `200` demande `CANCELLED` |

Règles :
- Seulement sur une réservation `CONFIRMED` ou `IN_PROGRESS` (`409 CHANGE_NOT_ALLOWED`). Une demande non payée se retire (`withdraw`) et se refait.
- Retrait : par l'auteur seulement (`403 BOOKING_ACTION_FORBIDDEN` pour l'autre partie), tant que la demande est `PENDING_APPROVAL` ou `PENDING_PAYMENT` (`404 CHANGE_NOT_FOUND` sinon). La demande passe en `CANCELLED` (événement `CHANGE_CANCELLED`, `details.reason: "WITHDRAWN"`), la période qu'elle tenait est libérée, le paiement du complément en cours est annulé ; un complément confirmé malgré tout par le prestataire est remboursé (`purpose: "CHANGE_NOT_APPLIED"`). L'autre partie reçoit « Demande de modification retirée ».
- Avant le départ : dates et options, jusqu'à 24 h avant le départ (`409 CHANGE_TOO_LATE`). Prolonger (seule la fin, repoussée) reste possible ensuite.
- Pendant la location : prolongation seulement (`409 CHANGE_NOT_ALLOWED_DURING_RENTAL`).
- Une seule demande ouverte à la fois (`409 CHANGE_ALREADY_PENDING`). La nouvelle période est réservée le temps de la décision et du paiement ; elle doit être libre (`409 VEHICLE_UNAVAILABLE`).
- Prix recalculé au tarif en vigueur, commission et frais au taux figé ; caution inchangée. Hausse : complément à payer avant application. Baisse : remboursement selon la politique d'annulation de la réservation.
- Demande du locataire sur un véhicule en réservation instantanée : acceptée d'office. Sinon, l'autre partie répond dans le délai du propriétaire (2 h, sans dépasser le départ ou, pendant la location, le retour).

Demande :

```json
{
  "id": "uuid", "kind": "EXTENSION", "status": "PENDING_APPROVAL", "requestedBy": "RENTER",
  "startAt": "…", "endAt": "…", "options": [],
  "previous": { "startAt": "…", "endAt": "…", "options": [] },
  "price": { "subtotal": 105000, "depositAmount": 50000, "totalAmount": 155000, "lines": [] },
  "difference": 35000, "chargeAmount": 35000, "refundAmount": 0,
  "message": "Mon vol est décalé.", "actions": ["WITHDRAW"], "responseDeadline": "…", "paymentDeadline": null,
  "decidedAt": null, "appliedAt": null, "createdAt": "…"
}
```

`kind` : `MODIFICATION` ou `EXTENSION`. `status` : `PENDING_APPROVAL`, `PENDING_PAYMENT`, `APPLIED`, `REFUSED`, `EXPIRED`, `CANCELLED`. Un complément payé pour une demande devenue sans objet est remboursé.

`actions` (utilisateur courant) : `PENDING_APPROVAL` → auteur `["WITHDRAW"]`, autre partie `["ACCEPT", "REFUSE"]` ; `PENDING_PAYMENT` → locataire `["PAY"]` (plus `"WITHDRAW"` s'il est l'auteur), propriétaire auteur `["WITHDRAW"]` ; sinon `[]`. Toujours `[]` pour le staff.

## MFC-05D · Annulation et remboursement

| Méthode | Route | Qui | Effet |
|---|---|---|---|
| GET | `/bookings/:id/cancellation` | parties, staff | Estimation avant confirmation |
| POST | `/bookings/:id/cancel` | locataire, propriétaire | `{ reason, message? }` → `CANCELLED` |

`reason` : `CHANGE_OF_PLANS`, `FOUND_ANOTHER_VEHICLE`, `VEHICLE_UNAVAILABLE`, `VEHICLE_DAMAGED`, `RENTER_UNREACHABLE`, `FORCE_MAJEURE`, `OTHER`.

Estimation :

```json
{
  "bookingId": "uuid", "status": "CONFIRMED", "cancellable": true,
  "policy": "MODERATE", "tiers": [{ "minHoursBeforeStart": 120, "refundPercent": 100 }, { "minHoursBeforeStart": 24, "refundPercent": 50 }],
  "hoursBeforeStart": 71,
  "outcome": {
    "refundPercent": 50,
    "refund": { "rental": 35000, "serviceFee": 0, "deposit": 50000, "total": 85000 },
    "retained": { "rental": 35000, "serviceFee": 0, "total": 35000 },
    "ownerPenaltyAmount": 0
  }
}
```

- Avant paiement : rien à rembourser.
- Locataire : palier de la politique **figée à la réservation** ; frais de service conservés (`bookings.refundServiceFeeOnRenterCancellation`) ; caution toujours rendue.
- Propriétaire : remboursement intégral du locataire ; pénalité du propriétaire configurable (`bookings.ownerCancellationPenaltyPercent`, 0 par défaut), tracée pour le classement (MFC-10).
- Une location démarrée ne s'annule pas (`409 BOOKING_TRANSITION_FORBIDDEN`) ; un litige non plus.

Le remboursement est une demande `REFUND` (`status: "PENDING"`) exécutée par MFC-06 ; `payments.refundPendingAmount` puis `payments.refundedAmount` en suivent l'état.

## MFC-05E · Check-in et check-out

La remise et la restitution passent par l'état des lieux de MFC-08 ([MFC-08](MFC-08.md)) : relevés, photos, dommages, puis validation par les deux parties, qui démarre la location (`IN_PROGRESS`) ou la clôt (`COMPLETED`). Les routes `POST /bookings/:id/check-in` et `/check-out` n'existent plus.

La réservation garde un instantané des relevés validés dans `checkIn` / `checkOut` :

```json
{ "mileageKm": 85000, "fuelLevelPercent": 75, "notes": { "OWNER": "Rayure aile avant" }, "inspectionId": "…", "recordedAt": "…" }
```

- Check-in : réservation `CONFIRMED`, ouvert 12 h avant le départ (`409 CHECK_IN_NOT_OPEN`), contrat signé (`409 CONTRACT_NOT_SIGNED`), état des lieux complet (`409 INSPECTION_INCOMPLETE`).
- Pré-requis exposés dans la vue, pour les afficher avant la tentative : `checkInRequirements` (réservation `CONFIRMED`, sinon `null`) et `checkOutRequirements` (`IN_PROGRESS`, sinon `null`), liste de `{ code, met, message, availableAt?, missing? }`. Codes : `CHECK_IN_WINDOW_OPEN` (avec `availableAt`), `CONTRACT_SIGNED`, `INSPECTION_COMPLETE` (avec `missing` : `PHOTO_<ZONE>`, `MILEAGE`, `FUEL_LEVEL`).

```json
"checkInRequirements": [
  { "code": "CHECK_IN_WINDOW_OPEN", "met": false, "availableAt": "…", "message": "Le check-in ouvre 12 h avant le départ." },
  { "code": "CONTRACT_SIGNED", "met": true, "message": "Le contrat et ses avenants doivent être signés par les deux parties." },
  { "code": "INSPECTION_COMPLETE", "met": false, "missing": ["PHOTO_INTERIOR", "MILEAGE"], "message": "L’état des lieux de départ doit être complet." }
]
```
- Check-out : réservation `IN_PROGRESS`, kilométrage de retour supérieur ou égal au départ (`422 MILEAGE_INCONSISTENT`). Les kilomètres au-delà du forfait figurent dans l'événement `COMPLETE` (`drivenKm`, `extraKm`, `amount`) ; les frais du retour (kilomètres, carburant, retard, dommages) sont établis par MFC-08D/08E et présentés au locataire.
- Sans frais ni litige, la caution est restituée 48 h après le check-out (`deposit.status` : `HELD` → `RELEASE_REQUESTED`). Avec des frais acceptés ou restés sans réponse : `SETTLEMENT_REQUESTED` et `retainedAmount`. Frais contestés : litige, caution gelée.
- Rappel « Check-in à réaliser » 2 h avant le départ ; alerte « Retard de restitution » 30 min après l'heure de retour.

## MFC-05F · Contrat

Génération, signature électronique et avenants : MFC-07 (`docs/api/MFC-07.md`). Côté réservation :

- la confirmation (paiement vérifié) génère le contrat, que les deux parties signent dans l'application (code SMS) ;
- chaque modification appliquée produit une nouvelle version du contrat (s'il n'est pas encore signé) ou un avenant ;
- le check-in exige le contrat **et** les avenants en vigueur signés par les deux parties (`409 CONTRACT_NOT_SIGNED`) ;
- une annulation annule les signatures en attente.

L'acceptation horodatée des conditions à la demande (`acceptRentalTerms`) reste exigée et tracée : elle prouve le consentement aux conditions affichées avant le paiement.

## MFC-05G · Historique et suivi

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/bookings?role=RENTER\|OWNER&status=CONFIRMED,IN_PROGRESS&from=…&to=…&reference=WC-7K&page=1&pageSize=20` | `{ items, total, page, pageSize }` |
| GET | `/me/bookings/export` (mêmes filtres) | CSV `;`, UTF-8 |
| GET | `/bookings/:id` | Vue d'une réservation |
| GET | `/bookings/:id/events` | Chronologie `[{ id, type, fromStatus, toStatus, actorId, details, occurredAt }]` |

Sans `role`, la liste mélange réservations comme locataire et comme propriétaire (`role` de chaque élément). Tri : départ le plus récent d'abord. `from` / `to` : réservations qui chevauchent la période.

Élément de liste :

```json
{
  "id": "uuid", "reference": "WC-7K3M9QXA", "status": "CONFIRMED", "role": "RENTER",
  "vehicle": { "id": "uuid", "brand": "Toyota", "model": "Corolla", "year": 2019, "city": "Cotonou",
               "timezone": "Africa/Porto-Novo", "locationLabel": "Fidjrossè", "mainPhotoUrl": "…" },
  "counterpart": { "id": "uuid", "firstName": "Awa" },
  "startAt": "…", "endAt": "…", "days": 2, "includedKm": 500, "cancelledBy": null, "currency": "XOF", "totalAmount": 70000,
  "ownerPayoutAmount": null, "paidAmount": 70000, "refundedAmount": 0,
  "deadlineKind": "OWNER_RESPONSE", "deadlineAt": "…", "disputeWindowEndsAt": null, "createdAt": "…"
}
```

- `deadlineKind` / `deadlineAt` : échéance en cours, celle qui fera expirer la réservation si personne n'agit : `OWNER_RESPONSE` (`PENDING_OWNER`, = `deadlines.response`) ou `PAYMENT` (`PENDING_PAYMENT`, = `deadlines.payment`) ; `null` sinon. Une demande de modification en attente n'y figure pas (voir `changes[]` du détail).
- `disputeWindowEndsAt` : réservation `COMPLETED` seulement, check-out + `bookings.disputeWindowHours` (48 h) ; un litige peut être ouvert avant cet instant. `null` sinon.

### Vue d'une réservation

```json
{
  "id": "uuid", "reference": "WC-7K3M9QXA", "status": "CONFIRMED", "role": "RENTER",
  "vehicle": { "id": "uuid", "brand": "Toyota", "model": "Corolla", "year": 2019, "city": "Cotonou", "timezone": "Africa/Porto-Novo",
               "locationLabel": "Fidjrossè", "mainPhotoUrl": "…", "plateNumber": "AB 1001 RB",
               "address": "Rue 12.345, maison bleue", "handoverStartTime": null, "handoverEndTime": null },
  "renter": { "id": "uuid", "firstName": "Awa" }, "owner": { "id": "uuid", "firstName": "Koffi" },
  "startAt": "…", "endAt": "…", "days": 2, "options": [], "instantBooking": false,
  "renterMessage": "…", "ownerMessage": null, "trackerConsentAt": null,
  "price": { "currency": "XOF", "rentalAmount": 70000, "optionsAmount": 0, "subtotal": 70000,
             "serviceFeeAmount": 0, "depositAmount": 50000, "totalAmount": 120000, "lines": [] },
  "quote": { "days": 2, "dayLines": [], "baseAmount": 70000, "…": "…" },
  "cancellation": { "policy": "MODERATE", "tiers": [], "cancelledAt": null, "cancelledBy": null, "reason": null, "outcome": null },
  "deadlines": { "response": "…", "payment": "…" },
  "payments": { "paidAmount": 120000, "refundedAmount": 0, "refundPendingAmount": 0, "items": [] },
  "deposit": { "amount": 50000, "status": "HELD", "retainedAmount": null },
  "checkIn": null, "checkOut": null, "checkInRequirements": [], "checkOutRequirements": null,
  "dispute": { "openedAt": null, "reason": null, "resolvedAt": null },
  "changes": [],
  "actions": ["CANCEL", "CHECK_IN", "REQUEST_CHANGE"],
  "createdAt": "…", "acceptedAt": "…", "refusedAt": null, "refusalReason": null,
  "confirmedAt": "…", "expiredAt": null, "checkedInAt": null, "checkedOutAt": null, "updatedAt": "…"
}
```

- `vehicle.address` et `vehicle.plateNumber` : `null` pour le locataire tant que la réservation n'est pas payée.
- `price.commissionPercent`, `price.commissionAmount`, `price.ownerPayoutAmount` : visibles du propriétaire et du staff seulement. `ownerPayoutAmount` est le revenu prévu au tarif ; il ne tient pas compte d'un remboursement partiel. Revenu réel, retenues et versements : `GET /payments/bookings/:id` (MFC-06F).
- `role` : `RENTER`, `OWNER` ou `ADMIN` (support et administration).

Types d'événements : `CREATED`, `ACCEPT`, `REFUSE`, `EXPIRE`, `PAYMENT_REQUESTED`, `PAYMENT_SUCCEEDED`, `PAYMENT_FAILED`, `CONFIRM_PAYMENT`, `CANCEL`, `CHANGE_REQUESTED`, `CHANGE_ACCEPTED`, `CHANGE_REFUSED`, `CHANGE_PAYMENT_REQUESTED`, `CHANGE_APPLIED`, `CHANGE_EXPIRED`, `CHANGE_CANCELLED`, `CHECK_IN_SUBMITTED`, `START`, `CHECK_OUT_SUBMITTED`, `COMPLETE`, `LATE_RETURN`, `OPEN_DISPUTE`, `RESOLVE_DISPUTE`, `DEPOSIT_RELEASE_REQUESTED`, `REFUND_COMPLETED`, `DEPOSIT_SETTLED`. Le journal est en ajout seul (trigger PostgreSQL).

## MFC-05H · Litige (côté réservation)

Un dommage constaté au retour passe d'abord par les frais du retour (MFC-08E) : le litige s'ouvre quand le locataire les conteste (`POST /bookings/:id/return-claim/contest`).


`POST /bookings/:id/disputes` (locataire, propriétaire) : `{ reason, description, claimedAmount? }` → **`200`** avec la vue de la réservation (`status: "DISPUTED"`). Le dossier lui-même (preuves, médiation, décision) est une ressource à part, créée dans la même transaction : voir [MFC-11](MFC-11.md), qui expose aussi `POST /disputes` (`201`, vue du dossier). `reason` est une catégorie de `disputes.categories` : `DAMAGE`, `LATE_RETURN`, `NO_SHOW`, `PAYMENT`, `FRAUD`, `NOT_AS_DESCRIBED`, `BEHAVIOUR`, `OTHER` (MFC-11A §4). Un second litige sur une réservation déjà en litige : `409 DISPUTE_ALREADY_OPEN`.

Possible sur une réservation `COMPLETED`, dans les 48 h suivant le check-out (`409 DISPUTE_WINDOW_CLOSED`) et tant que la caution n'est pas restituée (`409 DEPOSIT_ALREADY_SETTLED`). La réservation passe en `DISPUTED`, la caution est gelée. Dossier, preuves, médiation : MFC-11 (cahier : phase 2 pour MFC-05H). La décision (support ou administration) fixe la retenue sur la caution et ramène la réservation en `COMPLETED`.

## Back-office (`/admin/bookings`)

Rôles `ADMIN` et `SUPPORT` sauf mention. Chaque action est journalisée (`security_events`, type `BOOKING_ADMIN_ACTION`).

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/admin/bookings?status=…&vehicleId=…&userId=…&reference=…&from=…&to=…&page=…` | staff | Toutes les réservations |
| GET | `/admin/bookings/:id`, `/admin/bookings/:id/events` | staff | Détail, chronologie |
| POST | `/admin/bookings/:id/accept`, `/refuse` | admin | Décision forcée (MFC-05B §9) |
| POST | `/admin/bookings/:id/cancel` | admin | `{ reason, message?, forceMajeure?, refundPercent? }` : force majeure = remboursement intégral sans pénalité ; `refundPercent` = dérogation sur la location |
| POST | `/admin/bookings/:id/changes/:changeId/accept`, `/refuse` | admin | Mise à jour forcée (MFC-05C §9) |
| POST | `/admin/bookings/maintenance/sweep` | admin | Applique les échéances dépassées (le balayage BullMQ le fait toutes les 5 min) ; `contracts` : rattrapage des contrats (MFC-07) |
| POST | `/admin/bookings/payments/:paymentId/simulate-success` | admin | **Prestataire simulé uniquement** (`PAYMENTS_PROVIDER=fake`, hors production ; `404` sinon) : fixe le succès chez le prestataire simulé et émet un webhook signé, vérifié comme un vrai (MFC-06). `{ amount? }`. `{ outcome: "CONFIRMED" \| "ALREADY_PROCESSED" \| "REFUNDED_LATE_PAYMENT" \| "CHANGE_SETTLED" }` |
| POST | `/admin/bookings/payments/:paymentId/simulate-failure` | admin | `{ reason? }` : paiement refusé par le prestataire |
| POST | `/admin/bookings/payments/:paymentId/simulate-settlement` | admin | Remboursement ou mouvement de caution exécuté par le prestataire |

## Notifications envoyées (SMS + e-mail en phase 1)

| Événement | Locataire | Propriétaire |
|---|---|---|
| Demande | « Demande de réservation envoyée » | « Nouvelle demande de réservation » (message joint) |
| Réservation instantanée | « Réservation instantanée : finalisez le paiement » | — |
| Accord / refus | « Demande acceptée » / « Demande refusée » | — |
| Échéance | « Demande expirée » / « Réservation expirée » | idem |
| Paiement | « Paiement refusé » / « Réservation confirmée » (adresse) | « Réservation confirmée » (revenu prévu) |
| Annulation | « Annulation confirmée » ou « Réservation annulée » | idem |
| Remboursement | « Remboursement en cours » / « Remboursement effectué » | — |
| Modification | « Demande de modification », « Modification acceptée / refusée / expirée », « Demande de modification retirée » (à l'autre partie), « Paiement complémentaire requis », « Réservation mise à jour » | idem |
| Remise | « Check-in à réaliser », « Check-in à valider », « Location démarrée », « Retard de restitution » | idem |
| Restitution | « Check-out à valider », « Location terminée », « Caution restituée » | « Location terminée » |
| Litige | « Litige ouvert », « Litige résolu » | idem |

## Livraison (WF-35, D-100)

`POST /bookings/quote` et `POST /bookings` acceptent `delivery: { kind: HOME | AIRPORT | OTHER, address, latitude, longitude }`. Les frais sont une ligne `DELIVERY` des options du devis : ils sont figés, conservés par une prolongation, repris au contrat et remboursés comme une option.

| Méthode | Route | Effet |
|---|---|---|
| POST | `/bookings/:id/delivery/arrived` | propriétaire ou équipe : véhicule sur place, le locataire est prévenu |
| POST | `/bookings/:id/delivery/confirm` | locataire : véhicule reçu, le propriétaire est prévenu |

`delivery` de la réservation : `{ kind, status: PLANNED | ARRIVED | RECEIVED, distanceKm, fee, address, latitude, longitude, arrivedAt, receivedAt }`. L'adresse est `null` pour le propriétaire avant le paiement. Erreurs : `DELIVERY_NOT_OFFERED`, `DELIVERY_OUT_OF_ZONE` (422), `DELIVERY_NOT_ARRIVED`, `DELIVERY_NOT_EXPECTED` (409). La confirmation ne remplace pas l'état des lieux de départ. Filtre de recherche : `delivery=true|false` ([MFC-04](MFC-04.md)).

## Pour les autres modules

- **MFC-06 (paiement)** : fait. `PaymentsCoreModule` implémente `BookingPayments` (`resolvePayer`, `requestPayment`, `cancelPayment`, `requestRefund`, `settleDeposit`) et rappelle `BookingPaymentEvents` après vérification auprès du prestataire. Les routes `simulate-*` passent par le prestataire simulé (voir `docs/api/MFC-06.md`).
- **MFC-07 (contrats)** : fait. `ContractsCoreModule` implémente `BookingContracts` (`onConfirmed`, `onAmended`, `onCancelled`, `isSignedByBothParties`, `sweep`).
- **MFC-08 (états des lieux)** : implémenter `BookingInspections.isComplete(bookingId, 'CHECK_IN' | 'CHECK_OUT')`.
- **MFC-11 (litiges)** : implémenter `BookingDisputes.opened(...)` et appeler `BookingDisputeService.resolve(actorId, bookingId, { retainedDepositAmount, comment })`.
- **MFC-03, MFC-04, MFC-01** : `BookingsCoreModule` implémente `VehicleBookings`, `BookedVehicles` et `ActiveEngagementChecker`.

## Exploitation

Les échéances (réponse du propriétaire, paiement, modification, rappel de check-in, retard, restitution de caution) sont des tâches BullMQ différées dans Redis (`REDIS_URL`, `127.0.0.1:6380` avec docker compose), une par réservation et par type, rejouables sans effet de bord. Une panne Redis ne bloque pas les réservations : les lectures et le balayage périodique appliquent les échéances.

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `payments.commissionPercent` | 25 (README), prélevée sur la part du propriétaire |
| `payments.renterServiceFeePercent` | 0 (la commission est payée par le propriétaire) |
| `vehicles.minDepositAmount` / `vehicles.maxDepositAmount` | 5 000 / 1 000 000 FCFA. Obligatoire pour publier ; minimum réglable par l'administration |
| `bookings.ownerResponseHours` | 2 (D-003) |
| `bookings.paymentDeadlineMinutes` | 60, réglable par l'administration |
| `bookings.minLeadMinutes` | 60 |
| `bookings.modificationMinHoursBeforeStart` | 24 |
| `bookings.cancellationPolicies` | `FLEXIBLE` : 100 % jusqu'à 24 h ; `MODERATE` : 100 % jusqu'à 5 j, 50 % jusqu'à 24 h ; `STRICT` : 100 % jusqu'à 14 j, 50 % jusqu'à 7 j |
| `bookings.defaultCancellationPolicy` | `MODERATE` |
| `bookings.refundServiceFeeOnRenterCancellation` | `false` |
| `bookings.ownerCancellationPenaltyPercent` | 0 |
| `bookings.checkInOpensHoursBefore` | 12 |
| `bookings.checkInReminderHoursBefore` | 2 |
| `bookings.lateReturnGraceMinutes` | 30 |
| `bookings.disputeWindowHours` | 48 (délai de contestation avant restitution de la caution) |
| `bookings.sweepIntervalMinutes` | 5 |
| `bookings.exportMaxRows` | 5 000 |
| `bookings.defaultTimezone` | `Africa/Porto-Novo` (pays du véhicule inconnu) |
