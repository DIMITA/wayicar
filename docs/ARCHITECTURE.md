# Architecture

## Dépôt

```
api/      NestJS 12 + TypeORM 1 + PostgreSQL 16/PostGIS (Node ≥ 22, pnpm)
mobile/   Flutter (Riverpod, GoRouter, Dio, hive_ce)
admin/    Next.js, back-office de l'équipe (voir admin/README.md)
docker-compose.yml   PostGIS sur 127.0.0.1:5433, Redis sur 127.0.0.1:6380
```

## Backend (`api/`)

### Organisation

```
src/
  app.module.ts, app.setup.ts, main.ts
  config/            validation des variables d'environnement (Joi)
  database/          options TypeORM, migrations
  common/            auth (décorateurs, gardes), errors, phone, masking
  settings/          SettingsService : seul accès aux paramètres configurables (MFC-16)
  notifications/     NotificationService : seul point d'envoi de notifications (MFC-09)
  messaging/         MessageSender : transport SMS / e-mail (console en dev)
  storage/           FileStorage (disque local en dev), détection du type réel des images
  ai/                AiGateway : seul accès au modèle de langage (Dify, docs/dify/README.md)
  realtime/          connexion permanente GET /me/live et présence
  modules/<domaine>/
    domain/          logique métier pure, sans Nest ni TypeORM, testée unitairement (*.spec.ts)
    entities/        entités TypeORM
    *.service.ts     cas d'usage
    *.controller.ts  HTTP uniquement : DTO in, service, vue out
    *.dto.ts         class-validator ; messages en français
```

### Règles

- **TDD** : la logique métier va dans `domain/` et s'écrit test d'abord. Les parcours HTTP sont couverts par des tests e2e (`test/mfc-XX*.e2e-spec.ts`) contre une vraie base `wayicar_test`, un fichier par sous-module du cahier, nommés d'après les critères d'acceptation.
- **Erreurs** : lever `DomainError(code, messageFr, status, details?)`. Réponse JSON `{ statusCode, code, message, details? }`. `code` en MAJUSCULES stable, `message` en français, vouvoiement.
- **Authentification** : toutes les routes sont privées par défaut (`AccessTokenGuard` global). `@Public()` pour ouvrir, `@Roles(UserRole.Admin)` pour restreindre, `@CurrentUser()` et `@Client()` pour l'utilisateur et l'IP / l'appareil.
- **Paramètres** : aucun seuil, délai, taux ou montant métier codé en dur. Ajouter la clé et sa valeur par défaut à `DEFAULT_SETTINGS` et lire via `SettingsService`.
- **Notifications** : passer par `NotificationService.notify`. Ajouter les modèles dans `notifications/templates.ts`.
- **Journal de sécurité** : toute action sensible appelle `SecurityEventsService.record`. Jamais de mot de passe, d'OTP ni de jeton dans un journal.
- **Dépendances vers un module plus tardif** : exposer une classe abstraite (port) avec une implémentation par défaut simple, par exemple `ActiveEngagementChecker`. Le module concerné remplace le provider le moment venu.
- **Montants** : entiers en XOF (`integer`), jamais de décimales ni de float.
- **Dates** : `timestamptz` ; dates sans heure en `date` (chaîne `YYYY-MM-DD`).
- **Base** : `synchronize: false`. Toute évolution passe par une migration générée (`pnpm migration:generate src/database/migrations/<Nom>`), relue, puis versionnée.
- **Téléphone** : E.164, validé par `normalizePhone` avec la liste de pays `auth.allowedPhoneCountries` (D-010).
- **Temps** : lire l'heure via `Clock` (`common/clock/`), jamais `new Date()` dans une règle à échéance. Les tests e2e avancent l'horloge.
- **Échéances** : jobs différés BullMQ sur Redis (`REDIS_URL`), via un port (`BookingScheduler`). Un job peut manquer : chaque lecture et un balayage périodique réappliquent l'échéance. Le worker tourne aujourd'hui dans le processus API.
- **Temps réel** : `RealtimeHub` vit en mémoire, il suppose une seule instance d'API. Pour en ajouter, relier les instances par Redis (publication / abonnement).
- **PDF** : passer par `common/pdf/pdf-writer.ts`, qui produit du PDF/A-2b. Contrôle : `docker run --rm -v <dossier>:/data verapdf/cli --flavour 2b /data/<fichier>.pdf`.
- **Tests e2e** : la remise à zéro de la base utilise `session_replication_role=replica`, qui exige un rôle superutilisateur Postgres (cas du conteneur docker et du service CI).

### Commandes

```bash
docker compose up -d                 # depuis la racine
cd api && cp .env.example .env       # puis renseigner JWT_SECRET
pnpm install
pnpm migration:run
pnpm start:dev                       # http://localhost:3000, Swagger sur /docs
pnpm lint && pnpm typecheck
pnpm test                            # unitaires
pnpm test:e2e                        # intégration, base wayicar_test
pnpm device:server                   # API des tests sur appareil, base wayicar_device (voir plus bas)
```

NestJS 12 est publié en ESM : Jest tourne avec `NODE_OPTIONS=--experimental-vm-modules` (déjà dans les scripts).

## Tests sur appareil (`mobile/integration_test/`)

Chaque parcours utilisateur, de MFC-01 à MFC-11, se joue sur un simulateur iOS et un émulateur Android, contre l'API locale complète. Mode d'emploi : `mobile/integration_test/README.md`.

- **Démarrage :** `pnpm device:server` démarre l'application Nest réelle avec l'horloge et les messages des tests e2e. Un serveur de contrôle sur :3100 permet de lire un OTP, de créer les autres acteurs, de jouer l'administrateur et d'avancer l'horloge. Il vit dans `api/test/device/` et n'est jamais servi par l'API.
- **Ce qui est simulé :** l'appareil photo et la galerie de l'OS (`FakeCamera`), seulement. Le reste est réel.
- **Pour clore un module :** son parcours passe sur les deux plateformes.
- **Émulateur Android :** utiliser une image `google_apis` sans Play Store (AVD `Wayicar_E2E_API_35`). L'image Play Store sature un Mac Intel. Le réseau de l'émulateur (10.0.2.2) n'est joignable que quelques secondes après le démarrage.
