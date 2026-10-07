const families = [
  ['anglerfish', 'Anglerfish', 'Deception & impersonation'],
  ['viperfish', 'Viperfish', 'Intrusion & weaknesses'],
  ['siphonophore', 'Siphonophore', 'Coordinated & automated abuse'],
  ['isopod-host', 'Isopod host fish', 'Trusted-source compromise'],
  ['cookiecutter', 'Cookiecutter shark', 'Theft & surveillance'],
  ['octopus', 'Octopus / kraken', 'Extortion & destruction'],
];
const depths = [
  ['sunlight', 'Sunlight', 'Open / run a file'],
  ['twilight', 'Twilight', 'Supply a factor / approve MFA'],
  ['midnight', 'Midnight', 'Supply a password'],
  ['abyss', 'Abyss', 'Visit / authorize'],
  ['trench', 'Trench', 'No fresh victim response'],
];
const status = document.querySelector('#status');
const cells = new Map();
const dialog = document.querySelector('#detail');
for (const [, title, action] of depths) {
  const th = document.createElement('th');
  th.scope = 'col';
  th.textContent = title;
  const note = document.createElement('small');
  note.textContent = action;
  th.append(note);
  document.querySelector('#headers').append(th);
}
for (const [id, title, family] of families) {
  const tr = document.createElement('tr');
  const th = document.createElement('th');
  th.scope = 'row';
  th.textContent = title;
  const note = document.createElement('small');
  note.textContent = family;
  th.append(note);
  tr.append(th);
  for (const [depth] of depths) {
    const td = document.createElement('td');
    td.className = 'missing';
    td.textContent = 'Not generated yet';
    tr.append(td);
    cells.set(`${id}-${depth}`, td);
  }
  document.querySelector('#rows').append(tr);
}
function preview(item) {
  document.querySelector('#detail-title').textContent = item.title;
  const img = document.querySelector('#preview');
  img.src = item.file;
  img.alt = item.title;
  document.querySelector('#metadata').textContent = `${item.dimensions.join(' × ')} · ${item.style} · seed ${item.seed} · ${item.alpha_extrema[0] < 255 ? 'Alpha transparency present' : 'Opaque output'}`;
  document.querySelector('#prompt').textContent = item.prompt;
  const link = document.querySelector('#original');
  link.href = item.file;
  link.download = item.file.split('/').pop();
  dialog.showModal();
}
async function load() {
  try {
    const response = await fetch('manifest.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Manifest not available yet');
    const manifest = await response.json();
    for (const item of manifest.outputs) {
      const td = cells.get(item.job_id);
      if (!td || td.dataset.file === item.file) continue;
      td.replaceChildren();
      td.className = '';
      td.dataset.file = item.file;
      const button = document.createElement('button');
      button.className = 'sprite';
      button.setAttribute('aria-label', `Preview ${item.title}`);
      const image = document.createElement('img');
      image.src = item.file;
      image.alt = item.title;
      image.width = 256;
      image.height = 256;
      image.addEventListener('error', () => {
        td.dataset.file = '';
        td.className = 'missing';
        td.textContent = `Image unavailable: ${item.title}`;
      }, { once: true });
      button.append(image);
      button.addEventListener('click', () => preview(item));
      const download = document.createElement('a');
      download.className = 'download';
      download.href = item.file;
      download.download = item.file.split('/').pop();
      download.textContent = 'Original PNG';
      td.append(button, download);
    }
    for (const failure of manifest.failures) {
      const td = cells.get(failure.job_id);
      if (td && !td.dataset.file) td.textContent = 'Generation failed · no paid retry';
    }
    status.textContent = `${manifest.outputs.length} / 30 images · $${Number(manifest.actual_success_cost || 0).toFixed(2)} / $1.80 batch cap`;
    if (manifest.outputs.length + manifest.failures.length < 30) setTimeout(load, 5000);
  } catch {
    status.textContent = 'Waiting for manifest. Open through start-viewer.bat or the localhost link.';
    setTimeout(load, 5000);
  }
}
document.querySelector('#backdrop').addEventListener('change', event => { document.body.dataset.backdrop = event.target.value; });
document.querySelector('#render').addEventListener('change', event => { document.body.dataset.render = event.target.value; });
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
load();
