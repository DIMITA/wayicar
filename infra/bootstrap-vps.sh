#!/usr/bin/env bash
# Run as root on a fresh Ubuntu 24 VPS (Hetzner CX31 or similar).
# Usage: ./bootstrap-vps.sh <github-org> <domain> <le-email>
set -euo pipefail

GH_ORG="${1:?github org required}"
DOMAIN="${2:?domain required}"
LE_EMAIL="${3:?letsencrypt email required}"

# 1. base packages
apt-get update
apt-get install -y curl ca-certificates ufw fail2ban

# 2. docker
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 3. firewall
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 4. swap (helps with peak load on small VPS)
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
grep -q '/swapfile' /etc/fstab || echo "/swapfile none swap sw 0 0" >> /etc/fstab

# 5. layout
mkdir -p /opt/carpool
chown -R "$SUDO_USER:$SUDO_USER" /opt/carpool || true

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
