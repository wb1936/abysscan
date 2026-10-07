import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const OLD_LADDER_PHRASES = [
  'open or run a malicious file',
  'disclose a factor or approve attacker-induced mfa',
  'give the attacker a password',
  'navigate or authorise',
  'no fresh response by the displayed victim',
  'victim-action ladder',
  'victim-action depth',
  'the less its victim could have done',
  'the less the victim could have done',
  'open or run content',
  'supply a factor',
  'supply a password to the attacker',
  'visit or authorize without giving',
  'no attack-specific victim response required',
];

const CHECKED_SOURCES = [
  'backend/ocean-profiles.mjs',
  'tools/generate-ocean-selection-doc.mjs',
  'docs/ocean-selection.md',
];

const PENDING_SOURCES = [
  'index.html',
  'ui/abyss/index.html',
  'ui/desktop/ocean-profiles.html',
  'src/index.template.html',
  'data/ocean-taxonomy.json',
  'data/ocean-menu-taxonomy.json',
  'tools/build-ocean-taxonomy.mjs',
  'tools/retrodiffusion-family-depth-study.py',
  'docs/ocean-taxonomy.md',
  'docs/ocean-menu-taxonomy.md',
  'docs/VISION.md',
  'docs/DETONATION-DESIGN.md',
  'tests/desktop-ui.test.mjs',
  'tests/browser-integration.test.mjs',
];

function assertNoOldLadderWording(path) {
  const text = readFileSync(join(root, path), 'utf8').toLowerCase();
  for (const phrase of OLD_LADDER_PHRASES) assert.ok(!text.includes(phrase), `${path} contains old ladder wording "${phrase}"`);
}

for (const path of CHECKED_SOURCES) {
  test(`${path} has no old victim-action ladder wording`, () => assertNoOldLadderWording(path));
}

for (const path of PENDING_SOURCES) {
  test(`${path} old victim-action wording awaits the harm-tier migration`, { todo: 'R-L1: migrate this path to the harm tiers' }, () => assertNoOldLadderWording(path));
}
