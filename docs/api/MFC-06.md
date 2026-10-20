# API MFC-06 · Paiement et versements

Contrat pour l'application mobile et le back-office. Sauf mention `Public`, toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF (`currency: "XOF"`), à afficher « 35 000 FCFA ». Instants : ISO 8601 UTC.

## Principes

- **Prestataire de paiement (PSP)** : D-007 n'est pas tranché. Le code passe par une interface `PaymentProvider` (création d'encaissement, annulation, remboursement, versement, vérification, lecture des webhooks). Seul le prestataire simulé `fake` existe ; la production refuse de démarrer avec lui (`PAYMENTS_PROVIDER`). Aucune intégration FedaPay, Stripe ou Paystack n'est écrite.
- **Moyen de paiement du MVP** : Mobile Money (cahier §1.3, `02_Modules` §6 : carte en phase 2). Opérateurs proposés : `payments.mobileMoneyOperators`, `MTN` et `MOOV` par défaut. Numéros en E.164, pays autorisés `auth.allowedPhoneCountries` (D-010).
- **Aucune confiance dans un webhook** (RG-PAY-01, RG-PAY-02) : la signature est vérifiée sur le corps brut, chaque événement n'est traité qu'une fois (identifiant unique en base), et l'état est **toujours relu auprès du prestataire** avant de changer quoi que ce soit. Un montant ou une devise différents ne confirment jamais rien : l'anomalie est journalisée (`PAYMENT_ANOMALY`).
- **Aucune donnée sensible stockée** (RG-PAY-06) : pas de donnée de carte ; le numéro du payeur n'est conservé que masqué (`+229 01 ** ** 00 02`). Le numéro de versement du propriétaire est chiffré (AES-256-GCM, clé dérivée de `PRIVATE_STORAGE_KEY`) et jamais renvoyé en clair.
- **Journal comptable** en partie double, en ajout seul (triggers PostgreSQL) et équilibré à chaque écriture (contrainte vérifiée au COMMIT). Les versements et le bilan d'une réservation se calculent depuis ce journal.

## Machine d'état d'un encaissement

```
INITIATED ──session ouverte──▶ PENDING ──prestataire : réussi──▶ SUCCEEDED ──remboursement──▶ PARTIALLY_REFUNDED ──▶ REFUNDED
    │                            │ prestataire : refusé ──▶ FAILED
    │ prestataire injoignable     │ échéance dépassée ──▶ TIMEOUT ──┐
    ▼                            │ réservation annulée ──▶ CANCELLED ├─ encaissement tardif vérifié ──▶ SUCCEEDED (puis remboursé par MFC-05)
  FAILED                                                           ┘
```

- La session est plafonnée à l'échéance de paiement de la réservation (`expiresAt` = `deadlines.payment`, D-020).
- `TIMEOUT` : à l'échéance, l'opération est revérifiée ; encore en attente, elle expire. La réservation expire d'elle-même (MFC-05), sans notification « Paiement refusé ».
- Un paiement confirmé après `TIMEOUT` ou `CANCELLED` est encaissé, transmis à la réservation, qui le rembourse intégralement (`REFUNDED_LATE_PAYMENT`). Les sessions closes localement sont revérifiées pendant `payments.lateCaptureWatchHours` (24 h).
- `state` (historique) regroupe les statuts : `PENDING`, `SUCCEEDED`, `FAILED` (dont `TIMEOUT`), `CANCELLED`, `REFUNDED` (dont partiel).

## MFC-06A · Paiement d'une réservation

Le paiement se lance depuis la réservation (MFC-05B) ; le corps est désormais obligatoire :

| Méthode | Route | Corps |
|---|---|---|
| POST | `/bookings/:id/payment` | `{ operator: "MTN" \| "MOOV", phone?: "+229…" }` |
| POST | `/bookings/:id/changes/:changeId/payment` | idem (complément d'une modification) |

- `phone` absent : numéro du compte (WF-13 « saisir ou confirmer le numéro »).
- Erreurs : `422 PAYMENT_OPERATOR_UNSUPPORTED` (`details.operators`), `422 PAYER_PHONE_INVALID`, `400` si `operator` manque, `422 PAYMENT_DECLINED` (refus immédiat de l'opérateur), `502 PAYMENT_PROVIDER_UNAVAILABLE`, `409 PAYMENT_SESSION_EXPIRED`. Aucune demande n'est créée si l'opérateur ou le numéro est invalide.
- Un double envoi renvoie la demande en cours, sans ouvrir une seconde session.
- Le locataire reçoit « Paiement en attente » : il valide sur son téléphone. L'app suit l'état par `GET /bookings/:id` (`status`, `payments`) ou `GET /payments/bookings/:id` (`charges[]`). `checkoutUrl` est renseigné si le prestataire impose une page de paiement (`null` avec `fake`).

### Webhook prestataire (`Public`)

`POST /payments/webhooks/:provider` (aujourd'hui `fake`), corps JSON brut, signature dans un en-tête propre au prestataire (`x-fake-signature` : HMAC-SHA256 hexadécimal avec `PAYMENTS_WEBHOOK_SECRET`).

| Réponse | Cas |
|---|---|
| `200 { received: true, status: "PROCESSED" }` | Opération relue chez le prestataire et appliquée (ou inchangée) |
| `200 { …, status: "DUPLICATE" }` | Événement déjà traité : aucun effet |
| `200 { …, status: "UNKNOWN_REFERENCE" }` | Référence inconnue : ignorée |
| `401 WEBHOOK_SIGNATURE_INVALID` | Signature absente ou fausse : rien n'est enregistré, tentative journalisée (`PAYMENT_WEBHOOK_REJECTED`) |
| `404` | Prestataire inconnu |

Le corps du webhook ne sert qu'à désigner l'opération (`id`, `operation`, `reference`) : son statut éventuel est ignoré.

## MFC-06B · Wallet

**Non implémenté** : phase 2 (cahier §1.4). Aucun solde, rechargement ni retrait. Les remboursements partent vers le moyen de paiement d'origine.

## MFC-06C · Caution (D-001)

Encaissée avec la location (ligne `DEPOSIT` de l'encaissement), conservée au séquestre (`DEPOSIT_ESCROW` du journal), puis :

- **restituée** au locataire 48 h après le check-out sans litige (MFC-05, `bookings.disputeWindowHours`) : remboursement de la caution sur l'encaissement d'origine ;
- **retenue** en tout ou partie après décision de litige (`/admin/bookings/:id/dispute/resolve`, MFC-05H) : le reste est rendu au locataire, la retenue est due au propriétaire et versée avec ses revenus. Une retenue totale se clôt sans appel au prestataire.

La pré-autorisation (statuts « Pré-autorisée », « Expirée ») n'existe pas : Mobile Money ne la permet pas (D-001). Litige ouvert : la caution reste gelée (RG-PAY-05).

## MFC-06D · Remboursements

Les remboursements sont décidés par la réservation (annulation, modification, paiement tardif, caution) puis exécutés ici : imputation sur les encaissements de la réservation (le plus ancien d'abord, plusieurs encaissements si la location a été prolongée), soumission au prestataire, vérification, clôture.

| Statut | Signification |
|---|---|
| `REQUESTED` | À traiter |
| `IN_PROGRESS` | Chez le prestataire |
| `REFUNDED` | Effectué (journal, reçu, réservation prévenue) |
| `FAILED` | Échec : locataire prévenu (« Remboursement retardé »), relance par l'administration |

Protection contre le double remboursement : une ligne par demande de la réservation, et l'imputation se fait sous verrou : la somme des remboursements ne dépasse jamais l'encaissé.

Remboursement exceptionnel (support, administration) : `POST /admin/payments/bookings/:bookingId/refunds`

```json
{ "rentalAmount": 10000, "serviceFeeAmount": 0, "reason": "SERVICE_ISSUE", "comment": "Climatisation en panne" }
```

`reason` : `DURING_RENTAL`, `DISPUTE_DECISION`, `SERVICE_ISSUE`, `GOODWILL`, `OTHER`. Plafond : location et frais encaissés, nets des remboursements effectués ou en cours (`422 REFUND_EXCEEDS_COLLECTED`, `details.availableRental`, `details.availableServiceFee`). La caution n'est jamais remboursée par cette voie. La demande passe par la réservation (événement `EXCEPTIONAL_REFUND`, `payments.refundPendingAmount`) ; le locataire reçoit « Remboursement en cours ». Réponse `201` : vue d'un remboursement.

```json
{
  "id": "uuid", "paymentId": "uuid", "bookingId": "uuid", "kind": "REFUND", "status": "REQUESTED", "state": "PENDING",
  "amount": 10000, "currency": "XOF", "lines": [{ "kind": "RENTAL", "amount": 10000 }],
  "depositAmount": 0, "retainedAmount": 0, "reason": "EXCEPTIONAL_SERVICE_ISSUE", "failureReason": null,
  "parts": [{ "id": "uuid", "chargeId": "uuid", "amount": 10000, "status": "REQUESTED", "providerReference": null }],
  "createdAt": "…", "completedAt": null
}
```

`kind` : `REFUND` ou `DEPOSIT_SETTLEMENT`. Avoirs, crédit sur wallet, durée de validité : phase 2 (wallet).

## MFC-06E · Versements aux propriétaires

### Coordonnées de versement (rôle `OWNER`)

| Méthode | Route | Corps / réponse |
|---|---|---|
| GET | `/me/payout-account` | `{ method: "MOBILE_MONEY", operator, phoneMasked, holderName, updatedAt }` ; `404 PAYOUT_ACCOUNT_NOT_FOUND` |
| PUT | `/me/payout-account` | `{ operator, phone, holderName }` → même vue |

Chaque modification est journalisée (`PAYOUT_ACCOUNT_CHANGED`) et notifiée (« Coordonnées de versement modifiées »).

### Calcul et calendrier

Le dû d'une réservation (revenu net de commission, retenue de caution, moins un remboursement ultérieur) est lu dans le journal. Il devient versable quand :

- la réservation est `COMPLETED` depuis `payments.payoutDelayHours` (24 h, WF-24), ou close avec une part conservée (`CANCELLED`, `EXPIRED`) ;
- aucun litige (`DISPUTED`), aucun remboursement en cours ou en échec, aucune retenue de l'administration.

Le balayage (toutes les `payments.sweepIntervalMinutes`, 5 min) crée **un versement par propriétaire**, net de ses dettes (un montant négatif sur une réservation est déduit), si le total atteint `payments.minPayoutAmount`. Conditions du propriétaire : coordonnées renseignées et KYC valide (WF-24) ; sinon le versement est `HELD` (« Versement en attente », une fois) et part au premier balayage après régularisation.

| Statut | Signification |
|---|---|
| `HELD` | Retenu : `blockers` parmi `PAYOUT_ACCOUNT_MISSING`, `KYC_NOT_VERIFIED` |
| `READY` | Prêt, montant réservé au journal |
| `IN_PROGRESS` | Chez le prestataire |
| `PAID` | Versé : justificatif `JV-…`, « Versement effectué » |
| `FAILED` | Échoué : le dû revient au propriétaire, « Versement échoué ». Pas de nouvel essai automatique tant que les coordonnées n'ont pas changé ; le support peut relancer. |

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/payouts?page=&pageSize=` | `{ items, total, page, pageSize }` |
| GET | `/me/payouts/overview` | voir ci-dessous |

```json
{
  "currency": "XOF", "availableAmount": 52500, "pendingAmount": 0, "blockers": [],
  "earnings": [{ "bookingId": "uuid", "reference": "WC-7K3M9QXA", "balance": 52500, "wait": null }],
  "openPayout": null
}
```

`wait` : `null` (versable), `BOOKING_NOT_FINISHED`, `PAYOUT_DELAY`, `DISPUTE_OPEN`, `REFUND_IN_PROGRESS`, `HELD_BY_ADMIN`.

Versement :

```json
{
  "id": "uuid", "ownerId": "uuid", "status": "IN_PROGRESS", "state": "PENDING", "amount": 52500, "currency": "XOF",
  "items": [{ "bookingId": "uuid", "amount": 52500 }], "blockers": [],
  "operator": "MTN", "phoneMasked": "+229 01 ** ** 00 02", "providerReference": "FAKE-PO-uuid",
  "failureReason": null, "createdAt": "…", "submittedAt": "…", "completedAt": null
}
```

Virement bancaire, versement sur wallet, paiement international : non implémentés (pas au MVP, wallet en phase 2).

## MFC-06F · Historique des transactions

| Méthode | Route | Qui |
|---|---|---|
| GET | `/me/payments/transactions?type=&status=&from=&to=&bookingId=&page=&pageSize=` | utilisateur : ses encaissements et remboursements (locataire), ses versements (propriétaire) |
| GET | `/me/payments/transactions/export` (mêmes filtres) | CSV `;`, UTF-8, `payments.exportMaxRows` lignes au plus |
| GET | `/payments/bookings/:bookingId` | locataire, propriétaire, staff : bilan de la réservation |

`type` : `CHARGE`, `REFUND`, `DEPOSIT_SETTLEMENT`, `PAYOUT`. `status` : statut détaillé du type. Tri : plus récent d'abord. Élément :

```json
{
  "id": "uuid", "type": "CHARGE", "status": "SUCCEEDED", "state": "SUCCEEDED", "amount": 120000, "currency": "XOF",
  "bookingId": "uuid", "bookingReference": "WC-7K3M9QXA", "operator": "MTN", "phoneMasked": "+229 01 ** ** 00 01",
  "providerReference": "FAKE-CH-uuid", "failureReason": null, "occurredAt": "…"
}
```

Bilan d'une réservation (`GET /payments/bookings/:bookingId`). Remplace `price.ownerPayoutAmount` de MFC-05, théorique, qui ne reflète pas un remboursement partiel :

```json
{
  "bookingId": "uuid", "reference": "WC-7K3M9QXA", "currency": "XOF",
  "collected": { "rental": 70000, "serviceFee": 0, "deposit": 50000, "total": 120000 },
  "refunded": { "rental": 35000, "serviceFee": 0, "deposit": 50000, "total": 85000 },
  "deposit": { "collected": 50000, "released": 50000, "retained": 0, "held": 0 },
  "platform": { "commission": 8750, "serviceFee": 0 },
  "owner": { "earned": 26250, "depositRetained": 0, "paidOut": 0, "balance": 26250 },
  "charges": [], "refunds": []
}
```

- `platform` et `owner` : propriétaire et staff seulement.
- `charges` et `refunds` (détail des paiements du locataire) : locataire et staff seulement ; le propriétaire ne voit pas les données de paiement du locataire (`02_Modules` §6).
- Un tiers reçoit `404 BOOKING_NOT_FOUND`.

## MFC-06G · Reçus et justificatifs

Émis automatiquement dans la même transaction que l'opération validée, numérotés sans trou par série et par année, jamais modifiés (trigger en ajout seul) :

| Série | Document | Destinataire |
|---|---|---|
| `RP-2026-000001` | Reçu de paiement | locataire |
| `RR-2026-000001` | Reçu de remboursement (rien si montant nul) | locataire |
| `JV-2026-000001` | Justificatif de versement | propriétaire |

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/receipts?page=&pageSize=` | `{ items, total, page, pageSize }` |
| GET | `/me/receipts/:id` | destinataire ou staff ; `404 RECEIPT_NOT_FOUND` sinon |

```json
{
  "id": "uuid", "number": "RP-2026-000001", "type": "PAYMENT_RECEIPT", "bookingId": "uuid",
  "amount": 120000, "currency": "XOF", "issuer": "Wayicar", "issuedAt": "…",
  "details": { "bookingReference": "WC-7K3M9QXA", "lines": [{ "kind": "RENTAL", "amount": 70000 }, { "kind": "DEPOSIT", "amount": 50000 }],
               "method": "MOBILE_MONEY", "operator": "MTN", "phoneMasked": "+229 01 ** ** 00 01", "providerReference": "FAKE-CH-uuid" }
}
```

Non implémenté : PDF (PDF/A), envoi par e-mail, factures client, propriétaire et de commission, avoirs (informations fiscales de l'émetteur absentes, voir les propositions de décision).

## MFC-06H · Fraude et AML

**Non implémenté** : phase 2 selon MFC-06H, détection de fraude et scoring en phase 3 (§1.5). Seuls existent : rejet des montants incohérents et des statuts contradictoires (`PAYMENT_ANOMALY`), journal des webhooks rejetés.

## Back-office (`/admin/payments`)

Rôles `ADMIN` et `SUPPORT` sauf mention. Chaque action est journalisée (`security_events`, type `PAYMENT_ADMIN_ACTION`).

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/admin/payments/transactions?userId=&type=&status=&from=&to=&bookingId=&page=` | staff | Toutes les transactions |
| GET | `/admin/payments/bookings/:bookingId` | staff | Bilan complet d'une réservation |
| POST | `/admin/payments/bookings/:bookingId/refunds` | staff | Remboursement exceptionnel |
| POST | `/admin/payments/refunds/:refundId/retry` | admin | Relance d'un remboursement `FAILED` (`409 REFUND_NOT_RETRYABLE` sinon) |
| POST | `/admin/payments/charges/:transactionId/cancel` | admin | Annule une session en attente ; le locataire peut repayer (`409 PAYMENT_NOT_CANCELLABLE`) |
| POST | `/admin/payments/charges/:transactionId/verify` | staff | Revérifie auprès du prestataire → `{ status, outcome }` |
| GET | `/admin/payments/payouts?ownerId=&status=&page=` | staff | Versements |
| POST | `/admin/payments/payouts/run` | staff | `{ ownerId }` : versement manuel, relance aussi après un échec → `{ payout }` |
| POST | `/admin/payments/bookings/:bookingId/payout-hold` | admin | `{ reason }` : retenue sur les revenus de la réservation (« Retenue appliquée ») ; `409 PAYOUT_HOLD_EXISTS` |
| DELETE | `/admin/payments/bookings/:bookingId/payout-hold` | admin | Lève la retenue (`204`) |
| POST | `/admin/payments/maintenance/sweep` | admin | Balayage immédiat |

### Prestataire simulé (développement et tests)

`PAYMENTS_PROVIDER=fake`, hors production ; `404` sinon. Rôle `ADMIN`. Journalisé (`PAYMENT_SIMULATED`). Chaque route fixe le statut chez le prestataire simulé puis émet un webhook signé, traité comme un vrai.

| Méthode | Route | Effet |
|---|---|---|
| POST | `/admin/bookings/payments/:paymentId/simulate-success` | `{ amount? }` (montant encaissé différent : anomalie). `{ outcome: "CONFIRMED" \| "ALREADY_PROCESSED" \| "REFUNDED_LATE_PAYMENT" \| "CHANGE_SETTLED" \| … }` |
| POST | `/admin/bookings/payments/:paymentId/simulate-failure` | `{ reason? }` |
| POST | `/admin/bookings/payments/:paymentId/simulate-settlement` | Remboursement ou caution : soumission puis succès |
| POST | `/admin/payments/payouts/:payoutId/simulate-success` | Versement réussi |
| POST | `/admin/payments/payouts/:payoutId/simulate-failure` | `{ reason? }` |

`:paymentId` est l'identifiant de la demande côté réservation (`payments.items[].id` de MFC-05).

## Notifications (SMS + e-mail en phase 1)

| Événement | Destinataire | Objet |
|---|---|---|
| Session ouverte | locataire | « Paiement en attente » |
| Paiement confirmé, refusé, remboursement | locataire, propriétaire | modèles de MFC-05 (« Réservation confirmée », « Paiement refusé », « Remboursement effectué »…) |
| Remboursement en échec | locataire | « Remboursement retardé » |
| Versement retenu | propriétaire | « Versement en attente » |
| Versement exécuté / échoué | propriétaire | « Versement effectué » / « Versement échoué » |
| Retenue de l'administration | propriétaire | « Retenue appliquée » |
| Coordonnées modifiées | propriétaire | « Coordonnées de versement modifiées » |

## Exploitation

- File BullMQ `payments` (Redis) : vérification de chaque encaissement à son échéance, exécution des remboursements, balayage périodique (sessions en attente, encaissements tardifs, rappels de la réservation non transmis, remboursements et versements en cours, versements dus). Une panne Redis ne perd rien : le balayage rattrape.
- Chaque issue est transmise à la réservation (`BookingPaymentEvents`) après validation en base ; un rappel perdu est rejoué par le balayage (idempotent).

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `payments.mobileMoneyOperators` | `["MTN", "MOOV"]` |
| `payments.payoutDelayHours` | 24 (WF-24) |
| `payments.minPayoutAmount` | 1 |
| `payments.sweepIntervalMinutes` | 5 |
| `payments.lateCaptureWatchHours` | 24 |
| `payments.historyMaxPageSize` | 50 |
| `payments.exportMaxRows` | 5 000 |
| `payments.commissionPercent`, `payments.renterServiceFeePercent` | voir MFC-05 (figés sur la réservation, RG-PAY-03) |

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `PAYMENTS_PROVIDER` | `fake` seulement ; interdit en production |
| `PAYMENTS_WEBHOOK_SECRET` | Secret HMAC des webhooks, 32 caractères minimum ; obligatoire en production |
