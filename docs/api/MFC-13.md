# MFC-13 · Administration

API seulement : le back-office web (Next.js) reste à construire. Toutes les routes exigent un compte de l'équipe ; « admin » : administrateur seul. Second facteur obligatoire en production (voir `MFC-01.md`).

| Route | Rôle | Effet |
|---|---|---|
| `GET` · `POST /admin/staff` | admin | Équipe ; donner un rôle `{ userId, role, reason }` |
| `DELETE /admin/staff/:id/roles/:role` | admin | Retirer un rôle `{ reason }` |
| `POST /admin/staff/:id/mfa/reset` | admin | Réinitialiser le second facteur |
| `GET /admin/approvals?status`, `POST /admin/approvals/:id/approve` · `reject` | admin | Doubles validations |
| `GET /admin/users`, `/admin/users/:id`, `/admin/search?q` | équipe | Annuaire et recherche |
| `POST /admin/users/:id/delete` | admin | Supprimer un compte `{ reason }`, avec double validation |
| `GET /admin/dashboards/:view` | admin | `DIRECTION`, `FINANCE`, `COMPLIANCE`, `TECHNICAL`, `SUPPORT` (cette dernière aussi pour le support) |
| `GET /admin/priorities` | équipe | Dossiers à traiter, avec score sur 100 et raison (MFC-15) |
| `GET` · `POST /admin/alerts`, `POST /admin/alerts/:id/assign` · `close` | équipe | Alertes de la plateforme |
| `GET /admin/alerts/rules`, `PUT /admin/alerts/rules/:metric` | admin | Seuils d'alerte |
| `GET /admin/audit`, `/audit/export?reason=`, `/audit/integrity`, `/audit/objects/:id` | admin | Journal d'audit |
| `GET` · `POST /admin/evidence-holds`, `POST /admin/evidence-holds/:id/lift` | admin | Gel de preuves |

- **Double validation** : rôle donné, rôle admin retiré, réglage critique, compte supprimé, gel levé. Un autre administrateur valide. L'action part tout de suite seulement s'il n'existe qu'un seul administrateur.
- **Journal** : ajout seul, chaque ligne porte l'empreinte de la précédente ; `/audit/integrity` recalcule la chaîne. Secrets et coordonnées y sont masqués. Les lectures sensibles, les exports et les refus d'accès y figurent. `X-Correlation-Id` relie une ligne à une requête.
- **Gel de preuves** : bloque la suppression du compte, la purge du véhicule, des preuves de litige et des notifications visées.
- **Inactivité** : un membre de l'équipe perd ses rôles après 90 jours sans connexion (`staff.inactiveDays`), jamais le dernier administrateur.
