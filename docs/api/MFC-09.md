# API MFC-09 · Notifications

Moteur unique des notifications. Un événement métier appelle `NotificationService.notify`. Le moteur enregistre la notification dans le centre de notifications, choisit les canaux selon la priorité et les préférences, puis programme un envoi par canal sur la file BullMQ `notifications`. L'appel ne bloque jamais l'action métier : un canal en panne est relancé, puis basculé, et tout est journalisé.

Décisions appliquées en attendant validation :

- canaux par priorité (D-058) ;
- catégories « Annonces » et « Service » (D-059) ;
- heures de silence selon le fuseau du pays du numéro (D-060) ;
- fournisseurs « console » en développement (D-061) ;
- pas de WhatsApp (D-062, conflit à trancher) ;
- rétention de 180 jours dans le centre et de 730 jours dans l'historique (D-063) ;
- campagnes MVP (D-064) ;
- statut « Lu » sans pixel de suivi (D-065) ;
- plafonds anti-spam (D-066).

## Catégories et priorités

Chaque modèle (`NotificationTemplate`) a une catégorie et une priorité, définies dans `domain/notification-catalog.ts`.

| Catégorie | Réglable | Exemples |
|---|---|---|
| `BOOKINGS` | oui | demande acceptée, réservation confirmée |
| `PAYMENTS` | **obligatoire** | paiement, remboursement, versement, frais du retour |
| `KYC` | oui | identité vérifiée ou refusée |
| `CONTRACTS` | **obligatoire** | contrat à signer, signé |
| `INSPECTIONS` | oui | état des lieux à valider, rappel de départ |
| `DISPUTES` | oui | litige ouvert ou résolu |
| `MESSAGES` | oui | message reçu ou retiré |
| `VEHICLES` | oui | annonce publiée, document expirant |
| `SECURITY` | **obligatoire** | mot de passe, compte verrouillé |
| `MARKETING` | oui, **désactivée par défaut** | aucune au MVP |
| `SERVICE` | obligatoire, non affichée | bienvenue, messages administratifs |

| Priorité | Canaux hors application (D-058) | Heures de silence |
|---|---|---|
| `CRITICAL` | push, SMS, e-mail, même désactivés | ignorées |
| `HIGH` | push, SMS, e-mail selon les préférences | push et SMS reportés |
| `NORMAL` | push, e-mail | push reporté |
| `LOW` | push | push reporté |

Sans appareil enregistré, l'e-mail remplace le push. Après un échec définitif, l'envoi bascule de canal : push, puis SMS, puis e-mail. Le SMS n'est utilisé qu'à partir de la priorité `HIGH`. Une catégorie obligatoire finit toujours par l'e-mail.

## Statuts d'un envoi

| `status` | Sens |
|---|---|
| `PENDING` | En file : première tentative, relance programmée (`nextAttemptAt`) ou fin des heures de silence. |
| `SENT` | Transmis au fournisseur. |
| `DELIVERED` | Remis au destinataire (accusé du fournisseur). |
| `READ` | Push ouvert dans l'application, ou accusé de lecture du fournisseur. |
| `FAILED` | Échec définitif : adresse invalide, jeton expiré, tentatives épuisées, plafond anti-spam (`USER_RATE_LIMIT`). |
| `EXPIRED` | Toujours en attente 24 h après sa date prévue (`notifications.deliveryTtlHours`). |

Les relances suivent `notifications.retryDelaysSeconds`, soit 30 s, 2 min puis 10 min, avec 4 tentatives au plus. Un quota fournisseur dépassé est relancé après 15 min. Une adresse invalide ou un jeton expiré (`DeliveryFailure` de nature `PERMANENT`) n'est pas relancé. Un balayage toutes les 5 minutes reprend les tâches perdues.

## Centre de notifications (MFC-09D)

Les routes exigent une connexion et ne montrent que les notifications de l'utilisateur. Celles d'un autre utilisateur renvoient `404`.

- `GET /notifications?view=inbox|archived&unread=true&category=&priority=&q=&page=&pageSize=` : alertes critiques non lues en tête, puis les plus récentes. 20 par page, 50 au plus.
  ```json
  { "items": [{ "id": "…", "category": "CONTRACTS", "priority": "HIGH", "title": "Contrat à signer", "body": "…",
                "link": { "type": "BOOKING", "id": "…" }, "status": "UNREAD", "read": false, "readAt": null,
                "archivedAt": null, "createdAt": "…" }],
    "total": 4, "page": 1, "pageSize": 20, "unreadCount": 3 }
  ```
  `link.type` vaut `BOOKING`, `CONTRACT`, `VEHICLE`, `KYC`, `PAYOUT`, `CAMPAIGN`, `CONVERSATION`, `REPORT` ou `INVITATION`. Au-delà de 180 jours, une notification est expirée et disparaît du centre.
- `GET /notifications/unread-count` : `{ "unreadCount": 3 }`.
- `GET /notifications/:id`.
- `POST /notifications/:id/read`, `/unread`, `/archive`, `/unarchive` : renvoient la notification. Archiver une alerte critique non lue renvoie `409 NOTIFICATION_CRITICAL_UNACKNOWLEDGED`.
- `DELETE /notifications/:id` : suppression logique (`204`), avec la même règle pour les alertes critiques.
- `POST /notifications/read-all` `{ "category"?: "PAYMENTS" }` : `{ "updated": 2, "unreadCount": 0 }`.

## Préférences (MFC-09B)

- `GET /me/notification-preferences`
  ```json
  { "channels": { "PUSH": true, "EMAIL": true, "SMS": true },
    "categories": { "BOOKINGS": true, "PAYMENTS": true, "…": true, "MARKETING": false },
    "language": "fr", "quietHours": null, "status": "DEFAULT", "version": 0, "updatedAt": null,
    "timezone": "Africa/Porto-Novo", "languages": ["fr"], "mandatoryCategories": ["PAYMENTS", "CONTRACTS", "SECURITY"] }
  ```
- `PATCH /me/notification-preferences` : modification partielle, appliquée tout de suite.
  - Corps : `{ "channels"?, "categories"?, "language"?, "quietHours"?: { "start": "22:00", "end": "07:00" } | null, "version"? }`.
  - Avec `version`, une modification faite entre-temps sur un autre appareil renvoie `409 PREFERENCES_VERSION_CHANGED`.
  - Erreurs `422` :
    - `PREFERENCE_MANDATORY` : catégorie obligatoire ;
    - `PREFERENCE_CATEGORY_UNKNOWN` ;
    - `PREFERENCE_CHANNEL_UNKNOWN` : WhatsApp compris ;
    - `QUIET_HOURS_INVALID` : début égal à la fin, ou heure mal formée ;
    - `LANGUAGE_UNSUPPORTED`.
- `POST /me/notification-preferences/reset` : retour à la configuration par défaut.
- `GET /me/notification-preferences/history` : modifications, la plus récente d'abord (`actorRole` `USER` ou `ADMIN`, `before`, `after`, `reset`).

## Appareils push

- `POST /me/push-devices` `{ "token": "…", "platform": "ANDROID|IOS|WEB" }` → `201 { "id", "platform", "createdAt" }`. Un jeton déjà connu passe au compte connecté. Au-delà de 10 appareils, les plus anciens sont oubliés. Les jetons refusés par le fournisseur sont oubliés aussi.
- `DELETE /me/push-devices/:id` → `204`, à appeler à la déconnexion.

Le push porte `data: { notificationId, linkType?, linkId? }` pour ouvrir le bon écran.

## Historique et suivi (MFC-09F) : support et administration

- `GET /admin/notifications?userId=&channel=&status=&template=&category=&campaignId=&from=&to=&page=&pageSize=` : notifications et leurs envois, destinataires masqués.
- `GET /admin/notifications/:id` : détail, envois et journal (`CREATED`, `SCHEDULED`, `SENT`, `RETRY_SCHEDULED`, `FAILED`, `FALLBACK`, `MARKED_READ`…).
- `POST /admin/notifications/:id/resend` `{ "channels"?: ["SMS"] }` : nouvel envoi sur les canaux en échec ou expirés, ou sur ceux demandés. Rien à relancer : `409 NOTHING_TO_RESEND`.
- `GET /admin/notifications/export` : CSV (`;`, UTF-8) de 10 000 lignes au plus, destinataires masqués. L'export est journalisé.
- `GET /admin/notifications/stats?from=&to=` : par canal, total, envoyés, distribués, lus, échecs, expirés, bascules, temps moyen d'envoi, taux de délivrabilité et d'échec.
- Administration seulement :
  - `DELETE /admin/notifications/:id` : suppression définitive ;
  - `POST /admin/notifications/purge` : purge au-delà de `notifications.historyRetentionDays`.

  Le journal garde la trace des deux.
- `GET /admin/users/:id/notification-preferences`. La modification, `PATCH`, est réservée à l'administration.

Accusés des fournisseurs : `POST /webhooks/notifications/receipts`, en-tête `X-Webhook-Secret`, corps `{ "providerMessageId", "status": "delivered|read|failed|…", "code"? }` → `202 { "applied": true }`. Un statut ne recule jamais. Un code inconnu est journalisé (`RECEIPT_UNKNOWN`). Sans `NOTIFICATIONS_WEBHOOK_SECRET`, la route renvoie `404`.

## Modèles versionnés (MFC-09A)

- `GET /admin/notification-templates` : chaque modèle avec sa catégorie, sa priorité, sa version active et ses variables.
- `GET /admin/notification-templates/:code/versions` : historique. La version 1 est celle du code.
- Administration seulement :
  - `POST /admin/notification-templates/:code/versions` `{ "subject", "body" }` : nouvelle version, active tout de suite. Une variable que l'événement ne fournit pas renvoie `422 TEMPLATE_INCOMPLETE`.
  - `POST /admin/notification-templates/:code/versions/:version/activate` : retour à une version, `1` compris.

Chaque notification garde le numéro de version utilisé (`templateVersion`).

## Campagnes et messages administratifs (MFC-09E, D-064)

Le support et l'administration y ont accès, sauf indication contraire. Les utilisateurs reçoivent `403`.

| `status` | Sens |
|---|---|
| `DRAFT` | En préparation, modifiable (`PATCH`). |
| `PENDING_APPROVAL` | Plus de 100 destinataires : un administrateur autre que l'auteur valide. |
| `SCHEDULED` | Envoi programmé (`scheduledAt`), ou immédiat. |
| `RUNNING` | Diffusion par lots de 200, reprise au dernier destinataire après incident. |
| `SUSPENDED` | Interrompue, à la main ou sur un taux d'échec anormal (`statusReason`). |
| `COMPLETED` | Terminée. Le rapport est disponible et l'auteur est prévenu. |
| `CANCELLED` | Annulée avant ou pendant la diffusion. |

- `POST /admin/campaigns`
  - Corps : `{ "type": "ADMINISTRATIVE|SECURITY|MARKETING", "title", "body", "channels": ["EMAIL","SMS","PUSH"], "segment"?: { "roles"?: ["DRIVER","OWNER"], "cities"?: [], "kycStatuses"?: [] }, "scheduledAt"? }`.
  - Seule la variable `{firstName}` est permise, sinon `422 CAMPAIGN_TEMPLATE_INCOMPLETE`.
  - Texte de 1 000 caractères au plus, sinon `422 CAMPAIGN_BODY_TOO_LONG`.
  - `SECURITY` et `MARKETING` sont réservés à l'administration (`403 CAMPAIGN_TYPE_FORBIDDEN`).
  - `MARKETING` ne part qu'aux personnes ayant activé cette catégorie ; l'accord est relu à chaque lot.
- `GET /admin/campaigns`, `GET /admin/campaigns/:id` : statut, rapport (`targeted`, `notified`, `read`, `sent`, `failed`, `pending`, et le détail par canal) et journal.
- `GET /admin/campaigns/:id/preview` : nombre de destinataires et rendu par canal (centre, push coupé, SMS coupé, e-mail).
- `POST /admin/campaigns/:id/test` : envoi à l'auteur seul, hors rapport.
- `POST /admin/campaigns/:id/submit` `{ "confirmDuplicate"? }`. Erreurs possibles :
  - segment vide : `422 CAMPAIGN_SEGMENT_EMPTY` ;
  - même message pour le même segment dans les 24 h : `409 CAMPAIGN_DUPLICATE`, avec `details.campaignId`.
- `POST /admin/campaigns/:id/approve` : administration, jamais l'auteur (`403 CAMPAIGN_SELF_APPROVAL`).
- `POST /admin/campaigns/:id/suspend`, `/resume`, `/cancel` `{ "reason"? }`. Une action impossible dans l'état courant renvoie `409 CAMPAIGN_STATUS_INVALID`.

Chaque destinataire est notifié une seule fois par campagne : clé d'événement `campaign:<id>`. Le segment ne vise que les comptes actifs, sans l'équipe interne. Un message `ADMINISTRATIVE` respecte les préférences de canal et les heures de silence. Un message `SECURITY` les ignore.

## Côté modules métier

`NotificationService.notify({ userId, template, params, link?, eventKey?, extraEmail? })` :

- `link` ouvre l'écran métier depuis le centre de notifications ;
- `eventKey` évite de notifier deux fois le même événement, par exemple quand une tâche est relancée ;
- l'appel n'échoue jamais : un destinataire introuvable est journalisé (`RECIPIENT_NOT_FOUND`).

Les transports s'implémentent derrière `MessageSender` (SMS, e-mail) et `PushSender`. Ils lèvent une `DeliveryFailure` qualifiée : `TRANSIENT`, `QUOTA` ou `PERMANENT`.
