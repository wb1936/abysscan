// The main menu's threat search panel mounts under the hero premise and runs independently of the upload panel.
// Browser checks use a loopback server with mocked web lookups and an intercepted upload; no sample is executed.
// The full search, research and create flow is tools/e2e/threat-search-e2e.mjs.
// Runs in headless Chromium against a real loopback server (same lookup as tests/detonation-server-pages.test.mjs); without
// playwright-core and Chromium the browser tests are skipped.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { createDetonationRoutes } from '../backend/detonation/routes.mjs';
import { createAppServer } from '../server.mjs';
import { createThreatRoutes } from '../backend/threats/routes.mjs';
import { createParallelClient } from '../backend/threats/parallel.mjs';
import { createThreatStore } from '../backend/threats/store.mjs';
import { createInferenceClient } from '../backend/detonation/inference.mjs';
import { loadBase } from '../backend/detonation/ocean-state.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as mock from './fixtures/threats/mock.mjs';

const ZEUS_URL = '/desktop.html?job=fish-b20&os=windows';
const controller = { oceanView: () => ({ batchAt: null, schools: [], creatures: [] }), stop() {} };

// No PARALLEL_API_KEY: threat search is off and says so. The second server has a mocked web check that names Zeus.
const offRoutes = createThreatRoutes({
  parallel: createParallelClient({ env: {} }), inference: createInferenceClient({ env: {} }), writer: null,
  store: createThreatStore({ dir: mkdtempSync(join(tmpdir(), 'ts-panel-off-')) }), base: loadBase(),
});
const server = createAppServer({ detonation: createDetonationRoutes({ controller, env: {} }), production: false, threats: offRoutes });
const zeusFetch = mock.mockFetch({
  decision: mock.decisionAnswer({ citations: [{ url: 'https://www.cisa.gov/zeus', title: 'Zeus banking trojan (Zbot)', excerpts: ['Zeus, also called Zbot, stole online banking credentials.'] }] }),
  inference: { '[threat-resolve]': JSON.stringify({ match: 'one', name: 'Zeus', date: '2007', summary: 'A banking trojan first seen in 2007. It stole online banking credentials.', aliases: ['Zbot'] }) },
});
const zeusEnv = { PARALLEL_API_KEY: mock.PARALLEL_TEST_KEY, ...mock.INFERENCE_ENV };
const zeusServer = createAppServer({
  detonation: createDetonationRoutes({ controller, env: {} }), production: false,
  threats: createThreatRoutes({
    parallel: createParallelClient({ env: zeusEnv, fetchImpl: zeusFetch.fetchImpl }), inference: createInferenceClient({ env: zeusEnv, fetchImpl: zeusFetch.fetchImpl }),
    writer: null, store: createThreatStore({ dir: mkdtempSync(join(tmpdir(), 'ts-panel-zeus-')) }), base: loadBase(),
  }),
});
let zeusBase;
let base;
let browser;
let unavailable;

async function launchBrowser() {
  try {
    const require = createRequire(import.meta.url);
    const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'C:/Temp/pw-kimi/node_modules/playwright-core');
    const shell = 'C:/Users/warcr/AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe';
    const full = 'C:/Users/warcr/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
    const executablePath = process.env.CHROME_PATH || (existsSync(shell) ? shell : existsSync(full) ? full : undefined);
    return { browser: await chromium.launch(executablePath ? { executablePath } : {}) };
  } catch (error) {
    return { why: String(error.message).split('\n')[0] };
  }
}

before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  await new Promise(resolve => zeusServer.listen(0, '127.0.0.1', resolve));
  zeusBase = `http://127.0.0.1:${zeusServer.address().port}`;
  ({ browser, why: unavailable } = await launchBrowser());
});
after(async () => {
  await browser?.close();
  for (const each of [server, zeusServer]) { each.closeAllConnections?.(); await new Promise(resolve => each.close(resolve)); }
});

// Opens the menu, waits for the panel and returns { page, problems }. The loader overlay may still cover the page while the
// renderer starts, so the tests act through the DOM (fill, dispatch) rather than by pointer.
async function openMenu(viewport = { width: 1280, height: 900 }, origin = base, prepare = null) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') problems.push(`console: ${message.text()}`); });
  page.on('response', answer => { if (answer.status() >= 400) problems.push(`http ${answer.status()}: ${answer.url()}`); });
  await prepare?.(page);
  await page.goto(`${origin}/`, { waitUntil: 'load' });
  await page.waitForSelector('#threat-search', { state: 'attached', timeout: 30000 });
  return { page, problems, context };
}

const press = (page, selector) => page.locator(selector).evaluate(node => node.click());
const MOCK_NEW_CANDIDATES = [
  { id: 0, name: 'Qakbot', date: '2007', summary: 'A banking trojan.', aliases: [], threatId: 'r-qakbot', onSite: null },
  { id: 1, name: 'Emotet', date: '2014', summary: 'A malware family.', aliases: [], threatId: 'r-emotet', onSite: null },
];
async function installDeferredThreatFlow(page, { several = false } = {}) {
  const candidates = several ? MOCK_NEW_CANDIDATES : MOCK_NEW_CANDIDATES.slice(0, 1);
  await page.addInitScript(list => {
    const nativeFetch = window.fetch.bind(window);
    const state = { selects: [], creates: [], cancelCount: 0, createJsonRead: false, showOptions: null, showClosed: false };
    const reply = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
    window.__threatRace = state;
    state.releaseSelect = index => state.selects[index]?.();
    state.releaseCreate = index => state.creates[index]?.();
    window.fetch = (input, init = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.href);
      if (url.pathname === '/api/threats/search') {
        const query = JSON.parse(init.body).query;
        if (query === 'qakbot') return Promise.resolve(reply({
          status: 'matched', searchId: '0123456789abcdef', kind: 'malware', family: 'theft-surveillance', depth: 'midnight',
          specific: list.length > 1 ? 'several' : 'one', candidates: list,
          sources: [{ url: 'https://www.cisa.gov/qakbot', title: 'Qakbot advisory', publisher: 'cisa.gov' }],
        }));
        return Promise.resolve(reply({ status: 'declined', message: `Current query: ${query}` }));
      }
      if (url.pathname === '/api/threats/select') {
        const { candidate } = JSON.parse(init.body);
        return new Promise(resolve => state.selects.push(() => resolve(reply({
          status: 'selected', threatId: list[candidate].threatId, candidate: list[candidate], research: 'running',
        }))));
      }
      if (url.pathname === '/api/threats/create') return new Promise(resolve => state.creates.push(() => {
        const body = { status: 'creating', threatId: JSON.parse(init.body).threatId, run: 'fish-r-qakbot' };
        const response = reply(body, 202);
        response.json = async () => { state.createJsonRead = true; return body; };
        resolve(response);
      }));
      if (url.pathname === '/api/threats/cancel') { state.cancelCount += 1; return Promise.resolve(reply({ status: 'cancelled' })); }
      return nativeFetch(input, init);
    };
  }, candidates);
}

test('ocean startup does not steal focus after leaving a deep-linked search field', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.clock.install();
    await page.route('**/ui/abyss/assets/index-retro.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }));
    await page.goto(`${base}/#threat-search`);
    const search = page.getByRole('searchbox');
    assert.equal(await search.evaluate(input => input === document.activeElement), true);
    await page.evaluate(() => {
      const next = document.createElement('button');
      next.id = 'focus-check';
      document.querySelector('#threat-search').append(next);
      next.focus();
      window.__ocean = {};
      window.__lenis = { scrollTo() {} };
    });
    await page.clock.runFor(200);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'focus-check');
  } finally { await context.close(); }
});

test('the upload panel and search coexist when uploads are enabled; upload requires consent', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const requests = [];
  const { page, context } = await openMenu(undefined, base, async page => {
    await page.route('**/api/threats/config', route => route.fulfill({ json: { search: true, create: false, uploads: true } }));
    await page.route('**/api/jobs', route => {
      requests.push({ method: route.request().method(), body: route.request().postData() });
      return route.fulfill({ status: 202, json: { jobId: 'j-test', token: 'test-only' } });
    });
    await page.route('**/job/j-test', route => route.fulfill({ body: 'Test job page' }));
  });
  try {
    const file = page.locator('#drop-file');
    await file.setInputFiles({ name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('benign test') });
    await press(page, '#upload .drop-go');
    assert.match(await page.locator('#upload .drop-msg').textContent(), /confirm/);
    assert.deepEqual(requests, []);
    assert.equal(await page.locator('#threat-search').count(), 1);
    await press(page, '#drop-consent');
    await press(page, '#upload .drop-go');
    await page.waitForURL(`${base}/job/j-test#test-only`);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].method, 'POST');
    assert.match(requests[0].body, /name="file"; filename="hello\.txt"/);
    assert.match(requests[0].body, /name="consent"\r\n\r\ntrue/);
  } finally { await context.close(); }
});

test('the search panel renders under the premise as a labelled search form when uploads are off', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu();
  try {
    const panel = await page.evaluate(() => {
      const form = document.getElementById('threat-search');
      const input = document.getElementById('ts-q');
      return {
        role: form.getAttribute('role'),
        heading: document.getElementById('ts-h')?.textContent,
        labelledBy: form.getAttribute('aria-labelledby'),
        followsPremise: form.previousElementSibling?.classList.contains('premise'),
        label: document.querySelector('label[for="ts-q"]')?.textContent,
        inputType: input?.type,
        maxLength: input?.maxLength,
        live: form.querySelector('.ts-out')?.getAttribute('aria-live'),
        uploadControls: document.querySelectorAll('#upload, input[type="file"], .drop-consent, a[href="#upload"], .nav-upload').length,
        premise: document.querySelector('.hero .premise').textContent,
        eyebrow: document.querySelector('.hero .eyebrow').textContent,
      };
    });
    assert.equal(panel.role, 'search');
    assert.match(panel.heading, /^Search a threat/);
    assert.equal(panel.labelledBy, 'ts-h');
    assert.equal(panel.followsPremise, true);
    assert.equal(panel.label, 'A real malware family, exploit or hack');
    assert.equal(panel.inputType, 'search');
    assert.equal(panel.maxLength, 200);
    assert.equal(panel.live, 'polite');
    assert.equal(panel.uploadControls, 0);
    assert.equal(panel.eyebrow, 'Abysscan · open-source malware sandbox');
    assert.equal(panel.premise, 'Search a known threat. We research it and rebuild it as a safe, simulated desktop. The deeper it sinks, the more harm it does.');
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('without a Parallel key a search gets a plain answer and no job is started', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu();
  const jobRequests = [];
  page.on('request', request => { if (request.url().includes('/api/jobs')) jobRequests.push(request.method()); });
  try {
    await page.fill('#ts-q', 'WannaCry');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => /Threat search is switched off on this server\./.test(document.querySelector('.ts-out')?.textContent ?? ''), null, { timeout: 10000 });
    assert.deepEqual(jobRequests, []);
    // The 503 from /api/threats/search is the expected answer here, not a page problem.
    assert.deepEqual(problems.filter(item => !/http 503: .*\/api\/threats\/search|status of 503/.test(item)), []);
  } finally { await context.close(); }
});

test('searching Zeus finds it in the ocean and links to the Zeus desktop on Windows', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase);
  try {
    await page.fill('#ts-q', 'zeus');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-card', { timeout: 10000 });
    assert.match(await page.locator('.ts-name').textContent(), /^Zeus \(2007\)$/);
    assert.equal(await page.locator('.ts-badge').textContent(), 'In the ocean');
    assert.equal(await page.getAttribute('a.ts-open', 'href'), ZEUS_URL);
    const box = await page.locator('a.ts-open').boundingBox();
    const panel = await page.locator('#threat-search').boundingBox();
    assert.ok(box && panel && box.y + box.height <= panel.y + panel.height + 1, 'Play sits inside the panel');
    assert.equal(await page.locator('.ts-create').count(), 0, 'nothing to build for a fish already in the ocean');
    assert.equal(zeusFetch.calls.filter(call => call.url.endsWith('/v1/search')).length, 0, 'no research for it either');
    assert.deepEqual(problems, []);
    const desktop = await fetch(`${zeusBase}${ZEUS_URL}`);
    assert.equal(desktop.status, 200, 'the Zeus desktop page is served');
  } finally { await context.close(); }
});

// Live, a slow first answer used to block Enter on the next query and then land under it.
test('a new search replaces a slow one: Enter always searches, and only the latest answer is drawn', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase);
  const queries = [];
  await page.route('**/api/threats/search', async route => {
    const { query } = JSON.parse(route.request().postData());
    queries.push(query);
    if (query === 'zeus') { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue().catch(() => {}); return; }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'declined', message: 'Declined for the test.' }) });
  });
  try {
    await page.fill('#ts-q', 'zeus');
    await page.locator('#ts-q').press('Enter');
    await page.waitForTimeout(200);
    await page.fill('#ts-q', 'how to write malware');
    await page.locator('#ts-q').press('Enter');
    await page.waitForTimeout(2500);
    assert.deepEqual(queries, ['zeus', 'how to write malware']);
    assert.match(await page.locator('.ts-out').textContent(), /Declined for the test\./);
    assert.equal(await page.locator('.ts-card').count(), 0, 'the slow Zeus answer never lands');
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('a delayed Select response cannot resurrect a confirmation after a newer search', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase, page => installDeferredThreatFlow(page));
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);

    await page.fill('#ts-q', 'a newer query');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => /Current query: a newer query/.test(document.querySelector('.ts-out')?.textContent ?? ''));
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.evaluate(() => Promise.resolve().then(() => Promise.resolve()));

    assert.match(await page.locator('.ts-out').textContent(), /Current query: a newer query/);
    assert.equal(await page.locator('.ts-dialog').count(), 0, 'the old selection did not open a dialog');
    assert.equal(await page.locator('.os').count(), 0, 'no stale show opened');
    assert.equal(await page.evaluate(() => window.__threatRace.cancelCount), 0, 'superseding a selection does not cancel shared research');
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('reusing the same threat in a newer search leaves ownership with its newer Select', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase, page => installDeferredThreatFlow(page));
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);

    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 2);
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.evaluate(() => Promise.resolve().then(() => Promise.resolve()));
    assert.equal(await page.locator('.ts-dialog').count(), 0, 'the old same-threat response cannot open the dialog');

    await page.evaluate(() => window.__threatRace.releaseSelect(1));
    await page.waitForSelector('.ts-dialog[open]');
    assert.equal(await page.locator('.ts-c-name').textContent(), 'Qakbot');
    await press(page, '.ts-cancel');
    await page.waitForFunction(() => window.__threatRace.cancelCount === 1);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('an invalid submission supersedes a pending Select before showing its validation message', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase, page => installDeferredThreatFlow(page));
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);

    await page.fill('#ts-q', 'x');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => /Type a name, for example Zeus or WannaCry\./.test(document.querySelector('.ts-out')?.textContent ?? ''));
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.evaluate(() => Promise.resolve().then(() => Promise.resolve()));

    assert.match(await page.locator('.ts-out').textContent(), /Type a name/);
    assert.equal(await page.locator('.ts-dialog').count(), 0);
    assert.equal(await page.locator('#threat-search').getAttribute('aria-busy'), null);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('when two candidates are picked, only the latest Select completion may open a dialog', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase, page => installDeferredThreatFlow(page, { several: true }));
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.ts-create').length === 2);
    await page.locator('.ts-create').nth(0).evaluate(node => node.click());
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);
    await page.locator('.ts-create').nth(1).evaluate(node => node.click());
    await page.waitForFunction(() => window.__threatRace.selects.length === 2);

    await page.evaluate(() => window.__threatRace.releaseSelect(1));
    await page.waitForSelector('.ts-dialog[open]');
    assert.equal(await page.locator('.ts-c-name').textContent(), 'Emotet');
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.evaluate(() => Promise.resolve().then(() => Promise.resolve()));
    assert.equal(await page.locator('.ts-dialog[open] .ts-c-name').textContent(), 'Emotet');
    assert.equal(await page.locator('.ts-dialog').count(), 1);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('closing or escaping while Create is pending never opens a late show or cancels an accepted build', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  for (const closeBy of ['button', 'escape', 'escape-key']) {
    const viewport = closeBy === 'escape' ? { width: 390, height: 844 } : undefined;
    const { page, problems, context } = await openMenu(viewport, zeusBase, page => installDeferredThreatFlow(page));
    let showImportRequests = 0;
    page.on('request', request => { if (request.url().includes('/ui/job/ocean-show.mjs')) showImportRequests += 1; });
    try {
      await page.fill('#ts-q', 'qakbot');
      await page.locator('#ts-q').press('Enter');
      await page.waitForSelector('.ts-create');
      await press(page, '.ts-create');
      await page.waitForFunction(() => window.__threatRace.selects.length === 1);
      await page.evaluate(() => window.__threatRace.releaseSelect(0));
      await page.waitForSelector('.ts-dialog[open]');
      await page.route('**/ui/job/ocean-show.mjs', route => route.fulfill({
        status: 200, contentType: 'text/javascript',
        body: `export async function openOceanShow(options) { window.__threatRace.showOpened = true; return { close() { options.onClose?.(); } }; }`,
      }));
      await press(page, '.ts-dialog .drop-go');
      await page.waitForFunction(() => window.__threatRace.creates.length === 1);
      assert.equal(await page.locator('.ts-cancel').textContent(), 'Close', 'the user can stop following a dispatched create without cancelling shared work');
      assert.match(await page.locator('.ts-dialog .ts-status').textContent(), /Closing may leave an accepted build running\./);
      assert.equal(await page.locator('.ts-dialog .ts-status').getAttribute('role'), 'status');
      assert.equal(await page.locator('.ts-dialog .ts-status').getAttribute('aria-live'), 'polite');
      if (closeBy === 'escape') {
        const bounds = await page.locator('.ts-dialog').evaluate(element => {
          const r = element.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: innerWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth };
        });
        assert.ok(bounds.left >= 0 && bounds.right <= bounds.width, `mobile dialog fits viewport: ${JSON.stringify(bounds)}`);
        assert.ok(bounds.top >= 0 && bounds.bottom <= bounds.height, `mobile dialog fits height: ${JSON.stringify(bounds)}`);
        assert.ok(bounds.documentWidth <= bounds.width, `mobile page has no horizontal overflow: ${JSON.stringify(bounds)}`);
      }
      if (closeBy === 'escape-key') {
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => document.querySelector('.ts-dialog') === null);
        await page.evaluate(() => window.__threatRace.releaseCreate(0));
      } else {
        await page.evaluate(closeBy => {
          const dialog = document.querySelector('.ts-dialog');
          if (closeBy === 'button') dialog.querySelector('.ts-cancel').click();
          else { dialog.dispatchEvent(new Event('cancel', { cancelable: true })); dialog.close(); }
          window.__threatRace.releaseCreate(0);
        }, closeBy);
      }
      await page.waitForFunction(() => window.__threatRace.createJsonRead === true);
      await page.waitForFunction(() => document.querySelector('.ts-dialog') === null);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      assert.equal(showImportRequests, 0, 'late Create success did not import the show');
      assert.equal(await page.locator('.os').count(), 0, 'late Create success did not launch the show');
      assert.equal(await page.evaluate(() => window.__threatRace.showOpened ?? false), false);
      assert.equal(await page.evaluate(() => window.__threatRace.cancelCount), 0, 'closing after Create was dispatched does not issue a misleading cancel');
      assert.deepEqual(problems, []);
    } finally { await context.close(); }
  }
});

test('superseding during the dynamic show import prevents the stale show from opening', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  let releaseModule;
  const moduleGate = new Promise(resolve => { releaseModule = resolve; });
  let markRequested;
  const moduleRequested = new Promise(resolve => { markRequested = resolve; });
  const { page, problems, context } = await openMenu(undefined, zeusBase, async page => {
    await installDeferredThreatFlow(page);
    await page.route('**/ui/job/ocean-show.mjs', async route => {
      markRequested();
      await moduleGate;
      await route.fulfill({
        status: 200, contentType: 'text/javascript',
        body: 'window.__threatRace.moduleLoaded = true; export async function openOceanShow() { window.__threatRace.showOpened = true; return { close() {} }; }',
      });
    });
  });
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.waitForSelector('.ts-dialog[open]');
    await press(page, '.ts-dialog .drop-go');
    await page.waitForFunction(() => window.__threatRace.creates.length === 1);
    await page.evaluate(() => window.__threatRace.releaseCreate(0));
    await moduleRequested;

    await page.fill('#ts-q', 'latest query');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => /Current query: latest query/.test(document.querySelector('.ts-out')?.textContent ?? ''));
    releaseModule();
    await page.waitForFunction(() => window.__threatRace.moduleLoaded === true);
    await page.evaluate(() => Promise.resolve().then(() => Promise.resolve()));

    assert.equal(await page.evaluate(() => window.__threatRace.showOpened ?? false), false);
    assert.equal(await page.locator('.os').count(), 0);
    assert.match(await page.locator('.ts-out').textContent(), /Current query: latest query/);
    assert.deepEqual(problems, []);
  } finally { releaseModule(); await context.close(); }
});

test('an old show close or failure callback cannot replace newer search results', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu(undefined, zeusBase, async page => {
    await installDeferredThreatFlow(page);
    await page.route('**/ui/job/ocean-show.mjs', route => route.fulfill({
      status: 200, contentType: 'text/javascript',
      body: `export async function openOceanShow(options) {
        window.__threatRace.showOpened = true;
        window.__threatRace.showOptions = options;
        return { close() { window.__threatRace.showClosed = true; options.onClose?.(); } };
      }`,
    }));
  });
  try {
    await page.fill('#ts-q', 'qakbot');
    await page.locator('#ts-q').press('Enter');
    await page.waitForSelector('.ts-create');
    await press(page, '.ts-create');
    await page.waitForFunction(() => window.__threatRace.selects.length === 1);
    await page.evaluate(() => window.__threatRace.releaseSelect(0));
    await page.waitForSelector('.ts-dialog[open]');
    await press(page, '.ts-dialog .drop-go');
    await page.waitForFunction(() => window.__threatRace.creates.length === 1);
    await page.evaluate(() => window.__threatRace.releaseCreate(0));
    await page.waitForFunction(() => window.__threatRace.showOpened === true);

    await page.fill('#ts-q', 'latest query');
    await page.locator('#ts-q').press('Enter');
    await page.waitForFunction(() => /Current query: latest query/.test(document.querySelector('.ts-out')?.textContent ?? ''));
    await page.evaluate(() => { window.__threatRace.showOptions.onClose(); window.__threatRace.showOptions.onFail(); });

    assert.equal(await page.evaluate(() => window.__threatRace.showClosed), true);
    assert.match(await page.locator('.ts-out').textContent(), /Current query: latest query/);
    assert.equal(await page.locator('.os').count(), 0);
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});

test('the search panel fits a phone screen without sideways scrolling', async t => {
  if (!browser) return t.skip(`browser automation unavailable (${unavailable})`);
  const { page, problems, context } = await openMenu({ width: 390, height: 844 });
  try {
    const { scrollWidth, innerWidth, right } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      right: document.getElementById('threat-search').getBoundingClientRect().right,
    }));
    assert.ok(scrollWidth <= innerWidth, `page width ${scrollWidth} fits ${innerWidth}`);
    assert.ok(right <= innerWidth, 'the panel ends inside the screen');
    assert.deepEqual(problems, []);
  } finally { await context.close(); }
});
