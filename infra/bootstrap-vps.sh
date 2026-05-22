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

NEXT STEPS (manual):
1. cd /opt/carpool
2. git clone https://github.com/${GH_ORG}/carpool.git .
3. cp infra/.env.example infra/.env
4. edit infra/.env with secrets (Twilio, POSTGRES_PASSWORD, DOMAIN=${DOMAIN}, WEB_IMAGE=ghcr.io/${GH_ORG}/carpool-web:latest)
5. docker login ghcr.io  (paste a PAT with read:packages)
6. point DNS A record for ${DOMAIN} to this host
7. First HTTP-only Nginx run + cert acquisition:
     cd infra && docker compose pull
     docker compose up -d postgres migrate web
     docker compose run --rm certbot certonly --webroot -w /var/www/certbot \\
       -d ${DOMAIN} -d www.${DOMAIN} \\
       --email ${LE_EMAIL} --agree-tos --no-eff-email
     docker compose up -d nginx certbot backup
8. tail logs: docker compose logs -f
EOF
