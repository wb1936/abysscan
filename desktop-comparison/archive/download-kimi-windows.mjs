// Mirrors the public static assets of two Kimi-hosted Windows 11 pages for PRIVATE local evaluation.
// Original bytes are kept unchanged (no adapters). The kimi.com analytics seed script is not downloaded.
// Usage: node download-kimi-windows.mjs  (needs playwright-core resolvable from NODE_PATH or cwd)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(process.env.PLAYWRIGHT_CORE_FROM || import.meta.url);
const { chromium } = require('playwright-core');
const root = path.dirname(fileURLToPath(import.meta.url));
const fetchDate = new Date().toISOString();
const sites = [
  { slug: 'kimi-windows11', base: 'https://windows11.kimi.page/' },
  { slug: 'kimi-win11', base: 'https://win11.kimi.page/' },
];
const skip = /(^|\.)kimi\.com$|google-analytics|googletagmanager|sentry|hotjar|clarity\.ms/;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXE });
for (const site of sites) {
  const directory = path.join(root, 'previews', site.slug);
  if (fs.existsSync(directory)) throw Error(site.slug + ' already exists; refusing overwrite');
  const seen = new Set([site.base]);
  const external = new Set();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: [] })).newPage();
  page.on('request', request => {
    const url = new URL(request.url());
    if (!/^https?:$/.test(url.protocol)) return;
    if (url.origin === new URL(site.base).origin) seen.add(url.href.split('#')[0]);
    else external.add(url.href);
  });
  await page.route(url => skip.test(new URL(url).hostname), route => route.abort());
  await page.goto(site.base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(4000);
  // Exercise lazy asset paths (wallpaper/app images) by opening the Start menu and clicking around is done later by the
  // explorer script; here also scan fetched CSS/JS text for same-origin asset references.
  fs.mkdirSync(directory, { recursive: true });
  const files = [];
  const queue = [...seen];
  const done = new Set();
  const refPattern = /["'`(]((?:\.\/)?[\w\-./%]+\.(?:png|jpe?g|webp|svg|gif|woff2?|ttf|otf|mp3|ogg|wav|mp4|webm|ico|avif))["'`)]/g;
  while (queue.length) {
    const url = queue.shift();
    if (done.has(url)) continue;
    done.add(url);
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) { console.warn('skip', response.status, url); continue; }
    const data = Buffer.from(await response.arrayBuffer());
    const relative = url === site.base ? 'original.html' : decodeURIComponent(new URL(url).pathname.slice(1));
    const target = path.join(directory, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data, { flag: 'wx' });
    files.push({ file: relative, url, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
    if (/\.(css|js)$/.test(relative)) {
      for (const match of data.toString('utf8').matchAll(refPattern)) {
        const next = new URL(match[1], relative.endsWith('.css') ? url : site.base).href;
        if (!done.has(next)) queue.push(next);
      }
    }
  }
  fs.writeFileSync(path.join(directory, 'provenance.json'), JSON.stringify({
    site: site.base,
    fetchDate,
    license: 'No license verified. No LICENSE, README or source repository found for this Kimi-published page. Treat all code and artwork as all-rights-reserved; private local evaluation only, no redistribution.',
    omitted: ['https://www.kimi.com/sdk-seed.js (Kimi analytics/watermark seed script, intentionally not downloaded)'],
    externalRequestsObservedOnLoad: [...external].sort(),
    adaptations: 'None. Files are original bytes. original.html is the served index.html; a local adapter copy (local.html) is written separately if one is needed.',
    files,
  }, null, 2), { flag: 'wx' });
  console.log(site.slug, JSON.stringify({ files: files.length, bytes: files.reduce((sum, f) => sum + f.bytes, 0), external: [...external] }));
  await page.context().close();
}
await browser.close();
