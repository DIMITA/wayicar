# Sprint 1 Plan 5/5 — infrastructure (Docker Compose + Nginx + CI/CD)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the existing production infrastructure (Sprint 0) to deploy `apps/api` and `apps/admin` alongside `apps/web`. Adds Nginx vhosts for `api.carpool.app` and `admin.carpool.app`, extends Docker Compose, updates GitHub Actions to build/push 3 Docker images and SSH-deploy them in parallel.

**Architecture:** Same single Hetzner VPS, same Docker Compose orchestration. 3 new services join the stack: `api` (NestJS), `admin` (Next.js admin), `migrate-sprint1` (one-shot Drizzle migration runner pointing to `@carpool/db/src/migrations/`). Nginx gets two new vhosts behind the same TLS certbot, with `admin.carpool.app` IP-restricted to allowlisted addresses. CI runs lint+test+build for all apps in parallel jobs; deploy builds three Docker images and SSHs to the VPS.

**Depends on:** Plans 1-4 must be complete (apps/api, apps/admin, apps/mobile all exist and build their respective Docker images locally).

**Reference spec:** `docs/superpowers/specs/2026-05-23-sprint-01-design.md` §10

---

## Task 1: Update `infra/docker-compose.yml` (production)

**Files:**
- Modify: `infra/docker-compose.yml`
- Modify: `infra/.env.example`
- Create: `infra/secrets/.gitkeep`

- [ ] **Step 1: Modify `infra/docker-compose.yml`**

Add the three new services (`api`, `admin`, `migrate-sprint1`) alongside the existing `web`, `postgres`, `migrate`, `nginx`, `certbot`, `backup`.

Replace the entire file with this expanded version (preserve all existing services exactly as-is, then append the new ones):

```yaml
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./postgres/bootstrap.sql:/docker-entrypoint-initdb.d/00-bootstrap.sql:ro
    networks: [internal]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      retries: 5

  web:
    image: ${WEB_IMAGE}
    restart: unless-stopped
    environment:
      DATABASE_URL: ${DATABASE_URL}
      TWILIO_ACCOUNT_SID: ${TWILIO_ACCOUNT_SID}
      TWILIO_AUTH_TOKEN: ${TWILIO_AUTH_TOKEN}
      TWILIO_WHATSAPP_FROM: ${TWILIO_WHATSAPP_FROM}
      TWILIO_SMS_FROM: ${TWILIO_SMS_FROM}
      NEXT_PUBLIC_PLAUSIBLE_DOMAIN: ${NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
      NEXT_PUBLIC_APP_URL: ${NEXT_PUBLIC_APP_URL}
      NODE_ENV: production
    depends_on:
      postgres: { condition: service_healthy }
    networks: [internal]
    command: ["sh", "-c", "node /app/apps/web/server.js"]
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O- http://localhost:3000/api/healthcheck || exit 1"]
      interval: 15s
      retries: 5

  migrate:
    image: ${WEB_IMAGE}
    restart: "no"
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      postgres: { condition: service_healthy }
    networks: [internal]
    entrypoint: ["sh", "-c"]
    command:
      - |
        cd /app/apps/web && \
        node -e "const { Pool } = require('pg'); const fs = require('fs'); const p = new Pool({ connectionString: process.env.DATABASE_URL }); (async () => { const sql = fs.readFileSync('./lib/migrations/0000_init.sql', 'utf-8'); try { await p.query(sql); console.log('migration applied'); } catch(e) { if (String(e.message).includes('already exists')) { console.log('schema up to date'); } else { throw e; } } finally { await p.end(); } })()"

  migrate-sprint1:
    image: ${API_IMAGE}
    restart: "no"
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      postgres: { condition: service_healthy }
      migrate: { condition: service_completed_successfully }
    networks: [internal]
    entrypoint: ["sh", "-c"]
    command:
      - |
        node -e "const { Pool } = require('pg'); const fs = require('fs'); const path = require('path'); const dir = '/app/node_modules/@carpool/db/src/migrations'; const p = new Pool({ connectionString: process.env.DATABASE_URL }); (async () => { const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort(); for (const f of files) { const sql = fs.readFileSync(path.join(dir, f), 'utf-8'); try { await p.query(sql); console.log('applied', f); } catch(e) { if (String(e.message).includes('already exists')) { console.log('skip (exists)', f); } else { throw e; } } } await p.end(); })()"

  api:
    image: ${API_IMAGE}
    restart: unless-stopped
    environment:
      NODE_ENV: production
      PORT: 4000
      DATABASE_URL: ${DATABASE_URL}
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET}
      JWT_REFRESH_SECRET: ${JWT_REFRESH_SECRET}
      JWT_ACCESS_TTL: ${JWT_ACCESS_TTL:-900}
      JWT_REFRESH_TTL: ${JWT_REFRESH_TTL:-2592000}
      CLOUDINARY_CLOUD_NAME: ${CLOUDINARY_CLOUD_NAME}
      CLOUDINARY_API_KEY: ${CLOUDINARY_API_KEY}
      CLOUDINARY_API_SECRET: ${CLOUDINARY_API_SECRET}
      FIREBASE_ADMIN_SDK_PATH: /run/secrets/firebase-admin-sdk.json
      TWILIO_ACCOUNT_SID: ${TWILIO_ACCOUNT_SID}
      TWILIO_AUTH_TOKEN: ${TWILIO_AUTH_TOKEN}
      TWILIO_WHATSAPP_FROM: ${TWILIO_WHATSAPP_FROM}
      TWILIO_SMS_FROM: ${TWILIO_SMS_FROM}
      KYC_AGENT_WHATSAPP_NUMBERS: ${KYC_AGENT_WHATSAPP_NUMBERS}
      ADMIN_SERVICE_TOKEN: ${ADMIN_SERVICE_TOKEN}
    secrets:
      - firebase-admin-sdk
    depends_on:
      postgres: { condition: service_healthy }
      migrate-sprint1: { condition: service_completed_successfully }
    networks: [internal]
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O- http://localhost:4000/health || exit 1"]
      interval: 15s
      retries: 5

  admin:
    image: ${ADMIN_IMAGE}
    restart: unless-stopped
    environment:
      NODE_ENV: production
      PORT: 3001
      DATABASE_URL: ${DATABASE_URL}
      NEXTAUTH_URL: https://admin.carpool.app
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET}
      API_BASE_URL: http://api:4000
      ADMIN_SERVICE_TOKEN: ${ADMIN_SERVICE_TOKEN}
    depends_on:
      api: { condition: service_healthy }
    networks: [internal]
    command: ["node", "apps/admin/server.js"]
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O- http://localhost:3001/ || exit 1"]
      interval: 15s
      retries: 5

  nginx:
    image: nginx:1.27-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/sites:/etc/nginx/conf.d:ro
      - letsencrypt:/etc/letsencrypt:ro
      - certbot-webroot:/var/www/certbot:ro
    depends_on: [web, api, admin]
    networks: [internal, external]

  certbot:
    image: certbot/certbot:latest
    restart: unless-stopped
    volumes:
      - letsencrypt:/etc/letsencrypt
      - certbot-webroot:/var/www/certbot
    entrypoint: >
      sh -c "trap exit TERM;
             while :; do
               certbot renew --webroot -w /var/www/certbot --quiet;
               sleep 12h & wait $${!};
             done"

  backup:
    image: postgres:16-alpine
    restart: unless-stopped
    depends_on:
      postgres: { condition: service_healthy }
    volumes:
      - ./postgres/backup.sh:/backup.sh:ro
      - backups:/backups
    environment:
      PGUSER: ${POSTGRES_USER}
      PGPASSWORD: ${POSTGRES_PASSWORD}
      PGDATABASE: ${POSTGRES_DB}
      PGHOST: postgres
    networks: [internal]
    entrypoint: ["sh", "-c", "while true; do /backup.sh; sleep 24h; done"]

volumes:
  postgres-data:
  letsencrypt:
  certbot-webroot:
  backups:

networks:
  internal:
  external:

secrets:
  firebase-admin-sdk:
    file: ./secrets/firebase-admin-sdk.json
```

Key additions :
- `migrate-sprint1` runs after `migrate` (Sprint 0) and applies `@carpool/db/src/migrations/0001_sprint1.sql` (and any future `000X_*.sql`)
- `api` service with all env vars + Docker secret mount for Firebase Admin SDK
- `admin` service with NEXTAUTH config + service token
- `nginx` now depends on `[web, api, admin]`
- Top-level `secrets:` block declares the Firebase admin SDK file source

- [ ] **Step 2: Update `infra/.env.example`**

```env
# Used by docker compose at deploy time on the VPS
POSTGRES_USER=carpool
POSTGRES_PASSWORD=CHANGE_ME_STRONG
POSTGRES_DB=carpool
DATABASE_URL=postgresql://carpool:CHANGE_ME_STRONG@postgres:5432/carpool

# Web (Sprint 0)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=
NEXT_PUBLIC_PLAUSIBLE_DOMAIN=carpool.app
NEXT_PUBLIC_APP_URL=https://carpool.app
WEB_IMAGE=ghcr.io/<github-org>/carpool-web:latest
DOMAIN=carpool.app
LE_EMAIL=ops@carpool.app

# API (Sprint 1)
API_IMAGE=ghcr.io/<github-org>/carpool-api:latest
JWT_ACCESS_SECRET=CHANGE_ME_32_CHARS_RANDOM_STRING_ACCESS
JWT_REFRESH_SECRET=CHANGE_ME_32_CHARS_RANDOM_STRING_REFRESH
JWT_ACCESS_TTL=900
JWT_REFRESH_TTL=2592000
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
KYC_AGENT_WHATSAPP_NUMBERS=
ADMIN_SERVICE_TOKEN=CHANGE_ME_32_CHARS_FOR_ADMIN_PROXY

# Admin (Sprint 1)
ADMIN_IMAGE=ghcr.io/<github-org>/carpool-admin:latest
NEXTAUTH_SECRET=CHANGE_ME_32_CHARS_RANDOM_STRING_NEXTAUTH
SEED_ADMIN_EMAIL=admin@carpool.app
SEED_ADMIN_PASSWORD=CHANGE_ME_STRONG
SEED_ADMIN_NAME=carPool admin
```

- [ ] **Step 3: Create `infra/secrets/.gitkeep`** (placeholder; the actual JSON file is mounted at deploy time)

```bash
mkdir -p infra/secrets
touch infra/secrets/.gitkeep
```

Add to `.gitignore` if not yet:

```
# Production secrets
infra/secrets/*.json
!infra/secrets/.gitkeep
```

(The Firebase Admin SDK file lives at `infra/secrets/firebase-admin-sdk.json` on the VPS — never committed.)

- [ ] **Step 4: Validate compose syntax**

```bash
cd infra
cp -n .env.example .env
sed -i.bak 's/CHANGE_ME[A-Z_]*/test/g; s/<github-org>/test/g' .env
docker compose -f docker-compose.yml config > /dev/null && echo "compose syntax OK"
rm -f .env .env.bak
```

Expected: no errors. (Warning about missing `infra/secrets/firebase-admin-sdk.json` is OK — file only required at runtime.)

- [ ] **Step 5: Commit**

```bash
git add infra/docker-compose.yml infra/.env.example infra/secrets/.gitkeep .gitignore
git commit -m "feat(infra): docker-compose extension for api + admin + Sprint 1 migration"
```

---

## Task 2: Nginx vhosts (api + admin)

**Files:**
- Create: `infra/nginx/sites/api.conf`
- Create: `infra/nginx/sites/admin.conf`

- [ ] **Step 1: Create `infra/nginx/sites/api.conf`**

```nginx
# HTTP → HTTPS redirect + ACME challenge passthrough
server {
  listen 80;
  server_name api.carpool.app;

  location /.well-known/acme-challenge/ {
    root /var/www/certbot;
  }

  location / {
    return 301 https://$host$request_uri;
  }
}

server {
  listen 443 ssl http2;
  server_name api.carpool.app;

  ssl_certificate     /etc/letsencrypt/live/api.carpool.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/api.carpool.app/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;
  ssl_prefer_server_ciphers on;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;
  add_header Access-Control-Allow-Origin "https://carpool.app" always;
  add_header Access-Control-Allow-Methods "GET, POST, PATCH, DELETE, OPTIONS" always;
  add_header Access-Control-Allow-Headers "Authorization, Content-Type" always;

  client_max_body_size 10m;

  if ($request_method = 'OPTIONS') {
    return 204;
  }

  location / {
    proxy_pass http://api:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
  }
}
```

- [ ] **Step 2: Create `infra/nginx/sites/admin.conf`**

```nginx
# HTTP → HTTPS redirect + ACME challenge passthrough
server {
  listen 80;
  server_name admin.carpool.app;

  location /.well-known/acme-challenge/ {
    root /var/www/certbot;
  }

  location / {
    return 301 https://$host$request_uri;
  }
}

server {
  listen 443 ssl http2;
  server_name admin.carpool.app;

  ssl_certificate     /etc/letsencrypt/live/admin.carpool.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/admin.carpool.app/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;

  # IP allowlist — adjust to your team's actual IPs
  # Office Cotonou (example):
  # allow 41.x.x.x;
  # Backup / VPN (example):
  # allow 197.x.x.x;
  # For initial setup, allow any (REMOVE before public DNS):
  allow all;

  client_max_body_size 2m;

  location / {
    proxy_pass http://admin:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 30s;
  }
}
```

Note the `allow all;` placeholder — **must be replaced by actual IPs before production traffic**. This is documented as a manual operational step.

- [ ] **Step 3: Commit**

```bash
git add infra/nginx/sites
git commit -m "feat(infra): nginx vhosts for api.carpool.app + admin.carpool.app"
```

---

## Task 3: GitHub Actions CI workflow (4 jobs in parallel)

**Files:**
- Modify: `.github/workflows/ci.yml`

- [ ] **Step 1: Replace `.github/workflows/ci.yml`**

```yaml
name: ci

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test-web:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: carpool
          POSTGRES_PASSWORD: carpool
          POSTGRES_DB: carpool
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U carpool -d carpool"
          --health-interval 5s --health-timeout 5s --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9.12.0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile

      - name: Apply migrations
        env: { PGPASSWORD: carpool }
        run: |
          psql -h localhost -U carpool -d carpool -f infra/postgres/bootstrap.sql
          psql -h localhost -U carpool -d carpool -f packages/db/src/migrations/0000_init.sql
          psql -h localhost -U carpool -d carpool -f packages/db/src/migrations/0001_sprint1.sql

      - run: pnpm --filter @carpool/web lint
      - run: pnpm --filter @carpool/web typecheck
      - run: pnpm --filter @carpool/web test
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool

      - run: pnpm exec playwright install --with-deps chromium
        working-directory: apps/web
      - run: pnpm --filter @carpool/web build
      - run: pnpm --filter @carpool/web test:e2e
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool

      - if: failure()
        uses: actions/upload-artifact@v4
        with: { name: playwright-web, path: apps/web/playwright-report/ }

  test-api:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: carpool
          POSTGRES_PASSWORD: carpool
          POSTGRES_DB: carpool
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U carpool -d carpool"
          --health-interval 5s --health-timeout 5s --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9.12.0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile

      - name: Apply migrations
        env: { PGPASSWORD: carpool }
        run: |
          psql -h localhost -U carpool -d carpool -f infra/postgres/bootstrap.sql
          psql -h localhost -U carpool -d carpool -f packages/db/src/migrations/0000_init.sql
          psql -h localhost -U carpool -d carpool -f packages/db/src/migrations/0001_sprint1.sql

      - run: pnpm --filter @carpool/api lint
      - run: pnpm --filter @carpool/api typecheck
      - run: pnpm --filter @carpool/api build
      - run: pnpm --filter @carpool/api test
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool
          JWT_ACCESS_SECRET: ci_secret_min_32_chars_aaaaaaaaaa
          JWT_REFRESH_SECRET: ci_secret_min_32_chars_bbbbbbbbbb
          CLOUDINARY_CLOUD_NAME: demo
          CLOUDINARY_API_KEY: k
          CLOUDINARY_API_SECRET: s
          FIREBASE_ADMIN_SDK_JSON: '{"type":"service_account","project_id":"carpool-1da16"}'
          TWILIO_ACCOUNT_SID: AC
          TWILIO_AUTH_TOKEN: t
          TWILIO_WHATSAPP_FROM: whatsapp:+1
          TWILIO_SMS_FROM: '+1'
          ADMIN_SERVICE_TOKEN: ci_token_min_32_chars_cccccccccccc

      - run: pnpm --filter @carpool/api test:e2e
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool
          JWT_ACCESS_SECRET: ci_secret_min_32_chars_aaaaaaaaaa
          JWT_REFRESH_SECRET: ci_secret_min_32_chars_bbbbbbbbbb
          CLOUDINARY_CLOUD_NAME: demo
          CLOUDINARY_API_KEY: k
          CLOUDINARY_API_SECRET: s
          FIREBASE_ADMIN_SDK_JSON: '{"type":"service_account","project_id":"carpool-1da16"}'
          TWILIO_ACCOUNT_SID: AC
          TWILIO_AUTH_TOKEN: t
          TWILIO_WHATSAPP_FROM: whatsapp:+1
          TWILIO_SMS_FROM: '+1'
          ADMIN_SERVICE_TOKEN: ci_token_min_32_chars_cccccccccccc

  test-admin:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9.12.0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @carpool/admin lint
      - run: pnpm --filter @carpool/admin typecheck
      - run: pnpm --filter @carpool/admin test
      - run: pnpm --filter @carpool/admin build

  test-mobile:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: subosito/flutter-action@v2
        with:
          flutter-version: '3.27.x'
          channel: stable
      - run: flutter --version
      - working-directory: apps/mobile
        run: flutter pub get
      - working-directory: apps/mobile
        run: flutter analyze
      - working-directory: apps/mobile
        run: flutter test
```

- [ ] **Step 2: Smoke test workflow (locally if act is installed, or just YAML lint)**

```bash
cat .github/workflows/ci.yml | python3 -c "import sys, yaml; yaml.safe_load(sys.stdin)" && echo "YAML OK"
```

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: extend workflow with test-api + test-admin + test-mobile jobs"
```

---

## Task 4: GitHub Actions deploy workflow + Hetzner first-time setup

**Files:**
- Modify: `.github/workflows/deploy.yml`
- Modify: `infra/bootstrap-vps.sh` (add admin + api setup steps to NEXT STEPS block)
- Create: `infra/setup-certs-sprint1.sh` (helper script for acquiring certs for new domains)

- [ ] **Step 1: Replace `.github/workflows/deploy.yml`**

```yaml
name: deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: deploy
  cancel-in-progress: false

jobs:
  build-web:
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    outputs:
      image: ${{ steps.meta.outputs.tags }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository_owner }}/carpool-web
          tags: |
            type=raw,value=latest
            type=sha,prefix=sha-
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: apps/web/Dockerfile
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  build-api:
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/metadata-action@v5
        id: meta
        with:
          images: ghcr.io/${{ github.repository_owner }}/carpool-api
          tags: |
            type=raw,value=latest
            type=sha,prefix=sha-
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: apps/api/Dockerfile
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  build-admin:
    runs-on: ubuntu-latest
    permissions: { contents: read, packages: write }
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/metadata-action@v5
        id: meta
        with:
          images: ghcr.io/${{ github.repository_owner }}/carpool-admin
          tags: |
            type=raw,value=latest
            type=sha,prefix=sha-
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: apps/admin/Dockerfile
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy:
    needs: [build-web, build-api, build-admin]
    runs-on: ubuntu-latest
    steps:
      - name: SSH deploy
        uses: appleboy/ssh-action@v1.2.0
        with:
          host: ${{ secrets.HETZNER_HOST }}
          username: ${{ secrets.HETZNER_USER }}
          key: ${{ secrets.HETZNER_SSH_KEY }}
          script: |
            cd /opt/carpool
            docker compose pull web api admin migrate migrate-sprint1
            docker compose run --rm migrate
            docker compose run --rm migrate-sprint1
            docker compose up -d web api admin
            sleep 6
            docker compose exec -T web wget -q -O- http://localhost:3000/api/healthcheck
            docker compose exec -T api wget -q -O- http://localhost:4000/health
            docker compose exec -T admin wget -q -O- http://localhost:3001/
```

- [ ] **Step 2: Update `infra/bootstrap-vps.sh`** — modify the `NEXT STEPS` block to include the new domains and the Firebase secret file step

Find the `cat <<EOF` block at the end of `bootstrap-vps.sh`. Replace it with:

```bash
cat <<EOF

NEXT STEPS (manual on the VPS):
1. cd /opt/carpool
2. git clone https://github.com/${GH_ORG}/carpool.git .
3. cp infra/.env.example infra/.env
4. Edit infra/.env with secrets:
   - POSTGRES_PASSWORD (strong)
   - TWILIO_* (from Twilio console)
   - JWT_ACCESS_SECRET + JWT_REFRESH_SECRET (32+ char random — generate with: openssl rand -base64 32)
   - CLOUDINARY_* (from Cloudinary dashboard)
   - KYC_AGENT_WHATSAPP_NUMBERS (comma-separated +229...)
   - ADMIN_SERVICE_TOKEN (32+ char random)
   - NEXTAUTH_SECRET (32+ char random)
   - SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD (you choose)
   - DOMAIN=${DOMAIN}
   - WEB_IMAGE=ghcr.io/${GH_ORG}/carpool-web:latest
   - API_IMAGE=ghcr.io/${GH_ORG}/carpool-api:latest
   - ADMIN_IMAGE=ghcr.io/${GH_ORG}/carpool-admin:latest
5. Place Firebase Admin SDK JSON at infra/secrets/firebase-admin-sdk.json:
   - Get the file from Firebase Console → Project Settings → Service Accounts → Generate new private key
   - scp the file to /opt/carpool/infra/secrets/firebase-admin-sdk.json
   - chmod 600 infra/secrets/firebase-admin-sdk.json
6. docker login ghcr.io  (paste a PAT with read:packages)
7. Point DNS A records for ${DOMAIN}, api.${DOMAIN}, admin.${DOMAIN} → this host
8. First HTTP-only Nginx run + cert acquisition for all 3 domains:
     cd infra && docker compose pull
     docker compose up -d postgres
     docker compose run --rm migrate
     docker compose run --rm migrate-sprint1
     docker compose up -d web api admin
     docker compose run --rm certbot certonly --webroot -w /var/www/certbot \\
       -d ${DOMAIN} -d www.${DOMAIN} -d api.${DOMAIN} -d admin.${DOMAIN} \\
       --email ${LE_EMAIL} --agree-tos --no-eff-email
     docker compose up -d nginx certbot backup
9. Seed the first admin:
     docker compose exec admin sh -c 'cd /app/apps/admin && DATABASE_URL=\$DATABASE_URL SEED_ADMIN_EMAIL=\$SEED_ADMIN_EMAIL SEED_ADMIN_PASSWORD=\$SEED_ADMIN_PASSWORD SEED_ADMIN_NAME=\$SEED_ADMIN_NAME node scripts/seed-admin.js'
10. Set admin allowlist: edit infra/nginx/sites/admin.conf, replace 'allow all;' with your team's IPs, then docker compose restart nginx
11. Tail logs: docker compose logs -f
EOF
```

- [ ] **Step 3: Create `infra/setup-certs-sprint1.sh`** (helper for cert acquisition on existing VPS)

```bash
#!/usr/bin/env bash
# Run from /opt/carpool ON THE VPS after deploying api + admin for the first time
# Requires DNS A records already pointing to this host for api.* and admin.*
set -euo pipefail

DOMAIN="${1:?domain required, e.g. carpool.app}"
LE_EMAIL="${2:?letsencrypt email required}"

cd "$(dirname "$0")"

# 1. Make sure nginx is using a temporary HTTP-only config that can serve ACME challenges.
#    The current nginx/sites/*.conf will fail to start without the certs.
#    Workaround: temporarily rename the *.conf for api/admin so nginx skips them.
mv nginx/sites/api.conf nginx/sites/api.conf.disabled || true
mv nginx/sites/admin.conf nginx/sites/admin.conf.disabled || true
docker compose restart nginx

# 2. Acquire certs for new subdomains
docker compose run --rm certbot certonly --webroot -w /var/www/certbot \
  -d "api.$DOMAIN" -d "admin.$DOMAIN" \
  --email "$LE_EMAIL" --agree-tos --no-eff-email

# 3. Restore vhosts + reload nginx
mv nginx/sites/api.conf.disabled nginx/sites/api.conf
mv nginx/sites/admin.conf.disabled nginx/sites/admin.conf
docker compose restart nginx

echo "Done. https://api.$DOMAIN and https://admin.$DOMAIN should now serve over TLS."
```

Make it executable:

```bash
chmod +x infra/setup-certs-sprint1.sh
```

- [ ] **Step 4: YAML lint**

```bash
cat .github/workflows/deploy.yml | python3 -c "import sys, yaml; yaml.safe_load(sys.stdin)" && echo "YAML OK"
bash -n infra/setup-certs-sprint1.sh && echo "bash syntax OK"
```

- [ ] **Step 5: Commit**

```bash
git add .github/workflows/deploy.yml infra/bootstrap-vps.sh infra/setup-certs-sprint1.sh
git commit -m "ci: deploy workflow build/push 3 images + cert helper for new subdomains"
```

---

## Acceptance criteria summary

- `infra/docker-compose.yml` orchestrates `web + api + admin + migrate + migrate-sprint1 + nginx + certbot + backup + postgres`
- `migrate-sprint1` applies `packages/db/src/migrations/0001_sprint1.sql` after the Sprint 0 migration completes
- Firebase Admin SDK mounted as Docker secret (`infra/secrets/firebase-admin-sdk.json`)
- Nginx vhosts for `api.carpool.app` (CORS configured) and `admin.carpool.app` (IP allowlist placeholder)
- `docker compose config` validates without errors
- CI workflow has 4 parallel jobs (web, api, admin, mobile) all passing
- Deploy workflow builds 3 Docker images, pushes to GHCR, SSH-deploys to Hetzner with health checks
- `bootstrap-vps.sh` updated with Sprint 1 next-steps including all new env vars + Firebase secret + admin seed
- `setup-certs-sprint1.sh` helper added for retroactive cert acquisition on existing VPS
- Production-ready : SSL on all 3 domains, IP allowlist on admin, secrets via Docker secrets

---

## Post-deployment manual checks (after first deploy)

- [ ] DNS A records resolve for `carpool.app`, `api.carpool.app`, `admin.carpool.app`
- [ ] `curl -s https://api.carpool.app/health` returns `{"ok":true,...}`
- [ ] `curl -s https://admin.carpool.app/` returns 200 (redirects to /login)
- [ ] Seed admin login at `https://admin.carpool.app/login` works with `SEED_ADMIN_EMAIL` + `SEED_ADMIN_PASSWORD`
- [ ] Mobile app (release APK) connects to `https://api.carpool.app` — phone OTP arrives via Twilio SMS, JWT issued
- [ ] User submits KYC → photos appear in Cloudinary `kyc/<userId>/` folder
- [ ] Agent approves KYC in admin → user receives FCM push (verify on device) + WhatsApp fallback
- [ ] Replace `allow all;` in `admin.conf` with real team IPs, reload nginx

---

*Plan 5/5 — exécuter en dernier, après les Plans 1-4. Marque la fin du Sprint 1.*
