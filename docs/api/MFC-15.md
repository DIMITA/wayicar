# MFC-15 · IA et recommandations

Tout repose sur des règles lisibles, sans modèle de langage : chaque résultat porte sa raison et aucune donnée ne sort de Wayicar. L'assistant conversationnel n'est pas construit (D-107).

| Route | Accès | Effet |
|---|---|---|
| `GET /me/recommendations` | connecté | `{ items: [{ reason, explanation, vehicle }] }`, `reason` : `SIMILAR_TO_YOURS` ou `POPULAR_NEARBY` |
| `POST /me/recommendations/:vehicleId/dismiss` | connecté | Ne plus proposer ce véhicule |
| `GET /search/interpret?q=` | public | `{ criteria, ignored }` : critères à passer à la recherche, mots non compris |
| `GET /admin/priorities` | équipe | Litiges, KYC, conformité, versements en échec, annonces, triés par urgence |

- Goûts : locations (poids 3) et favoris (poids 1), catégorie dominante et prix médian + 30 %. Ville : dernière recherche, sinon préférence, sinon profil, sinon première ville du référentiel.
- Côté propriétaire (prix, disponibilité, photos, entretien, prévisions) : voir `MFC-12.md`. Fraude et score de risque : `MFC-06.md`, MFC-06H. Le score bloque une opération, jamais un compte : un agent décide (WF-39).
