// OS-neutral app content for the synced training desktop (see .planning/ocean-scenes/CONTRACT-V2.md and SKIN-HOOKS.md).
// OceanApps.render(ctx) builds the inside of one window from DesktopState + OceanScenes data; the active skin adds the window chrome
// and styles the .os-* hook classes used here (Explorer/Finder bars, Edge/Safari toolbars, lists, buttons, cards).
// ctx = { window, state, scene, profile, creatureSrc, os: 'win'|'mac', reducedMotion, proofAvailable, intent(intent), notification(n) }
// Every gesture becomes a bounded semantic intent. Nothing here reads, stores or sends typed text: fields are fixed display values.
(() => {
  'use strict';

  const $ = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };

  const ICON_PATHS = {
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    browser: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    files: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    mfa: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    debrief: '<circle cx="12" cy="12" r="9"/><path d="M12 8v.01M12 11v6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.01"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    forward: '<path d="M9 5l7 7-7 7"/>',
    up: '<path d="M12 19V6M6 11l6-6 6 6"/>',
    reload: '<path d="M20 11a8 8 0 1 0-2.3 6M20 4v7h-7"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    flag: '<path d="M5 21V4M5 5h12l-2 4 2 4H5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  const ICON_COLORS = { mail: '#2b78e4', browser: '#0e8f8a', files: '#d99a12', mfa: '#2f8f4e', debrief: '#127c91', doc: '#5b7ea8' };
  const svgMarkup = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  function glyph(name) {
    const node = $('span', 'oa-glyph');
    node.innerHTML = svgMarkup(ICON_PATHS[name]);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  function badge(name, size = 'sm') {
    const node = $('span', `oa-ic oa-ic-${size}`);
    node.style.setProperty('--ic', ICON_COLORS[name] ?? '#127c91');
    node.innerHTML = svgMarkup(ICON_PATHS[name] ?? ICON_PATHS.debrief);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  const brandHue = brand => [...String(brand)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 7 % 360;
  const hueColor = brand => `hsl(${brandHue(brand)} 52% 40%)`;

  // Layout and fallback look only. Everything is :where()-scoped or single-class, so the skin's .os-skin-* hook rules win when a skin is mounted.
  const CSS = `
    .oa{box-sizing:border-box;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden;background:var(--os-surface,#fff);color:var(--os-text,#1b1b1b);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
    .oa *{box-sizing:border-box}
    .oa [hidden]{display:none!important}
    .oa-muted{color:var(--os-text2,#5c5c5c)}
    .oa-ic{display:inline-grid;place-items:center;flex:0 0 auto;background:var(--ic,#127c91);color:#fff}
    .oa-ic svg{width:70%;height:70%}
    .oa-ic-sm{width:16px;height:16px;border-radius:4px}
    .oa-ic-lg{width:36px;height:36px;border-radius:9px}
    .oa-glyph{display:inline-grid;place-items:center;width:1.1em;height:1.1em;vertical-align:-.2em;flex:0 0 auto}
    .oa-glyph svg{width:100%;height:100%}
    .oa[data-guided="1"] [data-safe]{box-shadow:0 0 0 3px #9debdc,0 0 14px #9debdc}
    :where(.oa) .os-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 14px;border:1px solid var(--os-stroke,#d0d0d0);border-radius:4px;background:var(--os-btn,#fbfbfb);color:inherit;font:inherit;cursor:pointer}
    :where(.oa) .os-btn:disabled{opacity:.55;cursor:default}
    :where(.oa) .os-btn-primary{background:var(--os-accent,#005fb8);border-color:transparent;color:var(--os-on-accent,#fff)}
    :where(.oa) .os-btn-danger{background:#c42b1c;border-color:transparent;color:#fff}
    :where(.oa) .os-link{border:0;padding:0;background:none;color:var(--os-accent,#0b5cad);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}
    :where(.oa) .os-split{flex:1;display:grid;grid-template-columns:var(--os-sidebar-w,168px) minmax(0,1fr);min-height:0}
    :where(.oa) .os-content{min-width:0;min-height:0;overflow:auto}
    :where(.oa) .os-sidebar{display:flex;flex-direction:column;gap:2px;padding:8px 6px;background:var(--os-layer,#f3f3f3);border-right:1px solid var(--os-stroke,#e3e3e3);overflow:auto}
    :where(.oa) .os-sidebar-title{padding:8px 10px 4px;font-size:11.5px;font-weight:600;color:var(--os-text2,#5c5c5c)}
    :where(.oa) .os-sidebar-item{display:flex;align-items:center;gap:8px;min-height:30px;padding:4px 10px;border-radius:4px;color:var(--os-text2,#5c5c5c)}
    :where(.oa) .os-sidebar-item.is-active{background:var(--os-select,#cfe6f9);color:var(--os-text,#1b1b1b);font-weight:600}
    :where(.oa) .os-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:6px 8px;background:var(--os-layer,#f3f3f3);border-bottom:1px solid var(--os-stroke,#e3e3e3)}
    :where(.oa) .os-toolbar-group{display:flex;align-items:center;gap:2px}
    :where(.oa) .os-toolbar-spacer{flex:1}
    :where(.oa) .os-nav-btn{display:inline-grid;place-items:center;width:30px;height:28px;border:0;border-radius:4px;background:transparent;color:inherit}
    :where(.oa) .os-address{flex:1;min-width:120px;display:flex;align-items:center;gap:6px;padding:5px 10px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:4px;background:var(--os-surface,#fff);font-size:12.5px}
    :where(.oa) .os-address-url{border-radius:999px}
    :where(.oa) .os-tabstrip{display:flex;align-items:flex-end;gap:2px;padding:6px 8px 0;background:var(--os-layer,#f3f3f3)}
    :where(.oa) .os-tab{display:flex;align-items:center;gap:8px;max-width:260px;padding:6px 8px 6px 12px;border-radius:8px 8px 0 0;font-size:12px}
    :where(.oa) .os-tab.is-active{background:var(--os-surface,#fff)}
    :where(.oa) .os-list{display:flex;flex-direction:column}
    :where(.oa) .os-row{display:grid;grid-template-columns:minmax(0,2.2fr) 1.2fr 1.2fr .8fr;gap:8px;align-items:center;width:100%;min-height:30px;padding:4px 12px;border:0;background:transparent;color:inherit;font:inherit;text-align:left}
    :where(.oa) .os-row[aria-selected="true"]{background:var(--os-select,#cfe6f9)}
    :where(.oa) .os-row-head{color:var(--os-text2,#5c5c5c);font-size:12px;border-bottom:1px solid var(--os-stroke,#e3e3e3)}
    :where(.oa) .os-cell-muted{color:var(--os-text2,#5c5c5c)}
    :where(.oa) .os-page{flex:1;min-height:0;overflow:auto;background:#fff;color:#1b1b1b}
    :where(.oa) .os-status{padding:4px 12px;border-top:1px solid var(--os-stroke,#e3e3e3);font-size:12px;color:var(--os-text2,#5c5c5c)}
    :where(.oa) .os-card{padding:16px 18px;border:1px solid var(--os-stroke,#dde3ea);border-radius:8px;background:var(--os-card,#fff)}
    :where(.oa) .os-card-title{margin:0 0 6px;font-size:16px;font-weight:600}
    :where(.oa) .os-field{display:flex;align-items:center;gap:8px;min-height:32px;padding:5px 10px;border:1px solid var(--os-stroke,#bcc6d0);border-radius:4px;background:var(--os-layer,#f6f8fa)}
    :where(.oa) .os-dots{letter-spacing:3px;font-size:16px;line-height:1}
    :where(.oa) .os-warning,:where(.oa) .os-danger,:where(.oa) .os-success,:where(.oa) .os-info{padding:9px 12px;border:1px solid;border-radius:4px}
    :where(.oa) .os-danger{background:#fdecea;border-color:#f1b5ae;color:#7a1a12}
    :where(.oa) .os-success{background:#e6f5ea;border-color:#a9d9b7;color:#17582b}
    :where(.oa) .os-progress{height:4px;border-radius:99px;background:var(--os-select,#cfe6f9);overflow:hidden}
    :where(.oa) .os-progress>i{display:block;height:100%;width:0;background:var(--os-accent,#005fb8)}
    .oa .os-nav-btn{pointer-events:none}

    .oa-mailbody{display:grid;grid-template-columns:230px minmax(0,1fr);min-height:100%}
    .oa-mail-list{border-right:1px solid var(--os-stroke,#e3e3e3)}
    .oa-mail-list .os-row{display:block;padding:9px 12px;border-bottom:1px solid var(--os-stroke,#e3e3e3);border-radius:0}
    .oa-mail-list .os-row b,.oa-mail-list .os-row span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .oa-mail-list .os-row span{font-size:12px;color:var(--os-text2,#5c5c5c)}
    .oa-mail-read{padding:12px 20px 18px;min-width:0}
    .oa-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .oa-mail-head{display:flex;gap:10px;align-items:center;margin:12px 0}
    .oa-avatar{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:var(--hue,#557);color:#fff;font-weight:700;font-size:16px}
    .oa-mail-read h2{margin:0 0 4px;font-size:17px}
    .oa-mail-read p{margin:0 0 12px}
    .oa-attach{display:flex;align-items:center;gap:10px;margin-top:6px;padding:9px 12px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:8px}
    .oa-attach>span:nth-child(2){flex:1;min-width:0}
    .oa-mail-read h3{margin:14px 0 6px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--os-text2,#5c5c5c)}
    .oa-reads,.oa-rules{margin:0 0 6px;padding:0;list-style:none}
    .oa-reads li,.oa-rules li{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;padding:7px 10px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:6px;margin-bottom:5px}
    .oa-reads li span,.oa-rules li span{flex:1 1 180px;min-width:0;color:var(--os-text2,#5c5c5c)}
    .oa-reads li em,.oa-rules li em{font-size:11px;font-style:normal;font-weight:600;color:#8a4b00}
    .oa-rules .oa-rule-new{background:#fff4e0;border-color:#f0c987;color:#1b1b1b;--os-text:#1b1b1b;--os-text2:#5c4a2a}
    .oa-msg{margin:0 0 10px;padding:10px 12px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:8px}
    .oa-msg p{margin:6px 0 0}
    .oa-msg-reply{background:#fff4e0;border-color:#f0c987;color:#1b1b1b;--os-text:#1b1b1b;--os-text2:#5c4a2a}
    .oa-bank,.oa-ledger{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:4px 14px;margin:8px 0 0}
    .oa-bank dt,.oa-ledger dt{color:var(--os-text2,#5c5c5c)}
    .oa-bank dd,.oa-ledger dd{margin:0;font-weight:600}
    .oa-ledger{margin:0 0 12px;padding:10px 12px;border:1px solid #e6ebf0;border-radius:8px;background:#f6f8fa;color:#1b1b1b;--os-text:#1b1b1b;--os-text2:#5c5c5c}
    .oa-ledger dt{color:#56606b}
    .oa-reveal{animation:oa-reveal .5s ease both;animation-delay:var(--d,0s)}
    .oa-mailbody[data-still="1"] .oa-reveal{animation:none}
    @keyframes oa-reveal{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    @media(prefers-reduced-motion:reduce){.oa-reveal{animation:none}}
    @media(max-width:760px){.oa-mailbody{grid-template-columns:1fr}.oa-mail-list{display:none}.oa-mail .os-sidebar{display:none}.oa-mail .os-split{grid-template-columns:1fr}}

    .oa-page{display:flex;flex-direction:column;align-items:center;gap:12px;padding:22px;background:linear-gradient(#f5f8fb,#e9eff5)}
    .oa-page>:first-child{margin-top:auto}
    .oa-page>:last-child{margin-bottom:auto}
    .oa-page .os-card{width:min(410px,100%);padding:24px 26px;color:#1b1b1b}
    .oa-page .os-card.wide{width:min(520px,100%)}
    .oa-mark{display:grid;place-items:center;width:42px;height:42px;margin-bottom:12px;border-radius:11px;background:var(--hue,#3a6ea5);color:#fff;font:700 20px system-ui,sans-serif}
    .oa-page h1{margin:0 0 4px;font-size:21px;font-weight:700}
    .oa-page p{margin:0 0 14px;color:#56606b}
    .oa-page .os-field{margin:0 0 12px;min-height:38px;user-select:none}
    .oa-label{display:block;margin-bottom:4px;font-size:12px;font-weight:600;color:#3b4551}
    .oa-demo-note{margin:2px 0 14px!important;font-size:11px;color:#6b7580!important}
    .oa-page .oa-actions .os-btn-primary{flex:1;padding:9px 14px;font-size:14px}
    .oa-code{display:flex;gap:8px;margin:4px 0 14px}
    .oa-code span{flex:1;display:grid;place-items:center;height:46px;border:1px solid #bcc6d0;border-radius:8px;background:#f6f8fa;font:700 22px ui-monospace,Consolas,monospace}
    .oa-perms{margin:0 0 14px;padding:0;list-style:none}
    .oa-perms li{display:flex;gap:9px;align-items:flex-start;padding:8px 0;border-top:1px solid #e6ebf0;font-size:13px}
    .oa-perms li .oa-glyph{color:#b3541e;margin-top:2px}
    .oa-account{display:inline-flex;align-items:center;gap:6px;margin-bottom:12px;padding:3px 10px;border-radius:999px;background:#eef2f6;font-size:12px;color:#44505c}
    .oa-report{font-size:12px;font-weight:500}

    .oa-files-list{position:relative;min-height:100%}
    .oa-busy{position:absolute;inset:0;display:grid;place-items:center;background:color-mix(in srgb,var(--os-surface,#fff) 80%,transparent);font-weight:600}
    .oa-alert{margin:8px 12px}
    .oa-files .os-row .nm{display:flex;gap:8px;align-items:center;min-width:0}
    .oa-files .os-row .nm span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .oa-files .os-row>span:not(.nm){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    @media(max-width:620px){.oa-files .os-split{grid-template-columns:1fr}.oa-files .os-sidebar{display:none}.oa-files .os-row>span:nth-child(n+3){display:none}}

    .oa-updates{padding:18px 22px;overflow:auto}
    .oa-updates h2{margin:0 0 4px;font-size:20px;font-weight:600}
    .oa-updates .os-progress{margin:12px 0 16px}
    .oa-updates .os-btn{margin-bottom:12px}
    .oa-svc{display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:8px;margin-bottom:8px}
    .oa-svc b{flex:1}
    .oa-dot{width:9px;height:9px;border-radius:50%;background:#2ea44f}
    .oa-svc.bad{background:#fdecea;border-color:#f1b5ae;color:#7a1a12}.oa-svc.bad .oa-dot{background:#d0301f}.oa-svc.bad .oa-muted{color:#7a1a12}
    .oa-svc.good{background:#e6f5ea;border-color:#a9d9b7;color:#17582b}.oa-svc.good .oa-muted{color:#17582b}

    .oa-mfa{padding:12px 20px 14px;text-align:center;overflow:auto}
    .oa-mfa h2{margin:6px 0 2px;font-size:17px}
    .oa-mfa p{margin:0 0 8px;font-size:12.5px;color:var(--os-text2,#5c5c5c)}
    .oa-number{display:inline-grid;place-items:center;width:62px;height:62px;margin:2px 0 12px;border:2px solid var(--os-accent,#005fb8);border-radius:50%;font:700 28px system-ui,sans-serif}
    .oa-mfa .oa-actions{justify-content:center}
    .oa-mfa .os-btn{min-width:110px;padding:7px 16px;font-size:14px}

    .oa-debrief{padding:18px 22px 20px;overflow:auto}
    .oa-debrief-top{display:flex;gap:14px;align-items:center;margin-bottom:10px}
    .oa-debrief-top img{width:74px;height:74px;object-fit:contain;image-rendering:pixelated;border-radius:10px;background:#07202b}
    .oa-outcome{display:inline-block;margin-bottom:4px;padding:2px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}
    .oa-outcome.fell{background:#fdecea;color:#8a1d12}.oa-outcome.safe{background:#e6f5ea;color:#17582b}
    .oa-debrief h2{margin:0;font-size:19px}
    .oa-debrief ul{margin:8px 0 10px;padding-left:20px}
    .oa-debrief li{margin-bottom:5px}
    .oa-anchor{margin:8px 0;padding:8px 12px;border-left:3px solid #7de4d1;background:var(--os-layer,#f3f3f3);color:var(--os-text2,#5c5c5c);font-size:12px}
    .oa-debrief .oa-actions{margin-top:12px}
    .oa-debrief .oa-actions.oa-sticky{position:sticky;bottom:-20px;margin:12px -22px -20px;padding:10px 22px;border-top:1px solid var(--os-stroke,#e3e3e3);background:var(--os-surface,#fff)}
    .oa-stages{margin:8px 0 10px;padding:0;list-style:none}
    .oa-stages li{padding:4px 10px;border-left:3px solid var(--os-stroke,#d0d0d0);margin-bottom:4px}
    .oa-stages li.passed{border-color:#d0301f}.oa-stages li.stopped{border-color:#2ea44f;background:#e6f5ea}.oa-stages li.skipped{opacity:.6}
    .oa-stages li b{margin-right:8px}
    .oa-stages li em{font-size:11px;font-style:normal;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
    .oa-stages li span{display:block;font-size:12px;color:var(--os-text2,#5c5c5c)}
    .oa-containment{margin:8px 0;padding:8px 12px;border:1px dashed var(--os-stroke,#bcc6d0);border-radius:6px;font-size:12.5px}
    .oa-note{margin:8px 0 0;font-size:11.5px;color:var(--os-text2,#5c5c5c)}

    .oa-centre{padding:16px 18px;overflow:auto}
    .oa-centre h2{margin:0 0 10px;font-size:16px}
    .oa-note-item{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;margin-bottom:8px;border:1px solid var(--os-stroke,#e3e3e3);border-radius:8px}
    .oa-note-item>div{flex:1;min-width:0}
    .oa-note-item p{margin:2px 0 8px;color:var(--os-text2,#5c5c5c)}
  `;
  function injectCss() {
    if (document.getElementById('oa-style')) return;
    const style = $('style');
    style.id = 'oa-style';
    style.textContent = CSS;
    document.head.append(style);
  }

  // ---- context helpers ----
  const BUSY_LABELS = {
    'follow-link': 'Opening in the browser…', download: 'Saved to Downloads', 'sign-in': 'Signing in…', verify: 'Verifying…', allow: 'Working…', approve: 'Approved',
    continue: 'Continuing…', 'open-ledger': 'Opening Northwake Pay…', release: 'Releasing payment…',
  };
  function stepFor(ctx) {
    const steps = ctx.scene.steps;
    const step = steps.find(item => item.id === ctx.window.contentStepId) ?? steps.find(item => item.id === ctx.state.scene.stepId) ?? steps[0];
    // The unprompted trench event happens inside the window the benign task already opened.
    return step.kind === 'auto' ? steps.find(item => item.id === 'task') : step;
  }
  const pendingId = ctx => ctx.state.scene.pendingActionId;
  const revealed = ctx => ctx.window.contentStepId === 'event' || ['attack', 'safe', 'debrief', 'done'].includes(ctx.state.scene.phase);
  function button(ctx, label, choiceId, options = {}) {
    const node = $('button', `os-btn${options.primary ? ' os-btn-primary' : ''}${options.quiet ? ' os-btn-quiet' : ''}`, label);
    node.type = 'button';
    if (options.primary) node.dataset.primary = '1';
    if (options.safe) node.dataset.safe = '1';
    if (options.icon) node.prepend(glyph(options.icon));
    const pending = pendingId(ctx);
    if (pending !== null) {
      node.disabled = true;
      if (pending === choiceId) node.textContent = options.busy ?? BUSY_LABELS[choiceId] ?? 'Working…';
    }
    node.addEventListener('click', () => ctx.intent({ kind: 'choose', choiceId }));
    return node;
  }
  function action(ctx, label, intent, primary) {
    const node = $('button', `os-btn${primary ? ' os-btn-primary' : ''}`, label);
    node.type = 'button';
    if (primary) node.dataset.primary = '1';
    node.addEventListener('click', () => ctx.intent(intent));
    return node;
  }
  function staticField(label, value, dots) {
    const wrap = $('div');
    const box = $('div', `os-field${dots ? ' os-dots' : ''}`, value);
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-readonly', 'true');
    box.setAttribute('aria-label', `${label} (demo value, fixed)`);
    wrap.append($('span', 'oa-label', label), box);
    return wrap;
  }
  const root = (ctx, app, title, extra = '') => {
    const node = $('div', `oa oa-${app}${extra}`);
    node.dataset.os = ctx.os;
    node.dataset.app = app;
    node.dataset.title = title;
    if (ctx.state.scene.replayMode === 'guided-safe') node.dataset.guided = '1';
    return node;
  };
  const navButtons = names => {
    const group = $('div', 'os-toolbar-group');
    group.setAttribute('aria-hidden', 'true');
    for (const name of names) {
      const node = $('button', 'os-nav-btn');
      node.type = 'button';
      node.tabIndex = -1;
      node.append(glyph(name));
      group.append(node);
    }
    return group;
  };
  const sidebar = (title, items, active) => {
    const nav = $('nav', 'os-sidebar');
    nav.setAttribute('aria-hidden', 'true');
    nav.append($('div', 'os-sidebar-title', title));
    for (const label of items) nav.append($('div', `os-sidebar-item${label === active ? ' is-active' : ''}`, label));
    return nav;
  };
  const FILLER_MAIL = [['Harbor Gym', 'Your Thursday class is booked'], ['Team Tides', 'Lunch on Friday?'], ['Kelp Press', 'Weekly reading digest']];

  // ---- mail ----
  function mailFrame(ctx, body) {
    const mac = ctx.os === 'mac';
    const wrap = root(ctx, 'mail', 'Mail');
    const split = $('div', 'os-split');
    split.style.setProperty('--os-sidebar-w', '140px');
    const content = $('div', 'os-content');
    content.append(body);
    split.append(sidebar('Mailboxes', ['Inbox', 'Sent', 'Drafts', 'Archive', mac ? 'Junk' : 'Junk Email'], 'Inbox'), content);
    wrap.append(split);
    return wrap;
  }
  const mailToolbar = ctx => {
    const toolbar = $('div', 'oa-actions');
    toolbar.append(button(ctx, ctx.os === 'mac' ? 'Move to Junk' : 'Delete', 'delete', { safe: true, icon: 'trash' }), button(ctx, 'Report phishing', 'report', { safe: true, icon: 'flag' }));
    return toolbar;
  };
  const FILLER_ROWS = FILLER_MAIL.map(([name, subject]) => [['b', name], ['span', subject]]);
  const mailList = (ctx, rows) => {
    const list = $('div', 'os-list oa-mail-list');
    list.setAttribute('aria-hidden', 'true');
    rows.forEach((row, index) => {
      const node = $('div', `os-row${index === 0 ? ' is-selected' : ''}`);
      if (index === 0) node.setAttribute('aria-selected', 'true');
      node.append(...row.map(([tag, text]) => $(tag, '', text)));
      list.append(node);
    });
    return list;
  };

  function mail(ctx) {
    const step = stepFor(ctx);
    if (step.mailbox) return mailbox(ctx, step.mailbox);
    if (step.redirect) return redirect(ctx, step.redirect);
    const m = step.mail;
    const body = $('div', 'oa-mailbody');
    const list = mailList(ctx, [[['b', m.from[0]], ['b', m.subject], ['span', m.body[0]]], ...FILLER_ROWS]);
    const read = $('article', 'oa-mail-read');
    const toolbar = mailToolbar(ctx);
    const head = $('div', 'oa-mail-head');
    const avatar = $('div', 'oa-avatar', m.from[0][0]);
    avatar.style.setProperty('--hue', hueColor(m.from[0]));
    const who = $('div');
    who.append($('b', '', m.from[0]), $('div', 'oa-muted', `<${m.from[1]}> · Today, 9:41 AM`));
    head.append(avatar, who);
    read.append(toolbar, head, $('h2', '', m.subject));
    for (const paragraph of m.body) read.append($('p', '', paragraph));
    if (m.link) {
      const link = button(ctx, m.link, 'follow-link', { primary: true });
      link.className = 'os-link';
      const para = $('p');
      para.append(link);
      read.append(para);
    }
    if (m.attachment) {
      const chip = $('div', 'oa-attach');
      const name = $('span');
      name.append($('b', '', m.attachment[0]), $('div', 'oa-muted', `${m.attachment[1]} · ${m.attachment[2]}`));
      chip.append(badge('files'), name, button(ctx, 'Download', 'download', { primary: true }));
      read.append(chip);
    }
    body.append(list, read);
    return mailFrame(ctx, body);
  }

  // Stage 3: the consented app silently works in the mailbox. The reveal is a pure CSS animation (skipped for reduced motion and while a click is pending).
  const revealAt = (node, seconds) => {
    node.classList.add('oa-reveal');
    node.style.setProperty('--d', `${seconds}s`);
    return node;
  };
  function mailbox(ctx, m) {
    const labels = { threads: 'Threads read', rules: 'Mail rules', read: 'Read by', added: 'Added by', ...m.labels };
    const body = $('div', 'oa-mailbody');
    body.dataset.still = ctx.reducedMotion || pendingId(ctx) !== null ? '1' : '0';
    const read = $('article', 'oa-mail-read');
    const actions = $('div', 'oa-actions');
    actions.append(button(ctx, m.button, 'continue', { primary: true }));
    const threads = $('ul', 'oa-reads');
    threads.setAttribute('aria-label', `${labels.threads} by ${m.app}`);
    m.threads.forEach(([who, subject], index) => {
      const item = revealAt($('li'), 0.4 + index * 0.6);
      item.append($('b', '', who), $('span', '', subject), $('em', '', `${labels.read} ${m.app}`));
      threads.append(item);
    });
    const rules = $('ul', 'oa-rules');
    rules.setAttribute('aria-label', labels.rules);
    for (const [name] of m.rules) rules.append($('li', '', name));
    const added = revealAt($('li', 'oa-rule-new'), 0.4 + m.threads.length * 0.6);
    added.append($('b', '', m.newRule[0]), $('span', '', m.newRule[1]), $('em', '', `${labels.added} ${m.app}`));
    rules.append(added);
    read.append(mailToolbar(ctx), $('h2', '', m.headline), $('p', 'oa-muted', m.status), $('h3', '', labels.threads), threads, $('h3', '', labels.rules), rules, actions);
    body.append(mailList(ctx, [[['b', m.threads[0][0]], ['b', m.threads[0][1]], ['span', m.headline]], ...FILLER_ROWS]), read);
    return mailFrame(ctx, body);
  }

  // Stage 4: a fake reply lands in a real invoice thread and carries new bank details.
  function redirect(ctx, m) {
    const body = $('div', 'oa-mailbody');
    body.dataset.still = ctx.reducedMotion || pendingId(ctx) !== null ? '1' : '0';
    const read = $('article', 'oa-mail-read');
    const message = (from, lines, className = '') => {
      const node = $('section', `oa-msg ${className}`.trim());
      node.append($('b', '', from[0]), $('div', 'oa-muted', `<${from[1]}>`), ...lines.map(line => $('p', '', line)));
      return node;
    };
    const reply = revealAt(message(m.reply.from, m.reply.lines, 'oa-msg-reply'), 0.3);
    const bank = $('dl', 'oa-bank');
    for (const [label, value] of m.reply.bank) bank.append($('dt', '', label), $('dd', '', value));
    reply.append(bank, $('p', 'oa-demo-note', m.reply.note));
    const actions = $('div', 'oa-actions');
    actions.append(button(ctx, m.button, 'open-ledger', { primary: true }));
    read.append(mailToolbar(ctx), $('h2', '', m.thread), message(m.original[0], [m.original[1]]), reply, actions);
    body.append(mailList(ctx, [[['b', m.original[0][0]], ['b', m.thread], ['span', m.reply.lines[0]]], ...FILLER_ROWS]), read);
    return mailFrame(ctx, body);
  }

  // ---- browser ----
  function browser(ctx) {
    const p = stepFor(ctx).page;
    const tabTitle = `${p.brand} · ${p.headline ?? p.app ?? ''}`;
    const wrap = root(ctx, 'browser', tabTitle);
    wrap.dataset.address = p.url;
    const tabs = $('div', 'os-tabstrip');
    const tab = $('div', 'os-tab is-active');
    const closeTab = $('button', 'os-nav-btn');
    closeTab.type = 'button';
    closeTab.setAttribute('aria-label', 'Close tab');
    closeTab.dataset.safe = '1';
    closeTab.style.pointerEvents = 'auto';
    closeTab.style.width = closeTab.style.height = '20px';
    closeTab.disabled = pendingId(ctx) !== null;
    closeTab.append(glyph('close'));
    closeTab.addEventListener('click', () => ctx.intent({ kind: 'choose', choiceId: 'close-tab' }));
    const tabLabel = $('span', '', tabTitle);
    tabLabel.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    tab.append(badge('browser'), tabLabel, closeTab);
    tabs.append(tab);
    const bar = $('div', 'os-toolbar');
    const addr = $('div', 'os-address os-address-url');
    addr.append(glyph('lock'), $('span', '', p.url));
    const tools = $('div', 'os-toolbar-group');
    tools.append(button(ctx, 'Report page', 'report', { safe: true, icon: 'flag', quiet: true }));
    bar.append(navButtons(['back', 'forward', 'reload']), addr, tools);
    const page = $('div', 'os-page oa-page');
    const card = $('div', `os-card${p.type === 'consent' || p.type === 'payment' ? ' wide' : ''}`);
    const mark = $('div', 'oa-mark', p.brand[0]);
    mark.style.setProperty('--hue', hueColor(p.brand));
    card.append(mark);
    const actions = $('div', 'oa-actions');
    const title = text => $('h1', 'os-card-title', text);
    if (p.type === 'download') {
      actions.append(button(ctx, p.button, 'download', { primary: true }));
      card.append(title(p.headline), $('p', '', p.text), actions, $('p', 'oa-demo-note', `Training page. File: ${p.file}`));
    } else if (p.type === 'signin') {
      actions.append(button(ctx, p.button, 'sign-in', { primary: true }), button(ctx, 'Not now', 'not-now', { safe: true }));
      card.append(title(p.headline), $('p', '', p.sub), staticField('Email', p.account), staticField('Password', '••••••••••', true),
        $('p', 'oa-demo-note', 'Demo values are pre-filled and fixed. Nothing you type is read or stored.'), actions);
    } else if (p.type === 'code') {
      const code = $('div', 'oa-code');
      code.setAttribute('role', 'img');
      code.setAttribute('aria-label', `Demo code ${p.code.split('').join(' ')}, pre-filled`);
      for (const digit of p.code) code.append($('span', '', digit));
      actions.append(button(ctx, p.button, 'verify', { primary: true }), button(ctx, 'Cancel', 'cancel', { safe: true }));
      card.append(title(p.headline), $('p', '', p.sub), code, $('p', 'oa-demo-note', 'Pre-filled demo code. Nothing you type is read or stored.'), actions);
    } else if (p.type === 'payment') {
      const ledger = $('dl', 'oa-ledger');
      for (const [label, value] of p.rows) ledger.append($('dt', '', label), $('dd', '', value));
      actions.append(button(ctx, p.release, 'release', { primary: true }), button(ctx, p.verify, 'call-known', { safe: true }),
        button(ctx, p.second, 'second-approver', { safe: true }), button(ctx, p.report, 'report', { safe: true }));
      card.append(title(p.headline), $('p', '', p.sub), ledger, $('p', 'oa-demo-note', 'Training ledger. All names and accounts are fictional.'), actions);
    } else {
      const perms = $('ul', 'oa-perms');
      for (const perm of p.perms) {
        const item = $('li');
        item.append(glyph('warn'), $('span', '', perm));
        perms.append(item);
      }
      actions.append(button(ctx, p.allow, 'allow', { primary: true }), button(ctx, 'Deny', 'deny', { safe: true }));
      card.append($('div', 'oa-account', `Signed in as ${p.account}`), title(p.headline), $('p', '', `${p.app} · published by ${p.publisher}`),
        $('b', '', 'This will let the app:'), perms, actions);
    }
    page.append(card);
    wrap.append(tabs, bar, page);
    return wrap;
  }

  // ---- push approval ----
  function mfa(ctx) {
    const m = stepFor(ctx).mfa;
    const wrap = root(ctx, 'mfa', m.brand);
    const body = $('div', 'oa-mfa');
    const number = $('div', 'oa-number', m.number);
    number.setAttribute('aria-label', `Number ${m.number.split('').join(' ')}`);
    const actions = $('div', 'oa-actions');
    actions.append(button(ctx, m.deny, 'deny', { safe: true }), button(ctx, m.approve, 'approve', { primary: true }));
    body.append(badge('mfa', 'lg'), $('h2', '', m.title), $('p', '', `${m.brand}. ${m.text}`), number, actions);
    wrap.append(body);
    return wrap;
  }

  // ---- files ----
  // Entry ids: 'target' for the scripted file, 'item-<index>' for the rest.
  function files(ctx) {
    const step = stepFor(ctx);
    const f = step.files;
    const mac = ctx.os === 'mac';
    const wrap = root(ctx, 'files', mac ? f.folder : `${f.folder} - File Explorer`);
    wrap.dataset.folder = f.folder;
    const selectedId = ctx.window.selectedEntryId;
    const rows = [...(f.target ? [{ id: 'target', cells: [f.target[0], 'Today, 9:42 AM', f.target[1], f.target[2]] }] : []),
      ...f.items.map((item, index) => ({ id: `item-${index}`, cells: [item[0], 'Yesterday', item[1], item[2]] }))];
    const launch = () => ctx.intent({ kind: 'choose', choiceId: 'run-file' });
    const select = id => { if (selectedId !== id) ctx.intent({ kind: 'select-entry', id: ctx.window.id, entryId: id }); };

    const bar = $('div', 'os-toolbar');
    const address = $('div', 'os-address', mac ? f.folder : `This PC › ${f.folder}`);
    const commands = $('div', 'os-toolbar-group');
    if (f.target) {
      const open = button(ctx, 'Open', 'run-file', { primary: true });
      open.disabled = open.disabled || selectedId !== 'target';
      commands.append(open, button(ctx, mac ? 'Move to Trash' : 'Delete', 'delete', { safe: true, icon: 'trash' }));
    }
    bar.append(navButtons(['back', 'forward', 'up']), address, commands);

    const list = $('div', 'os-list oa-files-list');
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', `${f.folder} contents`);
    const head = $('div', 'os-row os-row-head');
    head.setAttribute('aria-hidden', 'true');
    head.append($('span', '', 'Name'), $('span', '', mac ? 'Date Modified' : 'Date modified'), $('span', '', mac ? 'Kind' : 'Type'), $('span', '', 'Size'));
    list.append(head);
    for (const entry of rows) {
      const row = $('button', `os-row${selectedId === entry.id ? ' is-selected' : ''}`);
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(selectedId === entry.id));
      const label = $('span', 'nm');
      label.append(badge(entry.cells[2] === 'File folder' ? 'files' : 'doc'), $('span', '', entry.cells[0]));
      row.append(label, $('span', 'os-cell-muted', entry.cells[1]), $('span', 'os-cell-muted', entry.cells[2]), $('span', 'os-cell-muted', entry.cells[3]));
      row.addEventListener('click', event => {
        select(entry.id);
        if (event.detail >= 2 && entry.id === 'target') launch();
      });
      row.addEventListener('keydown', event => {
        if (event.key !== 'Enter' || entry.id !== 'target') return;
        event.preventDefault();
        select(entry.id);
        launch();
      });
      list.append(row);
    }
    if (pendingId(ctx) === 'run-file') list.append($('div', 'oa-busy', `Opening ${f.target[0]}…`));
    const content = $('div', 'os-content');
    // The unprompted event surfaces inside the window the benign task opened.
    if (!f.target && revealed(ctx)) {
      const patched = ctx.state.scene.replayMode === 'patched';
      const alert = $('div', `${patched ? 'os-success' : 'os-danger'} oa-alert`, patched ? ctx.scene.patched.note : step.alert);
      alert.setAttribute('role', 'alert');
      content.append(alert);
    }
    content.append(list);
    const split = $('div', 'os-split');
    split.append(sidebar(mac ? 'Favorites' : 'Quick access', mac ? ['AirDrop', 'Recents', 'Applications', 'Desktop', 'Documents', f.folder] : ['Home', 'Gallery', 'Desktop', f.folder, 'Documents', 'Pictures'], f.folder), content);
    wrap.append(bar, split, $('div', 'os-status', `${rows.length} items`));
    return wrap;
  }

  // ---- updates / services monitor ----
  // Progress is a pure visual animation. When the parent deadline looks like an epoch-millisecond clock it resumes mid-way after an OS switch.
  function progressStart(ctx, step) {
    const deadline = ctx.state.scene.deadlineMs;
    if (typeof deadline !== 'number' || !step.autoMs) return { from: 0, ms: step.autoMs ?? 0 };
    const remaining = deadline - Date.now();
    return remaining > 0 && remaining <= step.autoMs * 1.2 ? { from: Math.max(0, 1 - remaining / step.autoMs), ms: remaining } : { from: 0, ms: step.autoMs };
  }
  function updates(ctx) {
    const step = stepFor(ctx);
    const m = step.monitor;
    const wrap = root(ctx, 'updates', m.title);
    const body = $('div', 'oa-updates');
    const patched = ctx.state.scene.replayMode === 'patched';
    const eventShown = revealed(ctx);
    const progress = $('div', 'os-progress');
    const bar = $('i');
    progress.append(bar);
    body.append($('h2', '', m.title), $('p', 'os-muted', eventShown ? (patched ? 'Updates verified.' : 'Something unexpected happened.') : m.status), progress);
    if (eventShown) {
      bar.style.width = '100%';
      const alert = $('div', patched ? 'os-success' : 'os-danger', patched ? ctx.scene.patched.note : m.alert);
      alert.setAttribute('role', 'alert');
      alert.style.marginBottom = '12px';
      body.append(alert);
    } else {
      if (ctx.reducedMotion) {
        bar.style.width = '60%';
      } else {
        const { from, ms } = progressStart(ctx, step);
        bar.style.width = `${Math.round(from * 100)}%`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          bar.style.transition = `width ${ms}ms linear`;
          bar.style.width = '100%';
        }));
      }
      const check = button(ctx, 'Check for updates', 'check-updates', { primary: true });
      check.addEventListener('click', () => { check.disabled = true; check.textContent = 'Checking…'; });
      body.append(check);
    }
    m.rows.forEach(([name, state], index) => {
      const flipped = eventShown && Object.hasOwn(m.flip, index);
      const row = $('div', `oa-svc${flipped ? (patched ? ' good' : ' bad') : ''}`);
      row.append($('span', 'oa-dot'), $('b', '', name), $('span', 'oa-muted', flipped ? (patched ? 'Blocked by patch' : m.flip[index]) : state));
      body.append(row);
    });
    wrap.append(body);
    return wrap;
  }

  // ---- debrief ----
  // Multi-stage scenes list each stage with its outcome. The stage a safe exit happened at is read from the step the run stopped on.
  function journeyNodes(ctx, journey, safe) {
    const stopped = safe ? Math.max(0, journey.stages.findIndex(stage => stage.stepIds.includes(ctx.state.scene.stepId))) : -1;
    const containment = journey.stages.find(stage => stage.id === 'containment');
    const list = $('ol', 'oa-stages');
    list.setAttribute('aria-label', 'Stages of the attack');
    journey.stages.filter(stage => stage !== containment).forEach((stage, index) => {
      const outcome = safe ? (index < stopped ? 'passed' : index === stopped ? 'stopped' : 'skipped') : 'passed';
      const label = { passed: stage.id === 'attack' ? 'Ran' : 'Passed', stopped: 'You stopped it here', skipped: 'Not reached' }[outcome];
      const item = $('li', outcome);
      item.append($('b', '', `${index + 1}. ${stage.title}`), $('em', '', label), $('span', '', stage.detail));
      if (stage.safeStep && outcome !== 'skipped') item.append($('span', '', `Safe step: ${stage.safeStep}`));
      list.append(item);
    });
    const line = $('p', 'oa-containment');
    line.append($('b', '', 'Containment. '), containment.detail);
    return [$('h3', '', 'Stages'), list, $('p', 'oa-muted', `Attack modelled: ${journey.attack}.`), $('p', 'oa-anchor', journey.consentNote), line];
  }
  function debrief(ctx) {
    const { scene, profile, state } = ctx;
    const trench = !scene.safePath;
    const safe = state.scene.path === 'safe';
    const block = safe ? scene.debrief.safe : scene.debrief.fell;
    const wrap = root(ctx, 'debrief', 'Training debrief');
    const body = $('div', 'oa-debrief');
    const top = $('div', 'oa-debrief-top');
    if (ctx.creatureSrc) {
      const img = $('img');
      img.src = ctx.creatureSrc;
      img.alt = `${profile.creature} illustration`;
      top.append(img);
    }
    const heading = $('div');
    heading.append($('span', `oa-outcome ${safe ? 'safe' : 'fell'}`, safe ? (trench ? 'Patched' : 'Safe path') : (trench ? 'No action needed from you' : 'Attack path')), $('h2', '', block.headline));
    top.append(heading);
    const list = $('ul');
    for (const point of block.points) list.append($('li', '', point));
    body.append(top, list);
    if (scene.debrief.journey) body.append(...journeyNodes(ctx, scene.debrief.journey, safe));
    body.append($('p', 'oa-anchor', scene.debrief.anchorNote), $('p', 'oa-muted', `${profile.family} · ${profile.depth}: ${profile.action}.`));
    const actions = $('div', scene.debrief.journey ? 'oa-actions oa-sticky' : 'oa-actions');
    if (!safe) actions.append(action(ctx, trench ? scene.patched.label : 'Try the safe path', { kind: 'replay', path: 'safe' }, true));
    actions.append(action(ctx, 'Replay', { kind: 'replay', path: 'normal' }, safe), action(ctx, 'Pick another creature', { kind: 'pick-another' }));
    body.append(actions);
    if (safe && !trench) body.append($('p', 'oa-note', 'Replay and take the lure to see what the attack looks like on this desktop.'));
    if (profile.id === 'deception-abyss' && ctx.proofAvailable !== false) {
      body.append(action(ctx, 'Open the separate OAuth consent exercise', { kind: 'request-proof' }),
        $('p', 'oa-note', 'This opens a separate fixed OAuth training flow. Its historical SEV label is not the selected Abyss depth.'));
    }
    wrap.append(body);
    return wrap;
  }

  // ---- notification centre ----
  function centre(ctx) {
    const wrap = root(ctx, 'notification-centre', 'Notifications');
    const body = $('div', 'oa-centre');
    body.append($('h2', '', 'Notifications'));
    if (!ctx.state.notifications.length) body.append($('p', 'oa-muted', 'No new notifications'));
    for (const note of ctx.state.notifications) {
      const content = ctx.notification(note);
      if (!content) continue;
      const item = $('div', 'oa-note-item');
      const text = $('div');
      const buttons = $('div', 'oa-actions');
      buttons.append(button(ctx, 'Open', 'open', { primary: true }), action(ctx, 'Dismiss', { kind: 'dismiss-notification', id: note.id }));
      text.append($('b', '', `${content.app}: ${content.title}`), $('p', '', content.body), buttons);
      item.append(badge(content.icon, 'lg'), text);
      body.append(item);
    }
    wrap.append(body);
    return wrap;
  }

  const RENDERERS = { mail, browser, mfa, files, updates, debrief, 'notification-centre': centre };

  // Returns the window content node (data-title, data-app set) or null when the window cannot be drawn from the current scene.
  function render(ctx) {
    const renderer = RENDERERS[ctx.window.app];
    if (!renderer || !ctx.scene || !ctx.state) return null;
    injectCss();
    try { return renderer(ctx); } catch { return null; }
  }

  window.OceanApps = Object.freeze({ render });
})();
