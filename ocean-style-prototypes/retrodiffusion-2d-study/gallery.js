const gallery = document.querySelector('#gallery');
const stats = document.querySelector('#stats');
const subject = document.querySelector('#subject');
const group = document.querySelector('#group');
const dialog = document.querySelector('#detail');
let manifest;

function detail(item) {
  document.querySelector('#dialog-title').textContent = `${item.title} — ${item.subject} #${item.variation}`;
  document.querySelector('#dialog-image').src = item.file;
  document.querySelector('#dialog-image').alt = `${item.subject} in ${item.title} style`;
  document.querySelector('#dialog-prompt').textContent = item.prompt;
  document.querySelector('#dialog-download').href = item.file;
  dialog.showModal();
}

function render() {
  const items = manifest.outputs.filter(item =>
    (subject.value === 'all' || item.subject === subject.value) &&
    (group.value === 'all' || item.group === group.value));
  gallery.replaceChildren();
  for (const item of items) {
    if (!/^images\/[a-z0-9-]+\.(png|gif)$/.test(item.file)) throw new Error('Unexpected output path');
    const card = document.querySelector('#card').content.cloneNode(true);
    const image = card.querySelector('img');
    image.src = item.file;
    image.alt = `${item.subject}, ${item.title}, variation ${item.variation}`;
    image.tabIndex = 0;
    image.addEventListener('click', () => detail(item));
    image.addEventListener('keydown', event => { if (event.key === 'Enter') detail(item); });
    image.addEventListener('error', () => { image.alt = `Missing output: ${item.file}`; });
    card.querySelector('h2').textContent = `${item.title} — ${item.subject} #${item.variation}`;
    card.querySelector('.kind').textContent = `${item.type} · ${item.style}`;
    card.querySelector('.metadata').textContent = `${item.dimensions.join(' × ')} · ${item.frames > 1 ? `${item.frames} frames` : 'PNG'} · ${item.alpha_extrema[0] < 255 ? 'alpha transparency' : 'opaque output'}`;
    card.querySelector('a').href = item.file;
    gallery.append(card);
  }
  stats.textContent = `${items.length} shown / ${manifest.outputs.length} outputs · Actual successful charges $${manifest.actual_success_cost.toFixed(2)} · Gross reserved $${manifest.reserved_cost.toFixed(2)} / $3.50 cap${manifest.failures.length ? ` · ${manifest.failures.length} failed or skipped jobs` : ''}`;
  window.oceanArtStudy = { ready: true, count: manifest.outputs.length, shown: items.length, cost: manifest.actual_success_cost, reserved: manifest.reserved_cost, failures: manifest.failures.length };
}

try {
  const response = await fetch('manifest.json');
  if (!response.ok) throw new Error('Generation results are not ready yet');
  manifest = await response.json();
  const names = new Map(manifest.outputs.map(item => [item.group, item.title]));
  for (const [value, title] of names) group.add(new Option(title, value));
  render();
} catch (error) {
  stats.textContent = `${error.message}. Reload when generation completes.`;
}
subject.addEventListener('change', render);
group.addEventListener('change', render);
document.querySelector('#background').addEventListener('click', event => {
  const light = document.body.classList.toggle('light');
  event.target.textContent = light ? 'Dark backdrop' : 'Light backdrop';
});
document.querySelector('#sampling').addEventListener('click', event => {
  const smooth = document.body.classList.toggle('smooth');
  event.target.textContent = smooth ? 'Pixel display' : 'Smooth display';
});
document.querySelector('#close').addEventListener('click', () => dialog.close());
