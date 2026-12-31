# API MFC-10 · Avis et réputation

Avis réciproques après une location, réputation des personnes et des véhicules, modération. À la restitution du véhicule, la réservation appelle le port `BookingReviews.opened`. Il crée les deux brouillons (avis du locataire sur le propriétaire et le véhicule, avis du propriétaire sur le conducteur) et invite les deux parties. Le balayage de la réservation (`POST /admin/bookings/maintenance/sweep`, clé `reviews`) publie les avis arrivés à échéance, envoie les rappels, clôt les dossiers dont le recours a expiré et recalcule les réputations anciennes.

Décisions appliquées en attendant validation :

| Décision | Sujet |
|---|---|
| D-067 | location clôturée, délai de 14 jours |
| D-068 | critères et commentaire |
| D-069 | filtrage avant publication |
| D-070 | modification et réponse |
| D-071 | rôles de modération, sans rôle Modérateur |
| D-072 | calcul de la réputation |
| D-073 | badges et statuts |
| D-074 | catégorie de notification « Avis » |
| D-075 | signalements, recours et sanctions |
| D-076 | anomalies |

## Cycle d'un avis

| Statut | Sens |
|---|---|
| `DRAFT` | brouillon, créé à la restitution |
| `PENDING` | envoyé, masqué jusqu'à l'avis de l'autre partie ou l'échéance |
| `PUBLISHED` | visible |
| `FLAGGED` | signalé, encore visible pendant l'examen |
| `HIDDEN` | masqué par la modération, hors calcul |
| `DELETED` | suppression logique, hors calcul |

Double aveugle (WF-27) : le second avis envoyé publie les deux en même temps. À l'échéance, l'avis en attente est publié seul, et un brouillon n'est jamais publié.

## Routes des parties

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/bookings/:id/reviews` | avis de la réservation : `role`, `deadline`, `criteria`, `canWrite`, `mine`, `theirs` (seulement une fois publié), `theirsWaiting` |
| PUT | `/bookings/:id/reviews/mine` | enregistrer le brouillon |
| POST | `/bookings/:id/reviews/mine/submit` | envoyer (`Idempotency-Key`) : `{ rating, criteria?, comment }` |
| PATCH | `/reviews/:id` | modifier, une fois dans les 48 h |
| POST / PATCH | `/reviews/:id/response` | répondre (la personne notée, une fois) / corriger dans les 48 h |
| POST | `/reviews/:id/reports` | signaler (`Idempotency-Key`) : `{ target: REVIEW\|RESPONSE, reason, details? }` |
| GET | `/me/reviews` | `pending` (avis à donner), `given`, `received`, `reputation`, `history`, `stats` (`rentals`, `cancellations`) |
| GET | `/me/review-cases` | dossiers qui me concernent |
| POST | `/review-cases/:id/info` | complément demandé par le support |
| POST | `/review-cases/:id/contest` | recours, une fois dans les 7 jours |

Critères (`criteria`, de 1 à 5, facultatifs) :

- locataire : `PUNCTUALITY`, `COMMUNICATION`, `CLEANLINESS`, `VEHICLE_CONDITION`, `LISTING_ACCURACY` ;
- propriétaire : `PUNCTUALITY`, `COMMUNICATION`, `CONDITIONS_RESPECT`, `CLEANLINESS`.

Motifs de signalement : `SPAM`, `FAKE_REVIEW`, `OFFENSIVE`, `DEFAMATION`, `PERSONAL_DATA`, `HARASSMENT`, `CONFLICT_OF_INTEREST`, `ILLEGAL`. Le motif `ANOMALY` est réservé à la détection automatique.

## Routes publiques

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/vehicles/:id/reviews?page=` | avis des locataires et réputation du véhicule |
| GET | `/users/:id/reviews?as=OWNER\|RENTER` | avis sur une personne selon son rôle |
| GET | `/users/:id/reputation` | `owner` et `renter` : `count`, `average`, `distribution`, `criteria`, `badges` |

L'auteur d'un avis public n'apparaît que par son prénom et l'initiale de son nom (« Awa K. »). Le statut de réputation (surveillance, anomalies) n'est pas public. La note du véhicule alimente aussi `vehicles.ratingAverage` et `ratingCount`, déjà lus par le catalogue et la recherche (MFC-04).

## Back-office (support et administration)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/admin/reviews` | recherche (statut, personne, véhicule, réservation) |
| GET | `/admin/reviews/:id` | détail, dossiers, journal (dont les versions précédentes) |
| GET | `/admin/reviews/stats?from=&to=` | taux de dépôt, notes moyennes, répartition, taux de réponse, signalements, délai moyen de modération, contenus masqués, supprimés et remis en ligne, sanctions |
| GET | `/admin/reviews/export?from=&to=` | CSV tracé au journal (`EXPORTED`) |
| GET | `/admin/review-cases?status=` | dossiers, avec le nombre de signalements |
| GET | `/admin/review-cases/:id` | dossier, signalements, contenu, journal |
| POST | `/admin/review-cases/:id/assign` | prendre le dossier |
| POST | `/admin/review-cases/:id/request-info` | `{ to: AUTHOR\|REPORTERS\|BOTH, message }` |
| POST | `/admin/review-cases/:id/decide` | `{ decision: KEEP\|HIDE\|DELETE\|RESTORE, reason, sanction? }` |
| GET | `/admin/users/:id/review-sanctions` | sanctions d'une personne |
| POST | `/admin/review-sanctions/:id/lift` | lever une sanction (administration) |
| POST | `/admin/reputations/:type/:id/recompute` | recalcul forcé (`owner`, `renter`, `vehicle`) |

Permissions (D-071) :

- **support** : maintient (`KEEP`), masque (`HIDE`), demande des compléments ;
- **administration** : supprime (`DELETE`, suppression logique), remet en ligne (`RESTORE`), sanctionne et lève une sanction ;
- **recours** : tranché par un administrateur autre que l'auteur de la décision.

Dossier : `OPEN` → `IN_REVIEW` → `INFO_REQUIRED` → `RESOLVED` → `CONTESTED` → `CLOSED`.

## Erreurs

| Code | HTTP | Cas |
|---|---|---|
| `REVIEW_BOOKING_NOT_CLOSED` | 409 | véhicule pas encore restitué |
| `REVIEW_WINDOW_CLOSED` | 409 | délai de dépôt dépassé |
| `REVIEW_ALREADY_SUBMITTED` | 409 | un avis par rôle et par réservation |
| `REVIEW_RATING_INVALID`, `REVIEW_CRITERION_INVALID`, `REVIEW_CRITERION_UNKNOWN` | 422 | note ou critère hors bornes |
| `REVIEW_COMMENT_REQUIRED`, `REVIEW_COMMENT_TOO_SHORT`, `REVIEW_COMMENT_TOO_LONG` | 422 | commentaire |
| `REVIEW_CONTENT_FORBIDDEN` | 422 | injure, coordonnées, lien ; `details.reasons` |
| `REVIEW_EDIT_LIMIT_REACHED`, `REVIEW_EDIT_WINDOW_CLOSED`, `REVIEW_UNDER_MODERATION` | 409 | modification |
| `REVIEW_RESPONSE_FORBIDDEN` | 403 | réponse par une autre personne que la personne notée |
| `REVIEW_RESPONSE_EXISTS`, `REVIEW_RESPONSE_EDIT_CLOSED` | 409 | réponse |
| `REVIEW_BANNED` | 403 | interdiction de publier en cours ; `details.until` |
| `REPORT_DUPLICATE` | 409 | contenu déjà signalé par la même personne |
| `REPORT_OWN_CONTENT` | 403 | signaler son propre contenu |
| `MODERATION_FORBIDDEN` | 403 | décision réservée à l'administration |
| `CASE_APPEAL_ADMIN_ONLY`, `CASE_APPEAL_SAME_MODERATOR` | 403 / 409 | recours |
| `CASE_NOT_CONTESTABLE`, `CASE_APPEAL_LIMIT`, `CASE_APPEAL_CLOSED` | 409 | contestation |

## Badge « Hôte fondateur »

`FOUNDER_HOST` : hôte dont une location s'est terminée dans les `reviews.founderWindowDays` (180) jours après `reviews.founderLaunchDate`. Sans date de lancement, personne ne le reçoit.

## Données

- **Tables** : `reviews`, `review_cases`, `review_reports`, `review_sanctions`, `reputations`, `reputation_snapshots`, et `review_events`, en ajout seul (trigger `review_events_append_only`).
- **Paramètres** : `reviews.*` dans `SettingsService` (délais, longueurs, termes interdits, seuils des badges, demi-vie, anomalies, recours, interdiction).
- **Notifications** : catégorie `REVIEWS` (D-074) : invitation, rappel, publication, réponse, signalement, demande de complément, décision, recours, sanction, badge obtenu ou retiré.

## Hors périmètre

- **Modération par IA** : le contrôle automatique (`features.aiReviewCheck`, Dify) signale un texte à l'équipe (`SUSPECT_CONTENT`), il ne masque rien. La détection de fraude sur les paiements est dans [MFC-06](MFC-06.md).
- **Suppression définitive** : le texte est effacé après `retention.reviewYears`, la note reste. Les anciennes versions du journal `review_events` ne sont pas effacées.
- **Avis en anglais** : pas de traduction, l'avis reste dans la langue de son auteur.
