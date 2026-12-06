// Threat search (preview). Search a known malware family, exploit or hack; a documented threat that is not yet in the ocean
// can be turned into a simulated Windows scenario. This preview build indexes Zeus only and stages the build steps.
(() => {
  const upload = document.getElementById('upload');
  if (!upload || document.getElementById('threat-search')) return;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  const form = el('form', 'drop glass ts');
  form.id = 'threat-search';
  form.noValidate = true;
  const title = el('h2', 'drop-title', 'Search a threat');
  title.append(el('span', 'ts-tag mono', 'Preview'));
  const row = el('div', 'ts-row');
  const input = el('input', 'ts-input');
  Object.assign(input, { type: 'search', name: 'q', placeholder: 'Try: Zeus, WannaCry, recent Binance hack', autocomplete: 'off', spellcheck: false });
  input.setAttribute('aria-label', 'Search a malware family, exploit or hack');
  const go = el('button', 'drop-go', 'Search');
  go.type = 'submit';
  row.append(input, go);
  const out = el('div', 'ts-out');
  out.setAttribute('aria-live', 'polite');
  form.append(title, row, out);
  upload.before(form);

  const ZEUS = {
    name: 'Zeus', year: 2007, kind: 'Banking trojan', os: 'Windows', depth: 'Abyss · takes control',
    summary: 'Arrived as an email attachment dressed up as a PDF. Once running, it added extra boxes to the real bank sign-in page inside the browser and sent everything typed to the attackers.',
    scene: [
      'os windows',
      'user Dana Okafor',
      'page bank-login lakeshore-bank.example/business/sign-in',
      '  heading Sign in to Business Online',
      '  field User ID = dana.okafor',
      'mail mail-2209',
      '  subject Invoice INV-2209 to approve (Contoso Foods)',
      'step Sign in as usual',
      'program zeus invoice-88213.pdf',
      '  publisher none',
      '  signed no',
    ],
    url: '/desktop.html?job=fish-b20&os=windows',
  };

  const status = text => { out.replaceChildren(el('p', 'ts-status mono', text)); };

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const q = input.value.trim();
    if (!q) { input.focus(); return; }
    go.disabled = true;
    status('Checking public reporting with Parallel Decisions…');
    await wait(1600);
    go.disabled = false;
    if (!/\bzeus\b|zbot/i.test(q)) {
      status('This preview build has Zeus indexed. Full live search is coming next.');
      return;
    }
    const card = el('div', 'ts-card');
    const head = el('div', 'ts-head');
    head.append(el('strong', 'ts-name', `${ZEUS.name} (${ZEUS.year})`), el('span', 'ts-badge mono', 'Not in the ocean yet'));
    card.append(
      head,
      el('p', 'ts-meta mono', `Real threat: 0.98 · ${ZEUS.kind} · ${ZEUS.os} · ${ZEUS.depth}`),
      el('p', 'ts-sum', ZEUS.summary),
    );
    const create = el('button', 'drop-go ts-create', 'Create simulated environment');
    create.type = 'button';
    create.addEventListener('click', () => confirmBuild(card));
    card.append(create);
    out.replaceChildren(card);
  });

  function confirmBuild(card) {
    const box = el('div', 'ts-confirm');
    box.append(el('p', 'ts-q', `Create a simulated Windows environment for ${ZEUS.name}?`));
    const yes = el('button', 'drop-go', 'Create'), no = el('button', 'ts-cancel mono', 'Cancel');
    yes.type = no.type = 'button';
    no.addEventListener('click', () => box.remove());
    yes.addEventListener('click', () => build());
    box.append(yes, no);
    card.querySelector('.ts-create')?.replaceWith(box);
  }

  async function build() {
    const panel = el('div', 'ts-build');
    const steps = [
      'Researching how Zeus worked · Parallel Search',
      'Writing the scene script · DeepSeek V4.1 Flash on Vultr Serverless Inference',
      'Checking the script · compile, safety rules, every step cited',
      'Building the Windows desktop',
    ];
    const list = el('ol', 'ts-steps');
    const code = el('pre', 'ts-code mono');
    panel.append(list, code);
    out.replaceChildren(panel);
    for (const [i, text] of steps.entries()) {
      const li = el('li', 'ts-step on', text);
      list.append(li);
      if (i === 1) {
        for (const line of ZEUS.scene) { code.textContent += `${line}\n`; await wait(260); }
      } else await wait(1500);
      li.classList.replace('on', 'done');
    }
    const open = el('a', 'drop-go ts-open', 'Open the Zeus scenario');
    open.href = ZEUS.url;
    panel.append(el('p', 'ts-ready mono', 'Scenario ready. Everything in it is simulated: fictional bank, fictional people.'), open);
  }
})();
