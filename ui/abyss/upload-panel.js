// The "Drop a file" panel on the main menu, shown only when the server says uploads are on (GET /api/threats/config -> uploads).
// Drag-and-drop or picker, consent, then POST /api/jobs. On 202 the page moves to the job view; every other answer is shown as
// text under the button. The page ships no upload controls: this script adds them, so a server with uploads off shows none.
(async () => {
  'use strict';
  const anchor = document.getElementById('threat-search') ?? document.querySelector('.hero .premise');
  if (!anchor || document.getElementById('upload')) return;
  try {
    const response = await fetch('/api/threats/config', { credentials: 'same-origin' });
    if (!response.ok || (await response.json())?.uploads !== true) return;
  } catch { return; }

  const form = document.createElement('form');
  form.className = 'drop glass';
  form.id = 'upload';
  form.setAttribute('aria-labelledby', 'drop-h');
  form.noValidate = true;
  form.innerHTML = `
    <h2 class="drop-title" id="drop-h">Drop a file</h2>
    <label class="drop-zone" for="drop-file">
      <input class="drop-file" type="file" id="drop-file" name="file">
      <span class="drop-prompt">Drag a file here, or choose one</span>
      <span class="drop-name mono" aria-live="polite">No file chosen</span>
    </label>
    <div class="drop-side">
      <label class="drop-consent"><input type="checkbox" id="drop-consent" name="consent" value="true"><span>I own this file or have permission to analyse it, and I understand it will be executed in a sandbox</span></label>
      <button class="drop-go" type="submit">Upload</button>
    </div>
    <p class="drop-note mono">Up to 100 MB. Files over 10 MB get static analysis only. The file runs in a sealed sandbox with no network and is deleted afterwards; the result becomes a fish and a quest.</p>
    <p class="drop-msg mono" role="status" aria-live="polite"></p>`;
  anchor.after(form);

  const nav = document.querySelector('nav[aria-label="Page"]');
  if (nav) {
    const link = document.createElement('a');
    link.className = 'nav-upload';
    link.href = '#upload';
    link.textContent = 'Upload';
    nav.prepend(link);
  }
  const foot = document.querySelector('.foot-line');
  if (foot) foot.textContent = 'Searching a threat downloads and runs nothing; every desktop is a simulation with fictional people and a fictional bank. A file you upload is opened inside a sealed sandbox with no network, then deleted.';

  const input = form.querySelector('.drop-file');
  const consent = form.querySelector('#drop-consent');
  const chosen = form.querySelector('.drop-name');
  const message = form.querySelector('.drop-msg');
  const go = form.querySelector('.drop-go');

  const MAX_BYTES = 100 * 1024 * 1024;
  const REFUSED = {
    400: 'The upload was not accepted. Choose one file and tick the consent box.',
    401: 'Uploads need the login. Reload and enter it when asked.',
    403: 'The upload was refused. Open the site from its main address and try again.',
    413: 'That file is over the 100 MB limit.',
    429: 'Too many uploads from your connection. Wait a few minutes and try again.',
    503: 'The sandbox is not accepting files right now. Try again in a few minutes.',
  };

  const say = (text, bad = true) => {
    message.textContent = text;
    message.classList.toggle('bad', bad);
  };
  const size = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
  const show = () => {
    const file = input.files[0];
    chosen.textContent = file ? `${file.name} · ${size(file.size)}` : 'No file chosen';
    say('', false);
  };
  input.addEventListener('change', show);

  // Drag and drop on the panel. A stray drop elsewhere must not navigate the page to the file.
  for (const type of ['dragenter', 'dragover']) form.addEventListener(type, (event) => { event.preventDefault(); form.classList.add('over'); });
  form.addEventListener('dragleave', (event) => { if (!form.contains(event.relatedTarget)) form.classList.remove('over'); });
  form.addEventListener('drop', (event) => {
    event.preventDefault();
    form.classList.remove('over');
    const dropped = event.dataTransfer?.files;
    if (!dropped?.length) return;
    if (dropped.length > 1) { say('Drop one file at a time.'); return; }
    input.files = dropped;
    show();
  });
  for (const type of ['dragover', 'drop']) window.addEventListener(type, (event) => event.preventDefault());

  let busy = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const file = input.files[0];
    if (!file) { say('Choose a file first.'); return; }
    if (!consent.checked) { say('Tick the box to confirm you may analyse this file.'); return; }
    if (file.size > MAX_BYTES) { say(REFUSED[413]); return; }
    busy = true;
    go.textContent = 'Uploading…';
    form.setAttribute('aria-busy', 'true');
    say('Uploading. Keep this page open.', false);
    try {
      const body = new FormData();
      body.append('file', file);
      body.append('consent', 'true');
      const response = await fetch('/api/jobs', { method: 'POST', body, credentials: 'same-origin' });
      if (response.status === 202) {
        const { jobId, token } = await response.json();
        if (typeof jobId === 'string' && /^[\w-]+$/.test(jobId) && typeof token === 'string' && token) {
          location.assign(`/job/${jobId}#${token}`);
          return;
        }
        say('The server answered in a form this page does not understand.');
      } else {
        say(REFUSED[response.status] ?? `The upload failed (status ${response.status}). Try again.`);
      }
    } catch {
      say('The upload failed. Check your connection and try again.');
    }
    busy = false;
    go.textContent = 'Upload';
    form.removeAttribute('aria-busy');
  });

  // Nav "Upload": back to the surface, then into the panel.
  for (const link of document.querySelectorAll('a[href="#upload"]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      if (window.__lenis) window.__lenis.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
      input.focus({ preventScroll: true });
    });
  }
})();
