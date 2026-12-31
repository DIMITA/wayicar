# Administration Wayicar

Site réservé à l'équipe (administrateurs et support), en Next.js. Il n'a pas de base de données : tout passe par l'API.

## Lancer

```bash
cp .env.example .env.local     # API_BASE_URL
pnpm install
pnpm dev                       # http://localhost:3001
```

Premier administrateur : inscrivez-vous dans l'application, puis donnez-vous le rôle une seule fois dans la base. Les suivants se nomment dans l'écran « Équipe ».

```sql
UPDATE users SET roles = array_append(roles, 'ADMIN') WHERE phone = '+229…' AND NOT 'ADMIN' = ANY(roles);
```

Reconnectez-vous ensuite, puis activez la double authentification dans « Sécurité du compte ».

## Comment c'est fait

- Un écran = une section dans `src/config/sections/` : route, colonnes, filtres, actions. Aucun composant à écrire pour un écran ordinaire.
- Écrans particuliers : tableau de bord, analyses, rapports, réglages, recherche, sécurité du compte.
- Les jetons de session restent dans des cookies `httpOnly`. Le navigateur appelle `/api/backend/…`, le serveur Next.js ajoute le jeton, le renouvelle et transmet à l'API.
- Les droits affichés viennent de l'API (`src/config/admin-only.json`, généré). L'API reste seule juge.

## Après un changement de l'API

```bash
pnpm contract   # régénère test/openapi.json et src/config/admin-only.json
pnpm test       # échoue si une route ou un champ n'existe plus, ou si une action n'a pas de bouton
```

## Parcours dans le navigateur

```bash
(cd ../api && pnpm device:server)   # API de test et serveur de contrôle
pnpm build && pnpm test:e2e
```

Ils ouvrent chaque écran avec les deux rôles et échouent sur une erreur de console, une colonne sans champ, un code sans libellé ou un débordement.

## Mise en production

- HTTPS obligatoire : les cookies sont `secure`.
- Sur l'API : `TRUST_PROXY` doit inclure ce serveur, sinon le journal d'audit enregistre son adresse à la place de celle de la personne.
- Le renouvellement du jeton est partagé dans un seul processus. Avec plusieurs instances, gardez la même personne sur la même instance.
