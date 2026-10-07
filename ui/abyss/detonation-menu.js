// Detonation Ocean main menu glue (surface page only). Runs at the end of <body>, before the renderer module.
// The renderer is built around a list of "attack" records; tools/patch-abyss-sprites.mjs hands it the shared
// ocean instead: real records from GET /api/ocean (one creature per eaten finding, one anchor per fish school),
// the octopus, and invisible "ghost" records that keep the camera framing and the seabed in place when the ocean
// is empty. Nothing here touches the renderer's logic; every network failure degrades to an empty ocean.
(() => {
  'use strict';

  // ---- Environment ------------------------------------------------------------------------------------------
  // Production = the server sets <meta name="do-env" content="production">, or nothing forces development and the
  // page is not served from a loopback host. content="development" forces development anywhere.
  const isProduction = (flag, hostname) =>
    flag === 'production' || (flag !== 'development' && !/^(localhost|127\.0\.0\.1|\[::1\]|::1|.+\.localhost)$/.test(hostname));
  const production = isProduction(document.querySelector('meta[name="do-env"]')?.content, location.hostname);
  document.documentElement.dataset.env = production ? 'production' : 'development';
  if (production) {
    // Links go; sections stay in the DOM (the renderer fills them) but are hidden and left out of the dive.
    document.querySelectorAll('nav [data-dev-only]').forEach((node) => node.remove());
    document.querySelectorAll('section[data-dev-only]').forEach((node) => { node.hidden = true; });
  }

  // ---- Tiers (SPEC 9.4) -------------------------------------------------------------------------------------
  const TIERS = {
    5: { name: 'Sunlight', depth: '0–200 m', meaning: 'Clean', line: 'The run finished and no harmful or suspicious behaviour was observed.' },
    4: { name: 'Twilight', depth: '200–1,000 m', meaning: 'Risky', line: 'Suspicious but unproven, or the run was inconclusive. The light is going.' },
    3: { name: 'Midnight', depth: '1,000–4,000 m', meaning: 'Steals', line: 'The file read credentials, browser data or keys, logged keystrokes, captured the screen or tried to send data out.' },
    2: { name: 'Abyss', depth: '4,000–6,000 m', meaning: 'Takes control', line: 'The file planted itself, took remote control, injected code, switched off defences or fetched a second stage.' },
    1: { name: 'Trench', depth: '6,000–11,000 m', meaning: 'Destroys', line: 'The file encrypted, wiped or deleted data, dropped a ransom note or tried to spread.' },
  };
  const SEV = { sunlight: 5, twilight: 4, midnight: 3, abyss: 2, trench: 1 };
  const tier = (sev) => TIERS[sev] ?? TIERS[1];
  const meaning = Object.fromEntries(Object.entries(TIERS).map(([sev, entry]) => [sev, entry.meaning]));

  // ---- Ocean records ----------------------------------------------------------------------------------------
  const MAX_CREATURES = 22; // SPEC 9.7: more are listed in the Bestiary only
  const MAX_SCHOOLS = 24;
  const BASE_SIZE = 0.7; // renderer units: a creature that has eaten one file is 0.7 x the renderer's nominal size
  const SHEET_VECTOR = { cookiecutter: 'theft', anglerfish: 'phishing', siphonophore: 'botnet', viperfish: 'exploit', 'isopod-host': 'supply-chain', octopus: 'ransomware' };
  const sheetOf = (path) => /\/([a-z-]+)-(?:sunlight|twilight|midnight|abyss|trench)-spritesheet\.png$/.exec(path ?? '')?.[1];
  const hash = (text) => [...text].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7);
  const titleCase = (slug) => slug.replace(/-/g, ' ').replace(/^./, (ch) => ch.toUpperCase());
  const files = (count) => `${count} ${count === 1 ? 'file' : 'files'}`;

  // The renderer reads these legacy fields; the rest is the Detonation Ocean record.
  const record = (fields) => ({ attacker_cost: 3, lure: false, type: '', cls: '', stages: 0, summary: '', lesson: '', confidence: '', source_urls: [], impact: 3, ...fields });

  // Ghosts: two per band at the extremes of the band, plus the floor Kraken the seabed scene is built around.
  const ghost = (sev, year, extra = {}) => record({ id: `ghost-${sev}-${year}`, name: '', year, vector: 'bec', sev, ghost: true, ...extra });
  const GHOSTS = [
    ...[5, 4, 3, 2, 1].flatMap((sev) => [ghost(sev, 0), ghost(sev, 100)]),
    ghost(1, 50, { id: 'ghost-floor', vector: 'ransomware', impact: 5 }),
  ];

  // Trench creatures live in the first Trench band: the renderer's floor scene reads every Kraken in the deepest band.
  function creatureRecord(entry, eaten) {
    const sprite = entry.sprite ?? entry.fallbackSprite ?? 'ui/abyss/pixel/creatures/viperfish-abyss-spritesheet.png';
    // The renderer needs a family for its hidden body; sheets without a legacy family take one by depth.
    const vector = SHEET_VECTOR[sheetOf(sprite)] ?? { midnight: 'theft', abyss: 'exploit', trench: 'ransomware' }[entry.depth] ?? 'exploit';
    return record({
      id: entry.findingId, anchor: entry.findingId, kind: 'creature', name: entry.creature, year: 8 + (hash(entry.findingId) % 85),
      vector, sev: SEV[entry.depth] ?? SEV.abyss, sprite, eaten, plainWords: entry.plainWords,
      sizeMul: BASE_SIZE * Math.min(3, 1 + Math.log2(Math.max(1, eaten))),
    });
  }

  const octopus = (entry) => record({
    id: 'octopus', anchor: 'octopus', kind: 'system', name: entry.creature, year: 50, vector: 'ransomware', sev: SEV.sunlight,
    sprite: entry.fallbackSprite, plainWords: entry.plainWords, sizeMul: BASE_SIZE,
  });

  // Sunlight records must use a species whose model the renderer preloads before the shallows are built (bec: octopus).
  function schoolRecord(school, fishByName) {
    const entry = fishByName.get(school.species);
    return record({
      id: `school-${school.species}-${school.depth}`, anchor: `fish-${school.species}`, kind: 'school', name: `${titleCase(school.species)} school`,
      year: 8 + (hash(school.species + school.depth) % 85), vector: 'bec', impact: 1, sev: SEV[school.depth] ?? SEV.sunlight,
      school: { species: school.species, count: school.count, types: entry?.types ?? [] }, sizeMul: BASE_SIZE,
    });
  }

  const getJson = (url) => fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const state = { records: [] };

  async function creatures() {
    const [ocean, roster, fish] = await Promise.all([getJson('/api/ocean'), getJson('/data/creatures.json'), getJson('/data/fish.json')]);
    const entries = new Map((roster?.creatures ?? []).map((entry) => [entry.findingId, entry]));
    const fishByName = new Map((fish?.fish ?? []).map((entry) => [entry.species, entry]));
    const found = (Array.isArray(ocean?.creatures) ? ocean.creatures : [])
      .filter((item) => entries.has(item.findingId) && Number.isFinite(item.eaten) && item.eaten > 0)
      .sort((a, b) => b.eaten - a.eaten).slice(0, MAX_CREATURES)
      .map((item) => creatureRecord(entries.get(item.findingId), item.eaten));
    const schools = (Array.isArray(ocean?.schools) ? ocean.schools : [])
      .filter((school) => typeof school.species === 'string' && school.depth in SEV && SEV[school.depth] >= 4 && Number.isFinite(school.count) && school.count > 0)
      .sort((a, b) => b.count - a.count).slice(0, MAX_SCHOOLS)
      .map((school) => schoolRecord(school, fishByName));
    const agent = (roster?.system ?? []).find((entry) => entry.creature === 'Octopus' && entry.fallbackSprite);
    state.records = [...found.filter(Boolean), ...schools, ...(agent ? [octopus(agent)] : [])];
    return [...GHOSTS, ...state.records];
  }

  // ---- Hover tag, click and zone cards ---------------------------------------------------------------------
  const firstSentence = (text) => {
    const sentence = text.split(/(?<=\.)\s/)[0];
    return sentence.length > 70 ? `${sentence.slice(0, sentence.lastIndexOf(' ', 66))}…` : sentence;
  };

  function meta(a) {
    if (a.kind === 'creature') return `${firstSentence(a.plainWords)} · has eaten ${files(a.eaten)}`;
    if (a.kind === 'school') return `${a.school.types.map((type) => `.${type}`).join(' ') || 'file fish'} · ${files(a.school.count)} in this school`;
    return firstSentence(a.plainWords ?? '');
  }

  const coarse = matchMedia('(pointer: coarse)').matches;
  const hint = () => `${coarse ? 'Tap' : 'Click'} to open its Bestiary card`;

  function open(a) {
    if (!a?.anchor) return false;
    location.assign(`/bestiary#${encodeURIComponent(a.anchor)}`);
    return true;
  }

  const badge = (a) => (a.kind === 'creature' ? `×${a.eaten}` : a.kind === 'school' ? `×${a.school.count}` : '');

  function counts(sev) {
    const here = state.records.filter((a) => a.sev === sev);
    const found = here.filter((a) => a.kind === 'creature').length;
    const schools = here.filter((a) => a.kind === 'school');
    const parts = [];
    if (found) parts.push(`${found} ${found === 1 ? 'creature' : 'creatures'}`);
    if (schools.length) parts.push(`${schools.length} fish ${schools.length === 1 ? 'school' : 'schools'}`);
    return parts.length ? parts.join(' · ') : 'Nothing here yet';
  }

  const FLOOR = { 6: ['Trench', 'the deepest water', 'Destroys', 'The deepest water of the dive. The light is long gone.'], 7: ['Trench', 'the floor', 'Destroys', 'The floor of the dive. Hot water vents from black smokers, and nothing goes deeper.'] };

  function zones() {
    for (const card of document.querySelectorAll('.zone-card')) {
      const st = +card.dataset.st;
      const sev = [0, 5, 4, 3, 2, 1, 1, 1][st];
      const info = tier(sev);
      const [name, place, word, line] = FLOOR[st] ?? [info.name, info.depth, info.meaning, info.line];
      card.querySelector('.eyebrow').textContent = `${name} · ${place}`;
      card.querySelector('h2').textContent = word;
      card.querySelector('.lede').textContent = line;
      const count = card.querySelector('.zone-count');
      if (count) { count.textContent = FLOOR[st] ? '' : counts(sev); count.hidden = Boolean(FLOOR[st]); }
      card.setAttribute('aria-label', `${name} ${word}`);
      card.closest('.zone')?.setAttribute('aria-label', `${name} ${word}`);
    }
    const found = state.records.filter((a) => a.kind === 'creature').length;
    document.querySelector('.end-line').textContent = found ? 'Every creature here ate a real file.' : 'The ocean is waiting for its first file.';
    document.querySelector('.end-sub').textContent = 'Nothing is shown about who uploaded what. Only counts, in batches.';
    document.querySelector('.legend-lede').textContent = 'Depth is the tier: the deeper the water, the more harm the file did. Each form is a creature family.';
  }

  function gaugeItem(sev) {
    const info = tier(sev);
    const item = document.createElement('li');
    const name = document.createElement('b');
    name.className = 'gauge-name';
    if (sev === 5) {
      const sun = document.createElement('i');
      sun.className = 'gauge-sun';
      sun.setAttribute('aria-hidden', 'true');
      name.append(sun);
    }
    name.append(info.name);
    const sub = document.createElement('span');
    sub.className = 'gauge-sub';
    sub.textContent = `${info.depth} · ${info.meaning}`;
    item.append(name, sub);
    return item;
  }

  window.__menu = { isProduction, production, tier, tiers: TIERS, meaning, creatures, meta, hint, open, badge, zones, gaugeItem, state };
})();
