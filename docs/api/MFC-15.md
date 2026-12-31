# MFC-15 · IA et recommandations

Recommandations, recherche et priorités reposent sur des règles lisibles : chaque résultat porte sa raison. L'assistant, les résumés, les traductions et le contrôle des avis passent par un serveur [Dify](../dify/README.md) (D-107).

| Route | Accès | Effet |
|---|---|---|
| `GET /me/recommendations` | connecté | `{ items: [{ reason, explanation, vehicle }] }`, `reason` : `SIMILAR_TO_YOURS` ou `POPULAR_NEARBY` |
| `POST /me/recommendations/:vehicleId/dismiss` | connecté | Ne plus proposer ce véhicule |
| `GET /search/interpret?q=` | public | `{ criteria, ignored }` : critères à passer à la recherche, mots non compris |
| `POST /me/assistant/messages` | connecté | `{ question, conversationId? }` → réponse de l'assistant |
| `POST /admin/disputes/:id/brief` | équipe | `{ text }` : résumé d'un litige |
| `GET /admin/priorities` | équipe | Litiges, KYC, conformité, versements en échec, annonces, triés par urgence |

- Goûts : locations (poids 3) et favoris (poids 1), catégorie dominante et prix médian + 30 %. Ville : dernière recherche, sinon préférence, sinon profil, sinon première ville du référentiel.
- Côté propriétaire (prix, disponibilité, photos, entretien, prévisions) : voir `MFC-12.md`. Fraude et score de risque : `MFC-06.md`, MFC-06H. Le score bloque une opération, jamais un compte : un agent décide (WF-39).
- Assistant : sans serveur Dify, `features.assistant` vaut faux dans `GET /config` et les routes répondent « indisponible ». 30 demandes par heure et par personne (`assistant.maxPerHour`). Il n'agit jamais : aucune décision, aucun paiement, aucun remboursement.
