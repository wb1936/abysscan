// Plays a quest (docs/desktop-parity/QUESTS.md) the way a trainee would, with real clicks and keys: each turn it clicks
// what the guide's cue glows on screen (double-clicks a file icon, types into a box until it is full), and presses Next
// only when the next step requires no gesture. On the way it flags every hard flag it can see. It checks that the
// guide reaches the grade card without skipping any required action, that every hard flag could be
// placed, and that no page error happened. Screenshots of each turn go to SHOTS_DIR/quest-<scene>-<os>-<n>.png.
// Usage: node tools/e2e/quest-play-e2e.mjs <scene> [windows|macos|both]
// Starts its own servers (E2E_PARENT_PORT / E2E_SHELLS_PORT, default 4370 / 4371: give each parallel run its own pair).
// QUEST_NO_SHOTS=1 skips images; QUEST_TRACE logs cues/turns; QUEST_TRACE_FLAGS logs section/choice flag misses.
// QUEST_TEST_CUE_STATES=1 on ILOVEYOU tests out-of-order flags and cue order; QUEST_TEST_PROCESS_CUE_STATES=1 on MyWebSearch tests chip focus, minimize/restore and the process/startup return route.
import { mkdirSync } from 'node:fs';
import { loadBase } from '../../backend/detonation/ocean-state.mjs';
import { compileScene, sceneSource } from '../../backend/detonation/fish-scenes.mjs';
import { PARENT, SHELLS, start } from './desktops-e2e-lib.mjs';

if ([PARENT, SHELLS].some(url => new URL(url).hostname !== '127.0.0.1') || (process.env.E2E_HOST && process.env.E2E_HOST !== '127.0.0.1')) {
  throw new Error('Quest playback QA requires loopback-only servers.');
}
process.env.DETONATION_ENABLED = 'false';
process.env.DETONATION_INFERENCE_ENABLED = 'false';

const [scene, which = 'both'] = process.argv.slice(2);
const OUT = process.env.SHOTS_DIR ?? 'tools/e2e/shots';
mkdirSync(OUT, { recursive: true });
const fishIndex = loadBase().findIndex(entry => entry.scene === scene);
if (!scene || fishIndex < 0) { console.error('Usage: node tools/e2e/quest-play-e2e.mjs <scene> [windows|macos|both]  (a scene a base fish uses)'); process.exit(2); }
const fish = loadBase()[fishIndex];
const compiled = compileScene(sceneSource(scene), fish, scene);
const { guide, os: ownOs } = compiled;
if (!guide.story) { console.error(`${scene} is not a quest (no story)`); process.exit(2); }
const hardKeys = guide.flags.filter(item => item.hard).map(item => item.key);
const results = [];
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok || !detail ? '' : ` (${detail})`}`); };
const archiveCueScene = ['agent-tesla', 'cryptolocker'].includes(scene);
const archiveNode = archiveCueScene
  ? Object.values(compiled.world?.fs?.nodes ?? {}).find(node => node.kind === 'folder' && /\.zip$/i.test(node.name))
  : null;
const archiveKey = archiveNode ? `file:${archiveNode.id}` : null;
const archiveCueStep = archiveKey ? guide.steps.find(step => step.cue?.includes(archiveKey)) : null;
if (archiveCueScene) check(`${scene}: regression fixture defines a cued ZIP folder`, Boolean(archiveNode && archiveCueStep));

const { ctx, external, stop } = await start();
for (const os of which === 'both' ? [ownOs, ownOs === 'windows' ? 'macos' : 'windows'] : [which]) {
  const page = await ctx.newPage();
  // A shorter fictional name exercises scripted form counts that were authored for Dana Okafor.
  await page.addInitScript(origin => {
    if (location.origin === origin) sessionStorage.setItem('ocean-pretend-user', 'Kai Li');
  }, new URL(PARENT).origin);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message.slice(0, 200)));
  page.on('console', message => {
    if (message.text().startsWith('Guide step refused:')) {
      errors.push(message.text());
      if (process.env.QUEST_TRACE) console.log(`  ${message.text()}`);
    }
  });
  await page.goto(`${PARENT}/desktop.html?job=fish-b${fishIndex}&os=${os}`);
  const gate = page.locator('#gate-opt-in');
  await Promise.race([gate.waitFor({ timeout: 20000 }), page.waitForSelector('body[data-session-state="profile-scene"]', { timeout: 20000 })]);
  if (await gate.isVisible()) { await gate.check(); await page.locator('#gate-enter').click(); }
  await page.waitForSelector('body[data-session-state="profile-scene"]', { timeout: 30000 });
  const frame = () => page.frames().find(item => item.url().includes(os === 'windows' ? '/win11-final/' : '/macos-final/'));
  if (os === 'windows') {
    await frame().locator('[data-testid=lock-screen]').waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    await page.mouse.click(720, 450);
    await page.waitForTimeout(600);
    await frame().getByRole('button', { name: 'Sign in' }).click();
  } else await frame().getByText('Click to log in').click({ timeout: 20000 });
  await page.waitForFunction(() => window.OceanDesktop.getScene()?.auth === 'desktop', null, { timeout: 15000 });
  await page.waitForTimeout(1000);
  await page.locator('#guide-next').click(); // Start
  await page.waitForTimeout(900);
  const world = () => page.evaluate(() => window.OceanDesktop.getWorld());
  const title = () => page.locator('#guide-title').innerText();
  const guideIndex = async () => Number(/Step (\d+) of/.exec(await page.locator('#guide-count').textContent())?.[1] ?? guide.steps.length + 1);
  const requiresGesture = at => {
    const move = guide.steps[at - 1]?.next?.[os];
    return Boolean(guide.steps[at]?.when || (move && !/press Next\.$/i.test(move)));
  };
  const frontApp = value => {
    for (let index = value.order.length - 1; index >= 0; index -= 1) {
      const win = value.windows.find(item => item.id === value.order[index]);
      if (win && win.mode !== 'minimized') return win.app;
    }
    return null;
  };
  const waitForFront = app => page.waitForFunction(app => {
    const value = window.OceanDesktop.getWorld();
    for (let index = value.order.length - 1; index >= 0; index -= 1) {
      const win = value.windows.find(item => item.id === value.order[index]);
      if (win && win.mode !== 'minimized') return win.app === app;
    }
    return false;
  }, app, { timeout: 4000 });
  const runningChip = () => page.locator('#guide-activity button').filter({ hasText: /programs? running/i }).first();
  const startupChip = () => page.locator('#guide-activity button').filter({ hasText: /starts with/i }).first();
  const chipCued = chip => chip.evaluate(el => el.classList.contains('guide-chip-cue')).catch(() => false);
  const setFlagState = async (key, label, on) => {
    const present = (await world()).data.flags?.some(item => item.key === key) ?? false;
    if (present === on) return;
    await frame().evaluate(intent => window.__oceanEmit(intent), { kind: 'flag', key, label, on });
    await page.waitForFunction(({ key: target, on: enabled }) => {
      const presentNow = window.OceanDesktop.getWorld().data.flags?.some(item => item.key === target) ?? false;
      return presentNow === enabled;
    }, { key, on }, { timeout: 4000 });
  };
  let followed = 0, nexted = 0, turn = 0, stuck = 0;
  const navigatedFolders = new Set();
  let archiveCueChecked = false;
  let cihMailFollowed = false;
  let jerusalemDriveFollowed = false;
  let flashbackInstallerFollowed = false;
  let flashbackRecipeFollowed = false;
  const flagged = new Set();
  const inspectionTrace = [];
  let homepageFollowed = false;
  let inspectionDone = false;
  let inspectionStateTested = false;
  let processCueStateTested = false;
  const tryFlags = async () => {
    const current = new Set((await world()).data.flags?.map(item => item.key) ?? []);
    for (const key of hardKeys) {
      if (current.has(key)) flagged.add(key);
      else flagged.delete(key);
    }
    for (const key of hardKeys.filter(item => !flagged.has(item))) {
      const target = frame().locator(`[data-ocean-key="${key.replace(/"/g, '\\"')}"]:visible`).first();
      const traceTarget = process.env.QUEST_TRACE_FLAGS && /^(section|choice|line):/.test(key);
      if (!(await target.isVisible().catch(() => false))) {
        if (traceTarget) {
          const details = await frame().evaluate(key => [...document.querySelectorAll('[data-ocean-key]')]
            .filter(el => el.getAttribute('data-ocean-key') === key)
            .map(el => ({ tag: el.tagName, className: String(el.className), text: el.textContent.trim().slice(0, 100), visible: Boolean(el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') })), key);
          console.log(`  flag-trace ${key}: target not visible ${JSON.stringify(details)}`);
        }
        continue;
      }
      try {
        // Aim where a person would: a point of the target itself, not of a flaggable part inside it (a page's sponsored box).
        const position = await target.evaluate(el => {
          const r = el.getBoundingClientRect();
          for (const [fx, fy] of [[0.5, 0.5], [0.5, 0.12], [0.1, 0.1], [0.9, 0.9], [0.5, 0.9], [0.1, 0.5]]) {
            const hit = el.ownerDocument.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
            if (hit && hit.closest('[data-ocean-key]') === el) return { x: r.width * fx, y: r.height * fy };
          }
          return null;
        }).catch(() => null);
        await target.hover({ timeout: 1500, ...(position ? { position } : {}) });
        await page.waitForTimeout(150);
        await frame().locator('.oql-flag:not([hidden])').click({ timeout: 1500 });
        await page.waitForTimeout(120);
        if ((await world()).data.flags?.some(item => item.key === key)) flagged.add(key);
        else if (traceTarget) console.log(`  flag-trace ${key}: flag click did not update world`);
      } catch (error) {
        if (traceTarget) {
          const details = await target.evaluate(el => {
            const r = el.getBoundingClientRect();
            const hit = el.ownerDocument.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            const flag = el.ownerDocument.querySelector('.oql-flag');
            return { tag: el.tagName, className: String(el.className), text: el.textContent.trim().slice(0, 100), hitKey: hit?.closest('[data-ocean-key]')?.getAttribute('data-ocean-key'), flagHidden: flag?.hidden, flagRect: flag ? flag.getBoundingClientRect().toJSON() : null };
          }).catch(() => null);
          console.log(`  flag-trace ${key}: ${error.message.split(/\n/)[0]} ${JSON.stringify(details)}`);
        }
      }
    }
  };
  // A curious trainee follows the guide's "What it has done so far" chips (Task Manager, Login Items) to find more to flag.
  // Each chip is tried up to three times while hard flags remain (a later window may have covered what it opened).
  const chipsSeen = new Map();
  const exploreChips = async () => {
    if (hardKeys.every(key => flagged.has(key))) return null;
    const w = await world();
    const cueKeys = w.scene.cue ?? [];
    const cueActive = cueKeys.length > 0;
    const taskManagerCue = cueKeys.includes('app:taskmanager');
    const settingsCue = cueKeys.includes('app:settings');
    const firstCue = cueKeys[0] ?? '';
    const startupCue = firstCue.startsWith('startup:');
    const processCue = firstCue.startsWith('process:');
    const processName = processCue ? firstCue.slice('process:'.length).toLowerCase() : '';
    const cueIsMailRow = cueKeys.some(key => key.startsWith('mail:')) && cueKeys.every(key => key.startsWith('mail:') || key === 'app:mail');
    const moveText = await page.locator('#guide-step').innerText().catch(() => '');
    const moveRequestsStartup = /startup|start-up|starts with|login items/i.test(moveText);
    const startupNames = [...new Set([...hardKeys, ...cueKeys])]
      .filter(key => key.startsWith('startup:') && !flagged.has(key))
      .map(key => key.slice('startup:'.length));
    let clickedAppCue = null;
    // Parent activity chips are navigation cues for `when open` and off-screen process/startup inspections; they live outside the shell iframe.
    for (const chip of await page.locator('#guide-activity button').all()) {
      const label = await chip.innerText().catch(() => '');
      const title = (await chip.getAttribute('title').catch(() => '')) ?? '';
      const titleLower = title.toLowerCase();
      const startupChip = startupNames.some(name => titleLower.includes(name.toLowerCase()));
      const processChip = Boolean(processName && titleLower.includes(processName));
      const guideCued = await chip.evaluate(el => el.classList.contains('guide-chip-cue')).catch(() => false);
      const taskManagerActivityCue = (taskManagerCue && /task manager|activity monitor/.test(titleLower)) || (processCue && processChip);
      const settingsActivityCue = (settingsCue && /startup|login items/.test(titleLower)) || (startupCue && startupChip);
      const appCueChip = guideCued && (taskManagerActivityCue || settingsActivityCue);
      if (!label || (cueActive && !appCueChip && !(startupChip && cueIsMailRow && moveRequestsStartup)) || (chipsSeen.get(label) ?? 0) >= 3) continue;
      chipsSeen.set(label, (chipsSeen.get(label) ?? 0) + 1);
      const clicked = await chip.click().then(() => true, () => false);
      if (clicked && appCueChip) clickedAppCue = taskManagerActivityCue ? 'app:taskmanager' : 'app:settings';
      await page.waitForTimeout(900);
      const holdForCueStateTest = scene === 'iloveyou' && process.env.QUEST_TEST_CUE_STATES === '1' && clickedAppCue === 'app:taskmanager';
      if (!holdForCueStateTest) await tryFlags();
    }
    return clickedAppCue;
  };
  // Playwright's checks can refuse an element a person could click (an endless fade-in, an ancestor it thinks intercepts).
  // A person clicks the middle of what glows: do that with the mouse, if the middle really is that element.
  const opensOnSingleClick = cued => cued.evaluate(el => Boolean(el.closest('.ml-attach, [data-native-app="mail"], .fx-side-item, button[data-fdt^="folder:"]')));
  const mouseFallback = async (cued, key) => {
    const box = await cued.boundingBox().catch(() => null);
    const ours = await cued.evaluate(el => { const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(hit && (el === hit || el.contains(hit))); }).catch(() => false);
    if (!box || !ours) return false;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const hitParent = () => page.evaluate(({ x, y, os }) => {
      const hit = document.elementFromPoint(x, y);
      return hit?.id === `${os}-shell-frame` ? 'shell' : hit?.closest('#ocean-guide') ? 'guide' : null;
    }, { x, y, os });
    const coveredByGuide = await hitParent() === 'guide';
    if (coveredByGuide) await page.locator('#guide-hide').click();
    try {
      if (await hitParent() !== 'shell') return false;
      const twice = key.startsWith('file:') && !(await opensOnSingleClick(cued).catch(() => false));
      if (twice) await page.mouse.dblclick(x, y); else await page.mouse.click(x, y);
      return true;
    } finally {
      if (coveredByGuide) await page.locator('#ocean-guide-toggle').click();
    }
  };
  const firstActionableCue = async keys => {
    for (const key of [...new Set(keys ?? [])]) {
      const escaped = key.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const candidates = frame().locator(`[data-ocean-key="${escaped}"].ocean-cue`);
      for (const candidate of await candidates.all()) {
        if (!(await candidate.isVisible().catch(() => false))) continue;
        const hitTarget = await candidate.evaluate(el => {
          const r = el.getBoundingClientRect();
          return [[0.5, 0.5], [0.5, 0.2], [0.5, 0.8], [0.2, 0.5], [0.8, 0.5]].some(([x, y]) => {
            const hit = el.ownerDocument.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
            return Boolean(hit && (hit === el || el.contains(hit)));
          });
        }).catch(() => false);
        if (hitTarget) return { candidate, key };
      }
    }
    return { candidate: null, key: null };
  };
  let missedGesture = false;
  while (turn++ < 90) {
    const now = await title();
    if (now === 'How did you do?') break;
    const at = await guideIndex();
    const flagsBefore = new Set(flagged);
    const priorInspectionFlags = scene === 'iloveyou' && now === 'Check what is running' && !inspectionTrace.length
      ? [...flagged].filter(key => key === 'process:wscript.exe' || key === 'startup:MSKernel32') : [];
    let processCueStateTestedThisTurn = false;
    if (scene === 'iloveyou' && process.env.QUEST_TEST_CUE_STATES === '1' && !inspectionStateTested && now === 'Check what is running') {
      inspectionStateTested = true;
      const cue = () => world().then(value => value.scene?.cue ?? []);
      const startupChipCued = async () => page.locator('#guide-activity button').filter({ hasText: 'starts with' }).first()
        .evaluate(el => el.classList.contains('guide-chip-cue')).catch(() => false);
      let state = await world();
      check(`${scene} ${os}: only the first process inspection cue is shown`, JSON.stringify(state.scene.cue) === JSON.stringify(['process:wscript.exe']), JSON.stringify(state.scene.cue));
      await setFlagState('startup:MSKernel32', 'MSKernel32', true);
      state = await world();
      check(`${scene} ${os}: an out-of-order startup flag leaves process first`, await title() === 'Check what is running' && JSON.stringify(await cue()) === JSON.stringify(['process:wscript.exe']) && !(await startupChipCued()), JSON.stringify(state.scene.cue));
      await setFlagState('startup:MSKernel32', 'MSKernel32', false);
      state = await world();
      check(`${scene} ${os}: removing startup flag restores the first cue without moving the guide`, await title() === 'Check what is running' && JSON.stringify(state.scene.cue) === JSON.stringify(['process:wscript.exe']), JSON.stringify(state.scene.cue));
      await setFlagState('process:wscript.exe', 'wscript.exe', true);
      state = await world();
      check(`${scene} ${os}: flagging process exposes the startup chip`, await title() === 'Check what is running' && JSON.stringify(state.scene.cue) === JSON.stringify(['startup:MSKernel32']) && await startupChipCued(), JSON.stringify(state.scene.cue));
      await setFlagState('process:wscript.exe', 'wscript.exe', false);
      state = await world();
      check(`${scene} ${os}: removing process flag restores the first cue`, await title() === 'Check what is running' && state.scene.cue?.[0] === 'process:wscript.exe' && !(await startupChipCued()), JSON.stringify(state.scene.cue));
      await setFlagState('process:wscript.exe', 'wscript.exe', true);
      state = await world();
      check(`${scene} ${os}: the current process flag leaves the startup cue active`, JSON.stringify(state.scene.cue) === JSON.stringify(['startup:MSKernel32']) && await startupChipCued(), JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-inspection-chip.png` });
      flagged.add('process:wscript.exe');
    }
    if (scene === 'mywebsearch' && process.env.QUEST_TEST_PROCESS_CUE_STATES === '1' && !processCueStateTested && now === "Tom's card is written") {
      processCueStateTested = true;
      processCueStateTestedThisTurn = true;
      const cues = () => world().then(value => value.scene?.cue ?? []);
      const runningTitle = async () => (await runningChip().getAttribute('title').catch(() => ''))?.toLowerCase() ?? '';
      const processChipCued = async name => (await chipCued(runningChip())) && (await runningTitle()).includes(name.toLowerCase());
      let state = await world();
      check(`${scene} ${os}: only the first ordered inspection cue is shown`, JSON.stringify(state.scene.cue) === JSON.stringify(['process:m3srchmn.exe'])
        && !state.data.flags?.some(item => ['process:m3srchmn.exe', 'startup:MyWebSearchScopeMonitor', 'process:mwsoemon.exe'].includes(item.key)), JSON.stringify(state.scene.cue));
      check(`${scene} ${os}: the matching running-program chip is cued`, frontApp(state) !== 'taskmanager' && await processChipCued('m3srchmn.exe'), await runningTitle());
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-process-chip.png` });
      await runningChip().click();
      await waitForFront('taskmanager');
      await page.waitForTimeout(250);
      state = await world();
      const m3Row = frame().locator('[data-ocean-key="process:m3srchmn.exe"].ocean-cue').first();
      check(`${scene} ${os}: opening the chip brings Task Manager forward without advancing`, await title() === now && frontApp(state) === 'taskmanager' && !(await chipCued(runningChip())) && await m3Row.isVisible().catch(() => false), JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-first-process-row.png` });
      const manager = state.windows.find(win => win.app === 'taskmanager');
      await frame().evaluate(id => window.__oceanEmit({ kind: 'minimize', id }), manager.id);
      await page.waitForFunction(id => window.OceanDesktop.getWorld().windows.find(win => win.id === id)?.mode === 'minimized', manager.id, { timeout: 4000 });
      state = await world();
      check(`${scene} ${os}: minimizing the app re-highlights its chip`, await title() === now && frontApp(state) !== 'taskmanager' && await processChipCued('m3srchmn.exe'), JSON.stringify(state.scene.cue));
      await runningChip().click();
      await waitForFront('taskmanager');
      state = await world();
      check(`${scene} ${os}: refocusing clears the chip cue and keeps the guide in place`, await title() === now && frontApp(state) === 'taskmanager' && !(await chipCued(runningChip())), JSON.stringify(state.scene.cue));
      await setFlagState('process:m3srchmn.exe', 'm3srchmn.exe', true);
      await page.waitForTimeout(250);
      state = await world();
      const deferredRow = frame().locator('[data-ocean-key="process:mwsoemon.exe"]').first();
      const deferredVisible = await deferredRow.isVisible().catch(() => false);
      const deferredCued = await deferredRow.evaluate(el => el.classList.contains('ocean-cue')).catch(() => true);
      check(`${scene} ${os}: the first process flag exposes startup without cueing the later process`, JSON.stringify(state.scene.cue) === JSON.stringify(['startup:MyWebSearchScopeMonitor'])
        && await chipCued(startupChip()) && !(await state.data.flags?.some(item => item.key === 'process:mwsoemon.exe')) && deferredVisible && !deferredCued, JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-startup-chip.png` });
      await startupChip().click();
      await page.waitForFunction(() => {
        const value = window.OceanDesktop.getWorld();
        for (let index = value.order.length - 1; index >= 0; index -= 1) {
          const win = value.windows.find(item => item.id === value.order[index]);
          if (win && win.mode !== 'minimized') return win.app === 'settings' && win.payload?.pane === 'startup';
        }
        return false;
      }, null, { timeout: 4000 });
      await page.waitForTimeout(250);
      state = await world();
      const startupRow = frame().locator('[data-ocean-key="startup:MyWebSearchScopeMonitor"].ocean-cue').first();
      await startupRow.waitFor({ state: 'visible', timeout: 4000 }).catch(() => false);
      check(`${scene} ${os}: Startup/Login Items opens without advancing`, await title() === now && frontApp(state) === 'settings'
        && JSON.stringify(state.scene.cue) === JSON.stringify(['startup:MyWebSearchScopeMonitor']) && await startupRow.isVisible().catch(() => false), JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-startup-row.png` });
      await setFlagState('startup:MyWebSearchScopeMonitor', 'MyWebSearchScopeMonitor', true);
      state = await world();
      check(`${scene} ${os}: the deferred process returns after startup is flagged`, JSON.stringify(state.scene.cue) === JSON.stringify(['process:mwsoemon.exe'])
        && await processChipCued('mwsoemon.exe') && !state.data.flags?.some(item => item.key === 'process:mwsoemon.exe'), JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-process-return-chip.png` });
      await runningChip().click();
      await waitForFront('taskmanager');
      await page.waitForTimeout(250);
      state = await world();
      const mwRow = frame().locator('[data-ocean-key="process:mwsoemon.exe"].ocean-cue').first();
      check(`${scene} ${os}: the second process is cued after returning to Task Manager`, await title() === now && frontApp(state) === 'taskmanager' && await mwRow.isVisible().catch(() => false), JSON.stringify(state.scene.cue));
      if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-process-return-row.png` });
      await setFlagState('process:mwsoemon.exe', 'mwsoemon.exe', true);
      state = await world();
      check(`${scene} ${os}: completing the inspection does not advance the guide`, await title() === now && !(state.scene.cue ?? []).length, JSON.stringify(state.scene.cue));
      for (const key of ['process:m3srchmn.exe', 'startup:MyWebSearchScopeMonitor', 'process:mwsoemon.exe']) flagged.add(key);
    }
    await tryFlags();
    const activityCueKey = processCueStateTestedThisTurn ? null : await exploreChips();
    await page.waitForTimeout(250); // the overlay moves the cue on its next frame, after whatever exploring opened
    const w = await world();
    if (scene === 'comet-cursor' && now === 'Two boxes already ticked' && !process.env.QUEST_NO_SHOTS) {
      await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-checkbox-flags.png` });
    }
    if (scene === 'iloveyou' && now === 'A love letter from a colleague') {
      const attachmentKey = hardKeys.find(key => key.startsWith('file:'));
      check(`${scene} ${os}: a flagged attachment remains cued until it is opened`, Boolean(attachmentKey && flagged.has(attachmentKey) && w.scene.cue?.includes(attachmentKey)), JSON.stringify(w.scene.cue));
    }
    if (process.env.QUEST_TRACE && scene === 'iloveyou' && now === 'Check what is running' && w.scene.cue?.some(key => key.startsWith('mail:'))) {
      const keys = w.scene.cue;
      const candidates = await frame().evaluate(keys => [...document.querySelectorAll('[data-ocean-key]')]
        .filter(el => keys.includes(el.getAttribute('data-ocean-key')))
        .map(el => ({ key: el.getAttribute('data-ocean-key'), text: el.textContent.trim().slice(0, 80), className: String(el.className), visible: Boolean(el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') })), keys);
      console.log(`  mail-cue DOM=${JSON.stringify(candidates)}`);
    }
    if (os === 'macos' && archiveCueScene && !archiveCueChecked && now === archiveCueStep?.title) {
      await page.waitForTimeout(700);
      const current = await world();
      const attachment = frame().locator('[data-native-app="mail"] button').filter({ hasText: archiveNode.name }).first();
      const actualKey = await attachment.getAttribute('data-ocean-key').catch(() => null);
      const attachmentCued = await attachment.evaluate(el => el.classList.contains('ocean-cue')).catch(() => false);
      const nested = Object.values(current.fs?.nodes ?? {}).find(node => node.kind === 'file' && node.parentId === archiveNode.id);
      const innerVisible = nested ? await frame().getByText(nested.name, { exact: true }).isVisible().catch(() => false) : false;
      const innerCueCount = nested ? await frame().locator(`[data-ocean-key="file:${nested.id}"].ocean-cue`).count().catch(() => 0) : 0;
      const sceneCue = current.scene?.cue ?? [];
      check(`${scene} macos: guide cues the ZIP folder`, sceneCue.includes(archiveKey), JSON.stringify(sceneCue));
      check(`${scene} macos: attachment button has the ZIP folder key`, actualKey === archiveKey, `${actualKey} vs ${archiveKey}`);
      check(`${scene} macos: ZIP attachment button is cued`, attachmentCued, archiveNode.name);
      check(`${scene} macos: inner executable is absent before opening the ZIP`, Boolean(nested) && !innerVisible && innerCueCount === 0, nested?.name ?? 'no nested executable');
      archiveCueChecked = true;
    }
    if (process.env.QUEST_TRACE) {
      const names = (w.scene.cue ?? []).filter(key => key.startsWith('file:')).map(key => w.fs.nodes[key.slice(5)]?.name).filter(Boolean);
      if (names.length) {
        const candidates = await frame().evaluate(names => names.map(name => {
          const label = el => [el.textContent, el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-file-icon'), el.getAttribute('data-item')].filter(Boolean).join(' ').replace(/\\s+/g, ' ').trim();
          return { name, matches: [...document.querySelectorAll('*')].filter(el => label(el).toLowerCase().includes(name.toLowerCase()))
            .sort((a, b) => label(a).length - label(b).length).slice(0, 4)
            .map(el => ({ tag: el.tagName, role: el.getAttribute('role'), key: el.getAttribute('data-ocean-key'), text: label(el).slice(0, 100), className: String(el.className).slice(0, 80) })) };
        }), names);
        console.log(`  file cue DOM=${JSON.stringify(candidates)}`);
      }
    }
    let selectedCue = activityCueKey ? { candidate: null, key: null } : await firstActionableCue(w.scene.cue);
    if (!selectedCue.key && w.scene.cue?.length) {
      await page.waitForTimeout(700); // the glow can land a frame after the window opens
      selectedCue = activityCueKey ? selectedCue : await firstActionableCue(w.scene.cue);
    }
    if (!activityCueKey && frontApp(w) === 'browser' && selectedCue.key === 'app:browser') {
      const choice = w.scene.cue?.find(key => /^(choice|fav):/.test(key));
      const button = choice && frame().locator(`[data-ocean-key="${choice}"]`).first();
      if (button && await button.isVisible()) {
        try {
          await button.scrollIntoViewIfNeeded({ timeout: 1500 });
          await frame().locator(`[data-ocean-key="${choice}"].ocean-cue`).waitFor({ timeout: 1500 });
          selectedCue = await firstActionableCue(w.scene.cue);
        } catch (error) {
          if (process.env.QUEST_TRACE) console.log(`  ${choice} did not become actionable after scrolling: ${error.message.split('\n')[0]}`);
        }
      }
    }
    // The guide can ask the trainee to open a Downloads file before Explorer is showing that folder.
    if (!activityCueKey && frontApp(w) === 'files' && (!selectedCue.key || selectedCue.key === 'app:files')) {
      const waitingForDownload = w.scene.cue?.some(key => key.startsWith('file:') && w.fs.nodes[key.slice(5)]?.parentId === 'downloads');
      const sidebar = os === 'windows' ? '.fx-side-item[data-active="false"]' : 'button[data-fdt="folder:downloads"]';
      const downloads = frame().locator(sidebar).filter({ hasText: /^Downloads$/ }).first();
      if (waitingForDownload && await downloads.isVisible()) selectedCue = { candidate: downloads, key: 'file:downloads' };
    }
    // The synthetic dialog's heading is a flag target, not an action. Use its disclosure button.
    if (!activityCueKey && selectedCue.key?.startsWith('dialog:') && w.scene.cue?.includes('dialog-btn:run')) {
      const disclosure = frame().locator('button.opd-ss-link').first();
      if (await disclosure.isVisible()) selectedCue = { candidate: disclosure, key: 'dialog-disclosure' };
    }
    // A toast can cover the highlighted installer button before it qualifies as an actionable cue.
    // Let the real click wait for the toast to clear instead of skipping the installer page.
    if (!activityCueKey && !selectedCue.key) {
      const button = frame().locator('.ocean-cue[data-ocean-key^="view-btn:"]').first();
      if (await button.isVisible()) selectedCue = { candidate: button, key: await button.getAttribute('data-ocean-key') };
    }
    const cued = selectedCue.candidate ?? frame().locator('.ocean-cue').first();
    const key = activityCueKey ? null : selectedCue.key;
    if (process.env.QUEST_TRACE && (!key || key === `app:${frontApp(w)}`) && !activityCueKey && w.scene.cue?.length) {
      console.log(`  blocked cues: ${JSON.stringify(await frame().evaluate(keys => keys.map(key => ({ key, targets: [...document.querySelectorAll('[data-ocean-key]')]
        .filter(node => node.getAttribute('data-ocean-key') === key).map(node => {
          const box = node.getBoundingClientRect();
          const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
          return { visible: Boolean(box.width && box.height), highlighted: node.classList.contains('ocean-cue'), hit: hit?.closest('[data-ocean-key]')?.getAttribute('data-ocean-key') ?? hit?.className, component: hit?.closest('[code-path]')?.getAttribute('code-path'), box: [box.x, box.y, box.width, box.height].map(Math.round) };
        }) })), w.scene.cue))}`);
    }
    let acted = Boolean(activityCueKey);
    let clickedKey = activityCueKey;
    if (key) {
      try {
        if (key.startsWith('field:')) {
          const [, pageId, n] = key.split(':');
          const field = (await page.evaluate(([id, at]) => {
            const M = window.OceanWorldModel; const p = window.OceanDesktop.getWorld().data.web.pages[id];
            return M.pageFields(p)[Number(at)];
          }, [pageId, n]));
          await cued.click({ timeout: 3000 });
          for (let k = 0; k < (field?.value.length ?? 0); k++) await page.keyboard.press('a');
        // File tiles open with a double-click; mail attachments and Explorer navigation open with one click.
        } else if (key.startsWith('file:') && !(await opensOnSingleClick(cued))) {
          await cued.dblclick({ timeout: 3000 });
        } else {
          await cued.click({ timeout: key.startsWith('view-btn:') ? 11_000 : 3000 });
        }
        acted = true;
        clickedKey = key;
      } catch (error) {
        const fallbackActed = await mouseFallback(cued, key);
        acted = fallbackActed || acted;
        if (fallbackActed) clickedKey = key;
        if (process.env.QUEST_TRACE) console.log(`  click on ${key} failed (${error.message.split(/\n/)[0]}); mouse fallback ${fallbackActed ? 'worked' : 'found the point covered'}`);
      }
    }
    await page.waitForTimeout(900);
    const after = await title();
    const afterWorld = await world();
    if (scene === 'cih-chernobyl' && now === 'It infects the other programs' && after === '26 April' && key === 'mail:m-april') cihMailFollowed = true;
    if (scene === 'jerusalem' && acted && now === 'Job 10 of 10: a disk tool from Tomas' && after === 'Run the disk tool from drive A:') jerusalemDriveFollowed = true;
    const folderKey = acted && clickedKey?.startsWith('file:') && w.fs.nodes[clickedKey.slice(5)]?.kind === 'folder'
      ? `${now}:${clickedKey}` : null;
    const enteredFolder = folderKey && !navigatedFolders.has(folderKey);
    if (folderKey) navigatedFolders.add(folderKey);
    const cueChanged = Boolean(activityCueKey) || Boolean(enteredFolder)
      || (acted && JSON.stringify(afterWorld.scene.cue) !== JSON.stringify(w.scene.cue));
    const frontChanged = frontApp(afterWorld) !== frontApp(w);
    const afterAt = await guideIndex();
    const advanced = afterAt > at;
    if (advanced) {
      if (acted) followed++;
      stuck = 0;
      // Keep and Remove are alternative answers to this one in-desktop alert, not consecutive actions.
      const keptFile = scene === 'avg-user32' && now === "The file's Properties, and the alert"
        && guide.steps[at]?.title === 'You pressed Remove' && clickedKey === 'view-btn:done' && after === 'You kept the file';
      for (let skipped = keptFile ? at + 1 : at; skipped < afterAt - 1; skipped++) {
        if (!requiresGesture(skipped)) continue;
        missedGesture = true;
        check(`${scene} ${os}: cannot jump over a required action`, false, guide.steps[skipped - 1]?.title);
      }
    } else if (cueChanged || frontChanged) { stuck = 0; }
    else stuck++;
    let pressedNext = false;
    if (!advanced && stuck >= (requiresGesture(at) ? 5 : acted ? 2 : 1)) {
      if (requiresGesture(at)) {
        missedGesture = true;
        check(`${scene} ${os}: required action advances without Guide Next`, false, `${now}; expected ${JSON.stringify(guide.steps[at]?.when)}; last cue ${clickedKey ?? 'none'}`);
        if (process.env.QUEST_TRACE) console.log(`  stalled state ${JSON.stringify({ browser: afterWorld.data.browser?.tabs.map(tab => [tab.url, tab.id === afterWorld.data.browser.activeTabId]), windows: afterWorld.windows.map(win => [win.app, win.mode, win.payload?.view]), dialogs: afterWorld.dialogs?.map(dialog => dialog.kind) })}`);
        break;
      }
      pressedNext = true;
      await page.locator('#guide-next').click();
      await page.waitForTimeout(900);
      nexted++;
      stuck = 0;
    }
    const turnEnd = pressedNext ? await title() : after;
    if (scene === 'flashback' && !pressedNext) {
      if (now === 'The installer runs' && clickedKey === 'view-btn:done' && turnEnd === 'The installer says it worked') flashbackInstallerFollowed = true;
      if (now === 'The installer says it worked' && clickedKey === 'link:m-mail-dessert' && turnEnd === 'Not the page from the morning') flashbackRecipeFollowed = true;
    }
    const traceAction = pressedNext ? `guide-next (after ${clickedKey ?? 'no cue'})` : clickedKey;
    if (process.env.QUEST_TRACE) console.log(`  turn ${turn} [${now}] cue=${JSON.stringify(w.scene.cue)} clicked=${traceAction} acted=${acted} frontChanged=${frontChanged} -> [${turnEnd}]`);
    if (scene === 'iloveyou' && now === 'A message from Priya' && clickedKey === 'browser:new-tab' && !pressedNext && turnEnd === 'It changes the home page') homepageFollowed = true;
    if (scene === 'iloveyou' && !inspectionDone && (now === 'Check what is running' || inspectionTrace.length)) {
      const flagsAdded = [...priorInspectionFlags, ...[...flagged].filter(key => !flagsBefore.has(key))];
      inspectionTrace.push({ from: now, clicked: pressedNext ? 'guide-next' : clickedKey, to: turnEnd, flagsAdded });
      if (turnEnd === 'Back to work') inspectionDone = true;
    }
    if (!process.env.QUEST_NO_SHOTS && turn % 3 === 0) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-${String(turn).padStart(2, '0')}.png` });
  }
  await tryFlags();
  await page.waitForFunction(total => {
    const grade = document.querySelector('.grade-big')?.textContent ?? '';
    return grade.includes(`${total} / ${total}`);
  }, hardKeys.length, { timeout: 5000 }).catch(() => {});
  if (!process.env.QUEST_NO_SHOTS) await page.screenshot({ path: `${OUT}/quest-${scene}-${os}-end.png` });
  const end = await title();
  const w = await world();
  if (scene === 'cih-chernobyl') check(`${scene} ${os}: opening Priya's mail advances the guide without Next`, cihMailFollowed);
  if (scene === 'jerusalem' && os === 'windows') check(`${scene} ${os}: using Explorer advances the drive step without Next`, jerusalemDriveFollowed);
  if (scene === 'flashback') {
    check(`${scene} ${os}: closing the simulated installer advances without Next`, flashbackInstallerFollowed);
    check(`${scene} ${os}: clicking the recipe email link advances without Next`, flashbackRecipeFollowed);
  }
  if (os === 'macos' && archiveCueScene) check(`${scene} macos: inspected the ZIP cue before it opened`, archiveCueChecked, archiveCueStep?.title ?? 'no cue step');
  const steps = guide.steps.length;
  const middle = guide.steps.filter(step => step.when).length;
  check(`${scene} ${os}: reaches the grade card`, end === 'How did you do?', end);
  check(`${scene} ${os}: every required guide transition played without Next`, !missedGesture && end === 'How did you do?');
  check(`${scene} ${os}: the trainee played most steps (${followed} by their own gestures, ${nexted} by Next, of ${steps})`, followed >= Math.ceil(middle * 0.6), `${middle} steps have a when`);
  if (scene === 'mywebsearch' && process.env.QUEST_TEST_PROCESS_CUE_STATES === '1') {
    check(`${scene} ${os}: process-chip stack/order state test ran`, processCueStateTested);
  }
  if (scene === 'iloveyou') {
    check(`${scene} ${os}: opening a new tab advances the homepage step without Next`, homepageFollowed);
    const actions = inspectionTrace.map(item => item.clicked);
    const flagsInOrder = inspectionTrace.flatMap(item => item.flagsAdded);
    const mailTurn = inspectionTrace.find(item => item.clicked === 'mail:m-tomas-item' && item.to === 'Back to work');
    const ordered = flagsInOrder.indexOf('process:wscript.exe') >= 0
      && flagsInOrder.indexOf('startup:MSKernel32') > flagsInOrder.indexOf('process:wscript.exe')
      && actions.includes('app:settings') && mailTurn
      && actions.indexOf('app:settings') <= inspectionTrace.indexOf(mailTurn);
    check(`${scene} ${os}: process → startup → Tomas's email advances by gesture, without Next`, inspectionDone && ordered && actions.every(action => action !== 'guide-next'), JSON.stringify(inspectionTrace));
  }
  const finalFlagKeys = new Set(w.data.flags?.map(item => item.key) ?? []);
  const missingFlags = hardKeys.filter(key => !finalFlagKeys.has(key));
  check(`${scene} ${os}: every hard flag is still placed (${hardKeys.length - missingFlags.length}/${hardKeys.length})`, missingFlags.length === 0, missingFlags.join(', '));
  const gradeText = await page.locator('.grade-big').innerText().catch(() => '');
  check(`${scene} ${os}: the grade card counts them`, gradeText.includes(`${hardKeys.length} / ${hardKeys.length}`), gradeText);
  check(`${scene} ${os}: the quota is complete`, !w.data.quota || w.data.quota.done === w.data.quota.total, JSON.stringify(w.data.quota));
  check(`${scene} ${os}: no page errors and no network`, !errors.length && !external.length, [...errors, ...external].slice(0, 3).join(' | '));
  results.push({ os, followed, nexted, flags: hardKeys.length - missingFlags.length });
  await page.close();
}
await stop();
console.log(`${failures ? 'FAILED' : 'OK'}: ${JSON.stringify(results)}`);
process.exit(failures ? 1 : 0);
