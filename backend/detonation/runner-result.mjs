// The detonate runner's last stdout line (deploy/detonation/runner/run.sh) to evidence, coverage steps and child entries
// (docs/SPEC.md 5.3, 6.6; docs/detonation/EVIDENCE.md). Pure. The line is produced by tools that handled an untrusted file, so it is
// parsed defensively: anything unexpected is dropped, never thrown.
import { emulationCoverage, mapEmulation } from './emulator.mjs';
import { mapBrowser } from './browser.mjs';
import { mapOffice, mapPdf, mapPs1 } from './static.mjs';

export const MAX_DEPTH = 3; // SPEC 5.3: archives nested up to 3 levels are unpacked
export const MAX_ENTRIES = 50;
export const MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
const MAX_HEAD_BYTES = 32 * 1024;
const CHILD_PATH = /^\/home\/dana\/Downloads\/\.unpacked\/\d+\/\d+\.[a-z0-9]{0,8}$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const STOP_REASONS = { entries: 'more than 50 entries', bytes: 'more than 50 MB unpacked', ratio: 'a compression ratio above 100:1', encrypted: 'an encrypted entry', error: 'an unreadable archive' };
const HOST_URL = /^[a-z][a-z0-9+.-]*:\/\/(?:[^/@\s]*@)?(\[[^\]]+\]|[^/:?#\s]+)/i;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, size = 200) => String(value ?? '').slice(0, size);

/** The runner's status object: the last non-empty stdout line, if it is JSON with `detonationRunner: 1`; else null. */
export function parseRunnerLine(stdout) {
  const last = String(stdout ?? '').trimEnd().split('\n').at(-1);
  try {
    const parsed = JSON.parse(last);
    return isObject(parsed) && parsed.detonationRunner === 1 ? parsed : null;
  } catch {
    return null;
  }
}

const hostOf = url => HOST_URL.exec(String(url))?.[1]?.toLowerCase().replace(/^\[|\]$/g, '');

/** Link text that names one host while the link goes to another, or a link to an address, is a phishing indicator (harm unproven). */
function linkIndicators(links, at) {
  const items = [];
  for (const { href, text: shown } of Array.isArray(links) ? links.filter(isObject).slice(0, 50) : []) {
    const target = hostOf(href);
    const named = hostOf(/^[a-z][a-z0-9+.-]*:\/\//i.test(shown) ? shown : `http://${String(shown).trim()}`);
    const mismatch = target && named && /^[^\s]+\.[^\s]+$/.test(String(shown).trim()) && target !== named;
    if (mismatch || (target && IPV4.test(target)) || target?.startsWith('xn--')) {
      items.push({ source: 'static', kind: 'phishing-indicator', detail: 'An email link does not go where its text says, or goes to a bare address.', at, indicator: mismatch ? 'link text differs from target host' : 'link to an address or punycode host' });
    }
  }
  return items.slice(0, 10);
}

/**
 * Children of an unpack result: only entries whose runner path is under ~/Downloads/.unpacked, with a decoded head (first bytes, for
 * typing) and a size. `stopped` becomes an `emulation-stopped` item. Returns `{children, evidence, stopped}`.
 */
export function mapUnpack(unpack, { at }) {
  const entries = Array.isArray(unpack?.entries) ? unpack.entries.filter(isObject).slice(0, MAX_ENTRIES) : [];
  const children = entries.flatMap(entry => {
    const head = typeof entry.head === 'string' && BASE64.test(entry.head) && entry.head.length <= Math.ceil(MAX_HEAD_BYTES * 4 / 3) + 4 ? Buffer.from(entry.head, 'base64') : null;
    return head && CHILD_PATH.test(String(entry.path)) && Number.isSafeInteger(entry.size) && entry.size >= 0
      ? [{ name: text(entry.name), size: entry.size, path: entry.path, head }] : [];
  });
  const stopped = typeof unpack?.stopped === 'string' ? unpack.stopped : null;
  const evidence = [
    ...(stopped ? [{ source: 'static', kind: 'emulation-stopped', detail: `Unpacking stopped: ${STOP_REASONS[stopped] ?? 'a limit'}.`, at, reason: `unpack-${stopped in STOP_REASONS ? stopped : 'limit'}` }] : []),
    ...linkIndicators(unpack?.links, at),
  ];
  return { children, evidence, stopped };
}

const exitDetail = (line, what) => `${what}; exit code ${Number(line.exitCode) || 0}.`;

/**
 * Maps one runner status line. `kind` is the runner kind. Returns `{evidence, steps, children}`: `steps` are SPEC 6.6 coverage steps
 * (`{step, status, detail}`) for what this runner did; the caller adds `identify`. A kind with no parsable line gets a failed step.
 */
export function mapRunnerLine(kind, line, { at, sampleUrl }) {
  if (!line) return { evidence: [], steps: [{ step: kind === 'zip' || kind === 'eml' ? 'unwrap' : kind === 'exe' ? 'emulate' : 'run', status: 'failed', detail: 'The runner printed no result.' }], children: [] };
  switch (kind) {
    case 'py': case 'sh': case 'node':
      return { evidence: [], steps: [{ step: 'run', status: 'done', detail: exitDetail(line, 'The script ran') }], children: [] };
    case 'ps1': {
      const evidence = mapPs1(line.static, { at });
      return { evidence, steps: [{ step: 'static', status: 'done', detail: `${evidence.length} indicator(s) in the script text.` }, { step: 'run', status: 'done', detail: exitDetail(line, 'PowerShell 7 ran the script') }], children: [] };
    }
    case 'html': case 'svg': case 'pdf': {
      const evidence = [...mapBrowser(line.browser, { at, sampleUrl }), ...(kind === 'pdf' ? mapPdf(line.static, { at }) : [])];
      const stopped = isObject(line.browser) && line.browser.error;
      const steps = [
        ...(kind === 'pdf' ? [{ step: 'static', status: 'done', detail: `pdfid and pdf-parser found ${evidence.filter(item => item.kind === 'exploit-indicator').length} exploit indicator(s).` }] : []),
        {
          step: 'run', status: stopped ? 'stopped' : 'done',
          detail: stopped ? 'The browser stopped before the page finished.'
            : kind === 'pdf' ? 'Loaded in Chromium; its headless shell has no PDF viewer, so the PDF was not rendered.' : 'Rendered in headless Chromium with no network; screenshots taken.',
        },
      ];
      return { evidence, steps, children: [] };
    }
    case 'office': {
      const evidence = mapOffice(line.office, { at });
      const opened = isObject(line.office?.libreoffice) && line.office.libreoffice.opened === true;
      const macros = Number(line.office?.olevba?.macroCount) || 0;
      return {
        evidence,
        steps: [
          { step: 'static', status: line.office?.olevba?.ok === false ? 'failed' : 'done', detail: `olevba found ${macros} macro module(s).` },
          { step: 'run', status: opened ? 'done' : 'stopped', detail: opened ? 'LibreOffice opened the document with macros enabled.' : 'LibreOffice did not finish opening the document.' },
        ],
        children: [],
      };
    }
    case 'exe': {
      const evidence = mapEmulation(line.emulation, { at });
      const { status, detail } = emulationCoverage(line.emulation);
      return { evidence, steps: [{ step: 'emulate', status, detail }], children: [] };
    }
    case 'zip': case 'eml': {
      const { children, evidence, stopped } = mapUnpack(line.unpack, { at });
      return {
        evidence,
        steps: [{ step: 'unwrap', status: stopped ? 'stopped' : 'done', detail: stopped ? `Unpacked ${children.length} entries, then stopped: ${STOP_REASONS[stopped] ?? 'a limit'}.` : `Unpacked ${children.length} entries.` }],
        children,
      };
    }
    default:
      return { evidence: [], steps: [], children: [] };
  }
}
