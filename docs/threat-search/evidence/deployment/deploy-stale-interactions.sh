#!/usr/bin/env bash
# Static UI safety patch. Run as root: bash /root/deploy-stale-interactions-<TS>.sh <TS>
# Existing UI routes read file bytes per request; no service restart is needed.
set -euo pipefail
TS="${1:?deployment marker required}"
[[ "$TS" =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || { echo "STOP: invalid deployment marker"; exit 2; }
APP=/opt/detonation-ocean
NEW_SEARCH="/root/stale-search-$TS.js"
NEW_SHOW="/root/stale-ocean-show-$TS.mjs"
BACKUP="/root/backup-pre-stale-$TS.tgz"
MANIFEST_TMP="ui/abyss/manifest.json.tmp-$TS"
export MANIFEST_TMP

exec 9>/root/deploy.lock
flock -n 9 || { echo "STOP: another deploy holds /root/deploy.lock"; exit 3; }
cd "$APP"
[ ! -e "$BACKUP" ] && [ ! -e "$MANIFEST_TMP" ] || { echo "STOP: backup/temp path already exists"; exit 4; }
for file in ui/abyss/threat-search.js ui/job/ocean-show.mjs ui/abyss/manifest.json; do
  [ -f "$file" ] && [ ! -L "$file" ] || { echo "STOP: target is not a regular file: $file"; exit 5; }
done
[ -f "$NEW_SEARCH" ] && [ ! -L "$NEW_SEARCH" ] && [ -f "$NEW_SHOW" ] && [ ! -L "$NEW_SHOW" ] || { echo "STOP: staged sources must be regular files"; exit 6; }
echo "f504733cc0f73738abfc3b23e9a587e2a1411d1c1ed59f5f88dab46dcdf165df  ui/abyss/threat-search.js" | sha256sum --quiet -c - || { echo "STOP: live threat-search.js changed since the checked snapshot"; exit 5; }
echo "e11358a627e1826295bc8b94562cb3c5e31929bca04cda3ac41df8874dbf1e06  ui/job/ocean-show.mjs" | sha256sum --quiet -c - || { echo "STOP: live ocean-show.mjs changed since the checked snapshot"; exit 5; }
echo "5e118e93be1e410d5244ff238b6a97dc3b3aa490d6226fcd6846a2dc3d7ded22  ui/abyss/manifest.json" | sha256sum --quiet -c - || { echo "STOP: live manifest changed since the checked snapshot"; exit 5; }
echo "ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a  $NEW_SEARCH" | sha256sum --quiet -c - || { echo "STOP: staged threat-search.js hash differs"; exit 6; }
echo "16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a  $NEW_SHOW" | sha256sum --quiet -c - || { echo "STOP: staged ocean-show.mjs port hash differs"; exit 6; }

tar czf "$BACKUP" ui/abyss/threat-search.js ui/job/ocean-show.mjs ui/abyss/manifest.json
[ "$(tar tzf "$BACKUP" | grep -v '/$' | wc -l)" -eq 3 ] || { echo "STOP: backup incomplete"; exit 7; }
rollback() {
  echo "ROLLBACK: $1"
  rm -f "$APP/$MANIFEST_TMP"
  tar --no-same-owner -xzf "$BACKUP" -C "$APP"
  for i in {1..10}; do
    if curl -fsS http://127.0.0.1:4173/api/health | grep -q '"ok":true'; then break; fi
    sleep 2
  done
  echo "$(date -u +%FT%TZ) stale interaction deploy: FAILED ($1), restored $BACKUP" >> /root/deploy-log.txt || true
  exit 8
}

# Install the optional-signal show first; the old caller remains compatible during the short mixed-version window.
install -m 644 "$NEW_SHOW" ui/job/ocean-show.mjs || rollback "install ocean-show.mjs"
install -m 644 "$NEW_SEARCH" ui/abyss/threat-search.js || rollback "install threat-search.js"
node <<'NODE' || rollback "manifest entry update"
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = 'ui/abyss/manifest.json';
const manifest = JSON.parse(fs.readFileSync(path, 'utf8'));
const entries = manifest.files.filter(file => file.path === 'ui/abyss/threat-search.js');
if (entries.length !== 1 || entries[0].sha256 !== 'f504733cc0f73738abfc3b23e9a587e2a1411d1c1ed59f5f88dab46dcdf165df' || entries[0].bytes !== 12867) throw new Error('unexpected live threat-search manifest entry');
const source = fs.readFileSync('ui/abyss/threat-search.js');
const sha256 = crypto.createHash('sha256').update(source).digest('hex');
if (sha256 !== 'ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a' || source.length !== 17451) throw new Error('installed threat-search.js verification failed');
entries[0].sha256 = sha256;
entries[0].bytes = source.length;
const temp = process.env.MANIFEST_TMP;
if (!temp || fs.existsSync(temp)) throw new Error('manifest temp path unavailable');
const mode = fs.statSync(path).mode & 0o777;
fs.writeFileSync(temp, JSON.stringify(manifest, null, 2) + '\n', { mode });
fs.renameSync(temp, path);
NODE
node -e 'const fs=require("node:fs"),m=JSON.parse(fs.readFileSync("ui/abyss/manifest.json","utf8")),e=m.files.find(x=>x.path==="ui/abyss/threat-search.js");if(e?.sha256!=="ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a"||e.bytes!==17451)process.exit(1);' || rollback "manifest entry verification"
sudo -u detonation node --input-type=module -e "import { loadAbyssAssets } from 'file://$APP/backend/abyss-assets.mjs'; const assets=loadAbyssAssets('$APP'); if (!assets.has('/ui/abyss/threat-search.js')) process.exit(2); console.log('renderer manifest verified:', assets.size, 'assets');" || rollback "next-startup renderer integrity"
health_ok=0
for i in {1..10}; do
  if curl -fsS http://127.0.0.1:4173/api/health | grep -q '"ok":true'; then health_ok=1; break; fi
  sleep 2
done
[ "$health_ok" -eq 1 ] || rollback "health"
systemctl is-active --quiet detonation-ocean || rollback "service not active"
curl -fsS http://127.0.0.1:4173/api/threats/config | grep -q '"search":true' || rollback "threat search config"
curl -fsS http://127.0.0.1:4173/api/threats/config | grep -q '"create":true' || rollback "threat create config"
SEARCH_URL="http://127.0.0.1:4173/ui/abyss/threat-search.js?deploy=$TS"
SHOW_URL="http://127.0.0.1:4173/ui/job/ocean-show.mjs?deploy=$TS"
curl -fsS "$SEARCH_URL" | sha256sum | grep -q 'ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a' || rollback "search module not served exactly"
curl -fsS "$SHOW_URL" | sha256sum | grep -q '16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a' || rollback "show module not served exactly"
check_headers() {
  local headers="$1"
  grep -qi '^Content-Type: text/javascript; charset=utf-8' <<<"$headers" && grep -qi '^Cache-Control: no-store' <<<"$headers"
}
check_headers "$(curl -fsS -D - -o /dev/null "$SEARCH_URL")" || rollback "search response headers"
check_headers "$(curl -fsS -D - -o /dev/null "$SHOW_URL")" || rollback "show response headers"
echo "$(date -u +%FT%TZ) synchronous stale-interaction guards and show-start cancellation (ui/abyss/threat-search.js + manifest entry, ui/job/ocean-show.mjs; static, no restart); backup $BACKUP" >> /root/deploy-log.txt || echo "WARN: deploy log append failed" >&2
echo DEPLOYED
