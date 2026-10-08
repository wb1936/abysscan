// Static tool reports to EVIDENCE.md `static` items (docs/SPEC.md 6.4 "Static", 6.6 "Static"). Pure: the runner (deploy/detonation/runner:
// pdf_static.py, ps1_static.py, office.py) prints raw tool facts, this maps them. Static items only add Twilight signals (EVIDENCE.md).
// Everything read here came out of the sandbox, so shapes are checked and strings are cut before they reach an item.

const TEXT = 200;
const MAX_PER_KIND = 10;
const text = (value, size = TEXT) => String(value ?? '').slice(0, size);
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const item = (kind, at, detail, fields) => ({ source: 'static', kind, detail, at, ...fields });
const capped = list => list.slice(0, MAX_PER_KIND);

// pdfid names that make a PDF an exploit candidate when the count is above zero.
const PDF_EXPLOIT_NAMES = ['/JS', '/JavaScript', '/OpenAction', '/AA', '/Launch', '/EmbeddedFile', '/RichMedia', '/XFA'];

/** `pdf_static.py` output: one `exploit-indicator` per pdfid name found. A pdfid failure is an `emulation-stopped` item (the check did not run). */
export function mapPdf(report, { at }) {
  const counts = isObject(report?.pdfid) ? report.pdfid : {};
  const found = PDF_EXPLOIT_NAMES.filter(name => Number(counts[name]) > 0);
  const items = found.map(name => item('exploit-indicator', at, `pdfid found ${name} ${Number(counts[name])} time(s)`, { indicator: `pdf ${name}`, tool: 'pdfid' }));
  if (Object.keys(counts).length === 0) items.push(item('emulation-stopped', at, 'pdfid produced no counts.', { reason: 'pdfid-failed' }));
  return items;
}

// Hits of ps1_static.py by pattern id. `encoded-command` and `base64-decode` hide a payload; the two flags hide the process.
const PS1_OBFUSCATION = { 'base64-decode': 'base64 decoding', 'encoded-command': 'encoded command', 'char-join': 'character-code string building' };
const PS1_HIDDEN = { 'hidden-window': 'hidden window', 'execution-policy-bypass': 'execution policy bypass' };

/** `ps1_static.py` output (`{hits: [{id, count, preview}]}`). */
export function mapPs1(report, { at }) {
  const hits = Array.isArray(report?.hits) ? report.hits.filter(hit => isObject(hit) && typeof hit.id === 'string') : [];
  return hits.flatMap(({ id, preview }) => {
    if (PS1_OBFUSCATION[id]) return [item('obfuscation', at, `PowerShell uses ${PS1_OBFUSCATION[id]}.`, { technique: PS1_OBFUSCATION[id] })];
    if (PS1_HIDDEN[id]) return [item('hidden-command', at, `PowerShell uses a ${PS1_HIDDEN[id]} flag.`, { tool: 'powershell', commandPreview: text(preview) })];
    if (id === 'download-cradle') return [item('suspicious', at, 'The script downloads from the network.', { indicator: 'powershell download cradle' })];
    return [];
  });
}

const OLEVBA_OBFUSCATION = new Set(['Hex Strings', 'Base64 Strings', 'Dridex Strings', 'VBA obfuscated Strings', 'VBA Stomping']);

/**
 * `office.py` output: olevba's analysis table (`type`, `keyword`) and the LibreOffice result. An auto-exec macro is an
 * `exploit-indicator`; suspicious keywords and IOCs are `suspicious`; encoded strings are `obfuscation`. A document that
 * LibreOffice did not open, or that olevba could not read, is `emulation-stopped` (the run did not complete).
 */
export function mapOffice(report, { at }) {
  const olevba = isObject(report?.olevba) ? report.olevba : {};
  const rows = Array.isArray(olevba.analysis) ? olevba.analysis.filter(isObject) : [];
  const byType = type => rows.filter(row => row.type === type);
  const items = [
    ...capped(byType('AutoExec')).map(row => item('exploit-indicator', at, `olevba found an auto-exec macro trigger: ${text(row.keyword)}.`, { indicator: `vba auto-exec ${text(row.keyword, 60)}`, tool: 'olevba' })),
    ...capped([...byType('Suspicious'), ...byType('IOC')]).map(row => item('suspicious', at, `olevba flagged ${text(row.type)}: ${text(row.keyword)}.`, { indicator: `vba ${text(row.keyword, 60)}`, tool: 'olevba' })),
    ...capped(rows.filter(row => OLEVBA_OBFUSCATION.has(row.type))).map(row => item('obfuscation', at, `olevba found ${text(row.type)}.`, { technique: text(row.type, 60) })),
  ];
  if (olevba.ok === false) items.push(item('emulation-stopped', at, 'olevba could not read the document.', { reason: 'olevba-failed' }));
  const office = isObject(report?.libreoffice) ? report.libreoffice : {};
  if (office.opened !== true) {
    items.push(item('emulation-stopped', at, office.timedOut ? 'LibreOffice did not finish opening the document in time.' : 'LibreOffice could not open the document.', { reason: office.timedOut ? 'libreoffice-timeout' : 'libreoffice-failed' }));
  }
  return items;
}
