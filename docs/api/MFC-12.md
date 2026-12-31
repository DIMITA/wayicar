# MFC-12 · Tableau de bord propriétaire

Format d'erreur commun : `{ statusCode, code, message, details? }`. Toutes les routes exigent une connexion.

## Messagerie (WF-16, MFC-12K)

Une conversation par réservation, réservée au locataire et au propriétaire ; les autres reçoivent `404`.

| Route | Rôle |
|---|---|
| `GET /me/conversations?filter&q&status&from&to&page&pageSize` | Liste, épinglées d'abord. `filter` : `ALL`, `UNREAD`, `ARCHIVED`. Renvoie aussi `unreadTotal` et `archivedTotal` (en conversations). |
| `GET /bookings/:id/messages?before&limit` | Fil, du plus ancien au plus récent. `before` : `sequence` du plus ancien message affiché. `events` (étapes de la réservation) accompagne la première page seulement. |
| `POST /bookings/:id/messages` | Corps `{ body }` et/ou fichier `file` (multipart). Accepte `Idempotency-Key`. |
| `POST /bookings/:id/messages/read` | Marque les messages reçus comme lus. |
| `GET /bookings/:id/messages/:messageId/file` | Pièce jointe, chiffrée au repos. |
| `POST /bookings/:id/messages/:messageId/report` | Corps `{ reason }`. |
| `PATCH /bookings/:id/conversation` | Corps `{ pinned?, archived? }`, pour soi seul. |
| `POST` et `DELETE /bookings/:id/conversation/block` | Bloquer, débloquer. |
| `GET /bookings/:id/conversation/export` | CSV. |
| `GET` et `PUT /me/messaging-preferences` | `{ quickReplies: string[], autoReply: string \| null, autoTranslate: boolean }`. |
| `POST /bookings/:id/messages/:messageId/translation` | Traduction dans la langue de l'utilisateur, gardée. |
| `POST /bookings/:id/conversation/summary` | Résumé de la conversation. |
| `GET /me/live` | Connexion permanente (Server-Sent Events) : `MESSAGE`, `READ`, `PRESENCE`, `PING`. L'événement dit quoi relire, il ne porte aucun texte. |

`conversation` porte `canWrite`, `contactsAllowed` (pièces jointes et coordonnées), `canBlock`, `blockedByMe`, `closesAt` et `phone` (entre le paiement et le retour, sinon `null`).

- **Message vocal** : fichier audio, 120 s au plus (`messaging.voiceMaxSeconds`), `durationMs` dans le message.
- **Présence** : « En ligne », visible des seules personnes avec qui on a une conversation ; chacun peut la cacher (`showPresence`).
- **Limite** : `/me/live` et la présence vivent dans la mémoire de l'API. Avec plusieurs instances, il faudra les relier par Redis ; l'application relit de toute façon la conversation à intervalle régulier.

Codes d'erreur : `MESSAGE_EMPTY`, `MESSAGE_ATTACHMENT_UNSUPPORTED`, `MESSAGE_ATTACHMENT_TOO_LARGE` (400), `CONVERSATION_BLOCKED` (403), `MESSAGE_ATTACHMENT_LOCKED`, `CONVERSATION_CLOSED`, `CONVERSATION_BLOCK_FORBIDDEN`, `MESSAGE_OWN`, `MESSAGE_ALREADY_REPORTED` (409), `MESSAGE_TOO_MANY` (429).

### Équipe (administrateur et support)

| Route | Rôle |
|---|---|
| `GET /admin/message-reports?status` | Signalements, `PENDING` par défaut. |
| `POST /admin/message-reports/:id/decision` | `{ uphold, reason }`. Un message retiré reste en base et l'auteur est prévenu. |
| `GET /admin/bookings/:id/conversation` | Textes d'origine. `403` sans signalement en attente ni litige. Lecture tracée. |

## Tableau de bord, statistiques et conseils (12A, 12F à 12J)

| Route | Effet |
|---|---|
| `GET /me/owner/dashboard`, `GET` · `PUT /me/owner/dashboard/preferences` | Tableau de bord, blocs affichés |
| `GET /me/owner/calendar?from&to` | Calendrier de tous les véhicules |
| `GET /me/owner/statistics?from&to&vehicleId&category` | Occupation, revenus, comparaison avec la période précédente et le marché |
| `GET /me/owner/advice`, `/advice/history`, `POST /me/owner/advice/:key/decision` | Conseils, chacun avec sa raison ; appliquer ou ignorer |
| `GET /me/owner/forecast`, `POST /me/owner/simulations` | Prévision, simulation de prix |
| `GET /me/owner/reviews/summary`, `GET /me/owner/search?q` | Synthèse des avis, recherche |
| `GET` · `POST /me/owner/reports`, `GET /me/owner/reports/:id/file` | Rapports `CSV`, `XLSX`, `PDF`, `JSON`, gardés 30 jours |
| `GET` · `POST` · `DELETE /me/owner/report-schedules` | Envoi hebdomadaire ou mensuel |

## Véhicules : planning, entretien, codes promo (12B à 12E)

| Route (sous `/me/vehicles/:id`) | Effet |
|---|---|
| `POST duplicate` `{ plateNumber }` | Copie l'annonce en brouillon |
| `POST calendar/import`, `GET calendar/export` | Fichier iCal |
| `GET` · `POST` · `DELETE calendar/feed` | Adresse iCal privée, servie par `GET /calendars/:token.ics` |
| `GET` · `POST service-plans`, `POST service-plans/:id/done`, `DELETE service-plans/:id` | Entretien programmé |
| `PUT maintenances/:id/costs`, `POST` · `GET maintenances/:id/invoice` | Coûts et facture |

Codes promo : `GET` · `POST /me/promo-codes`, `POST /me/promo-codes/:id/disable`. Le locataire passe `promoCode` au devis et à la demande (`422 PROMO_CODE_INVALID`).

## Gestionnaires de flotte (WF-36)

`/me/fleet/members` (inviter, droits, retirer), `/me/fleet/actions` (journal), `/me/fleet/vehicles/import`, `/me/fleet/pricing`, `/me/fleet/blocks` (en lot). Le gestionnaire répond par `/me/fleet-memberships/:id/accept` ou `decline`, puis envoie `X-Acting-For: <id du propriétaire>` sur les routes ouvertes par ses droits. Il ne touche jamais à l'argent.

## Traceur (WF-38)

`GET` · `POST` · `PUT` · `DELETE /me/vehicles/:id/tracker`, `GET …/tracker/position`, `GET /bookings/:id/tracker`. Le locataire doit accepter (`trackerConsent`, sinon `422 TRACKER_CONSENT_REQUIRED`). La position répond `503` : aucun fournisseur choisi (D-104).

## Comptes entreprise (WF-40)

`/me/companies` : création (validée par l'équipe), membres, règles (durée, prix, catégories, budget), usage du mois et relevé. `companyId` s'ajoute à la demande de réservation. Le conducteur paie lui-même, ou fait payer l'entreprise à échéance.

### Facture à échéance (D-105)

Le conducteur envoie `POST /bookings/:id/payment { "operator": "COMPANY" }` : il ne débourse rien, le montant s'ajoute à l'encours de l'entreprise. Refus `422` : `COMPANY_BILLING_OFF`, `COMPANY_INVOICE_OVERDUE`, `COMPANY_CREDIT_LIMIT`. Une annulation ou une caution rendue réduit l'encours.

Au début de chaque mois, une facture `FE-AAAA-NNNNNN` regroupe les écritures du mois écoulé. Les gestionnaires sont prévenus à l'émission et au retard. États : `ISSUED`, `OVERDUE`, `PAID`.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/me/companies/:id/billing` | Encours, plafond, délai, factures |
| GET | `/me/companies/:id/invoices/:invoiceId/document` | PDF |
| POST | `/me/companies/:id/invoices/:invoiceId/pay` | Payer avec le wallet du gestionnaire |
| GET | `/admin/companies/invoices?companyId=&state=` | Factures de toutes les entreprises |
| POST | `/admin/companies/invoices/:id/paid` | `{ reference }` : virement ou chèque reçu |
| PUT | `/admin/companies/:id/billing` | `{ creditLimit, paymentTermDays }`, `null` : réglage général |

Réglages : `companies.creditLimit` (1 000 000 FCFA, critique) et `companies.paymentTermDays` (30). **Risque** : le propriétaire est payé avant l'entreprise ; Wayicar avance donc l'argent et doit garder un solde suffisant chez KKiaPay.
