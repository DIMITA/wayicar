---
name: infrastructure-docker-cicd
domain: dev
level: avance
project: WayiCar
description: Containeriser et déployer WayiCar sur Hetzner VPS avec Docker Compose, automatiser les tests et déploiements via GitHub Actions, et monitorer l'app avec Sentry.
---

# Infrastructure, Docker & CI/CD — WayiCar

## Architecture déploiement

```
Hetzner VPS (Ubuntu 24.04)
├── Nginx (reverse proxy + SSL Let's Encrypt)
│   ├── api.WayiCar.com → NestJS :3000
│   └── (Phase 3) app.WayiCar.com → Next.js :3001
├── NestJS API (:3000)
├── PostgreSQL (:5432) — volume persistant
├── Redis (:6379) — sessions OTP + queues BullMQ
└── [BullMQ workers — intégrés dans NestJS]
```

---

## Docker

### Dockerfile NestJS (multi-stage)

```dockerfile
# Dockerfile

# ─── Stage 1 : Build ───────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production=false

COPY . .
RUN npm run build
RUN npm prune --production

# ─── Stage 2 : Production ──────────────────────────────────
FROM node:20-alpine AS production

# Utilisateur non-root pour la sécurité
RUN addgroup -S WayiCar && adduser -S WayiCar -G WayiCar
WORKDIR /app

COPY --from=builder --chown=WayiCar:WayiCar /app/dist ./dist
COPY --from=builder --chown=WayiCar:WayiCar /app/node_modules ./node_modules
COPY --from=builder --chown=WayiCar:WayiCar /app/package.json .

USER WayiCar

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "dist/main.js"]
```

### docker-compose.yml

```yaml
version: '3.9'

services:
  api:
    build:
      context: .
      target: production
    restart: unless-stopped
    ports:
      - "127.0.0.1:3000:3000"  # Uniquement accessible localement (Nginx en proxy)
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://WayiCar:${DB_PASSWORD}@postgres:5432/WayiCar
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
      KKIAPAY_PUBLIC_KEY: ${KKIAPAY_PUBLIC_KEY}
      KKIAPAY_PRIVATE_KEY: ${KKIAPAY_PRIVATE_KEY}
      KKIAPAY_SECRET_KEY: ${KKIAPAY_SECRET_KEY}
      CLOUDINARY_CLOUD_NAME: ${CLOUDINARY_CLOUD_NAME}
      CLOUDINARY_API_KEY: ${CLOUDINARY_API_KEY}
      CLOUDINARY_API_SECRET: ${CLOUDINARY_API_SECRET}
      WHATSAPP_TOKEN: ${WHATSAPP_TOKEN}
      FIREBASE_PROJECT_ID: ${FIREBASE_PROJECT_ID}
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - WayiCar-network

  postgres:
    image: postgis/postgis:16-3.4-alpine  # PostGIS pour les requêtes géospatiales
    restart: unless-stopped
    environment:
      POSTGRES_USER: WayiCar
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: WayiCar
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U WayiCar"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - WayiCar-network

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - WayiCar-network

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/sites:/etc/nginx/sites-enabled:ro
      - certbot-data:/var/www/certbot:ro
      - letsencrypt-data:/etc/letsencrypt:ro
    depends_on:
      - api
    networks:
      - WayiCar-network

volumes:
  postgres-data:
  redis-data:
  certbot-data:
  letsencrypt-data:

networks:
  WayiCar-network:
    driver: bridge
```

### Configuration Nginx

```nginx
# nginx/sites/api.WayiCar.com.conf

server {
    listen 80;
    server_name api.WayiCar.com;

    # Let's Encrypt challenge
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl http2;
    server_name api.WayiCar.com;

    ssl_certificate /etc/letsencrypt/live/api.WayiCar.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.WayiCar.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;

    # Rate limiting Nginx (couche supplémentaire)
    limit_req_zone $binary_remote_addr zone=api:10m rate=30r/s;
    limit_req zone=api burst=50 nodelay;

    # Taille max des uploads (photos véhicules)
    client_max_body_size 10m;

    location / {
        proxy_pass http://api:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;     # WebSocket support
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 120s;                    # Pour les uploads longs
    }
}
```

---

## GitHub Actions — CI/CD

### Pipeline Backend

```yaml
# .github/workflows/backend.yml

name: Backend CI/CD

on:
  push:
    branches: [main, develop]
    paths:
      - 'backend/**'
      - '.github/workflows/backend.yml'

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgis/postgis:16-3.4-alpine
        env:
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
          POSTGRES_DB: WayiCar_test
        ports:
          - 5432:5432
        options: --health-cmd pg_isready --health-interval 10s --health-timeout 5s --health-retries 5
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: backend/package-lock.json

      - name: Install dependencies
        run: npm ci
        working-directory: backend

      - name: Lint
        run: npm run lint
        working-directory: backend

      - name: Type check
        run: npm run build --noEmit
        working-directory: backend

      - name: Unit tests
        run: npm run test
        working-directory: backend
        env:
          NODE_ENV: test
          DATABASE_URL: postgresql://test:test@localhost:5432/WayiCar_test
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: test-secret-for-ci

      - name: Integration tests
        run: npm run test:e2e
        working-directory: backend

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'

    steps:
      - uses: actions/checkout@v4

      - name: Deploy to Hetzner
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.HETZNER_HOST }}
          username: WayiCar
          key: ${{ secrets.HETZNER_SSH_KEY }}
          script: |
            cd /opt/WayiCar
            git pull origin main
            docker compose build api
            docker compose up -d api
            docker compose exec api node dist/database/run-migrations.js
            # Smoke test
            sleep 5
            curl -f http://localhost:3000/health || (echo "Health check failed" && exit 1)
            echo "Deployment successful"
```

### Pipeline Flutter

```yaml
# .github/workflows/flutter.yml

name: Flutter CI

on:
  push:
    branches: [main, develop]
    paths:
      - 'mobile/**'

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: subosito/flutter-action@v2
        with:
          flutter-version: '3.x'
          channel: 'stable'

      - name: Install dependencies
        run: flutter pub get
        working-directory: mobile

      - name: Analyze
        run: flutter analyze
        working-directory: mobile

      - name: Test
        run: flutter test --coverage
        working-directory: mobile

  build-apk:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'

    steps:
      - uses: actions/checkout@v4

      - uses: subosito/flutter-action@v2
        with:
          flutter-version: '3.x'

      - name: Setup signing
        run: |
          echo "${{ secrets.KEYSTORE_BASE64 }}" | base64 -d > android/app/keystore.jks
        working-directory: mobile

      - name: Build APK (release)
        run: |
          flutter build apk --release \
            --obfuscate \
            --split-debug-info=build/debug-info \
            --dart-define=KKIAPAY_PUBLIC_KEY=${{ secrets.KKIAPAY_PUBLIC_KEY }} \
            --dart-define=API_BASE_URL=${{ secrets.API_BASE_URL }}
        working-directory: mobile

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: WayiCar-release-${{ github.sha }}
          path: mobile/build/app/outputs/flutter-apk/app-release.apk
          retention-days: 30
```

---

## Monitoring — Sentry

### NestJS

```typescript
// src/main.ts (ajout Sentry)

import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  integrations: [
    new Sentry.Integrations.Http({ tracing: true }),
    new Sentry.Integrations.Express({ app }),
  ],
});
```

### Flutter

```dart
// lib/main.dart

void main() async {
  await SentryFlutter.init(
    (options) {
      options.dsn = AppConfig.sentryDsn;
      options.environment = AppConfig.isDebug ? 'development' : 'production';
      options.tracesSampleRate = AppConfig.isDebug ? 1.0 : 0.1;
    },
    appRunner: () => runApp(ProviderScope(child: WayiCarApp())),
  );
}
```

---

## Provisionning VPS Hetzner

```bash
# Script d'initialisation du serveur (à exécuter une seule fois)

# 1. Mise à jour système
apt update && apt upgrade -y

# 2. Installation Docker
curl -fsSL https://get.docker.com | sh
usermod -aG docker WayiCar

# 3. Firewall UFW
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable

# 4. Fail2ban (protection brute force SSH)
apt install fail2ban -y
systemctl enable fail2ban

# 5. Dossier application
mkdir -p /opt/WayiCar
chown WayiCar:WayiCar /opt/WayiCar

# 6. Clé SSH pour GitHub Actions (deploy key)
ssh-keygen -t ed25519 -C "github-actions-WayiCar" -f ~/.ssh/github-deploy
# Ajouter la clé publique dans GitHub → Settings → Deploy keys
# Ajouter la clé privée dans GitHub → Secrets → HETZNER_SSH_KEY

# 7. Certificat SSL Let's Encrypt
apt install certbot -y
certbot certonly --standalone -d api.WayiCar.com --email contact@WayiCar.com --agree-tos
# Renouvellement automatique via cron
echo "0 12 * * * root certbot renew --quiet" >> /etc/crontab
```

---

## Backups PostgreSQL

```bash
# /opt/WayiCar/scripts/backup.sh

#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="/opt/backups/WayiCar_${DATE}.sql.gz"

docker compose exec -T postgres pg_dump -U WayiCar WayiCar | gzip > $BACKUP_FILE

# Garder seulement les 7 derniers jours
find /opt/backups -name "WayiCar_*.sql.gz" -mtime +7 -delete

echo "Backup créé : $BACKUP_FILE"

# Cron : backup quotidien à 3h du matin
# 0 3 * * * /opt/WayiCar/scripts/backup.sh >> /var/log/WayiCar-backup.log 2>&1
```

---

## Alertes critiques

```typescript
// Alertes à configurer dans Sentry / monitoring

// 1. Webhook KKiaPay échoue 3 fois → alerte immédiate
// 2. Queue BullMQ bloquée (0 jobs traités depuis 10 min) → alerte
// 3. Taux d'erreur API > 5% sur 5 min → alerte
// 4. Espace disque VPS < 20% → alerte
// 5. RAM > 85% → alerte
// 6. Temps de réponse API médian > 2s → alerte
```
