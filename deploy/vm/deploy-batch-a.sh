#!/usr/bin/env bash
# Deploy batch A (2026-12-06): robots.txt fix, jam-challenge meta live, new content pages,
# brand unification, llms.txt, sitemap lastmod. Run ON THE VM as root.
#
# The VM already has /root/detonation-ocean-src from the original deploy. This script:
#   1. updates that checkout from a local bundle (scp'd separately),
#   2. runs setup.sh --no-http-redirect-free re-run BUT SKIPS the ufw reset,
#      so we do NOT re-lock SSH.
#
# SAFETY: setup.sh resets ufw and re-applies --operator-ip. Re-running it with the same
# operator IP is safe (the operator's IP is the one already allowed). If the operator's
# public IP has changed since the first install, DO NOT run setup.sh's firewall step;
# use the manual file copy below instead.
set -euo pipefail

SRC=/root/detonation-ocean-src
APP=/opt/detonation-ocean

echo "== 1. Sync changed files into the live checkout =="
# Everything this batch touched:
for f in \
  ui/abyss/index.html index.html ui/abyss/manifest.json ui/bestiary/bestiary.js \
  about.html bestiary.html \
  malware-sandbox.html severity-scoring.html sample-report.html incident-response.html \
  pricing.html privacy.html compare.html \
  compare/vmray.html compare/any-run.html compare/joe-sandbox.html compare/cuckoo-cape.html \
  server.mjs \
  deploy/vm/Caddyfile deploy/vm/www/robots.txt deploy/vm/www/llms.txt deploy/vm/www/sitemap.xml; do
  mkdir -p "$SRC/$(dirname "$f")"
  cp -f "/root/deploy-batch-a/$f" "$SRC/$f"
done

echo "== 2. Sync into /opt (same exclusions as setup.sh) =="
rsync -aO --delete \
  --exclude=/.git --exclude=/.planning --exclude=/.cache --exclude=/.pi --exclude=/.codex --exclude=/.playwright-mcp \
  --exclude=/.ruff_cache --exclude=node_modules --exclude=__pycache__ --exclude=/deploy/detonation/images.lock.json \
  "$SRC"/ "$APP"/

echo "== 3. Render + install the Caddyfile (robots.txt and llms.txt are now file-served) =="
HOST=$(grep -oP '(?<=--host )\S+' /root/.abysscan-install-args 2>/dev/null || true)
# The original install recorded its flags; if missing, derive the host from the live Caddyfile.
if [ -z "$HOST" ]; then HOST=$(awk '/^# ALIASES-BEGIN$/{exit} /^[a-z0-9.-]+\ \{$/{print $1; exit}' /etc/caddy/Caddyfile | tr -d ' {'); fi
echo "host: $HOST"
sed -e "s|__PUBLIC_HOST__|$HOST|g" -e "s|__TLS__||" -e "s|__GLOBAL_OPTION__||" "$SRC/deploy/vm/Caddyfile" > /tmp/Caddyfile.new
# Restore the alias block with the real alias hosts (www/demo redirect to the main host).
python3 - <<'PYEOF'
import re
s = open('/tmp/Caddyfile.new').read()
if '__ALIASES__' in s:
    s = re.sub(r'# ALIASES-BEGIN.*# ALIASES-END\n',
               '# ALIASES-BEGIN\n# Other host names keep working: they redirect to the main host with the same path and query.\nwww.abysscan.com, demo.abysscan.com {\n\tredir https://abysscan.com{uri} permanent\n}\n# ALIASES-END\n',
               s, flags=re.S)
    open('/tmp/Caddyfile.new','w').write(s)
    print('alias block restored')
PYEOF
caddy validate --adapter caddyfile --config /tmp/Caddyfile.new
install_if_different() { # install_if_different SRC DEST MODE: copy when content differs
  if ! cmp -s "$1" "$2" 2>/dev/null; then install -m "$3" -o root -g root "$1" "$2"; return 0; fi
  return 1
}
install_if_different /tmp/Caddyfile.new /etc/caddy/Caddyfile 0644 && echo "Caddyfile updated"
# www files
for f in robots.txt llms.txt sitemap.xml; do
  install_if_different "$SRC/deploy/vm/www/$f" "/var/www/abysscan/$f" 0644 && echo "www/$f updated"
done

echo "== 4. Restart services =="
systemctl restart caddy
systemctl restart detonation-ocean
sleep 2
systemctl is-active caddy detonation-ocean

echo "== 5. Verify =="
curl -fsS https://$HOST/api/health && echo
curl -fsS https://$HOST/robots.txt | head -3
curl -fsSI https://$HOST/ | grep -iE "HTTP/|content-type" | head -2
for p in /malware-sandbox /severity-scoring /sample-report /incident-response /pricing /privacy /compare /compare/vmray /compare/any-run /compare/joe-sandbox /compare/cuckoo-cape /llms.txt /sitemap.xml; do
  code=$(curl -s -o /dev/null -w "%{http_code}" https://$HOST$p); echo "$code $p"
done
curl -fsS https://$HOST/ | grep -o 'jam-challenge' | head -1
echo "== done =="
