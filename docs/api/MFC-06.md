# API MFC-06 · Paiement et versements

Contrat pour l'application mobile et le back-office. Sauf mention `Public`, toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF (`currency: "XOF"`), à afficher « 35 000 FCFA ». Instants : ISO 8601 UTC.

## Principes

- **Prestataire de paiement (PSP)** : KKiaPay (`PAYMENTS_PROVIDER=kkiapay`), derrière l'interface `PaymentProvider`. `fake` sert au développement et aux tests ; la production refuse de démarrer avec lui. **Pas encore essayé avec de vraies clés** : voir « KKiaPay » plus bas.
- **Moyen de paiement** : Mobile Money. Avec KKiaPay, le SDK gère lui-même les opérateurs et le code secret. `GET /payments/operators` (`Public`) sert au formulaire de l'app et aux coordonnées de versement → `[{ "code": "MTN", "label": "MTN Mobile Money" }, { "code": "MOOV", "label": "Moov Money" }]`, dans l'ordre de `payments.mobileMoneyOperators` ; un code sans libellé connu est renvoyé comme libellé. Numéros en E.164, pays autorisés `auth.allowedPhoneCountries` (D-010).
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

- La session est plafonnée à l'échéance de paiement de la réservation (`expiresAt` = `deadlines.payment`).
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

### Fenêtre de paiement KKiaPay

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/payments/checkout/:paymentId` | `{ paymentId, chargeId, status, amount, currency, expiresAt, provider, operator, sdk: { publicKey, sandbox } \| null }` |
| POST | `/me/payments/checkout/:paymentId/confirm` | `{ transactionId }` → `{ status, outcome }` |

- `paymentId` : identifiant renvoyé par `POST /bookings/:id/payment`.
- `sdk` renseigné : l'app ouvre la fenêtre KKiaPay avec `amount`, `publicKey`, `sandbox`, et `chargeId` dans `partnerId` et `data`. `sdk: null` (`fake`) : le locataire valide sur son téléphone, rien à ouvrir.
- `confirm` ne croit pas l'app : l'API relit la transaction chez KKiaPay (référence, montant) avant de confirmer. `422 PAYMENT_REFERENCE_MISMATCH` si elle ne correspond pas à cet encaissement, `503 PROVIDER_UNAVAILABLE` si KKiaPay ne répond pas (le webhook ou le balayage prend le relais).
- Fenêtre fermée sans payer : l'encaissement reste `PENDING` jusqu'à l'échéance et la fenêtre peut être rouverte.

### Webhook prestataire (`Public`)

`POST /payments/webhooks/:provider` (`kkiapay` ou `fake`), corps JSON brut. KKiaPay : secret partagé dans `x-kkiapay-secret`, égal à `PAYMENTS_WEBHOOK_SECRET`. `fake` : `x-fake-signature`, HMAC-SHA256 hexadécimal avec le même secret.

| Réponse | Cas |
|---|---|
| `200 { received: true, status: "PROCESSED" }` | Opération relue chez le prestataire et appliquée (ou inchangée) |
| `200 { …, status: "DUPLICATE" }` | Événement déjà traité : aucun effet |
| `200 { …, status: "UNKNOWN_REFERENCE" }` | Référence inconnue : ignorée |
| `401 WEBHOOK_SIGNATURE_INVALID` | Signature absente ou fausse : rien n'est enregistré, tentative journalisée (`PAYMENT_WEBHOOK_REJECTED`) |
| `404` | Prestataire inconnu |

Le corps du webhook ne sert qu'à désigner l'opération (`id`, `operation`, `reference`) : son statut éventuel est ignoré.

## MFC-06B · Wallet

Un wallet par compte, créé au premier usage. Le solde n'est jamais stocké : c'est la somme des écritures `USER_WALLET` du journal comptable, sous un verrou par utilisateur. Il ne peut pas devenir négatif.

| Méthode | Route | Effet |
|---|---|---|
| `GET` | `/me/wallet` | Statut, solde, préférences, plafonds |
| `PATCH` | `/me/wallet` | `refundToWallet`, `payoutToWallet` : destination des remboursements et des versements |
| `GET` | `/me/wallet/operations` | Historique : `type`, `from`, `to`, `page`, `pageSize` ; chaque ligne porte `balanceAfter` |
| `POST` | `/me/wallet/top-ups` | `{ amount, operator, phone? }` ; `sdk` non nul : l'application ouvre le SDK, avec `id` comme `chargeId` |
| `GET` | `/me/wallet/top-ups/:id` | État du rechargement |
| `POST` | `/me/wallet/top-ups/:id/confirm` | `{ transactionId }` : retour du SDK, vérifié auprès du prestataire |
| `POST` | `/me/wallet/withdrawals` | `{ amount, operator }` : montant réservé, puis versé |
| `GET` | `/me/wallet/withdrawals` | Retraits |

| Administration | Route | Qui |
|---|---|---|
| Indicateurs, détail d'un wallet | `GET /admin/wallets/summary`, `GET /admin/wallets/:userId` | Admin, support |
| Suspendre, vérifier, réactiver, fermer | `POST /admin/wallets/:userId/status` `{ status, reason }` | Admin |
| Demander un ajustement | `POST /admin/wallets/:userId/adjustments` `{ amount, reason }` (montant signé) | Admin |
| Lister, valider, refuser | `GET /admin/wallets/adjustments`, `POST …/adjustments/:id/approve`, `…/reject` | Admin ; la validation par **un autre** admin (`SECOND_PERSON_REQUIRED`) |

- **Avoir (MFC-06D)** : somme offerte par Wayicar, `POST /admin/wallets/:userId/credits` `{ amount, reason, validityDays? }`, puis validation par un autre admin comme un ajustement. Elle compte dans `balance`, mais pas dans `withdrawable` : un avoir se dépense, il ne se retire pas. `GET /me/wallet` donne la liste `credits` (`remaining`, `reason`, `expiresAt`).
  - Un paiement prend d'abord l'avoir qui expire le premier, puis l'argent de l'utilisateur.
  - Une annulation rend d'abord les avoirs dépensés pour cette réservation. Un avoir rendu après sa date de fin repart pour sa durée d'origine.
  - Le reste non dépensé expire au balayage, avec une notification.
- **Payer sur la facture de l'entreprise** (D-105) : `operator: "COMPANY"` quand la réservation a un `companyId`. Voir `docs/api/MFC-12.md`.
- **Payer une réservation** : `POST /bookings/:id/payment` avec `operator: "WALLET"`. Débit immédiat ; la confirmation suit le même chemin que Mobile Money. Aucun frais d'encaissement pour le propriétaire.
- **Remboursement et caution** : sur le wallet si le paiement en venait, ou si `refundToWallet` est choisi. Immédiat.
- **Versement** : sur le wallet si `payoutToWallet` est choisi, sans coordonnées Mobile Money. L'identité vérifiée reste exigée.
- **Retrait** : identité vérifiée, plafond glissant sur 24 h, et seulement vers le compte de versement confirmé par SMS, sinon le numéro vérifié du compte. En cas d'échec, le montant revient.
- **Rechargement** : crédité après vérification du prestataire. Frais du prestataire à la charge de Wayicar (D-098).
- **Wallet suspendu, en vérification ou fermé** : aucun débit ni rechargement. L'argent dû (remboursement d'un paiement wallet) arrive quand même. Fermeture refusée si le solde n'est pas nul.
- **Justificatifs** : `TOP_UP_RECEIPT` (série `RW`), `WITHDRAWAL_RECEIPT` (série `JR`).

Erreurs : `WALLET_BALANCE_INSUFFICIENT` (`details.missing`), `WALLET_UNAVAILABLE`, `WALLET_AMOUNT_OUT_OF_RANGE`, `WALLET_BALANCE_CAP_EXCEEDED`, `WALLET_WITHDRAWAL_CAP_EXCEEDED`, `WALLET_PHONE_UNVERIFIED`, `KYC_REQUIRED`.

Réglages administrables : `wallet.minTopUpAmount`, `wallet.maxTopUpAmount`, `wallet.maxBalance`, `wallet.minWithdrawalAmount`, `wallet.maxWithdrawalPerDay`.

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

**Remboursement exceptionnel : deux personnes.** Le support ou un administrateur le demande, une **autre** personne le valide ou le refuse (`refund-requests`, voir Back-office). Au plus `payments.refundApprovalThreshold` FCFA, il part sans seconde validation (0 par défaut : toujours validé).

Demande : `POST /admin/payments/bookings/:bookingId/refunds` → `{ request, refund }`, `refund` à `null` tant qu'elle attend sa validation.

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

`kind` : `REFUND` ou `DEPOSIT_SETTLEMENT`. Crédit sur wallet : voir MFC-06B.

`reason` (motif de la demande, posé par la réservation) :

| `kind` | `reason` | Cas |
|---|---|---|
| `REFUND` | `CANCELLATION_RENTER`, `CANCELLATION_OWNER`, `CANCELLATION_ADMIN` | Annulation (MFC-05D), selon la partie qui annule |
| `REFUND` | `CHANGE` | Modification à la baisse appliquée (MFC-05C) |
| `REFUND` | `CHANGE_NOT_APPLIED` | Supplément payé pour une modification devenue sans objet : retirée, expirée, période prise, réservation close |
| `REFUND` | `LATE_PAYMENT` | Paiement confirmé après l'échéance ou l'annulation |
| `REFUND` | `EXCEPTIONAL_DURING_RENTAL`, `EXCEPTIONAL_DISPUTE_DECISION`, `EXCEPTIONAL_SERVICE_ISSUE`, `EXCEPTIONAL_GOODWILL`, `EXCEPTIONAL_OTHER` | Remboursement exceptionnel (support, administration) |
| `DEPOSIT_SETTLEMENT` | `DEPOSIT_RELEASE` | Caution restituée après le délai de contestation |
| `DEPOSIT_SETTLEMENT` | `DISPUTE_DECISION` | Caution restituée ou retenue après décision de litige |

L'app affiche un libellé par motif ; un motif inconnu doit avoir un libellé générique (« Remboursement »).

## MFC-06E · Versements aux propriétaires

### Coordonnées de versement (rôle `OWNER`)

| Méthode | Route | Corps / réponse |
|---|---|---|
| GET | `/me/payout-account` | `{ method: "MOBILE_MONEY" \| "BANK_TRANSFER", operator, phoneMasked, holderName, updatedAt }` ; `404 PAYOUT_ACCOUNT_NOT_FOUND` |
| POST | `/me/payout-account/code` | `{ operator, phone }` → `200 { expiresInSeconds, phoneMasked }` : code SMS envoyé au **numéro vérifié du compte** (pas au numéro saisi) |
| PUT | `/me/payout-account` | `{ operator, phone, holderName, code }` → même vue que `GET` |

**Ré-authentification** : une session volée ne suffit pas à détourner les versements. Le code est lié aux coordonnées demandées (empreinte de `operator|phone` normalisé) : un code obtenu pour un numéro ne valide pas un autre numéro ; il faut redemander un code si l'utilisateur corrige le numéro ou l'opérateur. `holderName` peut changer entre la demande et l'enregistrement. Le code vaut `otp.ttlMinutes` (10 min), 5 essais, un envoi par minute et 5 par heure au plus (paramètres `otp.*`, comme les autres codes SMS) ; il est consommé par un enregistrement réussi.

Erreurs :

| Route | Code | Cas |
|---|---|---|
| les deux | `400` (validation) | `operator` ou `phone` manquant, `holderName` de moins de 2 caractères (`PUT`) |
| les deux | `403` | Compte sans rôle `OWNER` |
| les deux | `422 PAYMENT_OPERATOR_UNSUPPORTED` | Opérateur non proposé (`details.operators`) ; aucun code n'est envoyé |
| les deux | `422 PAYER_PHONE_INVALID` | Numéro invalide ou hors des pays autorisés ; aucun code n'est envoyé |
| les deux | `409 PAYOUT_ACCOUNT_PHONE_UNVERIFIED` | Le compte n'a pas de numéro vérifié pour recevoir le code |
| `POST …/code` | `429 OTP_RATE_LIMITED` | Code demandé il y a moins d'une minute, ou plus de 5 dans l'heure ; `details.retryAfterSeconds` : secondes à attendre |
| `PUT` | `422 PAYOUT_ACCOUNT_CODE_REQUIRED` | `code` absent |
| `PUT` | `400 OTP_INVALID` | Code faux, déjà utilisé, ou obtenu pour d'autres coordonnées |
| `PUT` | `400 OTP_EXPIRED` | Code expiré : en redemander un |
| `PUT` | `400 OTP_TOO_MANY_ATTEMPTS` | 5 essais faux : en redemander un |

Chaque modification réussie est journalisée (`PAYOUT_ACCOUNT_CHANGED`) et notifiée (« Coordonnées de versement modifiées »). Chaque échec de code est journalisé (`PAYOUT_ACCOUNT_CHANGE_FAILED`, résultat `FAILURE`, motif et numéro masqué, jamais le code).

### Calcul et calendrier

Le dû d'une réservation (revenu net de commission, retenue de caution, moins un remboursement ultérieur) est lu dans le journal. Il devient versable quand :

- la réservation est `COMPLETED` depuis `payments.payoutDelayHours` (0 h : dès la fin, le délai est celui du prestataire), ou close avec une part conservée (`CANCELLED`, `EXPIRED`) ;
- aucun litige (`DISPUTED`), aucun remboursement en cours ou en échec, aucune retenue de l'administration.

Le balayage (toutes les `payments.sweepIntervalMinutes`, 5 min) crée **un versement par propriétaire**, net de ses dettes (un montant négatif sur une réservation est déduit), si le total atteint `payments.minPayoutAmount` et que le précédent date d'au moins `payments.payoutIntervalHours`. Conditions du propriétaire : coordonnées renseignées et KYC valide (WF-24) ; sinon le versement est `HELD` (« Versement en attente », une fois) et part au premier balayage après régularisation.

| Statut | Signification |
|---|---|
| `HELD` | Retenu : `blockers` parmi `PAYOUT_ACCOUNT_MISSING`, `KYC_NOT_VERIFIED`, `RISK_REFUSED` (score au-dessus du seuil de blocage : l'argent attend que la conformité lève le doute, D-099) |
| `READY` | Prêt, montant réservé au journal |
| `IN_PROGRESS` | Chez le prestataire |
| `PAID` | Versé : justificatif `JV-…`, « Versement effectué » |
| `FAILED` | Échoué : le dû revient au propriétaire, « Versement échoué ». Nouvel essai automatique après 30 min, 2 h puis 12 h (`payments.payoutRetryDelaysMinutes`), ou dès que les coordonnées changent ; le support peut relancer. Le propriétaire est prévenu au premier échec et à l'abandon. |

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/payouts?page=&pageSize=` | `{ items, total, page, pageSize }`, plus récent d'abord |
| GET | `/me/payouts/overview` | voir ci-dessous |
| GET | `/me/payouts/:id` | Un versement (vue ci-dessous) ; `404 PAYOUT_NOT_FOUND` s'il appartient à un autre propriétaire |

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
  "items": [{ "bookingId": "uuid", "bookingReference": "WC-7K3M9QXA", "amount": 52500 }], "blockers": [],
  "operator": "MTN", "phoneMasked": "+229 01 ** ** 00 02", "providerReference": "FAKE-PO-uuid",
  "failureReason": null, "createdAt": "…", "submittedAt": "…", "completedAt": null
}
```

`items` : détail par réservation ; un montant négatif est une dette déduite (remboursement survenu après un versement). `bookingReference` est absent des versements créés avant son ajout.

Versement sur wallet : voir MFC-06B. Virement bancaire et paiement international : non implémentés.

## MFC-06F · Historique des transactions

| Méthode | Route | Qui |
|---|---|---|
| GET | `/me/payments/transactions?type=&status=&from=&to=&bookingId=&page=&pageSize=` | utilisateur : ses encaissements et remboursements (locataire), ses versements (propriétaire) |
| GET | `/me/payments/transactions/export` (mêmes filtres) | CSV `;`, UTF-8, `payments.exportMaxRows` lignes au plus |
| GET | `/me/payments/transactions/:id` | Un élément de l'historique et son détail ; `404 PAYMENT_NOT_FOUND` s'il n'appartient pas à l'utilisateur |
| GET | `/payments/bookings/:bookingId` | locataire, propriétaire, staff : bilan de la réservation |

Filtres :

- `type` : `CHARGE`, `REFUND`, `DEPOSIT_SETTLEMENT`, `PAYOUT`.
- `status` : égalité stricte (majuscules) avec le statut **détaillé** du type, pas avec `state`. `CHARGE` : `INITIATED`, `PENDING`, `SUCCEEDED`, `FAILED`, `TIMEOUT`, `CANCELLED`, `PARTIALLY_REFUNDED`, `REFUNDED`. `REFUND` et `DEPOSIT_SETTLEMENT` : `REQUESTED`, `IN_PROGRESS`, `REFUNDED`, `FAILED`. `PAYOUT` : `HELD`, `READY`, `IN_PROGRESS`, `PAID`, `FAILED`. Un statut inconnu ne renvoie rien (pas d'erreur).
- `from` (inclus) et `to` (**exclu**) : bornes ISO 8601 sur `occurredAt`. Pour « tout le 3 novembre » : `from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z` (convertir depuis le fuseau de l'utilisateur).
- `bookingId` : opérations d'une réservation (exclut les versements, qui n'ont pas de réservation).

Tri : `occurredAt` le plus récent d'abord. Élément :

```json
{
  "id": "uuid", "type": "CHARGE", "status": "SUCCEEDED", "state": "SUCCEEDED", "amount": 120000, "currency": "XOF",
  "bookingId": "uuid", "bookingReference": "WC-7K3M9QXA", "operator": "MTN", "phoneMasked": "+229 01 ** ** 00 01",
  "providerReference": "FAKE-CH-uuid", "failureReason": null, "occurredAt": "…"
}
```

- `occurredAt` : création de l'opération (ouverture de la session de paiement, demande de remboursement, création du versement), pas sa clôture ; elle ne change pas quand le statut évolue. L'heure de clôture est dans le détail (`succeededAt`, `completedAt`).
- Champs `null` selon le type : `PAYOUT` n'a ni `bookingId` ni `bookingReference` (un versement regroupe plusieurs réservations : voir `details.items`) ; `REFUND` et `DEPOSIT_SETTLEMENT` ont `operator`, `phoneMasked` et `providerReference` à `null` (le remboursement repart sur le moyen de paiement d'origine, éventuellement réparti sur plusieurs encaissements : voir `details.parts`) ; `providerReference` est `null` tant que l'opération n'a pas été transmise au prestataire ; `failureReason` n'est renseigné qu'en échec.

Détail (`GET /me/payments/transactions/:id`) : l'élément ci-dessus plus `details`, la vue complète de l'opération : encaissement (`lines`, `method`, `refundedAmount`, `expiresAt`, `succeededAt`, `closedAt`…), remboursement (vue de MFC-06D : `reason`, `lines`, `parts`…) ou versement (vue de MFC-06E : `items`, `blockers`…).

Bilan d'une réservation (`GET /payments/bookings/:bookingId`). Remplace `price.ownerPayoutAmount` de MFC-05, théorique, qui ne reflète pas un remboursement partiel :

```json
{
  "bookingId": "uuid", "reference": "WC-7K3M9QXA", "currency": "XOF",
  "collected": { "rental": 70000, "serviceFee": 0, "deposit": 50000, "total": 120000 },
  "refunded": { "rental": 35000, "serviceFee": 0, "deposit": 50000, "total": 85000 },
  "deposit": { "collected": 50000, "released": 50000, "retained": 0, "held": 0 },
  "platform": { "commission": 8750, "serviceFee": 0, "providerFee": 0 },
  "owner": { "earned": 26250, "providerFee": 1330, "depositRetained": 0, "paidOut": 0, "balance": 24920 },
  "charges": [], "refunds": []
}
```

- `platform` et `owner` : propriétaire et staff seulement.
- `owner.providerFee` : frais d'encaissement du prestataire, à la charge du propriétaire, sans dépasser ce qu'il garde. Le surplus (location entièrement remboursée) reste à Wayicar (`platform.providerFee`). Les frais de versement sont à la charge de celui qui reçoit.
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

`type` : `PAYMENT_RECEIPT`, `REFUND_RECEIPT`, `PAYOUT_STATEMENT`. `details` selon le type :

| Champ | `PAYMENT_RECEIPT` | `REFUND_RECEIPT` | `PAYOUT_STATEMENT` |
|---|---|---|---|
| `bookingId` (racine) | réservation | réservation | `null` (plusieurs réservations) |
| `details.bookingReference` | référence | référence | `null` |
| `details.lines` | lignes encaissées (`RENTAL`, `OPTIONS`, `SERVICE_FEE`, `DEPOSIT`) | lignes remboursées | `[]` |
| `details.method` | `MOBILE_MONEY` | `MOBILE_MONEY` | `MOBILE_MONEY` |
| `details.operator`, `details.phoneMasked` | du payeur | `null` (moyen d'origine) | du compte de versement |
| `details.providerReference` | encaissement | première part du remboursement | versement |
| `details.items` | absent | absent | `[{ bookingId, bookingReference, amount }]` : détail du versement, montant négatif = dette déduite |

Un reçu est figé à son émission : `bookingReference` manque dans les `items` des justificatifs émis avant son ajout.

### Factures et avoirs

| Type | Série | Destinataire | Émis |
|---|---|---|---|
| `CLIENT_INVOICE` | FA | locataire | à chaque paiement confirmé : location, options, frais de service. Jamais la caution |
| `COMMISSION_INVOICE` | FC | propriétaire | au même moment : commission de Wayicar |
| `CLIENT_CREDIT_NOTE` | AV | locataire | à chaque remboursement de location. `details.references` : factures d'origine |
| `COMMISSION_CREDIT_NOTE` | AC | propriétaire | au même moment : commission rendue |

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/me/invoices?page=&pageSize=` | utilisateur | ses factures et avoirs |
| GET | `/me/receipts/:id/pdf` | destinataire, support, admin | PDF d'un reçu, d'une facture ou d'un avoir |
| GET | `/admin/receipts?search=&userId=&type=` | support, admin | recherche par début de numéro ou de référence, avec `status` : `AVAILABLE`, `SENT`, `CANCELLED` |
| GET | `/admin/receipts/summary` | support, admin | documents émis, téléchargements, envois, échecs |
| POST | `/admin/receipts/:id/send` | support, admin | renvoi par e-mail ; `502 RECEIPT_NOT_SENT` si l'e-mail ne part pas |
| POST | `/admin/receipts/:id/cancel` `{ reason, reissue? }` | admin | avoir du montant restant, puis facture refaite au nom actuel si `reissue` ; `409 RECEIPT_NOT_CANCELLABLE` |

Le PDF est recalculé à la demande depuis le document figé : mêmes données, mêmes octets. L'envoi automatique s'active avec `payments.autoSendReceipts`.

Limites : le PDF n'est pas au format PDF/A (D-042). Les factures ne portent pas de mentions fiscales de l'émetteur (IFU, RCCM), à ajouter avant tout usage comptable. Aucun fournisseur d'e-mail réel n'est branché : les messages s'écrivent dans les journaux en développement.

## MFC-06H · Fraude et AML

Voir « Fraude et conformité » plus bas. Pas encore fait : seuils par pays et fournisseur de listes de sanctions (D-099).

## Back-office (`/admin/payments`)

Rôles `ADMIN` et `SUPPORT` sauf mention. Chaque action est journalisée (`security_events`, type `PAYMENT_ADMIN_ACTION`).

| Méthode | Route | Rôle | Effet |
|---|---|---|---|
| GET | `/admin/payments/transactions?userId=&type=&status=&from=&to=&bookingId=&page=` | staff | Toutes les transactions |
| GET | `/admin/payments/bookings/:bookingId` | staff | Bilan complet d'une réservation |
| POST | `/admin/payments/bookings/:bookingId/refunds` | staff | Demande de remboursement exceptionnel |
| GET | `/admin/payments/refund-requests` | staff | Demandes à valider |
| POST | `/admin/payments/refund-requests/:id/approve` | staff | Validation par une autre personne que le demandeur |
| POST | `/admin/payments/refund-requests/:id/reject` | staff | Refus |
| GET | `/admin/payments/manual-transfers`, `/:id` | staff | Virements à faire à la main |
| POST | `/admin/payments/manual-transfers/:id/declare` | staff | `{ reference }` : virement fait |
| POST | `/admin/payments/manual-transfers/:id/confirm`, `/reopen` | staff | Vérification par une autre personne que le déclarant |
| POST | `/admin/payments/manual-transfers/:id/fail` | staff | `{ reason }` |
| POST | `/admin/payments/refunds/:refundId/retry` | admin | Relance d'un remboursement `FAILED` (`409 REFUND_NOT_RETRYABLE` sinon) |
| POST | `/admin/payments/charges/:transactionId/cancel` | admin | Annule une session en attente ; le locataire peut repayer (`409 PAYMENT_NOT_CANCELLABLE`) |
| POST | `/admin/payments/charges/:transactionId/verify` | staff | Revérifie auprès du prestataire → `{ status, outcome }` |
| GET | `/admin/payments/payouts?ownerId=&status=&page=` | staff | Versements |
| POST | `/admin/payments/payouts/run` | staff | `{ ownerId }` : versement manuel, relance aussi après un échec → `{ payout }` |
| POST | `/admin/payments/bookings/:bookingId/payout-hold` | admin | `{ reason }` : retenue sur les revenus de la réservation (« Retenue appliquée ») ; `409 PAYOUT_HOLD_EXISTS` |
| DELETE | `/admin/payments/bookings/:bookingId/payout-hold` | admin | Lève la retenue (`204`) |
| POST | `/admin/payments/maintenance/sweep` | admin | Balayage immédiat |

### KKiaPay

- **Remboursement** : KKiaPay ne sait rembourser qu'une transaction entière. Un remboursement partiel (caution rendue, annulation partielle) passe par la file des virements manuels.
- **Versement à un tiers** : aucune API publique trouvée. Les versements aux propriétaires passent par la même file : un membre du staff paie et déclare la référence, un autre confirme.
- **À vérifier au bac à sable avant la production** : que la lecture d'une transaction renvoie bien `partnerId`. Sans lui, la confirmation est refusée (`422`), par prudence.
- **Réglages du tableau de bord KKiaPay** : webhook `https://<api>/payments/webhooks/kkiapay` avec le secret `PAYMENTS_WEBHOOK_SECRET` ; frais « à la charge du marchand », sinon le montant payé diffère du montant attendu.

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
| Code de modification des coordonnées | propriétaire | SMS seul : « Votre code de modification de vos coordonnées de versement Wayicar : … » |
| Coordonnées modifiées | propriétaire | « Coordonnées de versement modifiées » |

## Carte et virement bancaire

- **Carte** : `operator: "CARD"`, sans numéro, pour une réservation ou un rechargement. La carte se saisit dans la fenêtre de KKiaPay : aucune donnée de carte ne passe par Wayicar. Fermé par défaut (`features.cardPayments`) : à ouvrir une fois la carte activée par KKiaPay.
- **Virement** : coordonnées de versement avec `operator: "BANK"` et l'IBAN dans `phone`. La clé de l'IBAN est vérifiée (`422 BANK_ACCOUNT_INVALID`). L'envoi se fait à la main, par `/admin/payments/manual-transfers`, qui donne l'IBAN et le titulaire. Réglage `features.bankPayouts`.
- `GET /payments/operators` ne liste que Mobile Money ; `GET /config` dit si la carte et le virement sont ouverts. Reçus et transactions portent `method` : `MOBILE_MONEY`, `CARD`, `BANK_TRANSFER`, `WALLET` ou `COMPANY`.

## Fraude et conformité (MFC-06H, D-099)

Chaque paiement de réservation, rechargement et retrait est noté avant de partir : montant inhabituel, total sur 24 h, paiements refusés, comptes partageant une adresse ou un appareil, retrait juste après un rechargement, compte neuf, liste de sanctions. Une alerte ouverte au plus par utilisateur. Opération retenue : `409 COMPLIANCE_HOLD` ; la réservation garde son délai de paiement.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/me/compliance` | utilisateur : `{ status }`, sans les signaux |
| GET | `/admin/compliance/alerts?status=&userId=`, `/alerts/:id`, `/summary` | admin, support |
| POST | `/admin/compliance/alerts/:id/assign` | admin, support |
| POST | `/admin/compliance/alerts/:id/status` `{ status, note, decision? }` | admin, support ; `ACCOUNT_SUSPENDED` et `CLOSED` : admin |
| GET | `/admin/compliance/report?from=&to=` | admin, CSV |

Statuts : `UNDER_WATCH`, `IN_REVIEW`, `ACTION_REQUIRED`, `ACCOUNT_SUSPENDED`, `CLOSED` (avec `decision` : `CLEARED`, `CONFIRMED_FRAUD`, `REPORTED`). `ACTION_REQUIRED` et `ACCOUNT_SUSPENDED` retiennent toutes les opérations. `CLEARED` réactive le compte et suspend les alertes pendant `risk.clearanceHours`, sauf sanction. Journal `compliance_alert_events` en ajout seul. Seuils `risk.*` : [MFC-16](MFC-16.md).

`risk.unusualAmountByCountry` et `risk.dailyAmountByCountry` remplacent les seuils pour un pays, reconnu à l'indicatif du téléphone vérifié. Exemple : `{ "SN": 800000 }`.

Limite : aucune liste de sanctions branchée.

## Exploitation

- File BullMQ `payments` (Redis) : vérification de chaque encaissement à son échéance, exécution des remboursements, balayage périodique (sessions en attente, encaissements tardifs, rappels de la réservation non transmis, remboursements et versements en cours, versements dus). Une panne Redis ne perd rien : le balayage rattrape.
- Chaque issue est transmise à la réservation (`BookingPaymentEvents`) après validation en base ; un rappel perdu est rejoué par le balayage (idempotent).

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `payments.mobileMoneyOperators` | `["MTN", "MOOV"]` |
| `payments.payoutDelayHours` | 0, modifiable par l'administration (MFC-16) |
| `payments.minPayoutAmount` | 1, modifiable |
| `payments.payoutIntervalHours` | 0, modifiable |
| `payments.refundApprovalThreshold` | 0, modifiable |
| `payments.payoutRetryDelaysMinutes` | `[30, 120, 720]` |
| `payments.sweepIntervalMinutes` | 5 |
| `payments.lateCaptureWatchHours` | 24 |
| `payments.historyMaxPageSize` | 50 |
| `payments.exportMaxRows` | 5 000 |
| `payments.commissionPercent`, `payments.renterServiceFeePercent` | voir MFC-05 (figés sur la réservation, RG-PAY-03) |

## Variables d'environnement

| Variable | Rôle |
|---|---|
| `PAYMENTS_PROVIDER` | `kkiapay`, ou `fake` (interdit en production) |
| `KKIAPAY_PUBLIC_KEY`, `KKIAPAY_PRIVATE_KEY`, `KKIAPAY_SECRET_KEY` | Clés du tableau de bord, obligatoires avec `kkiapay`. Seule la clé publique sort de l'API |
| `KKIAPAY_SANDBOX` | `true` par défaut (aucun argent réel) ; à fixer en production |
| `PAYMENTS_WEBHOOK_SECRET` | Secret des webhooks, 32 caractères minimum ; obligatoire en production |

## Parrainage et coupons (WF-37)

| Route | Rôle |
|---|---|
| `GET /me/referral` | Code personnel, avantages, filleuls, `canClaim`, `attribution`. |
| `POST /me/referral/claim` | `{ code }`. 5 essais par minute. |
| `POST /me/coupons/redeem` | `{ code }`, renvoie l'avoir accordé. 5 essais par minute. |
| `GET /admin/referrals?status` · `POST /admin/referrals/:id/decision` | Parrainages à vérifier ; `{ approve, reason }`, administrateur seul. |
| `GET`, `POST /admin/coupons` · `POST /admin/coupons/:id/approve`, `/disable` | Un coupon s'active quand un second administrateur le valide. |

Les récompenses sont des avoirs du wallet, versés par le balayage des paiements après la première location terminée. Valeurs : D-101.
