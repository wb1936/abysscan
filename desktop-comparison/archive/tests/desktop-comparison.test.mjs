import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createComparisonServer } from '../desktop-comparison/server.mjs';

const require = createRequire(import.meta.url);

async function withComparisonServer(run) {
  const server = createComparisonServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); }
  finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
  }
}

const EMBED_SCRIPTS = ['ocean-scenes', 'ocean-apps', 'ocean-skin-win', 'ocean-skin-mac', 'ocean-bridge'];
const scriptTag = name => `<script defer src="/previews/${name}.js"></script>`;

test('local Win11React and StarKnightt embed routes inject the v2 scripts in order', async () => {
  await withComparisonServer(async base => {
    for (const [path, title] of [
      ['/previews/windows11/local.html?oceanShell=1', 'Win11 in React'],
      ['/previews/mac/local.html?oceanShell=1', 'macOS'],
    ]) {
      const response = await fetch(`${base}${path}`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('permissions-policy')?.includes('camera=()'), true);
      assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self' http:\/\/127\.0\.0\.1:4173/);
      const html = await response.text();
      const order = EMBED_SCRIPTS.map(name => html.indexOf(scriptTag(name)));
      assert.ok(order.every(at => at >= 0), `${title} is missing a script tag`);
      assert.deepEqual([...order].sort((a, b) => a - b), order, `${title} script order`);
      assert.equal(html.includes('previews/ocean-fx.js'), false, 'the frame no longer hosts OceanFx');
      assert.ok(html.includes(`<title>${title}</title>`));
      for (const name of EMBED_SCRIPTS) assert.equal(html.indexOf(scriptTag(name), html.indexOf(scriptTag(name)) + 1), -1, `${name} injected once`);
      const bridgeTag = scriptTag('ocean-bridge');
      assert.equal(html.indexOf(bridgeTag) + bridgeTag.length, html.lastIndexOf('</body>'));
      if (title === 'macOS') assert.ok(html.indexOf('</body>') < html.indexOf(bridgeTag));
    }

    const normalPreview = await fetch(`${base}/previews/mac/local.html`);
    assert.equal(normalPreview.status, 200);
    assert.doesNotMatch(await normalPreview.text(), /previews\/ocean-[a-z-]+\.js/);
    for (const name of [...EMBED_SCRIPTS, 'ocean-fx']) {
      const script = await fetch(`${base}/previews/${name}.js`);
      assert.equal(script.status, 200, name);
      assert.match(script.headers.get('content-type'), /javascript/);
    }
  });
});

test('bridge is a protocol-v2 passive-backdrop renderer', async () => {
  await withComparisonServer(async base => {
    const script = await (await fetch(`${base}/previews/ocean-bridge.js`)).text();
    assert.doesNotMatch(script, /getUserMedia|mediaDevices/);
    // v2 messages
    for (const needle of ["'desktop-state'", "'scene-init'", "'suspend'", "type: 'desktop-intent'", "type: 'rendered'", "type: 'suspended'", "'ocean-shell-attach'", "type: 'ready'"]) {
      assert.ok(script.includes(needle), needle);
    }
    assert.match(script, /const VERSION = 2/);
    // retired v1 protocol and host-unlocking
    assert.doesNotMatch(script, /scene-state|scene-exit|scene-event|window-state|request-start|request-action|request-close|autoStart|unlockHostDesktop/);
    assert.doesNotMatch(script, /\.click\(\)|lockscreen \.signInBtn|\.lk-user/);
    // no scene progression or scene timers inside the frame
    assert.doesNotMatch(script, /setInterval|OceanFx|attackWatchdog|startAttack|goSafe|enterStep/);
    assert.equal((script.match(/setTimeout/g) ?? []).length, 1, 'only the identity sanitiser may use a timer');
    // passive backdrop
    assert.match(script, /child\.inert = true/);
    assert.match(script, /stopImmediatePropagation/);
    assert.match(script, /Startup\[name\] = \(\) => \{\}/);
    assert.match(script, /WM\.open = \(\) => null/);
    assert.match(script, /\.App>\.bootscreen,\.App>\.lockscreen,\.appwrap>:not\(\.background\)/);
    assert.match(script, /#stage>:not\(#wall\)/);
    assert.match(script, /sanitizeMacDemoIdentity/);
    assert.match(script, /Training User/);
    assert.match(script, /Weather · training preview/);
    // skins, apps and strict validation
    assert.match(script, /window\.OceanSkins\?\.\[SKIN_KEY\]/);
    assert.match(script, /window\.OceanApps\?\.render/);
    assert.match(script, /window\.OceanScenes\?\.get\(/);
    assert.match(script, /MAX_STATE_BYTES = 4096/);
    assert.match(script, /prefers-reduced-motion/);
    assert.match(script, /'request-proof': \(\) => run\.profile\?\.id === 'deception-abyss'/);
    // safety: no network, storage, credentials or external URLs
    assert.doesNotMatch(script, /type = 'password'|type="password"|<input|createElement\('input'\)|\$\('input'|localStorage|sessionStorage|fetch\(|XMLHttpRequest|https?:\/\//);
  });
});

test('apps render fixed, non-editable content and only emit allowlisted choices', async () => {
  await withComparisonServer(async base => {
    const script = await (await fetch(`${base}/previews/ocean-apps.js`)).text();
    assert.match(script, /window\.OceanApps = Object\.freeze\(\{ render \}\)/);
    assert.doesNotMatch(script, /<input|createElement\('input'\)|\$\('input'|\$\('textarea'|contenteditable|type = 'password'|type="password"|localStorage|sessionStorage|fetch\(|XMLHttpRequest|https?:\/\/|OceanFx/);
    assert.doesNotMatch(script, /setTimeout|setInterval/);
    assert.match(script, /aria-readonly/);
    assert.match(script, /historical SEV label is not the selected Abyss depth/);
    assert.match(script, /kind: 'request-proof'/);
    assert.match(script, /'Try the safe path'/);
    assert.match(script, /'Pick another creature'/);
    // Every choice id the apps can emit is one the parent model accepts.
    const model = require('../ui/desktop/desktop-model.js');
    const emitted = new Set([
      ...[...script.matchAll(/button\(ctx, [^\n]*?, '([a-z-]+)'/g)].map(match => match[1]),
      ...[...script.matchAll(/choiceId: '([a-z-]+)'/g)].map(match => match[1]),
    ]);
    assert.ok(emitted.size >= 12, `expected the full choice set, got ${[...emitted]}`);
    for (const choiceId of emitted) assert.ok(model.CHOICE_IDS.includes(choiceId), `${choiceId} is not a model choice`);
  });
});
