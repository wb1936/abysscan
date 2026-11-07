// Programs, views and OS dialogs, drawn the same way in both training shells (docs/desktop-parity/PROGRAMS.md).
// DOM only, no framework: each shell mounts these into an element it owns and sends the returned actions as world intents.
//   fileIcon(type, os, { encrypted, shortcut })                    -> data: URL of an SVG file icon (by FILE_KINDS type)
//   renderView(el, { view, page, os, dark }, onAction(action))     -> draws a program window's content (data.views[id])
//   renderDialog(el, { dialog, world, os, dark }, onAnswer(answer)) -> draws one OS dialog (world.dialogs[n])
//   dialogFrame(dialog, world)                                     -> { modal, width, dim } placement hints for a shell
// Nothing here has an input field: views and prompts are buttons and display-only text, as the project rules require.
(() => {
  'use strict';

  const WM = typeof window !== 'undefined' && window.OceanWorldModel ? window.OceanWorldModel
    : typeof require === 'function' ? require('./world-model.js') : null;

  // ---- file icons -------------------------------------------------------------------------------------------

  // [colour, label, glyph] per type. Glyphs are small SVG fragments drawn in a 48×48 box.
  const ICON_STYLE = {
    program: ['#2b6cb0', '', 'window'], script: ['#5b5b5b', '', 'scroll'], installer: ['#7b4bb7', '', 'box'], macapp: ['#3c7be0', '', 'app'],
    diskimage: ['#8a8f98', '', 'disc'], archive: ['#c9a227', 'ZIP', 'zip'], shortcut: ['#2b6cb0', '', 'link'], library: ['#6b7280', 'DLL', 'gear'],
    data: ['#6b7280', 'DAT', 'page'], java: ['#d9480f', 'JAR', 'cup'], word: ['#2b579a', 'W', 'letter'], 'word-macro': ['#2b579a', 'W', 'letter-macro'],
    sheet: ['#217346', 'X', 'letter'], 'sheet-macro': ['#217346', 'X', 'letter-macro'], slides: ['#c43e1c', 'P', 'letter'], pdf: ['#d93025', 'PDF', 'band'],
    text: ['#6b7280', '', 'lines'], web: ['#0b7a75', '', 'globe'], mail: ['#1a73e8', '', 'envelope'], image: ['#0f9d58', '', 'picture'],
    audio: ['#e8710a', '', 'note'], video: ['#a142f4', '', 'film'], certificate: ['#b8860b', '', 'seal'], folder: ['#e8b339', '', 'folder'],
    unknown: ['#9aa0a6', '', 'blank'],
  };
  const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const svgUrl = body => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${body}</svg>`)}`;
  function glyphOf(kind, colour, label) {
    switch (kind) {
      case 'window': return `<rect x="9" y="12" width="30" height="24" rx="2.5" fill="#fff" stroke="${colour}" stroke-width="2"/><rect x="9" y="12" width="30" height="6" rx="2.5" fill="${colour}"/><rect x="13" y="22" width="9" height="2" fill="${colour}" opacity=".6"/><rect x="13" y="27" width="16" height="2" fill="${colour}" opacity=".4"/>`;
      case 'scroll': return `<path d="M13 9h20a3 3 0 0 1 3 3v24a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V12" fill="#f4f1e8" stroke="#6b6b6b" stroke-width="1.6"/><circle cx="31" cy="32" r="7" fill="${colour}"/><path d="M31 27.5v2m0 5v2m-4.5-4.5h2m5 0h2" stroke="#fff" stroke-width="1.6"/><circle cx="31" cy="32" r="2" fill="#fff"/><path d="M17 16h14M17 20h14M17 24h8" stroke="#8a8a8a" stroke-width="1.4"/>`;
      case 'box': return `<path d="M24 8l15 7v18l-15 7-15-7V15z" fill="${colour}"/><path d="M9 15l15 7 15-7M24 22v18" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/>`;
      case 'app': return `<rect x="8" y="8" width="32" height="32" rx="8" fill="${colour}"/><path d="M16 30l8-14 8 14z" fill="#fff" opacity=".9"/>`;
      case 'disc': return `<circle cx="24" cy="24" r="15" fill="#e8eaed" stroke="${colour}" stroke-width="2"/><circle cx="24" cy="24" r="4" fill="#fff" stroke="${colour}" stroke-width="2"/>`;
      case 'zip': return `<path d="M6 14a3 3 0 0 1 3-3h9l4 4h17a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="#f3c74d" stroke="#c9a227" stroke-width="1.2"/><path d="M24 15v21" stroke="#555" stroke-width="3" stroke-dasharray="2 2"/>`;
      case 'link': return `<rect x="9" y="9" width="30" height="30" rx="4" fill="#fff" stroke="#9aa0a6"/><path d="M15 33l14-14m-8 0h8v8" stroke="${colour}" stroke-width="3" fill="none"/>`;
      case 'folder': return `<path d="M5 13a3 3 0 0 1 3-3h10l4 4h18a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="${colour}"/><path d="M5 19h38v16a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="#f6ca5a"/>`;
      default: {
        const page = `<path d="M12 5h17l9 9v27a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" fill="#fff" stroke="#b8bcc2" stroke-width="1.2"/><path d="M29 5v7a2 2 0 0 0 2 2h7" fill="#e8eaed" stroke="#b8bcc2" stroke-width="1.2"/>`;
        const extra = {
          band: `<rect x="10" y="27" width="28" height="11" fill="${colour}"/><text x="24" y="35.5" font-family="Arial" font-weight="700" font-size="8.5" fill="#fff" text-anchor="middle">${esc(label)}</text>`,
          letter: `<rect x="6" y="19" width="19" height="19" rx="2" fill="${colour}"/><text x="15.5" y="33" font-family="Arial" font-weight="700" font-size="13" fill="#fff" text-anchor="middle">${esc(label)}</text><path d="M28 22h7M28 27h7M28 32h7" stroke="${colour}" stroke-width="1.6" opacity=".5"/>`,
          'letter-macro': `<rect x="6" y="19" width="19" height="19" rx="2" fill="${colour}"/><text x="15.5" y="33" font-family="Arial" font-weight="700" font-size="13" fill="#fff" text-anchor="middle">${esc(label)}</text><circle cx="33" cy="33" r="6" fill="#f9ab00"/><text x="33" y="36.5" font-family="Arial" font-weight="700" font-size="9" fill="#fff" text-anchor="middle">!</text>`,
          lines: `<path d="M16 18h16M16 23h16M16 28h16M16 33h10" stroke="#9aa0a6" stroke-width="1.6"/>`,
          globe: `<circle cx="24" cy="27" r="9" fill="none" stroke="${colour}" stroke-width="1.8"/><path d="M15 27h18M24 18c-4 5-4 13 0 18M24 18c4 5 4 13 0 18" stroke="${colour}" stroke-width="1.4" fill="none"/>`,
          envelope: `<rect x="14" y="21" width="20" height="14" rx="1.5" fill="none" stroke="${colour}" stroke-width="1.8"/><path d="M14 22l10 7 10-7" stroke="${colour}" stroke-width="1.8" fill="none"/>`,
          picture: `<rect x="14" y="19" width="20" height="16" rx="1.5" fill="#e6f4ea" stroke="${colour}" stroke-width="1.4"/><path d="M15 33l6-7 4 4 3-3 5 6z" fill="${colour}"/><circle cx="29" cy="23.5" r="2" fill="#fbbc04"/>`,
          note: `<path d="M21 34V20l10-2v13" stroke="${colour}" stroke-width="2" fill="none"/><circle cx="19" cy="34" r="3" fill="${colour}"/><circle cx="29" cy="31" r="3" fill="${colour}"/>`,
          film: `<rect x="14" y="19" width="20" height="16" rx="1.5" fill="${colour}"/><path d="M22 23v8l6-4z" fill="#fff"/>`,
          seal: `<circle cx="24" cy="26" r="7" fill="${colour}"/><path d="M20 32l-2 7 6-3 6 3-2-7" fill="${colour}"/>`,
          gear: `<circle cx="24" cy="28" r="7" fill="none" stroke="${colour}" stroke-width="3" stroke-dasharray="3 2"/><circle cx="24" cy="28" r="2.5" fill="${colour}"/>${label ? `<text x="24" y="17" font-family="Arial" font-weight="700" font-size="6.5" fill="${colour}" text-anchor="middle">${esc(label)}</text>` : ''}`,
          cup: `<path d="M17 24h12v6a6 6 0 0 1-12 0z" fill="${colour}"/><path d="M29 26h2a2 2 0 0 1 0 4h-2" stroke="${colour}" stroke-width="1.6" fill="none"/><path d="M21 16c-1 2 1 3 0 5M25 16c-1 2 1 3 0 5" stroke="${colour}" stroke-width="1.2" fill="none"/>`,
          page: `<text x="24" y="33" font-family="Arial" font-weight="700" font-size="8" fill="${colour}" text-anchor="middle">${esc(label)}</text>`,
          blank: '',
        }[kind] ?? '';
        return page + extra;
      }
    }
  }
  const iconCache = new Map();
  function fileIcon(type, os = 'windows', flags = {}) {
    const key = `${type}|${os}|${flags.encrypted ? 1 : 0}|${flags.shortcut ? 1 : 0}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const [colour, label, glyph] = ICON_STYLE[type] ?? ICON_STYLE.unknown;
    let body = glyphOf(glyph, colour, label);
    if (flags.shortcut && type !== 'shortcut') body += '<rect x="4" y="30" width="14" height="14" rx="2" fill="#fff" stroke="#9aa0a6"/><path d="M8 40l6-6m-4 0h4v4" stroke="#1a73e8" stroke-width="2" fill="none"/>';
    if (flags.encrypted) body += '<rect x="28" y="29" width="16" height="13" rx="2" fill="#d93025"/><path d="M31.5 29v-3a4.5 4.5 0 0 1 9 0v3" stroke="#d93025" stroke-width="2.2" fill="none"/><circle cx="36" cy="35.5" r="1.8" fill="#fff"/>';
    const url = svgUrl(body);
    iconCache.set(key, url);
    return url;
  }

  // ---- small DOM helpers ------------------------------------------------------------------------------------

  function h(tag, attrs, ...kids) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs ?? {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'style') Object.assign(node.style, value);
      else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
      // A true data-* flag reads "true" (CSS matches [data-x=true]); other true attributes are bare (hidden, disabled).
      else node.setAttribute(key, value === true ? (key.startsWith('data-') ? 'true' : '') : value);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return node;
  }
  const paras = text => String(text ?? '').split(/\n{2,}/).map(block => h('p', { class: 'opv-p' }, block));
  // Status icons: a circle or shield with a mark, drawn inline.
  const STATUS = {
    error: ['#d93025', 'M17 17l14 14M31 17L17 31', 'circle'], warning: ['#f9ab00', 'M24 15v12m0 5v2', 'triangle'], info: ['#1a73e8', 'M24 22v12m0-18v2', 'circle'],
    question: ['#1a73e8', 'M19 19a5 5 0 1 1 7 4.5c-1.5.8-2 1.8-2 3.5m0 4v1', 'circle'], shield: ['#1a73e8', 'M24 16v10m0 4v2', 'shield'],
    'shield-ok': ['#188038', 'M17 24l5 5 9-10', 'shield'], 'shield-bad': ['#d93025', 'M18 18l12 12M30 18L18 30', 'shield'], lock: ['#5f6368', '', 'lock'],
    program: ['#2b6cb0', '', 'program'], gear: ['#5f6368', '', 'gear'], bug: ['#d93025', '', 'bug'], disk: ['#5f6368', '', 'disk'], web: ['#0b7a75', '', 'web'],
    mail: ['#1a73e8', '', 'mail'], money: ['#188038', '', 'money'], user: ['#5f6368', '', 'user'], character: ['#34a853', '', 'character'],
  };
  function statusIcon(name, size = 40) {
    if (!name || name === 'none') return null;
    if (name === 'character') return characterArt(size);
    const [colour, mark, shape] = STATUS[name] ?? STATUS.info;
    const base = {
      circle: `<circle cx="24" cy="24" r="19" fill="${colour}"/>`,
      triangle: `<path d="M24 5l21 37H3z" fill="${colour}"/>`,
      shield: `<path d="M24 4l17 6v12c0 11-7.5 19-17 22C14.5 41 7 33 7 22V10z" fill="${colour}"/>`,
      lock: `<rect x="10" y="21" width="28" height="22" rx="4" fill="${colour}"/><path d="M16 21v-5a8 8 0 0 1 16 0v5" stroke="${colour}" stroke-width="4" fill="none"/>`,
      program: glyphOf('window', colour, ''), gear: `<circle cx="24" cy="24" r="12" fill="none" stroke="${colour}" stroke-width="6" stroke-dasharray="5 3"/><circle cx="24" cy="24" r="5" fill="${colour}"/>`,
      bug: `<ellipse cx="24" cy="27" rx="10" ry="13" fill="${colour}"/><circle cx="24" cy="12" r="6" fill="${colour}"/><path d="M14 22H6m36 0h-8M14 32H6m36 0h-8" stroke="${colour}" stroke-width="3"/>`,
      disk: `<rect x="6" y="14" width="36" height="20" rx="4" fill="${colour}"/><circle cx="35" cy="24" r="2.5" fill="#7ee787"/>`,
      web: `<circle cx="24" cy="24" r="17" fill="none" stroke="${colour}" stroke-width="3"/><path d="M7 24h34M24 7c-7 9-7 25 0 34M24 7c7 9 7 25 0 34" stroke="${colour}" stroke-width="2.4" fill="none"/>`,
      mail: `<rect x="6" y="12" width="36" height="24" rx="3" fill="${colour}"/><path d="M6 14l18 13 18-13" stroke="#fff" stroke-width="2.4" fill="none"/>`,
      money: `<rect x="5" y="13" width="38" height="22" rx="3" fill="${colour}"/><circle cx="24" cy="24" r="6" fill="#fff" opacity=".85"/>`,
      user: `<circle cx="24" cy="17" r="8" fill="${colour}"/><path d="M9 42c1-9 7-14 15-14s14 5 15 14z" fill="${colour}"/>`,
    }[shape];
    return h('img', { class: 'opv-status', alt: '', width: size, height: size, src: svgUrl(`${base}${mark ? `<path d="${mark}" stroke="#fff" stroke-width="3.6" stroke-linecap="round" fill="none"/>` : ''}`) });
  }
  // An original desktop helper character (a round green blob with a cap): fictional art, not a real product's mascot.
  function characterArt(size = 120) {
    return h('img', { class: 'opv-character-art', alt: '', width: size, height: size, src: svgUrl(
      '<ellipse cx="24" cy="44" rx="13" ry="2.5" fill="#000" opacity=".18"/><path d="M24 8c10 0 16 8 16 19s-7 16-16 16S8 38 8 27 14 8 24 8z" fill="#3ccf7a"/>' +
      '<ellipse cx="18" cy="24" rx="4" ry="5" fill="#fff"/><ellipse cx="30" cy="24" rx="4" ry="5" fill="#fff"/><circle cx="19" cy="25" r="2" fill="#1b1b1b"/><circle cx="31" cy="25" r="2" fill="#1b1b1b"/>' +
      '<path d="M18 33c3 3 9 3 12 0" stroke="#1b1b1b" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M11 14c4-8 22-8 26 0l-3 2c-5-4-15-4-20 0z" fill="#f2711c"/><circle cx="24" cy="7" r="2.5" fill="#f2711c"/>') });
  }

  // ---- views ----------------------------------------------------------------------------------------------------

  const TIMERS = new WeakMap();
  const pad = n => String(n).padStart(2, '0');
  const countdown = seconds => {
    const s = Math.max(0, seconds);
    const d = Math.floor(s / 86400);
    return `${d ? `${pad(d)}:` : ''}${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  };
  function clearTimers(el) {
    for (const timer of TIMERS.get(el) ?? []) clearInterval(timer);
    TIMERS.set(el, []);
  }
  const every = (el, ms, fn) => {
    fn();
    const timer = setInterval(fn, ms);
    TIMERS.get(el).push(timer);
  };

  function section(el, item) {
    const tone = item.tone ? ` opv-tone-${item.tone}` : '';
    const box = h('div', { class: `opv-section${tone}` });
    if (item.tone === 'injected') box.append(h('div', { class: 'opv-injected-tag' }, 'Added by the malware, not by the site'));
    if (item.heading) box.append(h('div', { class: 'opv-section-heading' }, item.heading));
    if (item.text) box.append(...paras(item.text));
    if (item.rows) box.append(h('div', { class: 'opv-rows' }, item.rows.map(([label, value]) => [h('div', { class: 'opv-row-label' }, label), h('div', { class: 'opv-row-value' }, value)])));
    if (item.table) {
      box.append(h('div', { class: 'opv-table-wrap' }, h('table', { class: 'opv-table' },
        h('thead', {}, h('tr', {}, item.table.columns.map(col => h('th', {}, col)))),
        h('tbody', {}, item.table.rows.map(row => h('tr', {}, row.map(cell => h('td', {}, cell))))))));
    }
    if (item.items) box.append(h('ul', { class: 'opv-items' }, item.items.map(text => h('li', {}, text))));
    if (item.checks) box.append(h('div', { class: 'opv-checks' }, item.checks.map(check => h('div', { class: 'opv-check', 'data-checked': check.checked }, h('span', { class: 'opv-box' }, check.checked ? '✓' : ''), check.label))));
    if (Number.isInteger(item.progress)) {
      const fill = h('div', { class: 'opv-progress-fill' });
      box.append(h('div', { class: 'opv-progress' }, fill));
      // A short fill animation up to the value: a scan or an install in progress.
      let at = 0;
      every(el, 60, () => {
        at = Math.min(item.progress, at + Math.max(1, item.progress / 40));
        fill.style.width = `${at}%`;
      });
    }
    if (item.timer) {
      const value = h('div', { class: 'opv-timer-value' });
      const start = Date.now();
      box.append(h('div', { class: 'opv-timer' }, h('div', { class: 'opv-timer-label' }, item.timer.label), value));
      every(el, 1000, () => { value.textContent = countdown(item.timer.seconds - Math.floor((Date.now() - start) / 1000)); });
    }
    if (item.code) box.append(h('pre', { class: 'opv-code' }, item.code));
    if (item.note) box.append(h('div', { class: 'opv-note' }, item.note));
    return box;
  }

  function buttonsOf(page, layout, pageIndex, pageCount, onAction, os) {
    let buttons = page.buttons;
    if (!buttons?.length && layout === 'wizard') {
      buttons = [...(pageIndex > 0 ? [{ label: '< Back', action: 'back' }] : []),
        pageIndex < pageCount - 1 ? { label: 'Next >', action: 'next', primary: true } : { label: 'Finish', action: 'done', primary: true },
        { label: 'Cancel', action: 'close' }];
      if (os === 'macos') buttons = buttons.map(button => ({ ...button, label: button.label.replace(/^< /, '').replace(/ >$/, '') }));
    }
    if (!buttons?.length && layout === 'message') buttons = [{ label: 'OK', action: 'close', primary: true }];
    if (!buttons?.length) return null;
    return h('div', { class: 'opv-buttons' }, buttons.map(button => h('button', {
      class: `opv-button${button.primary ? ' opv-primary' : ''}`, type: 'button', onClick: event => { event.stopPropagation(); onAction(button.action ?? 'close'); },
    }, button.label)));
  }

  function body(el, page, view) {
    const parts = [];
    if (page.image) parts.push(h('img', { class: 'opv-image', alt: '', src: page.image }));
    if (page.text) parts.push(...paras(page.text));
    for (const item of page.sections ?? []) parts.push(section(el, item));
    if (page.lines) parts.push(h('pre', { class: 'opv-lines' }, page.lines.join('\n')));
    if (page.counter) {
      const line = h('div', { class: 'opv-counter' });
      const { from, to, label } = page.counter;
      const start = Date.now();
      every(el, 120, () => {
        const n = Math.round(from + (to - from) * Math.min(1, (Date.now() - start) / 9000));
        const percent = to > 0 ? Math.floor((n / to) * 100) : 100;
        line.textContent = label.replace('{n}', n.toLocaleString('en-US')).replace('{to}', to.toLocaleString('en-US')).replace('{p}', percent);
      });
      parts.push(line);
    }
    return parts;
  }

  // The view's content for one page. Page 0 is the view itself; pages[] (when present) replace its content per page.
  // WCAG relative luminance of #rgb / #rrggbb: dark text on a light colour, white on a dark one.
  function inkOn(hex) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex));
    if (!m) return '#fff';
    const full = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1];
    const [r, g, b] = [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#141414' : '#fff';
  }

  function renderView(el, { view, page = 0, os = 'windows', dark = false } = {}, onAction = () => {}) {
    clearTimers(el);
    el.replaceChildren();
    if (!view) return;
    const pages = view.pages?.length ? view.pages : [view];
    const index = Math.min(page, pages.length - 1);
    const current = { ...(view.pages?.length ? {} : view), ...pages[index] };
    const theme = view.theme ?? {};
    const root = h('div', { class: `opv opv-${view.layout} opv-os-${os}${dark ? ' opv-dark' : ''}`, 'data-view-layout': view.layout, 'data-page': index });
    if (theme.bg) root.style.setProperty('--opv-bg', theme.bg);
    if (theme.fg) root.style.setProperty('--opv-fg', theme.fg);
    if (theme.accent) root.style.setProperty('--opv-accent', theme.accent);
    if (theme.header) root.style.setProperty('--opv-header', theme.header);
    // Text on a scene-coloured band (ransom head, wizard side, scan head) is white or near-black, whichever reads.
    if (theme.header) root.style.setProperty('--opv-header-fg', inkOn(theme.header));
    if (theme.accent) root.style.setProperty('--opv-accent-fg', inkOn(theme.accent));
    const heading = current.heading ? h('div', { class: 'opv-heading' }, current.heading) : null;
    const icon = statusIcon(current.icon ?? (view.layout === 'message' ? 'info' : null), view.layout === 'message' ? 36 : 32);
    const buttons = buttonsOf(current, view.layout, index, pages.length, onAction, os);
    const training = h('div', { class: 'opv-training' }, 'Training copy: nothing here is real');
    switch (view.layout) {
      case 'message':
        root.append(h('div', { class: 'opv-message-main' }, icon, h('div', { class: 'opv-message-text' }, heading, body(el, current, view))), buttons);
        break;
      case 'wizard': {
        const steps = view.pages?.length ? h('ol', { class: 'opv-wizard-steps' }, view.pages.map((item, n) => h('li', { 'data-current': n === index, 'data-done': n < index }, item.heading ?? `Step ${n + 1}`))) : null;
        root.append(h('div', { class: 'opv-wizard-side' }, os === 'macos' ? steps : h('div', { class: 'opv-wizard-brand' }, statusIcon(current.icon ?? 'program', 44), view.app ?? view.title)),
          h('div', { class: 'opv-wizard-main' }, h('div', { class: 'opv-wizard-head' }, heading, view.publisher ? h('div', { class: 'opv-sub' }, view.publisher) : null),
            h('div', { class: 'opv-wizard-body' }, body(el, current, view)), buttons));
        break;
      }
      case 'ransom': {
        // Like the real ransom windows, the countdowns stand in a coloured side column next to the demand.
        const timed = (current.sections ?? []).filter(item => item.timer);
        const side = timed.length ? h('div', { class: 'opv-ransom-side' }, timed.map(item => section(el, item))) : null;
        const main = side ? { ...current, sections: current.sections.filter(item => !item.timer) } : current;
        root.append(h('div', { class: 'opv-ransom-head' }, icon ?? statusIcon('lock', 34), heading ?? view.title), training,
          h('div', { class: `opv-ransom-frame${side ? ' opv-ransom-split' : ''}` }, side, h('div', { class: 'opv-ransom-body' }, body(el, main, view))), buttons);
        break;
      }
      case 'console':
        root.append(h('div', { class: 'opv-console-body' }, heading ? h('div', { class: 'opv-console-head' }, heading) : null, body(el, current, view)), buttons);
        break;
      case 'document': {
        const bar = current.bar ? h('div', { class: `opv-bar opv-bar-${current.bar.tone ?? 'warn'}` }, h('span', { class: 'opv-bar-text' }, current.bar.text),
          current.bar.button ? h('button', { class: 'opv-button', type: 'button', onClick: () => onAction(current.bar.action ?? 'next') }, current.bar.button) : null) : null;
        root.append(h('div', { class: 'opv-doc-tool' }, view.app ?? 'Document', h('span', { class: 'opv-sub' }, view.title)), bar,
          h('div', { class: 'opv-doc-scroll' }, h('div', { class: 'opv-doc-page' }, heading, body(el, current, view))), buttons);
        break;
      }
      case 'screen':
        root.append(h('div', { class: 'opv-screen-body' }, heading, body(el, current, view), buttons), h('div', { class: 'opv-training opv-screen-training' }, 'Training illustration: nothing here is real'));
        break;
      case 'scan':
        root.append(h('div', { class: 'opv-scan-head' }, icon ?? statusIcon('shield-bad', 34), h('div', {}, heading ?? view.title, view.app ? h('div', { class: 'opv-sub' }, view.app) : null)), training,
          h('div', { class: 'opv-scan-body' }, body(el, current, view)), buttons);
        break;
      case 'character':
        root.append(h('div', { class: 'opv-balloon' }, heading, current.balloon ? h('p', { class: 'opv-p' }, current.balloon) : null, body(el, { ...current, balloon: undefined }, view), buttons),
          characterArt(110));
        break;
      default:
        root.append(h('div', { class: 'opv-panel-head' }, icon, heading), h('div', { class: 'opv-panel-body' }, body(el, current, view)), buttons);
    }
    el.append(root);
  }

  // ---- OS dialogs -------------------------------------------------------------------------------------------------

  const pathOf = (world, node, os) => {
    const parts = [];
    for (let at = world.fs.nodes[node?.parentId]; at && at.id !== 'root'; at = world.fs.nodes[at.parentId]) parts.unshift(at.id === 'home' ? world.user.short : at.name);
    if (os === 'macos') return `/Users/${parts.join('/')}`;
    return `C:\\Users\\${parts.join('\\')}`;
  };
  const sizeOf = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
  const dateOf = iso => { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return iso; } };

  // Placement hints: elevation dims the whole screen (the secure desktop), the others float over it.
  function dialogFrame(dialog) {
    return { modal: dialog.kind !== 'autoplay' && dialog.kind !== 'detected', dim: dialog.kind === 'elevation', corner: dialog.kind === 'autoplay' || dialog.kind === 'detected' };
  }

  function renderDialog(el, { dialog, world, os = 'windows', dark = false } = {}, onAnswer = () => {}) {
    clearTimers(el);
    el.replaceChildren();
    if (!dialog || !world) return;
    const node = dialog.fileId ? world.fs.nodes[dialog.fileId] : null;
    const program = dialog.programId ? world.data.programs?.[dialog.programId] : null;
    const type = node ? WM.fileTypeOf(node) : { type: 'program', label: 'Application', ext: 'exe' };
    // Where the file came from, as macOS records it: a mail attachment, else a web download.
    const fromMail = !!node && (world.data.mail?.messages ?? []).some(message => message.attachments?.includes(node.id));
    const name = node?.name ?? program?.name ?? 'program';
    const publisher = program ? program.publisher : null;
    const icon = node ? fileIcon(WM.iconTypeOf(node), os, { encrypted: node.encrypted }) : fileIcon('program', os);
    const mac = os === 'macos';
    const winExe = mac && ['program', 'script', 'installer', 'library'].includes(type.type) && type.ext !== 'sh' && type.ext !== 'command' && type.ext !== 'pkg';
    const button = (label, answer, primary) => h('button', { class: `opd-button${primary ? ' opd-primary' : ''}`, type: 'button', onClick: event => { event.stopPropagation(); onAnswer(answer); } }, label);
    const root = h('div', { class: `opd opd-${dialog.kind} opd-os-${os}${dark ? ' opd-dark' : ''}`, 'data-dialog-kind': dialog.kind, 'data-dialog-id': dialog.id, role: 'dialog', 'aria-modal': 'true' });
    const fileImg = size => h('img', { class: 'opd-file-icon', alt: '', width: size, height: size, src: icon });
    const rows = list => h('div', { class: 'opd-rows' }, list.filter(Boolean).map(([label, value, cls]) => [h('div', { class: 'opd-row-label' }, label), h('div', { class: `opd-row-value ${cls ?? ''}` }, value)]));
    const title = text => h('div', { class: 'opd-title' }, h('span', {}, text), mac ? null : h('button', { class: 'opd-x', type: 'button', 'aria-label': 'Close', onClick: () => onAnswer('cancel') }, '✕'));

    switch (dialog.kind) {
      case 'open-warning':
        if (mac) {
          root.append(h('div', { class: 'opd-mac-alert' }, fileImg(64),
            h('div', { class: 'opd-heading' }, winExe ? `“${name}” is a Windows program.` : `“${WM.displayName(name, 'macos')}” is an app downloaded from the Internet. Are you sure you want to open it?`),
            h('p', { class: 'opd-text' }, winExe ? 'A Mac cannot run it. This training desktop shows what it does on the Windows PC it was made for.' : `${fromMail ? 'Mail' : 'Safari'} downloaded this file ${dateOf(node?.modified)}.`),
            h('div', { class: 'opd-buttons opd-stack' }, button(winExe ? 'Show what it does' : 'Open', 'run'), button('Cancel', 'cancel', true))));
        } else {
          root.append(title('Open File - Security Warning'), h('div', { class: 'opd-body' },
            h('div', { class: 'opd-question' }, 'Do you want to run this file?'),
            h('div', { class: 'opd-split' }, fileImg(40), rows([['Name:', pathOf(world, node, os) + '\\' + name, 'opd-strong'],
              ['Publisher:', publisher ?? 'Unknown Publisher', publisher ? '' : 'opd-link'], ['Type:', type.label], ['From:', pathOf(world, node, os)]])),
            h('div', { class: 'opd-buttons' }, button('Run', 'run'), button('Cancel', 'cancel', true)),
            h('div', { class: 'opd-check' }, h('span', { class: 'opd-box' }, '✓'), 'Always ask before opening this file'),
            h('div', { class: 'opd-footer' }, statusIcon('shield', 22), h('span', {}, 'While files from the Internet can be useful, this file type can potentially harm your computer. If you do not trust the source, do not run this software. ', h('span', { class: 'opd-link' }, "What's the risk?")))));
        }
        break;
      case 'reputation':
        if (mac) {
          root.append(h('div', { class: 'opd-mac-alert' }, statusIcon('warning', 58),
            h('div', { class: 'opd-heading' }, `“${WM.displayName(name, 'macos')}” Not Opened`),
            h('p', { class: 'opd-text' }, `Apple could not verify “${WM.displayName(name, 'macos')}” is free of malware that may harm your Mac or compromise your privacy.`),
            h('div', { class: 'opd-buttons opd-stack' }, button('Done', 'cancel', true), button('Move to Trash', 'cancel'), button('Open Anyway', 'run'))));
        } else {
          const more = h('div', { class: 'opd-ss-more', hidden: true }, rows([['App:', name], ['Publisher:', publisher ?? 'Unknown publisher']]));
          const run = button('Run anyway', 'run');
          run.hidden = true;
          root.append(h('div', { class: 'opd-ss' },
            h('div', { class: 'opd-ss-title' }, 'Windows protected your PC'),
            h('p', { class: 'opd-ss-text' }, 'Microsoft Defender SmartScreen prevented an unrecognized app from starting. Running this app might put your PC at risk.'),
            h('button', { class: 'opd-ss-link', type: 'button', onClick: event => { event.currentTarget.hidden = true; more.hidden = false; run.hidden = false; } }, 'More info'),
            more, h('div', { class: 'opd-buttons' }, run, button("Don't run", 'cancel', true))));
        }
        break;
      case 'elevation': {
        const verified = Boolean(program?.signed && publisher);
        if (mac) {
          root.append(h('div', { class: 'opd-mac-alert' }, statusIcon('lock', 54),
            h('div', { class: 'opd-heading' }, `${program?.name ?? WM.displayName(name, 'macos')} wants to make changes.`),
            h('p', { class: 'opd-text' }, 'Enter your password to allow this.'),
            rows([['User Name:', world.user.name], ['Password:', '••••••••  (filled in for the training)']]),
            h('div', { class: 'opd-buttons' }, button('Cancel', 'cancel'), button('OK', 'run', true))));
        } else {
          root.append(h('div', { class: `opd-uac-head${verified ? ' opd-uac-verified' : ''}` }, 'User Account Control'),
            h('div', { class: 'opd-body' }, h('div', { class: 'opd-question' }, 'Do you want to allow this app to make changes to your device?'),
              h('div', { class: 'opd-split' }, fileImg(36), h('div', { class: 'opd-strong' }, program?.name ?? name)),
              rows([[verified ? 'Verified publisher:' : 'Publisher:', verified ? publisher : 'Unknown'], ['File origin:', 'Hard drive on this computer']]),
              h('div', { class: 'opd-link' }, 'Show more details'),
              h('div', { class: 'opd-buttons opd-wide' }, button('Yes', 'run'), button('No', 'cancel', true))));
        }
        break;
      }
      case 'cant-open': {
        const why = node?.encrypted ? 'This file was encrypted by ransomware. No app can open it until it is decrypted.'
          : type.type === 'unknown' ? `No app on this computer opens “.${type.ext || '?'}” files.` : `This training desktop has no app for ${type.label} files.`;
        if (mac) {
          root.append(h('div', { class: 'opd-mac-alert' }, fileImg(64),
            h('div', { class: 'opd-heading' }, node?.encrypted ? `The document “${name}” could not be opened.` : `There is no application set to open the document “${name}”.`),
            h('p', { class: 'opd-text' }, why), h('div', { class: 'opd-buttons' }, button('Search App Store', 'ok'), button('OK', 'ok', true))));
        } else {
          root.append(title(''), h('div', { class: 'opd-body' }, h('div', { class: 'opd-heading' }, 'How do you want to open this file?'),
            h('div', { class: 'opd-split' }, fileImg(32), h('div', { class: 'opd-strong' }, name)), h('p', { class: 'opd-text' }, why),
            h('div', { class: 'opd-list' }, h('div', { class: 'opd-list-item' }, statusIcon('web', 22), 'Look for an app in the Microsoft Store')),
            h('div', { class: 'opd-buttons' }, button('OK', 'ok', true))));
        }
        break;
      }
      case 'properties': {
        const signed = program?.signed && publisher;
        const details = [['Type of file:', `${type.label}${type.ext ? ` (.${type.ext})` : ''}`], [mac ? 'Where:' : 'Location:', pathOf(world, node, os)],
          ['Size:', `${sizeOf(node?.size ?? 0)} (${(node?.size ?? 0).toLocaleString('en-US')} bytes)`], [mac ? 'Modified:' : 'Modified:', dateOf(node?.modified)],
          program ? ['Publisher:', publisher ?? 'Unknown', publisher ? '' : 'opd-bad'] : null,
          program || WM.RUNNABLE.includes(type.type) ? ['Digital signature:', signed ? `Signed by ${publisher}. The signature is valid.` : 'None: the publisher could not be verified.', signed ? 'opd-good' : 'opd-bad'] : null,
          program?.description ? ['Description:', program.description] : null,
          node?.hidden ? ['Attributes:', 'Hidden, System'] : null,
          node?.parentId === 'downloads' && !mac ? ['Security:', 'This file came from another computer and might be blocked to help protect this computer.'] : null];
        root.append(title(mac ? '' : `${name} Properties`), h('div', { class: 'opd-body' },
          h('div', { class: 'opd-split' }, fileImg(48), h('div', {}, h('div', { class: 'opd-strong' }, mac ? WM.displayName(name, 'macos') : name), mac ? h('div', { class: 'opd-sub' }, `${type.label} — ${sizeOf(node?.size ?? 0)}`) : null)),
          rows(details), h('div', { class: 'opd-buttons' }, button('OK', 'ok', true))));
        break;
      }
      case 'detected':
        root.append(h('div', { class: 'opd-av' }, statusIcon('shield-bad', 34), h('div', { class: 'opd-av-main' },
          h('div', { class: 'opd-heading' }, mac ? `“${name}” will damage your computer.` : 'Virus & threat protection: threats found'),
          h('p', { class: 'opd-text' }, mac ? 'macOS detected malware in this file. You should move it to the Trash.' : `Microsoft Defender Antivirus found ${dialog.threat ?? 'a threat'} in ${name}. It was stopped before it ran.`),
          dialog.threat ? rows([['Threat:', dialog.threat, 'opd-bad'], ['Severity:', 'Severe'], ['File:', name]]) : null,
          h('div', { class: 'opd-buttons' }, button(mac ? 'Move to Trash' : 'Remove', 'trash', true), button(mac ? 'Cancel' : 'Dismiss', 'ok')))));
        break;
      case 'autoplay': {
        const drive = node ?? { name: 'Removable drive' };
        root.append(h('div', { class: 'opd-ap' }, h('div', { class: 'opd-heading' }, drive.name),
          h('div', { class: 'opd-sub' }, mac ? 'A disk was connected. Choose what to do.' : 'Choose what to do with removable drives.'),
          h('div', { class: 'opd-list' }, (dialog.options ?? []).map((option, n) => h('button', { class: 'opd-list-item', type: 'button', onClick: () => onAnswer(`option:${n}`) },
            h('img', { alt: '', width: 26, height: 26, src: fileIcon(/run:/.test(option.action) ? 'program' : 'folder', os) }),
            h('span', {}, h('span', { class: 'opd-strong' }, option.label), option.sub ? h('span', { class: 'opd-sub' }, option.sub) : null))),
            h('button', { class: 'opd-list-item', type: 'button', onClick: () => onAnswer('cancel') }, h('span', { class: 'opd-strong' }, 'Take no action')))));
        break;
      }
      case 'message': {
        const view = world.data.views?.[dialog.view];
        const host = h('div', { class: 'opd-message-host' });
        renderView(host, { view: view && { ...view, layout: 'message' }, os, dark }, () => onAnswer('ok'));
        root.append(title(view?.title ?? ''), host);
        break;
      }
      default:
        root.append(h('div', { class: 'opd-body' }, h('div', { class: 'opd-text' }, dialog.kind), h('div', { class: 'opd-buttons' }, button('OK', 'ok', true))));
    }
    el.append(root);
  }

  // ---- styles (both shells; OS idiom by class) ---------------------------------------------------------------------

  const CSS = `
.opv,.opd{box-sizing:border-box;font:13px/1.45 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:var(--opv-fg,#1b1b1b);--opv-accent-d:var(--opv-accent,#0067c0)}
.opv *,.opd *{box-sizing:border-box}
.opv-os-macos,.opd-os-macos{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif}
.opv{height:100%;display:flex;flex-direction:column;background:var(--opv-bg,#fff);overflow:hidden}
.opv-dark{--opv-bg-d:#202020}
.opv-dark:not(.opv-ransom):not(.opv-screen):not(.opv-console):not(.opv-scan):not(.opv-character){background:var(--opv-bg,#2b2b2b);color:var(--opv-fg,#f1f1f1)}
.opv-p{margin:0 0 8px;white-space:pre-wrap}
.opv-heading{font-size:17px;font-weight:600;margin:0 0 8px}
.opv-sub{font-size:11.5px;opacity:.7;font-weight:400;margin-left:8px}
.opv-buttons{display:flex;justify-content:flex-end;gap:8px;padding:10px 14px;flex:none}
.opv-button,.opd-button{min-width:84px;padding:5px 14px;border-radius:4px;border:1px solid rgba(0,0,0,.18);background:#fdfdfd;color:#1b1b1b;font:inherit;cursor:pointer}
.opv-button:hover,.opd-button:hover{background:#f0f0f0}
.opv-primary,.opd-primary{background:var(--opv-accent-d);border-color:var(--opv-accent-d);color:var(--opv-accent-fg,#fff)}
.opv-primary:hover,.opd-primary:hover{filter:brightness(1.08);background:var(--opv-accent-d)}
.opv-os-macos .opv-button,.opd-os-macos .opd-button{border-radius:6px;min-width:70px;box-shadow:0 .5px 1.5px rgba(0,0,0,.2)}
.opv-os-macos .opv-primary,.opd-os-macos .opd-primary{background:var(--opv-accent,#0a84ff);border-color:var(--opv-accent,#0a84ff)}
.opv-section{margin:0 0 10px}
.opv-section-heading{font-weight:600;margin:0 0 4px}
.opv-rows{display:grid;grid-template-columns:max-content 1fr;gap:3px 14px}
.opv-row-label{opacity:.7}
.opv-row-value{overflow-wrap:break-word}
.opv-table-wrap{overflow:auto;border:1px solid rgba(127,127,127,.25);border-radius:4px}
.opv-table{border-collapse:collapse;width:100%;font-size:12px}
.opv-table th{text-align:left;font-weight:600;background:rgba(127,127,127,.1);padding:4px 8px;white-space:nowrap}
.opv-table td{padding:3px 8px;border-top:1px solid rgba(127,127,127,.15);overflow-wrap:break-word}
.opv-items{margin:0;padding-left:18px;list-style:disc outside}.opv-items>li{display:list-item}
.opv-check{display:flex;gap:8px;align-items:flex-start;margin:3px 0}
.opv-box,.opd-box{flex:none;width:15px;height:15px;border:1px solid #767676;border-radius:3px;display:inline-grid;place-items:center;font-size:11px;line-height:1;background:#fff;color:#fff}
.opv-check[data-checked=true] .opv-box,.opd-check .opd-box{background:var(--opv-accent-d);border-color:var(--opv-accent-d)}
.opv-progress{height:8px;border-radius:4px;background:rgba(127,127,127,.25);overflow:hidden;margin:6px 0}
.opv-progress-fill{height:100%;width:0;background:var(--opv-accent-d);transition:width .06s linear}
.opv-timer{margin:6px 0}
.opv-timer-label{font-size:12px;opacity:.85}
.opv-timer-value{font:600 22px/1.2 Consolas,"Courier New",monospace;letter-spacing:1px}
.opv-code,.opv-lines{margin:6px 0;padding:8px 10px;background:rgba(127,127,127,.12);border-radius:4px;font:12px/1.4 Consolas,"SF Mono",Menlo,monospace;white-space:pre-wrap;word-break:break-word}
.opv-note{font-size:11.5px;opacity:.7;margin-top:4px}
.opv-tone-bad{color:#c5221f}.opv-tone-good{color:#188038}.opv-tone-warn{color:#b06000}
/* On a dark window the same tones in lighter shades, so they keep a readable contrast (WCAG AA). */
.opv-dark:not(.opv-ransom):not(.opv-scan):not(.opv-character) .opv-tone-bad,.opv-screen .opv-tone-bad,.opv-console .opv-tone-bad{color:#ff8a80}.opv-dark:not(.opv-ransom):not(.opv-scan):not(.opv-character) .opv-tone-good{color:#81c995}.opv-dark:not(.opv-ransom):not(.opv-scan):not(.opv-character) .opv-tone-warn,.opv-screen .opv-tone-warn{color:#fdd663}
.opv-tone-injected{border:2px dashed #d93025;border-radius:6px;padding:8px;background:rgba(217,48,37,.06);position:relative}
.opv-injected-tag{font-size:10.5px;font-weight:700;color:#d93025;text-transform:uppercase;letter-spacing:.3px;margin-bottom:4px}
.opv-image{max-width:100%;border-radius:4px;margin-bottom:8px}
.opv-training{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.4px;padding:3px 10px;background:#fbbc04;color:#202124;flex:none}
.opv-panel-head{display:flex;gap:12px;align-items:center;padding:14px 16px 4px}
.opv-panel-head .opv-heading{margin:0}
.opv-panel-body{flex:1;overflow:auto;padding:8px 16px}
.opv-message{background:var(--opv-bg,#fff)}
.opv-message-main{flex:1;display:flex;gap:14px;padding:18px 18px 8px;overflow:auto}
.opv-message-text{flex:1;min-width:0}
.opv-os-windows.opv-message .opv-buttons{background:#f0f0f0;border-top:1px solid #dfdfdf}
.opv-dark.opv-message .opv-buttons{background:#2b2b2b;border-color:#3a3a3a}
.opv-os-macos.opv-message .opv-message-main{flex-direction:column;align-items:center;text-align:center}
.opv-os-macos.opv-message .opv-buttons{justify-content:center}
.opv-wizard{flex-direction:row}
.opv-wizard-side{width:30%;max-width:190px;flex:none;background:var(--opv-header,var(--opv-accent-d));color:var(--opv-header-fg,#fff);padding:16px 12px}
.opv-os-macos .opv-wizard-side{background:rgba(127,127,127,.1);color:inherit}
.opv-wizard-brand{display:flex;flex-direction:column;gap:10px;font-weight:600;font-size:15px}
.opv-wizard-steps{margin:0;padding-left:18px;font-size:12.5px;line-height:2}
.opv-wizard-steps li[data-current=true]{font-weight:700}
.opv-wizard-steps li[data-done=true]{opacity:.55}
.opv-wizard-main{flex:1;display:flex;flex-direction:column;min-width:0}
.opv-wizard-head{padding:14px 16px 6px;border-bottom:1px solid rgba(127,127,127,.2)}
.opv-wizard-head .opv-heading{margin:0}
.opv-wizard-head .opv-sub{margin:0}
.opv-wizard-body{flex:1;overflow:auto;padding:12px 16px}
.opv-wizard .opv-buttons{border-top:1px solid rgba(127,127,127,.2)}
.opv-ransom{--opv-bg-x:var(--opv-bg,#7a0000);background:var(--opv-bg,#7a0000);color:var(--opv-fg,#fff)}
.opv-ransom-head{display:flex;gap:12px;align-items:center;padding:12px 16px;background:var(--opv-header,rgba(0,0,0,.35));color:var(--opv-header-fg,inherit);font-size:19px;font-weight:700}
.opv-ransom-body{flex:1;overflow:auto;padding:12px 16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;align-content:start}
.opv-ransom-body>.opv-p{grid-column:1/-1}
.opv-ransom-frame{flex:1;min-height:0;display:flex}
.opv-ransom-frame>.opv-ransom-body{flex:1;min-width:0}
.opv-ransom-side{flex:none;width:31%;min-width:170px;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px;background:var(--opv-header,rgba(0,0,0,.35));color:var(--opv-header-fg,#fff)}
.opv-ransom-side .opv-section{background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.18)}
.opv-ransom-side .opv-timer-value{font-size:26px}
.opv-ransom-split>.opv-ransom-body{display:flex;flex-wrap:wrap;align-content:flex-start}.opv-ransom-split>.opv-ransom-body>*{flex:1 1 220px}.opv-ransom-split>.opv-ransom-body>.opv-p{flex-basis:100%}
.opv-ransom .opv-section{background:color-mix(in srgb,var(--opv-fg,#fff) 9%,transparent);border-radius:4px;padding:8px 10px}
.opv-ransom .opv-timer-value{color:#ffd54f}
.opv-ransom .opv-code{background:rgba(0,0,0,.35)}
.opv-ransom .opv-button:not(.opv-primary){background:rgba(255,255,255,.92);color:#1b1b1b}
.opv-console{background:var(--opv-bg,#0c0c0c);color:var(--opv-fg,#cccccc)}
.opv-console-body{flex:1;overflow:auto;padding:8px 10px;font:12.5px/1.45 Consolas,"Cascadia Mono",Menlo,monospace}
.opv-console .opv-lines,.opv-console .opv-code{background:none;padding:0;margin:0;font:inherit}
.opv-console-head{opacity:.8;margin-bottom:6px}
.opv-os-macos.opv-console{background:var(--opv-bg,#1e1e1e);color:var(--opv-fg,#e6e6e6)}
.opv-document{background:#e9e9e9}
.opv-dark.opv-document{background:#1f1f1f}
.opv-doc-tool{flex:none;padding:6px 12px;font-weight:600;background:var(--opv-header,#2b579a);color:var(--opv-header-fg,#fff);font-size:12.5px}
.opv-os-macos .opv-doc-tool{background:var(--opv-header,#f4f4f4);color:#333}
.opv-bar{flex:none;display:flex;align-items:center;gap:12px;padding:7px 12px;font-size:12.5px;border-bottom:1px solid rgba(0,0,0,.12)}
.opv-bar-warn{background:#fff4ce;color:#3b2d00}.opv-bar-info{background:#e8f0fe;color:#0b2a63}.opv-bar-bad{background:#fde7e9;color:#6b0d0d}
.opv-bar-text{flex:1}
.opv-doc-scroll{flex:1;overflow:auto;padding:16px}
.opv-doc-page{background:#fff;color:#1b1b1b;max-width:640px;margin:0 auto;padding:28px 34px;min-height:100%;box-shadow:0 1px 4px rgba(0,0,0,.2)}
.opv-screen{background:var(--opv-bg,#000);color:var(--opv-fg,#c0c0c0);font:15px/1.5 "Lucida Console",Consolas,"Courier New",monospace}
.opv-screen-body{flex:1;overflow:auto;padding:5% 7%}
.opv-screen .opv-heading{font:inherit;font-weight:700;color:var(--opv-accent,var(--opv-fg,#fff))}
.opv-screen .opv-lines,.opv-screen .opv-code{background:none;padding:0;font:inherit}
.opv-screen .opv-counter{margin-top:10px}
.opv-screen .opv-buttons{justify-content:flex-start;padding:16px 0}
.opv-screen .opv-button{background:transparent;color:inherit;border:1px solid currentColor;border-radius:0;font-family:inherit}
.opv-screen-training{position:absolute;right:12px;bottom:12px}
.opv-screen{position:relative}
.opv-scan{background:var(--opv-bg,#f3f3f3);color:var(--opv-fg,#1b1b1b)}
.opv-scan-head{display:flex;gap:12px;align-items:center;padding:12px 16px;background:var(--opv-header,#c5221f);color:var(--opv-header-fg,#fff);font-weight:700;font-size:16px}
.opv-scan-head .opv-sub{color:#fff;margin:0}
.opv-scan-body{flex:1;overflow:auto;padding:12px 16px}
.opv-scan .opv-items li{color:#c5221f}
.opv-character{background:transparent;flex-direction:row;align-items:flex-end;gap:4px;padding:6px}
.opv-balloon{flex:1;background:#fffde7;color:#1b1b1b;border:1px solid #c9b458;border-radius:12px;padding:10px 12px;box-shadow:0 2px 8px rgba(0,0,0,.25);position:relative;align-self:stretch;overflow:auto;font-size:12.5px}
.opv-balloon .opv-buttons{padding:6px 0 0;justify-content:flex-start;flex-wrap:wrap}
.opv-balloon .opv-button{min-width:0;padding:3px 10px}
.opv-character-art{flex:none;animation:opv-bob 2.4s ease-in-out infinite}
@keyframes opv-bob{50%{transform:translateY(-6px)}}
@media (prefers-reduced-motion:reduce){.opv-character-art{animation:none}}
.opd{background:#f9f9f9;color:#1b1b1b;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.12);overflow:hidden;width:440px;max-width:calc(100vw - 24px)}
.opd-dark{background:#2b2b2b;color:#f1f1f1}
.opd-title{display:flex;align-items:center;justify-content:space-between;padding:6px 6px 6px 12px;font-size:12px;background:inherit}
.opd-x{border:0;background:transparent;font-size:13px;width:34px;height:26px;border-radius:4px;cursor:pointer;color:inherit}
.opd-x:hover{background:#c42b1c;color:#fff}
.opd-body{padding:4px 18px 16px}
.opd-question,.opd-heading{font-size:15px;font-weight:600;margin:4px 0 12px}
.opd-text{margin:0 0 10px;white-space:pre-wrap}
.opd-split{display:flex;gap:14px;align-items:flex-start;margin-bottom:10px}
.opd-rows{display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;font-size:12.5px;margin:4px 0 10px;flex:1}
.opd-row-label{opacity:.75}
.opd-row-value{overflow-wrap:anywhere}
.opd-strong{font-weight:600}
.opd-link{color:#0067c0;text-decoration:underline;cursor:default}
.opd-good{color:#188038}.opd-bad{color:#c5221f;font-weight:600}
.opd-sub{display:block;font-size:11.5px;opacity:.7}
.opd-buttons{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}
.opd-wide .opd-button{flex:1}
.opd-check{display:flex;gap:8px;align-items:center;font-size:12px;margin-top:12px;opacity:.9}
.opd-check .opd-box{color:#fff}
.opd-footer{display:flex;gap:10px;align-items:flex-start;border-top:1px solid rgba(0,0,0,.12);margin:14px -18px -16px;padding:12px 18px;font-size:11.5px;background:rgba(0,0,0,.03)}
.opd-list{display:flex;flex-direction:column;gap:2px;margin:8px 0}
.opd-list-item{display:flex;gap:10px;align-items:center;text-align:left;padding:8px 10px;border:0;border-radius:4px;background:transparent;color:inherit;font:inherit;cursor:pointer}
.opd-list-item:hover{background:rgba(0,0,0,.06)}
.opd-reputation.opd-os-windows{background:#0063b1;color:#fff;width:520px;border-radius:0}
.opd-ss{padding:28px 32px 20px}
.opd-ss-title{font-size:26px;font-weight:300;margin-bottom:14px}
.opd-ss-text{margin:0 0 14px;font-size:14px}
.opd-ss-link{background:none;border:0;color:#fff;text-decoration:underline;font:inherit;padding:0;cursor:pointer}
.opd-ss-more{margin-top:14px}
.opd-ss .opd-buttons{margin-top:26px}
.opd-ss .opd-button{background:transparent;color:#fff;border:2px solid rgba(255,255,255,.85);border-radius:0;min-width:110px}
.opd-ss .opd-primary{background:transparent}
.opd-elevation.opd-os-windows{width:460px;border-radius:0}
.opd-uac-head{background:#e8a200;color:#1b1b1b;padding:10px 18px;font-size:13px}
.opd-uac-head.opd-uac-verified{background:#1f5ba8;color:#fff}
.opd-elevation.opd-os-windows .opd-body{background:#f3f3f3;padding-top:14px}
.opd-av,.opd-ap{display:flex;gap:12px;padding:14px 16px}
.opd-ap{flex-direction:column;gap:0;width:340px}
.opd-av-main{flex:1;min-width:0}
.opd-detected .opd-heading,.opd-autoplay .opd-heading{font-size:14px;margin:0 0 6px}
.opd-os-macos{border-radius:12px;background:#ececec;width:300px;text-align:center}
.opd-os-macos.opd-dark{background:#323232}
.opd-mac-alert{display:flex;flex-direction:column;align-items:center;padding:20px 18px 16px}
.opd-mac-alert .opd-heading{font-size:13px;font-weight:700;margin:12px 0 6px}
.opd-mac-alert .opd-text{font-size:11.5px}
.opd-mac-alert .opd-rows{text-align:left;width:100%}
.opd-mac-alert .opd-buttons{width:100%;justify-content:center}
.opd-stack{flex-direction:column}
.opd-stack .opd-button{width:100%}
.opd-os-macos.opd-properties,.opd-os-macos.opd-detected,.opd-os-macos.opd-autoplay{text-align:left;width:340px}
.opd-message-host{min-height:120px}
.opd-message-host .opv{height:auto}
.opg{font-family:inherit;color:#202124}
.opg[data-page-part=warning]{background:#fff;min-height:100%;padding:1px 0}.opg.opg-dark[data-page-part=warning]{color:#e8eaed;background:#202124}
.opg-macos.opg-dark[data-page-part=warning]{background:#1e1e1e}
.opg[data-page-part=sections]{color:#1d1d1f;font-size:13.5px}
.opg-toolbar{display:flex;align-items:center;gap:8px;padding:4px 10px;font-size:12px;background:linear-gradient(#fff6d6,#ffe9a3);border-bottom:1px solid #e0c060;color:#3c3000}
.opg-toolbar-logo{width:16px;height:16px;border-radius:4px;background:#f2711c;color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center}
.opg-toolbar-search{flex:1;max-width:260px;background:#fff;border:1px solid #d6b84a;border-radius:3px;padding:2px 8px;color:#80766a}
.opg-toolbar-chip{padding:1px 6px;border-radius:3px;background:rgba(255,255,255,.6);border:1px solid #e0c060;font-size:11px}
.opg-issuer{display:flex;gap:6px;align-items:center;font-size:11.5px;padding:4px 12px;background:#e6f4ea;color:#0d652d;border-bottom:1px solid #b7dfc4}
.opg-issuer-by{font-weight:700}
.opg-dark .opg-issuer{background:#1e3a29;color:#a8dab5;border-color:#2c5a3c}
.opg[data-page-part=sections]{display:flex;flex-direction:column;gap:10px;margin-top:10px}
.opg-warning{max-width:560px;margin:48px auto;padding:0 24px;font-size:14px;line-height:1.5}
.opg-windows .opg-warning{color:#202124}.opg-windows.opg-dark .opg-warning{color:#e8eaed}
.opg-warning h1{font-size:24px;font-weight:600;margin:14px 0 10px}
.opg-warning-code{font-size:12px;opacity:.7;margin:6px 0 18px;font-family:Consolas,monospace}
.opg-warning-buttons{display:flex;justify-content:space-between;gap:10px}
.opg-warning-buttons button{padding:7px 16px;border-radius:6px;font-size:13px;cursor:pointer;border:1px solid #c4c7c5;background:transparent;color:inherit}
.opg-warning-buttons .opg-back{background:#1a73e8;border-color:#1a73e8;color:#fff}
.opg-macos .opg-warning{text-align:center}.opg-macos .opg-warning-icon{display:flex;justify-content:center}.opg-macos .opg-warning-buttons{justify-content:center}
.opg-warning-details{margin-top:16px;font-size:13px}
.opg-link{background:none;border:none;color:#1a73e8;text-decoration:underline;cursor:pointer;padding:0;font-size:13px}
`;
  function injectStyles(doc = document) {
    if (doc.getElementById('ocean-program-ui-css')) return;
    const style = doc.createElement('style');
    style.id = 'ocean-program-ui-css';
    style.textContent = CSS;
    doc.head.append(style);
  }

  // ---- browser pages (data.web.pages: toolbars, issuer, sections, warning) -----------------------------------
  // Each browser draws its own page; these are the parts both browsers share. part: 'top' (adware toolbars and the
  // certificate issuer strip), 'sections' (content added to the page, e.g. fields a banking trojan injected) or
  // 'warning' (the browser's full-page warning; onProceed shows the page anyway, a per-tab choice like a disclosure).
  const WARNINGS = {
    cert: { windows: ['Your connection isn\u2019t private', 'Attackers might be trying to steal your information from {host} (for example, passwords, messages or credit cards).', 'NET::ERR_CERT_AUTHORITY_INVALID'],
      macos: ['This Connection Is Not Private', 'This website may be impersonating \u201c{host}\u201d to steal your personal or financial information. You should go back to the previous page.', 'Certificate not trusted'] },
    deceptive: { windows: ['This site has been reported as unsafe', 'Microsoft Defender SmartScreen reported {host} for phishing: it may try to trick you into giving away passwords or card details.', 'Reported phishing website'],
      macos: ['Deceptive Website Warning', 'This website may try to trick you into doing something dangerous, like installing software or disclosing personal or financial information.', 'Reported deceptive website'] },
    malware: { windows: ['This site might harm your computer', '{host} has been reported for hosting malicious software. Microsoft Defender SmartScreen blocked it.', 'Reported malware website'],
      macos: ['This Website May Harm Your Computer', 'This website may attempt to install dangerous software that could harm your computer or steal your personal information.', 'Reported malware website'] },
  };
  function renderPagePart(el, part, { page, os = 'windows', dark = false } = {}, onProceed = () => {}) {
    clearTimers(el);
    el.replaceChildren();
    if (!page) return;
    injectStyles(el.ownerDocument);
    const root = h('div', { class: `opg opg-${os}${dark ? ' opg-dark' : ''}`, 'data-page-part': part });
    if (part === 'top') {
      for (const name of page.toolbars ?? []) {
        root.append(h('div', { class: 'opg-toolbar', 'data-toolbar': name },
          h('span', { class: 'opg-toolbar-logo' }, name.slice(0, 1).toUpperCase()), h('b', {}, name),
          h('span', { class: 'opg-toolbar-search' }, `Search the web with ${name}\u2026`),
          h('span', { class: 'opg-toolbar-chip' }, 'Weather'), h('span', { class: 'opg-toolbar-chip' }, 'Free games'), h('span', { class: 'opg-toolbar-chip' }, 'Smileys')));
      }
      if (page.issuer) {
        root.append(h('div', { class: 'opg-issuer', 'data-issuer': page.issuer },
          h('span', { class: 'opg-lock' }, '\u{1F512}'), os === 'macos' ? 'Safari is using an encrypted connection.' : 'Connection is secure.',
          h('span', { class: 'opg-issuer-by' }, ` Certificate issued by: ${page.issuer}`)));
      }
    } else if (part === 'sections') {
      for (const item of page.sections ?? []) root.append(section(el, item));
    } else if (part === 'warning' && WARNINGS[page.warning]) {
      const [title, text, code] = WARNINGS[page.warning][os === 'macos' ? 'macos' : 'windows'];
      const host = String(page.url ?? '').replace(/^https?:\/\//, '').split('/')[0];
      const details = h('div', { class: 'opg-warning-details', hidden: true },
        h('p', {}, `${host} uses a certificate that is not trusted${page.issuer ? `: it was issued by ${page.issuer}` : ''}.`),
        h('button', { class: 'opg-link', type: 'button', onClick: () => onProceed() }, os === 'macos' ? 'visit this website' : `Continue to ${host} (unsafe)`));
      root.append(h('div', { class: `opg-warning opg-warning-${page.warning}`, 'data-warning': page.warning },
        h('div', { class: 'opg-warning-icon' }, statusIcon(page.warning === 'cert' ? 'warning' : 'shield-bad', 56)),
        h('h1', {}, title), h('p', {}, text.replace('{host}', host)), h('div', { class: 'opg-warning-code' }, code),
        h('div', { class: 'opg-warning-buttons' },
          h('button', { class: 'opg-advanced', type: 'button', onClick: () => { details.hidden = !details.hidden; } }, os === 'macos' ? 'Show Details' : 'Advanced'),
          h('button', { class: 'opg-back', type: 'button', onClick: () => {
            root.replaceChildren(h('div', { class: 'opg-warning' }, h('h1', {}, 'You went back'), h('p', {}, 'Nothing from this site was loaded.')));
          } }, os === 'macos' ? 'Go Back' : 'Go back')),
        details));
    }
    el.append(root);
  }

  const api = Object.freeze({ fileIcon, renderView, renderDialog, dialogFrame, injectStyles, characterArt, countdown, renderPagePart, ICON_STYLE });
  if (typeof window !== 'undefined') window.OceanProgramUI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
