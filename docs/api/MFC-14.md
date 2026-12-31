# MFC-14 · Reporting et analyses

| Route | Rôle | Effet |
|---|---|---|
| `GET /admin/reports` | équipe | Rapports ouverts à l'utilisateur |
| `GET /admin/reports/:code/export?from&to&format&city&category` | équipe | Fichier `CSV` (défaut), `XLSX`, `PDF` ou `JSON` |
| `GET` · `POST /admin/reports/schedules`, `DELETE /admin/reports/schedules/:id` | équipe | Rapport hebdomadaire ou mensuel `{ report, format, frequency }` |
| `GET /admin/analytics?from&to&city&category` | admin | Conversion, annulation, occupation, fidélité, mois, villes, catégories, heures de demande |

- Codes ouverts au support : `BOOKINGS`, `VEHICLES`, `USERS`, `DISPUTES`, `KYC`, `NOTIFICATIONS`. Administrateur seul : `PAYMENTS`, `REVENUE`, `COMMISSIONS`, `PAYOUTS`, `REFUNDS`, `DEPOSITS`, `TAXES`.
- `city` et `category` sont sans effet sur `KYC`, `NOTIFICATIONS`, `PAYOUTS` et `TAXES` ; `USERS` ne suit que `city`.
- Aucun rapport ne contient de téléphone ni d'e-mail. Chaque export est inscrit au journal d'audit.
- Période de 3 ans au plus (`400 PERIOD_INVALID`) et 5 000 lignes au plus (`422 REPORT_TOO_LARGE`) : un rapport n'est jamais coupé en silence.
- Un rapport programmé prévient par notification ; le fichier est produit à l'ouverture, rien n'est stocké. Une personne qui perd ses droits perd ses programmations.
- `nextMonthVolume` prolonge la tendance des mois affichés (droite des moindres carrés). `null` sous trois mois. Ce n'est pas une prévision fiable.
