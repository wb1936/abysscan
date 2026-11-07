// Fish scenes: what a well-known file did, written as a short script (data/fish-scenes/<name>.scene) and compiled into
// desktop world patches, played on the Windows and macOS training desktops from the ocean's creature panel. The language is
// documented in docs/desktop-parity/FISH-SCENES.md. Each top-level command is one patch; every patch is checked with the world
// model against the world the earlier commands left, so a scene that compiles is one the desktops accept. `step` commands group
// the commands after them into the guide the desktop page walks a visitor through (one patch per guide step).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const Model = createRequire(import.meta.url)('../../ui/desktop/world-model.js');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SCENE_DIR = join(ROOT, 'data', 'fish-scenes');
const readJson = path => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));

// The replay desktop the patches land on: the seed world with the neutral replay profile (Dana Okafor).
let startWorld;
export const sceneStartWorld = () => (startWorld ??= Model.createWorld(readJson('data/desktop-world-seed.json'), readJson('data/desktop-profiles/detonation-replay.json')));

const FOLDERS = { desktop: 'desktop', documents: 'documents', downloads: 'downloads', pictures: 'pictures', music: 'music' };
const APPS = new Set(Model.CANONICAL_APPS);
const APP_TITLES = { files: 'Files', browser: 'Browser', mail: 'Mail', messages: 'Messages', updates: 'Software Update', settings: 'Settings',
  terminal: 'Terminal', notes: 'Notes', taskmanager: 'Task Manager', photos: 'Photos', store: 'Store' };
const TEXT_TYPES = /\.(txt|log|csv|html?|md|ini|cfg|js|py|sh|bat|vbs|ps1|reg|json|doc|eml)$/i;
const MIME = { txt: 'text/plain', log: 'text/plain', csv: 'text/csv', html: 'text/html', htm: 'text/html', png: 'image/png', jpg: 'image/jpeg',
  pdf: 'application/pdf', zip: 'application/zip', doc: 'application/msword', docm: 'application/vnd.ms-word.document.macroEnabled.12',
  xls: 'application/vnd.ms-excel', exe: 'application/vnd.microsoft.portable-executable', dmg: 'application/x-apple-diskimage', jar: 'application/java-archive' };
const START = Date.parse('2026-11-02T09:01:00Z');
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'x';
const hash = text => createHash('sha256').update(text).digest('hex').slice(0, 8);
const clone = value => JSON.parse(JSON.stringify(value));

// Lines: a command starts at column 0; indented lines belong to the command above, as `key value` or `| text`. # comments.
export function parseScene(text, name = 'scene') {
  const steps = [];
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/\s+$/, '');
    const where = `${name}:${n + 1}`;
    if (!line.trim() || line.trim().startsWith('#')) return;
    if (/^\s/.test(line)) {
      const step = steps.at(-1);
      if (!step) throw new SyntaxError(`${where}: an indented line needs a command above it`);
      const body = line.trim();
      if (body.startsWith('|')) {
        step.text.push(body.slice(1).replace(/^ /, ''));
        step.lines.push({ text: body.slice(1).replace(/^ /, ''), where });
      } else {
        const at = body.search(/\s/);
        const pair = at < 0 ? [body, ''] : [body.slice(0, at), body.slice(at + 1).trim()];
        step.props.push(pair);
        step.lines.push({ key: pair[0], value: pair[1], where });
      }
      return;
    }
    const [cmd, ...args] = line.split(/\s+/);
    steps.push({ cmd, args, props: [], text: [], lines: [], where });
  });
  return steps;
}

// Compiles a scene into { os, patches, guide }. fish: { name } for the first notification's title.
// guide: { about, lesson, setup, steps: [{ title, text, look, patch, attack? }] }. attack: { kind, beats } plays the creature's
// attack animation (OceanFx.playAttack) when the visitor reaches that step. setup is applied at sign-in; each step's patch is the
// change from the world the step started on, and its notification banners are only the step's new ones (the shells time
// banners out, so an old one sent again would pop up again).
export function compileScene(source, fish = { name: 'This file' }, name = 'scene') {
  const steps = parseScene(source, name);
  const w = clone(sceneStartWorld());
  let label = fish.name;
  let os = 'windows', clock = 0, counter = 0;
  const time = () => new Date(START + clock++ * 60_000).toISOString().replace('.000Z', 'Z');
  const id = prefix => `fs-${prefix}-${++counter}`;
  const prop = (step, key) => step.props.find(([k]) => k === key)?.[1];
  const props = (step, key) => step.props.filter(([k]) => k === key).map(([, v]) => v);
  const body = step => step.text.join('\n');
  const fail = (step, message) => { throw new SyntaxError(`${step.where}: ${message}`); };
  const nodes = () => Object.values(w.fs.nodes).filter(Boolean);
  const pathOf = node => { const parts = []; for (let n = node; n && !Object.values(FOLDERS).includes(n.id) && n.id !== 'root'; n = w.fs.nodes[n.parentId]) parts.unshift(n.name); return parts.join('/'); };

  // A path: a home folder (Desktop, Documents, Downloads, Pictures, Music, Home) or a drive, then folders, then the name:
  // Downloads/invoice.doc, Downloads/invoice.zip/shipment.pdf.exe, USB/autorun.inf. { folder, name }.
  const find = (folder, fileName) => nodes().find(n => n.parentId === folder && n.name === fileName && !n.trashed);
  const topFolder = name => FOLDERS[name?.toLowerCase()] ?? (name?.toLowerCase() === 'home' ? 'home' : nodes().find(n => n.parentId === 'root' && n.kind === 'folder' && n.drive === name)?.id);
  const split = (step, path) => {
    const parts = String(path ?? '').split('/');
    let folder = topFolder(parts[0]);
    if (!folder || parts.length < 2 || !parts.at(-1)) fail(step, `"${path}" must be <Desktop|Documents|Downloads|Pictures|Music|Home|a drive>/[folder/…]<name>`);
    for (const part of parts.slice(1, -1)) {
      const next = find(folder, part);
      if (next?.kind !== 'folder') fail(step, `"${path}": no folder ${part} (create it first with folder)`);
      folder = next.id;
    }
    return { folder, name: parts.at(-1).slice(0, 120) };
  };
  function makeFile(step, path, text) {
    const { folder, name: fileName } = split(step, path);
    let node = find(folder, fileName);
    if (!node) {
      const nid = `fs-${slug(fileName)}-${hash(`${folder}/${fileName}`)}`;
      const ext = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase() : '';
      node = { id: nid, parentId: folder, name: fileName, kind: 'file', mime: MIME[ext] ?? 'application/octet-stream', size: 4096, modified: time(), trashed: false };
      w.fs.nodes[nid] = node;
    }
    if (text) { node.contentId = `c-${node.id}`; node.size = text.length; w.data.contents[node.contentId] = { text: text.slice(0, 16000) }; }
    return node;
  }
  // File properties a scene may set: a disguised icon, the program it runs, hidden (a system file), its size.
  function fileProps(step, node) {
    const icon = prop(step, 'icon');
    if (icon !== undefined) node.icon = Model.FILE_KINDS.includes(icon) ? icon : fail(step, `icon is one of ${Model.FILE_KINDS.join(' ')}`);
    const program = prop(step, 'program');
    if (program !== undefined) node.program = /^[a-z0-9-]{1,40}$/.test(program) ? program : fail(step, 'program <id>');
    if (step.props.some(([k]) => k === 'hidden')) node.hidden = true;
    const size = prop(step, 'size');
    if (size !== undefined) node.size = /^\d{1,9}$/.test(size) ? Number(size) : fail(step, 'size <bytes>');
  }
  function makeFolder(step, path, archive) {
    const { folder, name: folderName } = split(step, path);
    let node = find(folder, folderName);
    if (!node) {
      const nid = `fs-${slug(folderName)}-${hash(`${folder}/${folderName}`)}`;
      node = { id: nid, parentId: folder, name: folderName, kind: 'folder', mime: null, size: 0, modified: time(), trashed: false };
      w.fs.nodes[nid] = node;
    }
    if (archive) node.archive = archive;
    return node;
  }
  const notify = (app, title, text) => {
    const item = { id: id('n'), app, title: title.slice(0, 120), body: text.slice(0, 600), time: time() };
    w.notifications.history = [...w.notifications.history, item].slice(-120);
    w.notifications.banners = [...w.notifications.banners, item].slice(-8);
  };
  function openWindow(app, title, payload) {
    // Like the world's open-app: a one-window app (Mail, Task Manager, the browser…) is brought forward with its new
    // payload, and a multi-window app reuses a window already showing the same thing.
    const multi = Model.MULTI_WINDOW_APPS?.includes(app) ?? ['files', 'texteditor', 'stickies'].includes(app);
    const existing = w.windows.find(item => item.app === app && (!multi || JSON.stringify(item.payload) === JSON.stringify(payload)));
    if (existing) {
      if (payload || !multi) Object.assign(existing, { title: title.slice(0, 120), payload: payload ?? existing.payload ?? null });
      w.windows = [...w.windows.filter(item => item !== existing), existing];
      w.order = w.windows.map(item => item.id);
      w.focusedId = existing.id;
      return;
    }
    const n = w.windows.length;
    // Right of the guide card (desktop page, bottom left), cascading.
    const win = { id: id('w'), app, title: title.slice(0, 120), rect: { x: Math.min(270 + 20 * n, 310), y: Math.min(30 + 26 * n, 130), w: 690, h: 430 }, mode: 'normal', tile: null, payload };
    w.windows = [...w.windows, win].slice(-6);
    w.order = w.windows.map(item => item.id);
    w.focusedId = win.id;
  }
  // The things a scene can open: a file path, a home folder, a message, a page or an app.
  function open(step, target) {
    const message = w.data.mail.messages.find(m => m.id === `m-${target}`);
    if (message) return openWindow('mail', message.subject, { messageId: message.id });
    if (w.data.web?.pages?.[target]) {
      // As open-app does: the page becomes the browser's active tab too, which is what Safari and Edge both show.
      openWindow('browser', w.data.web.pages[target].title, { url: `scene:${target}` });
      return Model.ops.openBrowserTab(w, `scene:${target}`);
    }
    if (FOLDERS[target.toLowerCase()]) return openWindow('files', target, { folderId: FOLDERS[target.toLowerCase()] });
    if (APPS.has(target)) return openWindow(target, APP_TITLES[target] ?? target, null);
    if (w.data.views?.[target]) return ops(step, () => Model.ops.openView(w, target));
    const drive = nodes().find(n => n.parentId === 'root' && n.drive === target);
    if (drive) return openWindow('files', target, { folderId: drive.id });
    const { folder, name: fileName } = split(step, target);
    const node = find(folder, fileName) ?? fail(step, `open: no file ${target} (create it first with file or mail … attach)`);
    if (node.kind === 'folder') return openWindow('files', node.name, { folderId: node.id });
    const type = Model.fileTypeOf(node).type;
    // What a double-click does: a program shows its prompts (or runs), a locked or unknown file cannot open, a PDF opens read-only.
    if (node.program || node.encrypted || type === 'pdf' || Model.RUNNABLE.includes(type) || !['text', 'web', 'mail', 'word', 'sheet', 'slides'].includes(type)) {
      if (!node.program && !node.encrypted && type !== 'pdf' && !Model.RUNNABLE.includes(type) && !node.contentId) return openWindow('files', target.split('/')[0], { folderId: folder });
      if (node.program && !w.data.programs?.[node.program]) fail(step, `open: program "${node.program}" is not defined (define it first with program)`);
      return gesture(step, { kind: 'open-file', fileId: node.id });
    }
    if (node.contentId && TEXT_TYPES.test(node.name)) return openWindow('texteditor', node.name, { fileId: node.id });
    return openWindow('files', target.split('/')[0], { folderId: folder });
  }
  // A trainee's gesture, run through the real reducer (the desktop does the same when the trainee clicks).
  function gesture(step, intent) {
    const result = Model.applyIntent({ ...clone(w), phase: 'desktop' }, intent, START + clock * 60_000);
    if (!result.ok) fail(step, `the desktop refuses ${intent.kind}: ${result.reason}`);
    const { phase, revision } = w;
    for (const key of Object.keys(w)) delete w[key];
    Object.assign(w, result.world, { phase, revision });
    lastForward = result.forward;
  }
  // An author-side reducer step (open a view, run a program, add a dialog) on the scene's world.
  function ops(step, run) {
    const result = run();
    const problem = typeof result === 'string' ? result : result?.problem;
    if (problem) fail(step, problem);
  }
  let lastForward = null;
  // One line of a section (in a view or on a web page). Returns false for a key that is not a section line.
  function sectionLine(section, key, value, bad) {
    if (key === 'row') {
      const [label, ...rest] = value.split(/\s*=\s*/);
      section.rows = [...(section.rows ?? []), [label, rest.join(' = ')]];
    } else if (key === 'item') section.items = [...(section.items ?? []), value];
    else if (key === 'check') {
      const m = /^\[( |x)\]\s*(.+)$/i.exec(value) ?? bad('check [x] <label> or check [ ] <label>');
      section.checks = [...(section.checks ?? []), { label: m[2], checked: m[1].toLowerCase() === 'x' }];
    } else if (key === 'progress') section.progress = Number(value);
    else if (key === 'timer') {
      const [label, seconds] = value.split(/\s*=\s*/);
      section.timer = { label, seconds: Number(seconds) };
    } else if (key === 'columns') section.table = { columns: value.split(/\s*\|\s*/), rows: section.table?.rows ?? [] };
    else if (key === 'cells') {
      if (!section.table) bad('cells needs columns first');
      section.table.rows.push(value.split(/\s*\|\s*/));
    } else if (key === 'code') section.code = section.code === undefined ? value : `${section.code}\n${value}`;
    else if (key === 'tone') section.tone = value;
    else if (key === 'note') section.note = value;
    else if (key === 'heading') section.heading = value;
    else return false;
    return true;
  }
  // The ordered lines of a view command: page keys go to the current page, section keys to the current section.
  function buildView(step, layout) {
    const view = { layout, title: '' };
    let page = view, section = null;
    const pageKeys = new Set(['heading', 'icon', 'button', 'bar', 'line', 'counter', 'image', 'balloon']);
    const arrow = value => value.split(/\s*->\s*/);
    for (const { key, value, text, where } of step.lines) {
      const bad = message => { throw new SyntaxError(`${where}: ${message}`); };
      if (text !== undefined) {
        const target = section ?? page;
        target.text = target.text === undefined ? text : `${target.text}\n${text}`;
        continue;
      }
      if (key === 'title') view.title = value;
      else if (key === 'app') view.app = value;
      else if (key === 'publisher') view.publisher = value;
      else if (['bg', 'fg', 'accent', 'header'].includes(key)) view.theme = { ...(view.theme ?? {}), [key]: value };
      else if (key === 'size') {
        const m = /^(\d+)x(\d+)$/.exec(value) ?? bad('size <w>x<h>, e.g. 640x420');
        view.size = { w: Number(m[1]), h: Number(m[2]) };
      } else if (key === 'fullscreen') view.fullscreen = true;
      else if (key === 'page') {
        view.pages ??= [];
        page = {};
        if (value) page.heading = value;
        view.pages.push(page);
        section = null;
      } else if (key === 'section') {
        page.sections ??= [];
        section = value ? { heading: value } : {};
        page.sections.push(section);
      } else if (pageKeys.has(key)) {
        if (key === 'heading') page.heading = value;
        else if (key === 'icon') page.icon = value;
        else if (key === 'button') {
          const [label, action] = arrow(value.replace(/\s+primary$/, ''));
          page.buttons = [...(page.buttons ?? []), { label, ...(action ? { action } : { action: 'close' }), ...(/\s+primary$/.test(value) ? { primary: true } : {}) }];
        } else if (key === 'bar') {
          const [barText, label, action] = arrow(value);
          page.bar = { text: barText, ...(label ? { button: label } : {}), ...(action ? { action } : {}) };
        } else if (key === 'line') page.lines = [...(page.lines ?? []), value || ' '];
        else if (key === 'counter') {
          const m = /^(.*\S)\s+(\d+)\s+(\d+)$/.exec(value) ?? bad('counter <label> <from> <to>');
          page.counter = { label: m[1], from: Number(m[2]), to: Number(m[3]) };
        } else if (key === 'image') page.image = value;
        else page.balloon = value;
      } else {
        if (!section) {
          page.sections ??= [];
          section = {};
          page.sections.push(section);
        }
        if (!sectionLine(section, key, value, bad)) bad(`view: unknown line "${key}" (see docs/desktop-parity/PROGRAMS.md)`);
      }
    }
    if (!view.title) fail(step, 'view needs title');
    return view;
  }
  const docsIn = (step, where) => {
    const folder = FOLDERS[where.toLowerCase()];
    if (folder) return nodes().filter(n => n.parentId === folder && n.kind === 'file' && !n.trashed);
    const { folder: f, name: fileName } = split(step, where);
    return [find(f, fileName) ?? fail(step, `no file ${where}`)];
  };
  // A plain wallpaper: a colour and up to eight lines of text (a ransom screen, a fake alert).
  const wallpaper = (colour, lines) => {
    const esc = s => s.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
    const text = lines.slice(0, 8).map((line, n) => `<text x="800" y="${330 + n * 64}" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="${n ? 34 : 52}" font-weight="${n ? 400 : 700}" fill="#fff" text-anchor="middle">${esc(line)}</text>`).join('');
    return `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="${colour}"/>${text}</svg>`).toString('base64')}`;
  };

  const run = {
    os(step) { os = ['windows', 'macos'].includes(step.args[0]) ? step.args[0] : fail(step, 'os is windows or macos'); },
    title(step) {
      label = step.args.join(' ');
      if (!label || label.length > 120) fail(step, 'title needs 1–120 characters');
    },
    user(step) {
      const name = step.args.join(' ');
      if (!name || name.length > 80) fail(step, 'user needs a fictional name of 1–80 characters');
      const short = slug(name.split(/\s+/)[0]);
      w.user = { ...w.user, name, short: /^[a-z]/.test(short) ? short : 'user', email: prop(step, 'email') ?? `${slug(name)}@northwind.example` };
      w.fs.nodes.home.name = w.user.short;
    },
    theme(step) {
      if (!['light', 'dark'].includes(step.args[0])) fail(step, 'theme is light or dark');
      w.sys.theme = step.args[0];
    },
    about(step) { notify('files', `${label}: an illustration`, body(step) || 'What this file did, acted out on a training desktop. Nothing here is real.'); },
    mail(step) {
      const mid = `m-${step.args[0] ?? fail(step, 'mail needs an id')}`;
      const attachments = props(step, 'attach').map(path => makeFile(step, path).id);
      const link = prop(step, 'link');
      if (link && !w.data.web?.pages?.[link]) fail(step, `mail links to page "${link}": define it first with page`);
      w.data.mail.messages = [...w.data.mail.messages.filter(m => m.id !== mid), {
        id: mid, folder: prop(step, 'folder') ?? 'inbox', from: prop(step, 'from') ?? fail(step, 'mail needs from'), to: prop(step, 'to') ?? w.user.email,
        subject: prop(step, 'subject') ?? fail(step, 'mail needs subject'), body: body(step), time: time(), read: false, flagged: false, attachments,
        ...(link ? { link: `scene:${link}` } : {}),
      }];
      w.dock.badges = { ...w.dock.badges, mail: w.data.mail.messages.filter(m => !m.read).length };
    },
    page(step) {
      const [pid, url] = step.args;
      if (!pid || !url) fail(step, 'page needs an id and a .example or .invalid address');
      // Lines after the first `section` build the page's sections (PROGRAMS.md §3b); `| text` before it is the body.
      const sections = [];
      const bodyLines = [];
      let section = null;
      for (const { key, value, text, where } of step.lines) {
        const bad = message => { throw new SyntaxError(`${where}: ${message}`); };
        if (key === 'section') sections.push(section = value ? { heading: value } : {});
        else if (text !== undefined) {
          if (section) section.text = section.text === undefined ? text : `${section.text}\n${text}`;
          else bodyLines.push(text);
        } else if (section && !['title', 'heading', 'brand', 'insecure', 'button', 'toolbar', 'issuer', 'warning'].includes(key)) {
          if (!sectionLine(section, key, value, bad)) bad(`page: unknown section line "${key}"`);
        }
      }
      const warning = prop(step, 'warning');
      if (warning !== undefined && !['cert', 'deceptive', 'malware'].includes(warning)) fail(step, 'warning is cert, deceptive or malware');
      w.data.web = { ...(w.data.web ?? {}), pages: { ...(w.data.web?.pages ?? {}), [pid]: {
        title: prop(step, 'title') ?? fail(step, 'page needs title'), url, body: bodyLines.join('\n'),
        ...(sections.length ? { sections } : {}), ...(props(step, 'toolbar').length ? { toolbars: props(step, 'toolbar') } : {}),
        ...(prop(step, 'issuer') ? { issuer: prop(step, 'issuer') } : {}), ...(warning ? { warning } : {}),
        choices: props(step, 'button').map((label, n) => ({ label, choiceId: `${pid}-${n + 1}`, ...(n ? {} : { style: 'primary' }) })),
        ...(prop(step, 'heading') ? { heading: prop(step, 'heading') } : {}), ...(prop(step, 'brand') ? { brand: prop(step, 'brand') } : {}),
        ...(step.props.some(([k]) => k === 'insecure') ? { insecure: true } : {}),
      } } };
    },
    // A path is the rest of the line, so names may hold spaces ("Downloads/Install Flash Player.pkg").
    file(step) { fileProps(step, makeFile(step, step.args.join(' ') || fail(step, 'file <path>'), body(step))); },
    folder(step) {
      const archive = prop(step, 'archive');
      if (archive !== undefined && !Model.ARCHIVE_KINDS.includes(archive)) fail(step, `archive is one of ${Model.ARCHIVE_KINDS.join(' ')}`);
      const node = makeFolder(step, step.args.join(' ') || fail(step, 'folder <path>'), archive ?? (/\.(zip|rar|iso|img|dmg)$/i.exec(step.args.join(' '))?.[1].toLowerCase()));
      if (step.props.some(([k]) => k === 'hidden')) node.hidden = true;
    },
    // A removable drive, CD or network share at the top of the computer (This PC / Finder sidebar).
    drive(step) {
      const label = step.args.join(' ') || fail(step, 'drive <label>');
      const kind = prop(step, 'kind') ?? 'usb';
      if (!['usb', 'cd', 'share'].includes(kind)) fail(step, 'drive kind is usb, cd or share');
      const id = `fs-drive-${slug(label)}`;
      w.fs.nodes[id] ??= { id, parentId: 'root', name: label.slice(0, 120), kind: 'folder', mime: null, size: 0, modified: time(), trashed: false, archive: kind };
      w.fs.nodes[id].drive = prop(step, 'as') ?? label.split(/\s+/)[0];
    },
    program(step) {
      const [pid, ...nameWords] = step.args;
      if (!/^[a-z0-9-]{1,40}$/.test(pid ?? '')) fail(step, 'program <id> <display name…>');
      const publisher = prop(step, 'publisher');
      const proc = prop(step, 'process');
      const startupLine = prop(step, 'startup');
      const notifyLine = prop(step, 'notify');
      const program = {
        name: (nameWords.join(' ') || pid).slice(0, 80), publisher: publisher === undefined || publisher === 'none' ? null : publisher,
        signed: prop(step, 'signed') === 'yes', prompts: props(step, 'prompt'),
      };
      if (program.prompts.some(kind => !Model.PROMPT_KINDS.includes(kind))) fail(step, `prompt is one of ${Model.PROMPT_KINDS.join(' ')}`);
      if (proc) program.process = { name: proc, ...Object.fromEntries(['cpu', 'mem'].filter(k => prop(step, k) !== undefined).map(k => [k, Number(prop(step, k))])),
        ...Object.fromEntries(['parent', 'command', 'net'].filter(k => prop(step, k) !== undefined).map(k => [k, prop(step, k)])) };
      if (startupLine) {
        const [sname, ...command] = startupLine.split(/\s+/);
        program.startup = { name: sname, command: command.join(' ') || sname, ...(prop(step, 'location') ? { location: prop(step, 'location') } : {}) };
      }
      const viewId = prop(step, 'view');
      if (viewId) program.view = w.data.views?.[viewId] ? viewId : fail(step, `program view "${viewId}": define the view first`);
      if (step.props.some(([k]) => k === 'selfdelete')) program.selfDelete = true;
      if (prop(step, 'detected')) program.detected = prop(step, 'detected');
      if (prop(step, 'description')) program.description = prop(step, 'description');
      if (notifyLine) {
        const [app, ...title] = notifyLine.split(/\s+/);
        program.notify = { app, title: title.join(' '), body: body(step) };
      }
      w.data.programs = { ...(w.data.programs ?? {}), [pid]: program };
    },
    view(step) {
      const [vid, layout] = step.args;
      if (!/^[a-z0-9-]{1,40}$/.test(vid ?? '')) fail(step, 'view <id> <layout>');
      if (!Model.VIEW_LAYOUTS.includes(layout)) fail(step, `view layout is one of ${Model.VIEW_LAYOUTS.join(' ')}`);
      w.data.views = { ...(w.data.views ?? {}), [vid]: buildView(step, layout) };
    },
    // The trainee's answer to the newest dialog: run, cancel, ok, trash or option:N.
    answer(step) {
      const answer = step.args[0] ?? 'run';
      const dialog = (w.dialogs ?? []).at(-1) ?? fail(step, 'answer: no dialog is open');
      gesture(step, { kind: 'dialog-answer', id: dialog.id, answer });
    },
    // A program runs without its prompts (it was already started, or another program started it).
    launch(step) {
      const pid = step.args[0];
      if (!w.data.programs?.[pid]) fail(step, `launch: no program "${pid}"`);
      const file = nodes().find(n => n.program === pid && !n.trashed);
      ops(step, () => Model.ops.runProgram(w, pid, file?.id ?? null, new Date(START + clock * 60_000).toISOString().replace(/\.\d+Z$/, 'Z')));
    },
    show(step) {
      const vid = step.args[0];
      if (!w.data.views?.[vid]) fail(step, `show: no view "${vid}"`);
      ops(step, () => Model.ops.openView(w, vid));
      const page = prop(step, 'page');
      if (page !== undefined) {
        const win = w.windows.find(item => item.app === 'program' && item.payload.view === vid);
        const n = Number(page);
        if (!(n >= 0 && n < (w.data.views[vid].pages?.length ?? 0))) fail(step, 'show … page <n>: no such page');
        win.payload = n ? { view: vid, page: n } : { view: vid };
      }
    },
    // The trainee presses a button in a view: show <view> first.
    press(step) {
      const [vid, ...rest] = step.args;
      const win = w.windows.find(item => item.app === 'program' && item.payload.view === vid) ?? fail(step, `press: view "${vid}" is not open`);
      gesture(step, { kind: 'view-action', windowId: win.id, action: rest.join(' ') || 'next' });
    },
    close(step) {
      const target = step.args[0];
      const keep = win => !(win.app === target || (win.app === 'program' && win.payload.view === target));
      if (w.windows.every(keep)) fail(step, `close: nothing open for "${target}"`);
      w.windows = w.windows.filter(keep);
      w.order = w.order.filter(id => w.windows.some(win => win.id === id));
      w.focusedId = w.order.at(-1) ?? null;
    },
    // An OS dialog: cant-open, properties or detected for a file; autoplay for a drive; message for a view.
    dialog(step) {
      const [kind, ...rest] = step.args;
      if (!Model.DIALOG_KINDS.includes(kind)) fail(step, `dialog is one of ${Model.DIALOG_KINDS.join(' ')}`);
      const target = rest.join(' ');
      const dialog = { kind };
      if (kind === 'message') dialog.view = w.data.views?.[target] ? target : fail(step, `dialog message <view-id>: no view "${target}"`);
      else if (kind === 'autoplay') {
        const drive = nodes().find(n => n.parentId === 'root' && n.drive === target) ?? fail(step, `dialog autoplay <drive>: no drive "${target}"`);
        dialog.fileId = drive.id;
        dialog.options = props(step, 'option').map(line => {
          const [label, action] = line.split(/\s*->\s*/);
          return { label, action: action ?? 'none' };
        });
      } else if (target) {
        const { folder, name: fileName } = split(step, target);
        const node = find(folder, fileName) ?? fail(step, `dialog: no file ${target}`);
        dialog.fileId = node.id;
        if (node.program && w.data.programs?.[node.program]) dialog.programId = node.program;
        if (Model.PROMPT_KINDS.includes(kind)) dialog.step = 0;
      }
      if (prop(step, 'threat')) dialog.threat = prop(step, 'threat');
      ops(step, () => Model.ops.pushDialog(w, dialog));
    },
    open(step) { open(step, step.args.join(' ') || fail(step, 'open what?')); },
    run(step) {
      const pname = step.args.join(' ') || fail(step, 'run needs a program name');
      const extra = Object.fromEntries(['parent', 'command', 'net', 'disk'].filter(k => prop(step, k) !== undefined).map(k => [k, prop(step, k)]));
      w.data.processes = [...(w.data.processes ?? []).filter(p => p.name !== pname), { id: id('p'), name: pname, cpu: Number(prop(step, 'cpu') ?? 2), mem: Number(prop(step, 'mem') ?? 40), publisher: prop(step, 'publisher') ?? 'Unknown publisher', suspicious: prop(step, 'trusted') === undefined, ...extra }];
    },
    startup(step) {
      const [sname, ...command] = step.args;
      w.data.startup = [...(w.data.startup ?? []), { id: id('s'), name: sname ?? fail(step, 'startup needs a name'), command: command.join(' ') || sname,
        ...(prop(step, 'location') ? { location: prop(step, 'location') } : {}), ...(prop(step, 'publisher') ? { publisher: prop(step, 'publisher') } : {}) }];
    },
    encrypt(step) {
      const [where, ext] = step.args;
      if (ext !== undefined && !/^\.[A-Za-z0-9_@-]{1,16}$/.test(ext)) fail(step, 'encrypt <folder> [.extension]');
      for (const node of docsIn(step, where)) Object.assign(node, { name: `${node.name}${ext ?? ''}`.slice(0, 120), encrypted: true, modified: time() });
    },
    delete(step) { for (const node of docsIn(step, step.args.join(' '))) Object.assign(node, { trashed: true, modified: time() }); },
    rename(step) {
      const [node] = docsIn(step, step.args[0] ?? '');
      node.name = step.args.slice(1).join(' ') || fail(step, 'rename <path> <new name>');
      node.modified = time();
      // A photo renamed to .vbs is a script now: no photo thumbnail, no opening in Photos (ILOVEYOU).
      if (/^(image|audio|video)\//.test(node.mime ?? '') && !['image', 'audio', 'video'].includes(Model.fileTypeOf(node).type)) node.mime = 'application/octet-stream';
    },
    homepage(step) {
      const pid = step.args[0];
      if (!w.data.web?.pages?.[pid]) fail(step, `homepage "${pid}": define the page first`);
      w.data.web = { ...w.data.web, homepage: `scene:${pid}` };
    },
    wallpaper(step) { w.sys.wallpaperUrl = wallpaper(/^#[0-9a-f]{6}$/i.test(step.args[0] ?? '') ? step.args[0] : fail(step, 'wallpaper #rrggbb'), step.text); },
    notify(step) {
      const [app, ...title] = step.args;
      if (!APPS.has(app) && app !== 'texteditor') fail(step, `notify: unknown app "${app}"`);
      notify(app, title.join(' ') || fail(step, 'notify needs a title'), body(step));
    },
    block(step) {
      const [host, port] = step.args;
      notify('taskmanager', `Connection blocked: ${host ?? fail(step, 'block <host> [port]')}`, `The program tried to reach ${host}${port ? ` on port ${port}` : ''}. The training desktop has no network, so nothing left it.`);
    },
    update(step) {
      w.data.updates = [...(w.data.updates ?? []), { id: id('u'), title: step.args.join(' ') || fail(step, 'update needs a title'), kb: prop(step, 'kb') ?? 'KB000000', size: prop(step, 'size') ?? '12 MB', status: prop(step, 'status') ?? 'available' }];
    },
  };

  // The guide: `step` starts a group, `lesson` is the takeaway shown at the end. Neither changes the desktop.
  const guide = { about: '', lesson: '', setup: null, steps: [] };
  let group = null, groupStart = clone(w);
  const closeGroup = () => {
    const patch = stepPatch(groupStart, w);
    if (group) guide.steps.push({ ...group, patch });
    else guide.setup = patch;
    groupStart = clone(w);
  };
  run.step = step => {
    closeGroup();
    group = { title: step.args.join(' ') || fail(step, 'step needs a title'), text: body(step), look: prop(step, 'look') ?? '' };
    // when <prompt|run|cancel|detected|page|done|choose> [ref] [page]: the step plays itself when the trainee does that.
    const when = prop(step, 'when');
    if (when !== undefined) {
      const [kind, ref, page] = when.split(/\s+/);
      if (!['prompt', 'run', 'cancel', 'detected', 'page', 'done', 'choose'].includes(kind)) fail(step, 'when is prompt, run, cancel, detected, page, done or choose [id] [page]');
      if (kind === 'choose') {
        // when choose <page id> [button number]: the trainee pressed that button (1 = the first) on a scene web page.
        if (!ref || !w.data.web?.pages?.[ref]) fail(step, 'when choose needs a page id defined earlier');
        const n = page === undefined ? 1 : Number(page);
        if (!Number.isInteger(n) || n < 1 || n > (w.data.web.pages[ref].choices?.length ?? 0)) fail(step, `when choose ${ref}: that page has no button ${page ?? 1}`);
        group.when = { kind, ref: `${ref}-${n}` };
      } else group.when = { kind, ...(ref ? { ref } : {}), ...(page !== undefined ? { page: Number(page) } : {}) };
    }
  };
  run.lesson = step => { guide.lesson = body(step) || fail(step, 'lesson needs | text'); };
  run.attack = step => {
    const kind = step.args[0];
    if (!Model.ATTACK_KINDS.includes(kind)) fail(step, `attack is one of ${Model.ATTACK_KINDS.join(', ')}`);
    if (!group) fail(step, 'attack belongs inside a step');
    if (group.attack) fail(step, 'one attack per step');
    group.attack = { kind, beats: step.text.slice(0, 8).map(line => line.slice(0, 60)) };
  };

  let world = sceneStartWorld(), before = clone(w);
  const patches = [], commands = [];
  for (const step of steps) {
    if (!Object.hasOwn(run, step.cmd)) fail(step, `unknown command "${step.cmd}" (see docs/desktop-parity/FISH-SCENES.md)`);
    if (step.cmd === 'about') guide.about = body(step);
    run[step.cmd](step);
    const patch = diff(before, w);
    before = clone(w);
    if (!Object.keys(patch).length) continue;
    try {
      world = Model.createWorld(world, patch);
    } catch (error) {
      fail(step, `the desktop refuses this step: ${String(error.message).replace(/^Invalid world: /, '')}`);
    }
    patches.push(patch);
    commands.push(step.cmd);
  }
  if (!steps.some(step => step.cmd === 'about')) throw new SyntaxError(`${name}: a scene needs "about" (what the illustration shows)`);
  if (group || !guide.steps.length) closeGroup();
  // A scene with no `step`: every command after the first change is its own step, titled by what it did.
  if (!steps.some(step => step.cmd === 'step')) Object.assign(guide, autoGuide(patches, commands));
  // The event hub keeps a run's last 32 events: neighbouring steps merge until a scene fits in 30.
  let merged = patches;
  while (merged.length > 30) merged = merged.flatMap((patch, n) => (n % 2 ? [] : [n + 1 < merged.length ? Model.mergeProfile(patch, merged[n + 1]) : patch]));
  return { name: label, os, patches: merged, guide };
}

const AUTO_TITLES = { mail: 'A message arrives', open: 'A window opens', run: 'A program starts', startup: 'It sets itself to start with the computer',
  encrypt: 'Files are locked', delete: 'Files are deleted', rename: 'A file is renamed', homepage: "The browser's home page changes",
  wallpaper: 'The wallpaper changes', file: 'A file appears', page: 'A web page is ready', update: 'An update appears' };

// One guide step per patch after the first (the first, with the illustration notice, is the setup). A step's title is its newest
// notification when it has one. Used for scenes with no `step` and for the uploaded-fish illustrations (fish-replays.mjs).
export function autoGuide(patches, commands = []) {
  let world = sceneStartWorld();
  const after = patches.map(patch => (world = Model.createWorld(world, patch)));
  const steps = patches.slice(1).map((patch, n) => {
    const known = new Set(after[n].notifications.history.map(item => item.id));
    const note = (patch.notifications?.history ?? []).filter(item => !known.has(item.id)).at(-1);
    return { title: note?.title ?? AUTO_TITLES[commands[n + 1]] ?? `Step ${n + 1}`, text: note?.body ?? '', look: '', patch: stepPatch(after[n], after[n + 1]) };
  });
  return { setup: patches.length ? stepPatch(sceneStartWorld(), after[0]) : null, steps };
}

// The change from one world to the next, with only the new notification banners.
function stepPatch(from, to) {
  const patch = diff(from, to);
  if (patch.notifications) {
    const old = new Set(from.notifications.banners.map(item => item.id));
    patch.notifications = { ...patch.notifications, banners: to.notifications.banners.filter(item => !old.has(item.id)) };
  }
  return patch;
}

// Only what changed, as whole values: nodes and contents by id, the stores and lists whole (lists replace in a patch).
function diff(before, after) {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const patch = {};
  const byId = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k])).map(k => [k, b[k] ?? null]));
  const nodes = byId(before.fs.nodes, after.fs.nodes);
  if (Object.keys(nodes).length) patch.fs = { nodes };
  const data = {};
  const contents = byId(before.data.contents, after.data.contents);
  if (Object.keys(contents).length) data.contents = contents;
  if (!same(before.data.mail.messages, after.data.mail.messages)) data.mail = { messages: after.data.mail.messages };
  for (const key of ['web', 'processes', 'startup', 'updates']) if (!same(before.data[key], after.data[key])) data[key] = after.data[key];
  // The browser's tabs (a scene `open <page>`); the trainee's bookmarks and history stay (patches merge deeply).
  const tabsOf = world => ({ tabs: world.data.browser?.tabs ?? [], activeTabId: world.data.browser?.activeTabId ?? null });
  if (!same(tabsOf(before), tabsOf(after))) data.browser = tabsOf(after);
  for (const key of ['programs', 'views']) {
    const changed = byId(before.data[key], after.data[key]);
    if (Object.keys(changed).length) data[key] = changed;
  }
  if (Object.keys(data).length) patch.data = data;
  if (!same(before.notifications, after.notifications)) patch.notifications = after.notifications;
  if (!same(before.windows, after.windows)) Object.assign(patch, { windows: after.windows, order: after.order, focusedId: after.focusedId });
  if (!same(before.sys, after.sys)) patch.sys = Object.fromEntries(Object.keys(after.sys).filter(key => !same(before.sys[key], after.sys[key])).map(key => [key, after.sys[key]]));
  if (!same(before.user, after.user)) patch.user = after.user;
  if (!same(before.dialogs ?? [], after.dialogs ?? [])) patch.dialogs = after.dialogs ?? [];
  if (!same(before.dock, after.dock)) patch.dock = { badges: after.dock.badges };
  return clone(patch); // a copy: the compiler keeps changing the objects it was taken from
}

// The scene file for a base fish (data/ocean-base.json "scene"), or null.
export function sceneSource(sceneName) {
  if (!/^[a-z0-9-]{1,40}$/.test(sceneName ?? '')) return null;
  const file = join(SCENE_DIR, `${sceneName}.scene`);
  return existsSync(file) ? readFileSync(file, 'utf8') : null;
}
