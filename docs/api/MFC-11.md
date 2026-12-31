# API MFC-11 · Litiges

Dossier de litige d'une réservation restituée : qualification, preuves, instruction et médiation, décision, exécution sur la caution et les paiements, historique. Le dossier est créé dans la transaction qui fait passer la réservation en `DISPUTED` (port `BookingDisputes.opened`) : une règle violée annule les deux. La décision est appliquée par la réservation (`BookingDisputeService.executeDecision`) : restitution de caution diminuée de la retenue, remboursement éventuel, puis retour de la réservation en `COMPLETED`. Le balayage de la réservation (`POST /admin/bookings/maintenance/sweep`, clé `disputes`) escalade les dossiers en retard, expire les compléments sans réponse, exécute les décisions échues, fait retomber les accords amiables non confirmés, clôt les dossiers payés et anonymise ceux en fin de conservation.

Décisions appliquées en attendant validation :

| Décision | Sujet |
|---|---|
| D-055 | reste dû au-delà de la caution |
| D-056 | contestation des frais du retour = litige |
| D-077 | dossier unique, brouillon sur le téléphone |
| D-078 | recevabilité (location restituée, 48 h, un dossier actif) |
| D-079 | qualification, priorités, SLA, escalade |
| D-080 | preuves : formats, limites, versions |
| D-081 | messagerie |
| D-082 | décision, exécution, accord amiable |
| D-083 | recours |
| D-084 | conservation, archivage, exports |
| D-085 | rôles Médiateur et Audit tenus par le support et l'administration |
| D-086 | clôture et échec de paiement |

## Cycle du dossier

| Statut | Sens |
|---|---|
| `OPEN` | recevable et qualifié, SLA démarré, en attente d'un gestionnaire |
| `TO_QUALIFY` | qualification humaine requise (fraude, comportement, autre) |
| `INVESTIGATING` | pris en charge |
| `AWAITING_INFO` | complément demandé à une partie ou aux deux |
| `MEDIATION` | échanges entre les parties pour un accord |
| `SUSPENDED` | instruction interrompue, SLA gelé |
| `RECOMMENDED` | recommandation motivée, décision en attente de validation |
| `DECISION_VALIDATED` | décision rendue : acceptation ou recours sous 72 h |
| `REJECTED` | non recevable : décision de rejet, contestable de la même façon |
| `APPEALED` | recours d'une partie, examiné par l'administration |
| `PAYMENT_IN_PROGRESS` | décision exécutée, opérations MFC-06 en cours |
| `CLOSED` | opérations abouties, dossier archivé |

`archiveStatus` : `ACTIVE`, `ARCHIVED` (à la clôture), `RESTORED` (rouvert à la consultation), `ANONYMIZED` (fin de conservation).

Catégories (`disputes.categories`) : `DAMAGE`, `LATE_RETURN`, `NO_SHOW`, `PAYMENT`, `FRAUD`, `NOT_AS_DESCRIBED`, `BEHAVIOUR`, `OTHER`. Gravité `LOW` à `CRITICAL`, priorité `LOW`, `NORMAL`, `HIGH`, `URGENT`.

## Routes des parties

Toutes exigent d'être locataire ou propriétaire de la réservation ; le support et l'administration y ont aussi accès. Une personne extérieure reçoit `403 DISPUTE_FORBIDDEN`.

| Méthode | Route | Corps / réponse |
|---|---|---|
| POST | `/disputes` | `{ bookingId, category, description, claimedAmount? }` → `201` vue du dossier. `Idempotency-Key` accepté |
| GET | `/me/disputes` | `?bookingId=` facultatif → `{ items: [résumé] }` |
| GET | `/disputes/:id` | vue du dossier |
| POST | `/disputes/:id/evidence` | multipart `file`, `kind`, `description?`, `capturedAt?`, `latitude?`, `longitude?`, `replacesId?` → `201` pièce. `Idempotency-Key` accepté |
| DELETE | `/disputes/:id/evidence/:evidenceId` | `204`, pièce en attente ou rejetée, par son auteur |
| GET | `/disputes/:id/evidence/:evidenceId/file` | fichier déchiffré, empreinte vérifiée, lecture journalisée |
| POST | `/disputes/:id/messages` | `{ body, internal? }` (`internal` : équipe seulement) → `201` |
| POST | `/disputes/:id/info-response` | `{ body }` → vue du dossier |
| POST | `/disputes/:id/accept` | accepte la décision ; à deux acceptations elle s'exécute |
| POST | `/disputes/:id/appeal` | `{ reason }` → `APPEALED` |

Le dossier peut aussi naître de `POST /bookings/:id/disputes` (MFC-05H) et de `POST /bookings/:id/return-claim/contest` (MFC-08E, source `RETURN_CLAIM`, montant réclamé = total des frais du retour).

Vue du dossier (partie) :

```json
{
  "id": "…", "reference": "LIT-7KQ2MX", "bookingId": "…", "bookingReference": "WAY-…",
  "status": "DECISION_VALIDATED", "category": "DAMAGE", "severity": "MEDIUM", "priority": "HIGH",
  "source": "MANUAL", "description": "…", "claimedAmount": 60000, "depositAmount": 100000,
  "openedByRole": "OWNER", "openedByMe": false, "myRole": "RENTER", "autoQualified": true,
  "slaDueAt": "…", "overdue": false, "assigned": true,
  "infoRequest": null, "suspension": null,
  "decision": {
    "type": "PARTIAL_RETENTION", "ownerCompensation": 40000, "retainedDepositAmount": 40000,
    "outstandingAmount": 0, "renterRefundAmount": 0, "reason": "…", "decidedAt": "…",
    "final": false, "appealDeadline": "…", "acceptedByRenter": false, "acceptedByOwner": true,
    "executedAt": null
  },
  "appeal": null,
  "actions": ["MESSAGE", "ACCEPT_DECISION", "APPEAL"],
  "evidence": [{ "id": "…", "kind": "PHOTO", "source": "UPLOAD", "status": "PENDING", "mime": "image/jpeg", "sha256": "…", "mine": true, "url": "/disputes/…/evidence/…/file" }],
  "messages": [{ "id": "…", "authorRole": "OWNER", "mine": false, "body": "…", "sentAt": "…" }],
  "timeline": [{ "type": "OPENED", "actorRole": "OWNER", "at": "…" }],
  "archiveStatus": "ACTIVE", "createdAt": "…", "closedAt": null
}
```

`actions` : `ADD_EVIDENCE`, `MESSAGE`, `ANSWER_INFO`, `ACCEPT_DECISION`, `APPEAL`. Les parties ne voient ni les notes internes, ni la recommandation, ni les pièces retirées, ni le détail du journal.

Types de pièces : `PHOTO`, `VIDEO`, `DOCUMENT`, `INVOICE`, `RECEIPT`, `CONVERSATION`, `EXPERT_REPORT`, `INSURANCE` (téléversées) ; `CONTRACT`, `INSPECTION`, `PAYMENT` (rattachées d'office à l'ouverture, `source: "LINKED"`).

## Back-office (support, administration)

| Méthode | Route | Corps / effet |
|---|---|---|
| GET | `/admin/disputes` | `?bookingId&status&category&priority&assigneeId&overdue&q&from&to&page&pageSize` ; `q` : référence du dossier ou de la réservation |
| GET | `/admin/disputes/stats` | `?from&to` (90 jours par défaut) : créés, répartition, taux de qualification automatique, de rejet, d'accord amiable, de recours, respect des SLA, délais moyens, montants, pièces |
| GET | `/admin/disputes/export` | CSV (`;`), inscrit au journal de chaque dossier |
| GET | `/admin/disputes/:id` | vue complète : notes internes, recommandation, journal détaillé, paiements |
| GET | `/admin/disputes/:id/journal` | journal en ajout seul |
| POST | `/admin/disputes/:id/qualify` | `{ category?, severity?, priority? }` ; trace avant/après |
| POST | `/admin/disputes/:id/assign` | `{ assigneeId?, reassign? }` |
| POST | `/admin/disputes/:id/reject` | `{ reason }` → `REJECTED` |
| POST | `/admin/disputes/:id/request-info` | `{ from: RENTER\|OWNER\|BOTH, message, dueHours? }` |
| POST | `/admin/disputes/:id/mediation` | → `MEDIATION` |
| POST | `/admin/disputes/:id/suspend` · `/resume` | `{ reason }` · reprise au statut précédent |
| POST | `/admin/disputes/:id/recommend` | `{ type, ownerCompensation, renterRefund?, reason }` |
| POST | `/admin/disputes/:id/send-back` | `{ reason }` : recommandation écartée |
| POST | `/admin/disputes/:id/validate` | décision rendue, délai d'acceptation ou de recours ouvert |
| POST | `/admin/disputes/:id/cancel-decision` | administration ; `{ reason }` |
| POST | `/admin/disputes/:id/appeal-decision` | administration, autre personne que l'auteur ; `{ outcome: CONFIRM\|AMEND\|REOPEN, type?, ownerCompensation?, renterRefund?, reason }` |
| POST | `/admin/disputes/:id/restore` | administration ; dossier archivé rouvert à la consultation |
| POST | `/admin/disputes/:id/evidence/:evidenceId/validate` · `/reject` | `{ reason }` pour un rejet |
| DELETE | `/admin/disputes/:id/evidence/:evidenceId` | administration ; `{ reason }`, fichier supprimé définitivement |
| POST | `/admin/disputes/maintenance/sweep` | administration ; échéances |

Types de décision : `REJECTED`, `AMICABLE`, `PARTIAL_RETENTION`, `FULL_RETENTION`, `REFUND`, `COMPENSATION`.

### Assureur

| Méthode | Route | Corps / effet |
|---|---|---|
| GET | `/admin/disputes/:id/insurer-file` | ZIP : résumé, contrat, pièces |
| GET · POST | `/admin/disputes/:id/insurer-claims` | `{ insurer, policyNumber?, claimNumber?, claimedAmount?, note? }` : noter l'envoi |
| POST | `/admin/disputes/:id/insurer-claims/:claimId/answer` | `{ status: ACCEPTED\|REFUSED\|SETTLED, settledAmount?, claimNumber?, note? }` |
| POST | `/admin/disputes/:id/brief` | `{ text }` : résumé rédigé par l'assistant (MFC-15) |

Aucun assureur n'est connecté : l'équipe envoie le dossier elle-même et note la réponse. L'indemnité ne passe pas par Wayicar. Les deux parties voient l'envoi et la réponse dans l'historique. Erreurs : `INSURER_CLAIM_*`.

## Erreurs

| Code | HTTP | Cas |
|---|---|---|
| `DISPUTE_ALREADY_OPEN` | 409 | un dossier est déjà actif sur la réservation |
| `DISPUTE_DUPLICATE` | 409 | ce motif a déjà été traité sur la réservation |
| `DISPUTE_WINDOW_CLOSED` | 409 | plus de 48 h après le retour (partie) |
| `DISPUTE_CATEGORY_UNKNOWN` | 422 | catégorie absente de la configuration |
| `DISPUTE_DESCRIPTION_REQUIRED` · `_TOO_LONG` | 422 | 10 à 2 000 caractères |
| `DISPUTE_AMOUNT_INVALID` · `_TOO_HIGH` | 422 | entier positif, plafond 5 000 000 FCFA |
| `DISPUTE_TRANSITION_INVALID` | 409 | action impossible au statut actuel |
| `DISPUTE_STATUS_CHANGED` | 409 | le dossier a changé entre-temps |
| `DISPUTE_ALREADY_ASSIGNED` | 409 | déjà pris en charge par une autre personne (`reassign`) |
| `DISPUTE_ASSIGNEE_INVALID` | 422 | gestionnaire hors équipe ou partie au litige |
| `DISPUTE_INFO_NOT_EXPECTED` | 409 | aucun complément demandé à cette partie |
| `DISPUTE_EVIDENCE_*` | 409, 422, 410 | type, format, taille, nombre, doublon, immuable, auteur, fichier supprimé, empreinte altérée |
| `DISPUTE_CLOSED_FOR_EVIDENCE` | 409 | pièces fermées après la recommandation |
| `DISPUTE_MESSAGE_*` | 409, 422, 429 | vide, trop long, fil complet, rythme dépassé |
| `DISPUTE_CLOSED_FOR_MESSAGES` | 409 | paiement en cours ou dossier clos |
| `DISPUTE_REASON_REQUIRED` | 422 | décision, rejet, recours non motivés |
| `DISPUTE_DECISION_INCONSISTENT` | 422 | montants contraires au type de décision |
| `DISPUTE_REFUND_TOO_HIGH` | 422 | au-delà de la location encore remboursable |
| `DISPUTE_FOUR_EYES` | 409 | au-delà de 200 000 FCFA, validation par une autre personne |
| `DISPUTE_NOT_APPEALABLE` · `_APPEAL_CLOSED` · `_APPEAL_LIMIT` · `_DECISION_ACCEPTED` | 409 | recours impossible |
| `DISPUTE_APPEAL_SAME_REVIEWER` | 409 | recours examiné par l'auteur de la décision |
| `DISPUTE_ADMIN_ONLY` | 403 | action réservée à l'administration |

## Notifications

Catégorie `DISPUTES`, lien `{ type: "DISPUTE", id }` : ouverture (`BOOKING_DISPUTE_OPENED`, avec la référence du dossier), prise en charge, complément demandé, nouveau message, médiation, décision, recours examiné, accord non confirmé, exécution (`BOOKING_DISPUTE_RESOLVED`). Équipe : dossier en retard (administration et gestionnaire), reste dû (support et administration).

## Paramètres

| Clé | Défaut |
|---|---|
| `disputes.categories` | gravité par défaut et qualification automatique par catégorie |
| `disputes.amountThresholds` | 50 000 / 200 000 / 1 000 000 FCFA |
| `disputes.slaHours` | urgente 24, haute 48, normale 72, basse 120 |
| `disputes.escalationHours` | 24 |
| `disputes.infoResponseHours` | 72 |
| `disputes.descriptionMinLength` · `MaxLength` | 10 · 2 000 |
| `disputes.reasonMinLength` | 10 |
| `disputes.maxAmount` | 5 000 000 |
| `disputes.imageMaxBytes` · `videoMaxBytes` · `documentMaxBytes` | 15 Mo · 60 Mo · 10 Mo |
| `disputes.maxEvidencePerDispute` | 50 |
| `disputes.messageMaxLength` · `maxMessagesPerDispute` · `maxMessagesPerHour` | 2 000 · 200 · 20 |
| `disputes.appealWindowHours` · `maxAppeals` | 72 · 1 |
| `disputes.fourEyesAmount` | 200 000 |
| `disputes.retentionYears` | 10 |
