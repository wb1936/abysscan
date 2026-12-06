import { createHash } from 'node:crypto';

const origin = 'https://demo.abysscan.com';
const marker = '20261109T130837Z';
const expected = new Map([
  ['/ui/abyss/threat-search.js', 'ab0544c65467de3aa02d133a894bf8622fdc32b74b6cfd893ffc8faf5ed9d17a'],
  ['/ui/job/ocean-show.mjs', '16bf5b4f3547485a2e18ac46e1e31def090e1bc15e0e74f5de52dd9981e1587a'],
]);
const checks = [];

for (const [path, expectedSha256] of expected) {
  const url = new URL(path, origin);
  url.searchParams.set('verify', marker);
  const response = await fetch(url, { cache: 'no-store', redirect: 'error' });
  const bytes = Buffer.from(await response.arrayBuffer());
  const actualSha256 = createHash('sha256').update(bytes).digest('hex');
  const contentType = response.headers.get('content-type');
  const cacheControl = response.headers.get('cache-control');
  const ok = response.status === 200
    && actualSha256 === expectedSha256
    && contentType === 'text/javascript; charset=utf-8'
    && cacheControl === 'no-store';
  checks.push({ path, status: response.status, contentType, cacheControl, bytes: bytes.length, expectedSha256, actualSha256, ok });
}

const healthResponse = await fetch(new URL('/api/health', origin), { cache: 'no-store', redirect: 'error' });
const health = await healthResponse.json();
const healthOk = healthResponse.status === 200 && health.ok === true;
const configResponse = await fetch(new URL('/api/threats/config', origin), { cache: 'no-store', redirect: 'error' });
const config = await configResponse.json();
const configOk = configResponse.status === 200 && config.search === true && config.create === true && config.uploads === false;

const report = {
  checkedAt: new Date().toISOString(),
  origin,
  marker,
  assets: checks,
  health: { status: healthResponse.status, body: health, ok: healthOk },
  threatConfig: { status: configResponse.status, body: config, ok: configOk },
};
console.log(JSON.stringify(report, null, 2));
if (!checks.every(check => check.ok) || !healthOk || !configOk) process.exitCode = 1;
