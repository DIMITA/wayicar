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
