# MFC-16 · Réglages administrables (partiel)

Seuls deux réglages sont modifiables sans redéploiement (D-094). Les autres gardent leur valeur par défaut (`api/src/settings/settings.service.ts`) jusqu'au module MFC-16. Toutes les routes exigent `Authorization: Bearer <accessToken>`.

| Clé | Défaut | Bornes | Effet |
|---|---|---|---|
| `payments.commissionPercent` | 25 % | 0 à 100 | Nouvelles réservations seulement (figée, RG-PAY-03) |
| `payments.payoutDelayHours` | 24 h | 0 à 720 | Tous les versements pas encore partis |

| Méthode | Route | Rôle | Réponse |
|---|---|---|---|
| GET | `/admin/settings` | staff | `[{ key, label, unit, min, max, value, defaultValue }]` |
| PATCH | `/admin/settings/:key` `{ "value": 10 }` | admin | `200` le réglage modifié |
| GET | `/admin/settings/:key/history` | staff | 50 derniers changements `[{ id, key, from, to, actorId, createdAt }]` |

Erreurs : `404 SETTING_NOT_FOUND` (inconnu ou non modifiable), `422 SETTING_INVALID` (hors bornes ou non entier).

Le changement est immédiat sur l'instance qui le reçoit, et pris en compte en 30 secondes au plus par les autres. L'historique (`setting_changes`) est en ajout seul.
