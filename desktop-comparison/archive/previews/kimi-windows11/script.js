/* ==========================================================
   Windows 11 网页版 — 逻辑
   ========================================================== */
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------------- 应用注册表 ---------------- */
const APPS = {
  thispc:   { name: "此电脑",          icon: "🖥️", w: 920,  h: 580, pinned: false, build: (w) => buildExplorer(w, "此电脑") },
  recycle:  { name: "回收站",          icon: "🗑️", w: 760,  h: 500, pinned: false, build: buildRecycle },
  edge:     { name: "Microsoft Edge",  icon: "edge", w: 1040, h: 650, pinned: true,  build: buildEdge },
  explorer: { name: "文件资源管理器",  icon: "📁", w: 920,  h: 580, pinned: true,  build: (w) => buildExplorer(w, "快速访问") },
  notepad:  { name: "记事本",          icon: "📝", w: 680,  h: 480, pinned: true,  build: buildNotepad },
  calc:     { name: "计算器",          icon: "🧮", w: 348,  h: 540, pinned: true,  build: buildCalc },
  terminal: { name: "终端",            icon: "term", w: 720, h: 440, pinned: true,  build: buildTerminal },
  settings: { name: "设置",            icon: "⚙️", w: 980,  h: 620, pinned: true,  build: buildSettings },
};
const DESKTOP_ICONS = ["thispc", "recycle", "edge", "notepad", "calc", "terminal"];
const TASKBAR_PINNED = ["edge", "explorer", "notepad", "calc", "terminal", "settings"];

function iconHTML(app, sizeClass = "") {
  const meta = APPS[app];
  if (meta.icon === "edge") return `<span class="edge-orb ${sizeClass}"></span>`;
  if (meta.icon === "term") return `<span class="terminal-badge ${sizeClass}">&gt;_</span>`;
  return meta.icon;
}

/* ---------------- 全局状态 ---------------- */
const state = {
  z: 100,
  cascade: 0,
  windows: new Map(), // appId -> winObj
  theme: localStorage.getItem("w11_theme") || "light",
  wallpaper: localStorage.getItem("w11_wp") || "bloom",
  brightness: +(localStorage.getItem("w11_bright") || 100),
  night: localStorage.getItem("w11_night") === "1",
  notifCount: 1,
  settingsPage: "system",
  calYear: null, calMonth: null,
  desktopShown: false,
};

function applyPrefs() {
  document.body.classList.toggle("theme-light", state.theme === "light");
  document.body.classList.toggle("theme-dark", state.theme === "dark");
  ["bloom", "sunset", "forest", "mono", "dawn"].forEach(w => document.body.classList.remove("wp-" + w));
  document.body.classList.add("wp-" + state.wallpaper);
  $("#brightness-overlay").style.opacity = ((100 - state.brightness) / 100 * 0.55).toFixed(2);
  $("#night-overlay").style.opacity = state.night ? 1 : 0;
}

/* ---------------- 开机 ---------------- */
window.addEventListener("load", () => {
  applyPrefs();
  initClock(); initBattery();
  renderDesktopIcons(); renderTaskbar(); renderStartMenu(); renderWidgets(); renderCalendar(); renderNotifs();
  setTimeout(() => {
    $("#boot-screen").classList.add("fade");
    setTimeout(() => $("#boot-screen").remove(), 800);
  }, 1600);
});

/* ---------------- 时钟 ---------------- */
const WEEK = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
function initClock() {
  const tick = () => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    $("#clock-time").textContent = `${hh}:${mm}`;
    $("#clock-date").textContent = `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    $("#lock-time").textContent = `${hh}:${mm}`;
    $("#lock-date").textContent = `${d.getMonth() + 1}月${d.getDate()}日，${WEEK[d.getDay()]}`;
    const wg = $("#wg-time"); if (wg) wg.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${WEEK[d.getDay()]} ${hh}:${mm}`;
  };
  tick(); setInterval(tick, 1000);
}
function initBattery() {
  const set = (lv) => {
    const pct = Math.round(lv * 100);
    $("#battery-pct").textContent = pct + "%";
    $("#battery-fill").style.transform = `scaleX(${lv})`;
    $("#battery-btn").title = `电池电量 ${pct}%`;
  };
  if (navigator.getBattery) {
    navigator.getBattery().then(b => { set(b.level); b.addEventListener("levelchange", () => set(b.level)); }).catch(() => set(1));
  } else set(1);
}

/* ---------------- 桌面图标 ---------------- */
function renderDesktopIcons() {
  const wrap = $("#desktop-icons");
  wrap.innerHTML = "";
  DESKTOP_ICONS.forEach(app => {
    const d = document.createElement("div");
    d.className = "desktop-icon"; d.dataset.app = app;
    d.innerHTML = `<div class="di-icon">${iconHTML(app)}</div><span class="di-name">${APPS[app].name}</span>`;
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      $$(".desktop-icon").forEach(i => i.classList.remove("selected"));
      d.classList.add("selected");
    });
    d.addEventListener("dblclick", () => openApp(app));
    wrap.appendChild(d);
  });
}
$("#desktop").addEventListener("click", (e) => {
  if (e.target.id === "desktop" || e.target.id === "windows-layer" || e.target.id === "desktop-icons")
    $$(".desktop-icon").forEach(i => i.classList.remove("selected"));
});

/* ---------------- 面板管理 ---------------- */
const PANELS = ["#start-menu", "#widgets-panel", "#calendar-panel", "#power-menu", "#context-menu", "#taskview"];
function closePanels(except = null) {
  PANELS.forEach(p => { if (p !== except) $(p).classList.remove("open"); });
}
function togglePanel(sel) {
  const p = $(sel);
  const willOpen = !p.classList.contains("open");
  closePanels(willOpen ? sel : null);
  p.classList.toggle("open", willOpen);
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".panel") && !e.target.closest(".keep-open")) closePanels();
});

/* ---------------- 任务栏 ---------------- */
function renderTaskbar() {
  const wrap = $("#tb-pinned");
  wrap.innerHTML = "";
  TASKBAR_PINNED.forEach(app => {
    const b = document.createElement("button");
    b.className = "tb-app"; b.dataset.app = app; b.title = APPS[app].name;
    b.innerHTML = `<span class="mini-icon">${iconHTML(app)}</span>`;
    b.addEventListener("click", () => {
      const w = state.windows.get(app);
      if (!w) openApp(app);
      else if (w.minimized) restoreWindow(app);
      else if (w.el.classList.contains("focused")) minimizeWindow(app);
      else focusWindow(w.el);
    });
    wrap.appendChild(b);
  });
}
function updateTaskbar() {
  $$(".tb-app").forEach(b => {
    const w = state.windows.get(b.dataset.app);
    b.classList.toggle("running", !!w);
    b.classList.toggle("focused", !!w && !w.minimized && w.el.classList.contains("focused"));
    b.classList.toggle("minimized", !!w && w.minimized);
  });
}
$("#show-desktop").addEventListener("click", () => {
  const wins = [...state.windows.values()];
  if (!state.desktopShown) { wins.forEach(w => { if (!w.minimized) minimizeWindow(w.app, true); }); state.desktopShown = true; }
  else { wins.forEach(w => { if (w.minimized) restoreWindow(w.app, true); }); state.desktopShown = false; }
});
$("#taskview-btn").addEventListener("click", () => { renderTaskview(); togglePanel("#taskview"); });
function renderTaskview() {
  const list = $("#tv-list"); list.innerHTML = "";
  if (!state.windows.size) { list.innerHTML = `<div class="tv-empty">当前没有打开的窗口</div>`; return; }
  state.windows.forEach(w => {
    const it = document.createElement("button");
    it.className = "tv-item";
    it.innerHTML = `<span class="tvi-icon">${iconHTML(w.app)}</span><span>${APPS[w.app].name}</span><span class="tvi-state">${w.minimized ? "已最小化" : "正在运行"}</span>`;
    it.addEventListener("click", () => { closePanels(); if (w.minimized) restoreWindow(w.app); else focusWindow(w.el); });
    list.appendChild(it);
  });
}

/* ---------------- 开始菜单 ---------------- */
function renderStartMenu() {
  const grid = $("#start-grid"); grid.innerHTML = "";
  Object.keys(APPS).forEach(app => {
    const d = document.createElement("div");
    d.className = "start-app"; d.dataset.app = app; d.dataset.name = APPS[app].name;
    d.innerHTML = `<div class="sa-icon">${iconHTML(app)}</div><span>${APPS[app].name}</span>`;
    d.addEventListener("click", () => { closePanels(); openApp(app); });
    grid.appendChild(d);
  });
  const recs = [
    { icon: "📄", name: "项目计划.docx", sub: "5 分钟前" },
    { icon: "📝", name: "会议记录.txt", sub: "1 小时前" },
    { icon: "🖼️", name: "旅行照片", sub: "昨天" },
    { icon: "📊", name: "2026 预算表.xlsx", sub: "星期二" },
    { icon: "🎵", name: "收藏的歌单", sub: "上周" },
    { icon: "📁", name: "学习资料", sub: "上周" },
  ];
  const rw = $("#start-recommended"); rw.innerHTML = "";
  recs.forEach(r => {
    const it = document.createElement("div");
    it.className = "rec-item";
    it.innerHTML = `<span class="ri-icon">${r.icon}</span><div><div class="ri-name">${r.name}</div><div class="ri-sub">${r.sub}</div></div>`;
    it.addEventListener("click", () => showToast(`「${r.name}」在演示环境中无法打开`));
    rw.appendChild(it);
  });
}
$("#start-btn").addEventListener("click", (e) => { e.stopPropagation(); togglePanel("#start-menu"); if ($("#start-menu").classList.contains("open")) { $("#start-search-input").value = ""; filterStart(""); $("#start-search-input").focus(); } });
$("#search-btn").addEventListener("click", () => { closePanels(); $("#start-menu").classList.add("open"); $("#start-search-input").focus(); });
$("#start-search-input").addEventListener("input", (e) => filterStart(e.target.value.trim()));
$("#start-search-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const first = $$(".start-app:not(.hidden)")[0];
    if (first) { closePanels(); openApp(first.dataset.app); }
  }
});
function filterStart(q) {
  $$(".start-app").forEach(a => a.classList.toggle("hidden", q && !a.dataset.name.toLowerCase().includes(q.toLowerCase())));
}

/* ---------------- 电源 ---------------- */
$("#power-btn").addEventListener("click", (e) => { e.stopPropagation(); togglePanel("#power-menu"); });
$$("#power-menu button").forEach(b => b.addEventListener("click", () => {
  closePanels();
  const act = b.dataset.power;
  if (act === "lock") lockScreen();
  if (act === "restart") powerAction("正在重启…", () => location.reload(), 1800);
  if (act === "shutdown") powerAction("正在关机…", () => $("#shutdown-overlay").classList.add("done"), 2200);
}));
function powerAction(text, after, delay) {
  $("#sd-text").textContent = text;
  $("#shutdown-overlay").classList.remove("done");
  $("#shutdown-overlay").classList.add("show");
  setTimeout(after, delay);
}
$("#boot-again").addEventListener("click", () => location.reload());
function lockScreen() {
  const ls = $("#lock-screen");
  ls.classList.remove("hidden", "unlock");
  requestAnimationFrame(() => {});
}
$("#lock-screen").addEventListener("click", () => {
  const ls = $("#lock-screen");
  ls.classList.add("unlock");
  setTimeout(() => ls.classList.add("hidden"), 600);
});
$("#lock-screen").classList.add("hidden");

/* ---------------- 小组件 ---------------- */
function renderWidgets() {
  const days = [["今天", "🌤️", "26°/18°"], ["周六", "☀️", "28°/19°"], ["周日", "⛅", "27°/20°"], ["周一", "🌧️", "23°/17°"], ["周二", "☀️", "25°/16°"]];
  $("#wg-grid").innerHTML = `
    <div class="wg-card">
      <h4>🌤️ 天气</h4>
      <div class="wg-weather-main"><span style="font-size:46px">🌤️</span>
        <div><div class="big">26°</div><div class="cond">晴转多云</div><div class="loc">北京市 · 更新于刚刚</div></div>
      </div>
      <div class="wg-days">${days.map(d => `<div class="wg-day"><b>${d[0]}</b><span class="e">${d[1]}</span><span>${d[2]}</span></div>`).join("")}</div>
    </div>
    <div class="wg-card">
      <h4>✅ 待办事项</h4>
      <ul class="wg-todo">
        <li class="done"><span class="cb"></span>体验 Windows 11 网页版</li>
        <li><span class="cb"></span>试试拖动窗口、最小化和最大化</li>
        <li><span class="cb"></span>在终端里输入 help 查看命令</li>
        <li><span class="cb"></span>到「设置 → 个性化」换一张壁纸</li>
      </ul>
    </div>
    <div class="wg-card wide">
      <h4>📰 热门资讯</h4>
      ${[
        ["人工智能技术持续突破，智能助手走进千家万户", "科技 · 12 分钟前", "linear-gradient(135deg,#1aa3f0,#7a5cff)"],
        ["国产操作系统生态日益完善，开发者数量创新高", "数码 · 46 分钟前", "linear-gradient(135deg,#0fd08a,#1a9ad9)"],
        ["全球可再生能源发电量首次超过化石燃料", "财经 · 2 小时前", "linear-gradient(135deg,#ff7a3d,#ff4682)"],
        ["新一代折叠屏笔记本发布，重量不足 1 千克", "科技 · 4 小时前", "linear-gradient(135deg,#ffd166,#ff7a3d)"],
      ].map(n => `<div class="wg-news-item"><div class="wg-news-thumb" style="background:${n[2]}"></div><div><div class="t">${n[0]}</div><div class="s">${n[1]}</div></div></div>`).join("")}
    </div>
    <div class="wg-card">
      <h4>📈 市场行情</h4>
      <div class="wg-stock-row"><span>上证指数</span><b>3,247.85</b><span class="up">+0.82%</span></div>
      <div class="wg-stock-row"><span>深证成指</span><b>10,562.31</b><span class="up">+1.15%</span></div>
      <div class="wg-stock-row"><span>纳斯达克</span><b>18,972.44</b><span class="down">-0.36%</span></div>
      <div class="wg-stock-row"><span>恒生指数</span><b>19,845.20</b><span class="up">+0.54%</span></div>
    </div>
    <div class="wg-card">
      <h4>💡 小提示</h4>
      <p style="font-size:12.5px;line-height:1.8;color:var(--subtle-text)">
        双击桌面图标打开应用；右键桌面可以刷新或进入「个性化」；点击任务栏右侧的时间可以打开日历；把窗口拖到屏幕顶部可以快速最大化。
      </p>
    </div>`;
}
$("#widgets-btn").addEventListener("click", () => togglePanel("#widgets-panel"));

/* ---------------- 日历与通知 ---------------- */
function renderCalendar() {
  const now = new Date();
  if (state.calYear === null) { state.calYear = now.getFullYear(); state.calMonth = now.getMonth(); }
  const y = state.calYear, m = state.calMonth;
  $("#cal-title").textContent = `${y}年${m + 1}月`;
  const first = new Date(y, m, 1);
  let startDay = (first.getDay() + 6) % 7; // 周一开头
  const daysIn = new Date(y, m + 1, 0).getDate();
  const prevDays = new Date(y, m, 0).getDate();
  let html = "";
  for (let i = startDay - 1; i >= 0; i--) html += `<span class="dim">${prevDays - i}</span>`;
  for (let d = 1; d <= daysIn; d++) {
    const isToday = y === now.getFullYear() && m === now.getMonth() && d === now.getDate();
    html += `<span class="day${isToday ? " today" : ""}">${d}</span>`;
  }
  const tail = (7 - (startDay + daysIn) % 7) % 7;
  for (let d = 1; d <= tail; d++) html += `<span class="dim">${d}</span>`;
  $("#cal-grid").innerHTML = html;
}
$("#cal-prev").addEventListener("click", () => { state.calMonth--; if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; } renderCalendar(); });
$("#cal-next").addEventListener("click", () => { state.calMonth++; if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; } renderCalendar(); });
$("#cal-today").addEventListener("click", () => { state.calYear = null; renderCalendar(); });
$("#clock-btn").addEventListener("click", () => { togglePanel("#calendar-panel"); });
$("#notif-btn").addEventListener("click", () => { togglePanel("#calendar-panel"); });

function renderNotifs() {
  const list = $("#notif-list");
  if (state.notifCount === 0) { list.innerHTML = `<div class="notif-empty">没有新通知</div>`; }
  else {
    list.innerHTML = `<div class="notif-item"><span class="ni-icon">🎉</span>
      <div><div class="ni-title">欢迎使用 Windows 11 网页版</div>
      <div class="ni-body">双击桌面图标开始体验，试试开始菜单、小组件和终端吧！</div></div>
      <span class="ni-time">刚刚</span></div>`;
  }
  $("#notif-badge").textContent = state.notifCount;
  $("#notif-badge").classList.toggle("zero", state.notifCount === 0);
}
$("#notif-clear").addEventListener("click", () => { state.notifCount = 0; renderNotifs(); });

/* ---------------- 桌面右键菜单 ---------------- */
$("#desktop").addEventListener("contextmenu", (e) => {
  if (e.target.closest(".window")) return;
  e.preventDefault();
  const menu = $("#context-menu");
  menu.innerHTML = `
    <button class="ctx-item" data-act="refresh"><span class="ci">🔄</span>刷新</button>
    <div class="ctx-sep"></div>
    <button class="ctx-item disabled"><span class="ci">📋</span>粘贴</button>
    <button class="ctx-item disabled"><span class="ci">🔗</span>粘贴快捷方式</button>
    <div class="ctx-sep"></div>
    <button class="ctx-item" data-act="personal"><span class="ci">🎨</span>个性化</button>
    <button class="ctx-item" data-act="display"><span class="ci">🖥️</span>显示设置</button>
    <div class="ctx-sep"></div>
    <button class="ctx-item" data-act="about"><span class="ci">ℹ️</span>关于此电脑</button>`;
  const mw = 250, mh = menu.offsetHeight || 240;
  let x = Math.min(e.clientX, innerWidth - mw - 8);
  let y = Math.min(e.clientY, innerHeight - 260);
  menu.style.left = x + "px"; menu.style.top = y + "px";
  closePanels("#context-menu");
  menu.classList.add("open");
  $$(".ctx-item", menu).forEach(it => it.addEventListener("click", () => {
    closePanels();
    const act = it.dataset.act;
    if (act === "refresh") { renderDesktopIcons(); showToast("桌面已刷新"); }
    if (act === "personal") openApp("settings", { page: "personal" });
    if (act === "display") openApp("settings", { page: "system" });
    if (act === "about") openApp("settings", { page: "about" });
  }));
});

/* ---------------- Toast ---------------- */
function showToast(msg, ms = 2600) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg;
  $("#toast-layer").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 320); }, ms);
}

/* ==========================================================
   窗口管理器
   ========================================================== */
function openApp(app, opts = {}) {
  const existing = state.windows.get(app);
  if (existing) {
    if (opts.page && app === "settings") existing.setPage?.(opts.page);
    if (existing.minimized) restoreWindow(app); else focusWindow(existing.el);
    return;
  }
  const meta = APPS[app];
  const el = document.createElement("div");
  el.className = "window opening";
  el.dataset.app = app;
  const vw = innerWidth, vh = innerHeight - 48;
  const w = Math.min(meta.w, vw - 30), h = Math.min(meta.h, vh - 20);
  const off = (state.cascade % 6) * 34;
  state.cascade++;
  el.style.width = w + "px"; el.style.height = h + "px";
  el.style.left = Math.max(8, (vw - w) / 2 + off - 60) + "px";
  el.style.top = Math.max(6, (vh - h) / 2 + off - 40) + "px";
  el.innerHTML = `
    <div class="win-titlebar">
      <div class="win-title"><span class="wt-icon">${iconHTML(app)}</span><span class="wt-name">${meta.name}</span></div>
      <div class="win-controls">
        <button class="wc-min" title="最小化"><svg viewBox="0 0 12 12"><path d="M1 6h10" stroke="currentColor" stroke-width="1.2"/></svg></button>
        <button class="wc-max" title="最大化"><svg viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></button>
        <button class="wc-close" title="关闭"><svg viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.2"/></svg></button>
      </div>
    </div>
    <div class="win-body"></div>`;
  $("#windows-layer").appendChild(el);

  const winObj = { app, el, minimized: false, maximized: false, prevRect: null, setPage: null };
  state.windows.set(app, winObj);

  meta.build(winObj);
  if (opts.page && app === "settings") winObj.setPage?.(opts.page);

  el.querySelector(".wc-min").addEventListener("click", (e) => { e.stopPropagation(); minimizeWindow(app); });
  el.querySelector(".wc-max").addEventListener("click", (e) => { e.stopPropagation(); toggleMaximize(app); });
  el.querySelector(".wc-close").addEventListener("click", (e) => { e.stopPropagation(); closeWindow(app); });
  el.addEventListener("pointerdown", () => focusWindow(el), true);
  makeDraggable(winObj);

  focusWindow(el);
  updateTaskbar();
  setTimeout(() => el.classList.remove("opening"), 260);
}

function focusWindow(el) {
  $$(".window").forEach(w => w.classList.remove("focused"));
  el.classList.add("focused");
  el.style.zIndex = ++state.z;
  const w = state.windows.get(el.dataset.app);
  if (w && w.minimized) { w.minimized = false; }
  updateTaskbar();
}

function minimizeWindow(app, silent = false) {
  const w = state.windows.get(app); if (!w || w.minimized) return;
  w.minimized = true;
  w.el.classList.remove("focused");
  w.el.classList.add("minimizing");
  setTimeout(() => { w.el.style.display = "none"; w.el.classList.remove("minimizing"); }, silent ? 0 : 180);
  const rest = [...state.windows.values()].filter(x => !x.minimized);
  if (rest.length) focusWindow(rest[rest.length - 1].el);
  updateTaskbar();
}
function restoreWindow(app, silent = false) {
  const w = state.windows.get(app); if (!w) return;
  w.minimized = false;
  w.el.style.display = "flex";
  if (!silent) { w.el.classList.add("restoring"); setTimeout(() => w.el.classList.remove("restoring"), 220); }
  focusWindow(w.el);
  updateTaskbar();
}
function closeWindow(app) {
  const w = state.windows.get(app); if (!w) return;
  w.el.classList.add("closing");
  setTimeout(() => { w.el.remove(); }, 140);
  state.windows.delete(app);
  updateTaskbar();
}
function toggleMaximize(app) {
  const w = state.windows.get(app); if (!w) return;
  const el = w.el;
  if (!w.maximized) {
    w.prevRect = { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height };
    el.style.left = "0px"; el.style.top = "0px";
    el.style.width = "100%"; el.style.height = "calc(100% - 0px)";
    el.classList.add("maximized");
    w.maximized = true;
  } else {
    Object.assign(el.style, w.prevRect);
    el.classList.remove("maximized");
    w.maximized = false;
  }
  focusWindow(el);
}

function makeDraggable(w) {
  const bar = w.el.querySelector(".win-titlebar");
  let sx, sy, ox, oy, dragging = false;
  bar.addEventListener("dblclick", (e) => { if (!e.target.closest(".win-controls")) toggleMaximize(w.app); });
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".win-controls") || e.button !== 0) return;
    if (w.maximized) {
      const ratio = e.clientX / innerWidth;
      toggleMaximize(w.app);
      const nw = w.el.offsetWidth;
      w.el.style.left = Math.max(0, Math.min(innerWidth - nw, e.clientX - nw * ratio)) + "px";
      w.el.style.top = "0px";
    }
    dragging = true;
    sx = e.clientX; sy = e.clientY;
    ox = w.el.offsetLeft; oy = w.el.offsetTop;
    document.body.classList.add("dragging");
    w.el.classList.add("drag-current");
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const nx = ox + e.clientX - sx;
    const ny = Math.max(0, Math.min(innerHeight - 60, oy + e.clientY - sy));
    w.el.style.left = nx + "px"; w.el.style.top = ny + "px";
  });
  bar.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove("dragging");
    w.el.classList.remove("drag-current");
    if (e.clientY <= 4 && !w.maximized) toggleMaximize(w.app);
  });
}

/* ==========================================================
   应用：文件资源管理器
   ========================================================== */
const FS = {
  "快速访问": [
    { name: "桌面", icon: "🖥️", type: "folder" },
    { name: "下载", icon: "📥", type: "folder" },
    { name: "文档", icon: "📄", type: "folder" },
    { name: "图片", icon: "🖼️", type: "folder" },
    { name: "音乐", icon: "🎵", type: "folder" },
  ],
  "桌面": [
    { name: "此电脑", icon: "🖥️", type: "app", app: "thispc" },
    { name: "回收站", icon: "🗑️", type: "app", app: "recycle" },
    { name: "Microsoft Edge", icon: "edge", type: "app", app: "edge" },
    { name: "记事本", icon: "📝", type: "app", app: "notepad" },
    { name: "新建文件夹", icon: "📁", type: "folder" },
    { name: "欢迎使用.txt", icon: "📄", type: "file" },
  ],
  "下载": [
    { name: "Windows11_壁纸.png", icon: "🖼️", type: "file" },
    { name: "项目报告_最终版.docx", icon: "📘", type: "file" },
    { name: "setup.exe", icon: "⚙️", type: "file" },
    { name: "数据备份.zip", icon: "🗜️", type: "file" },
    { name: "产品原型图.fig", icon: "🎨", type: "file" },
  ],
  "文档": [
    { name: "工作", icon: "📁", type: "folder" },
    { name: "学习笔记", icon: "📁", type: "folder" },
    { name: "个人简历.pdf", icon: "📕", type: "file" },
    { name: "读书笔记.md", icon: "📄", type: "file" },
  ],
  "图片": [
    { name: "旅行照片", icon: "📁", type: "folder" },
    { name: "截图", icon: "📁", type: "folder" },
    { name: "壁纸收藏", icon: "📁", type: "folder" },
    { name: "全家福.jpg", icon: "🖼️", type: "file" },
  ],
  "音乐": [
    { name: "收藏的歌单", icon: "📁", type: "folder" },
    { name: "晴天.mp3", icon: "🎵", type: "file" },
    { name: "夜曲.flac", icon: "🎵", type: "file" },
  ],
  "此电脑": [
    { name: "本地磁盘 (C:)", icon: "💽", type: "drive", used: 0.62, total: "476 GB" },
    { name: "数据盘 (D:)", icon: "💽", type: "drive", used: 0.28, total: "512 GB" },
  ],
  "本地磁盘 (C:)": [
    { name: "Program Files", icon: "📁", type: "folder" },
    { name: "Users", icon: "📁", type: "folder" },
    { name: "Windows", icon: "📁", type: "folder" },
  ],
  "Users": [{ name: "Kimi", icon: "📁", type: "folder" }],
  "Kimi": [
    { name: "桌面", icon: "🖥️", type: "folder" },
    { name: "下载", icon: "📥", type: "folder" },
    { name: "文档", icon: "📄", type: "folder" },
    { name: "图片", icon: "🖼️", type: "folder" },
  ],
  "新建文件夹": [], "工作": [], "学习笔记": [], "旅行照片": [], "截图": [], "壁纸收藏": [], "收藏的歌单": [],
  "Program Files": [], "Windows": [],
};
const EX_SIDE = [["快速访问", "⭐"], ["桌面", "🖥️"], ["下载", "📥"], ["文档", "📄"], ["图片", "🖼️"], ["音乐", "🎵"], ["此电脑", "💻"]];

function buildExplorer(w, startLoc) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="explorer">
      <div class="ex-toolbar">
        <button class="ex-nav-btn ex-back" title="后退">←</button>
        <button class="ex-nav-btn ex-fwd" title="前进">→</button>
        <button class="ex-nav-btn ex-up" title="向上">↑</button>
        <div class="ex-path"></div>
        <div class="ex-search">🔍<input placeholder="搜索当前文件夹" /></div>
      </div>
      <div class="ex-main">
        <div class="ex-sidebar">${EX_SIDE.map(s => `<button class="ex-side-item" data-loc="${s[0]}"><span>${s[1]}</span>${s[0]}</button>`).join("")}</div>
        <div class="ex-content"><div class="ex-grid"></div></div>
      </div>
      <div class="ex-status"><span class="ex-count"></span><span class="ex-loc"></span></div>
    </div>`;
  const ex = { hist: [startLoc], hi: 0, filter: "" };
  const grid = body.querySelector(".ex-grid");

  function render() {
    const loc = ex.hist[ex.hi];
    body.querySelector(".ex-back").disabled = ex.hi === 0;
    body.querySelector(".ex-fwd").disabled = ex.hi === ex.hist.length - 1;
    body.querySelector(".ex-up").disabled = loc === "此电脑";
    // 面包屑
    const path = body.querySelector(".ex-path");
    path.innerHTML = "";
    ex.hist.slice(0, ex.hi + 1).forEach((p, i, arr) => {
      if (i > 0) path.insertAdjacentHTML("beforeend", `<span class="crumb-sep">›</span>`);
      const c = document.createElement("span");
      c.className = "crumb"; c.textContent = (i === 0 ? "📁 " : "") + p;
      c.addEventListener("click", () => { ex.hist = ex.hist.slice(0, i + 1); ex.hi = i; render(); });
      path.appendChild(c);
    });
    // 侧栏高亮
    $$(".ex-side-item", body).forEach(b => b.classList.toggle("active", b.dataset.loc === loc));
    // 内容
    let items = FS[loc] || [];
    if (ex.filter) items = items.filter(i => i.name.toLowerCase().includes(ex.filter.toLowerCase()));
    grid.innerHTML = "";
    if (!items.length) {
      grid.innerHTML = `<div class="ex-empty" style="grid-column:1/-1"><span class="big">${loc === "回收站" ? "🗑️" : "📂"}</span>此文件夹为空</div>`;
    }
    items.forEach(item => {
      const d = document.createElement("div");
      d.className = "ex-item";
      const icon = item.icon === "edge" ? `<span class="edge-orb" style="width:38px;height:38px"></span>` : item.icon;
      d.innerHTML = `<div class="ei-icon">${icon}</div><div class="ei-name">${item.name}</div>` +
        (item.type === "drive" ? `<div class="ei-bar"><i style="width:${item.used * 100}%"></i></div><div class="ei-cap">${Math.round(item.used * 100)}% 已用 / ${item.total}</div>` : "");
      d.addEventListener("click", () => { $$(".ex-item", grid).forEach(x => x.classList.remove("selected")); d.classList.add("selected"); });
      d.addEventListener("dblclick", () => {
        if (item.type === "app") openApp(item.app);
        else if (item.type === "folder" || item.type === "drive") navigate(item.name);
        else showToast(`无法打开「${item.name}」（演示环境）`);
      });
      grid.appendChild(d);
    });
    body.querySelector(".ex-count").textContent = `${items.length} 个项目`;
    body.querySelector(".ex-loc").textContent = loc;
  }
  function navigate(loc) {
    ex.hist = ex.hist.slice(0, ex.hi + 1);
    ex.hist.push(loc); ex.hi++;
    ex.filter = ""; body.querySelector(".ex-search input").value = "";
    render();
  }
  body.querySelector(".ex-back").addEventListener("click", () => { if (ex.hi > 0) { ex.hi--; render(); } });
  body.querySelector(".ex-fwd").addEventListener("click", () => { if (ex.hi < ex.hist.length - 1) { ex.hi++; render(); } });
  body.querySelector(".ex-up").addEventListener("click", () => { if (ex.hist[ex.hi] !== "此电脑") navigate("此电脑"); });
  $$(".ex-side-item", body).forEach(b => b.addEventListener("click", () => navigate(b.dataset.loc)));
  body.querySelector(".ex-search input").addEventListener("input", (e) => { ex.filter = e.target.value; render(); });
  render();
}

function buildRecycle(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="explorer">
      <div class="ex-toolbar"><span style="padding:0 8px;font-size:13px">🗑️ 回收站</span>
        <button class="ex-nav-btn" id="rb-clear" style="width:auto;padding:0 12px;font-size:12.5px">清空回收站</button>
      </div>
      <div class="ex-main"><div class="ex-content" style="flex:1">
        <div class="ex-empty"><span class="big">🗑️</span>回收站为空</div>
      </div></div>
      <div class="ex-status"><span>0 个项目</span></div>
    </div>`;
  body.querySelector("#rb-clear").addEventListener("click", () => showToast("回收站已经是空的了"));
}

/* ==========================================================
   应用：Edge 浏览器
   ========================================================== */
function buildEdge(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="edge">
      <div class="edge-tabs">
        <div class="edge-tab">🏠<span class="et-title">新建标签页</span></div>
        <button class="edge-newtab" title="新建标签页">＋</button>
      </div>
      <div class="edge-navbar">
        <button class="eb-home" title="主页">🏠</button>
        <button class="eb-reload" title="刷新">⟳</button>
        <div class="edge-addr">🔒<input class="eb-input" placeholder="搜索或输入网址" autocomplete="off" /></div>
        <button title="收藏">⭐</button>
      </div>
      <div class="edge-home">
        <div class="eh-logo">WebEdge</div>
        <div class="edge-home-search">🔍<input class="eh-input" placeholder="搜索 Web" /></div>
        <div class="edge-tiles">
          <div class="edge-tile" data-url="https://example.com"><span class="et-icon">🌐</span><span>Example</span></div>
          <div class="edge-tile" data-url="https://www.bing.com"><span class="et-icon">🅱️</span><span>必应</span></div>
          <div class="edge-tile" data-url="https://baike.baidu.com"><span class="et-icon">📖</span><span>百度百科</span></div>
          <div class="edge-tile" data-url="https://www.bilibili.com"><span class="et-icon">📺</span><span>哔哩哔哩</span></div>
        </div>
      </div>
      <div class="edge-frame-wrap" hidden>
        <iframe class="eb-frame" referrerpolicy="no-referrer"></iframe>
        <div class="edge-note">提示：部分网站不允许在嵌入页面中显示（会出现空白或拒绝连接），这是浏览器的安全策略，属正常现象。</div>
      </div>
    </div>`;
  const home = body.querySelector(".edge-home");
  const wrap = body.querySelector(".edge-frame-wrap");
  const frame = body.querySelector(".eb-frame");
  const addr = body.querySelector(".eb-input");
  const tabTitle = body.querySelector(".et-title");
  function go(q) {
    q = q.trim(); if (!q) return;
    let url, label;
    if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(q)) { url = /^https?:\/\//i.test(q) ? q : "https://" + q; label = q; }
    else { url = "https://www.bing.com/search?q=" + encodeURIComponent(q); label = q + " - 搜索"; }
    addr.value = url;
    tabTitle.textContent = label;
    frame.src = url;
    home.hidden = true; wrap.hidden = false;
  }
  function goHome() { home.hidden = false; wrap.hidden = true; addr.value = ""; tabTitle.textContent = "新建标签页"; frame.src = "about:blank"; }
  addr.addEventListener("keydown", e => { if (e.key === "Enter") go(addr.value); });
  body.querySelector(".eh-input").addEventListener("keydown", e => { if (e.key === "Enter") go(e.target.value); });
  body.querySelector(".eb-home").addEventListener("click", goHome);
  body.querySelector(".eb-reload").addEventListener("click", () => { if (!wrap.hidden) frame.src = frame.src; });
  body.querySelector(".edge-newtab").addEventListener("click", goHome);
  $$(".edge-tile", body).forEach(t => t.addEventListener("click", () => go(t.dataset.url)));
}

/* ==========================================================
   应用：记事本
   ========================================================== */
function buildNotepad(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="notepad">
      <div class="np-menu">
        <button data-cmd="new">新建</button>
        <button data-cmd="save">保存</button>
        <button data-cmd="sample">示例文本</button>
        <span class="np-saved">✓ 已保存到本地</span>
      </div>
      <textarea class="np-text" spellcheck="false" placeholder="在此输入…"></textarea>
      <div class="np-status"><span class="np-pos">行 1，列 1</span><span class="np-count">0 个字符</span><span>UTF-8</span></div>
    </div>`;
  const ta = body.querySelector(".np-text");
  ta.value = localStorage.getItem("w11_notepad") || "";
  function updateStatus() {
    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos);
    const line = before.split("\n").length;
    const col = pos - before.lastIndexOf("\n");
    body.querySelector(".np-pos").textContent = `行 ${line}，列 ${col}`;
    body.querySelector(".np-count").textContent = `${ta.value.length} 个字符`;
  }
  ta.addEventListener("input", updateStatus);
  ta.addEventListener("click", updateStatus);
  ta.addEventListener("keyup", updateStatus);
  updateStatus();
  $$(".np-menu button", body).forEach(b => b.addEventListener("click", () => {
    const cmd = b.dataset.cmd;
    if (cmd === "new") { ta.value = ""; updateStatus(); ta.focus(); }
    if (cmd === "sample") { ta.value = "欢迎使用 Windows 11 网页版！\n\n这是一个用原生 HTML + CSS + JavaScript 制作的演示项目：\n  · 可拖动的窗口\n  · 开始菜单与搜索\n  · 文件资源管理器\n  · 终端、计算器、记事本\n  · 个性化主题与壁纸\n\n祝使用愉快！🎉"; updateStatus(); }
    if (cmd === "save") {
      localStorage.setItem("w11_notepad", ta.value);
      const s = body.querySelector(".np-saved");
      s.classList.add("show"); setTimeout(() => s.classList.remove("show"), 1500);
    }
  }));
}

/* ==========================================================
   应用：计算器
   ========================================================== */
function buildCalc(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="calc">
      <div class="calc-display"><div class="calc-history"></div><div class="calc-result">0</div></div>
      <div class="calc-keys">
        <button class="fn" data-k="C">C</button><button class="fn" data-k="back">⌫</button><button class="fn" data-k="%">%</button><button class="op" data-k="÷">÷</button>
        <button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button class="op" data-k="×">×</button>
        <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button class="op" data-k="−">−</button>
        <button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button class="op" data-k="+">+</button>
        <button class="fn" data-k="neg">±</button><button data-k="0">0</button><button data-k=".">.</button><button class="eq" data-k="=">=</button>
      </div>
    </div>`;
  const hist = body.querySelector(".calc-history");
  const res = body.querySelector(".calc-result");
  let expr = "";
  function show() { res.textContent = expr || "0"; }
  function calcResult() {
    const js = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/%/g, "/100");
    if (!/^[0-9+\-*/.()\s]*$/.test(js) || !js.trim()) return null;
    try {
      const v = Function(`"use strict";return (${js})`)();
      if (typeof v !== "number" || !isFinite(v)) return null;
      return Math.round(v * 1e10) / 1e10;
    } catch { return null; }
  }
  $$(".calc-keys button", body).forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.k;
    if (k === "C") { expr = ""; hist.textContent = ""; }
    else if (k === "back") expr = expr.slice(0, -1);
    else if (k === "neg") {
      const m = expr.match(/(\d+\.?\d*)$/);
      if (m) expr = expr.slice(0, expr.length - m[1].length) + (expr[expr.length - m[1].length - 1] === "−" ? "" : "−") + m[1];
    }
    else if (k === "=") {
      const v = calcResult();
      if (v === null) { hist.textContent = expr; res.textContent = "错误"; expr = ""; return; }
      hist.textContent = expr + " =";
      expr = String(v);
    }
    else expr += k;
    show();
  }));
}

/* ==========================================================
   应用：终端
   ========================================================== */
function buildTerminal(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="terminal">
      <div class="term-out"></div>
      <div class="term-input-line"><span class="term-prompt">C:\\Users\\Kimi&gt;</span><input class="term-input" spellcheck="false" autocomplete="off" /></div>
    </div>`;
  const out = body.querySelector(".term-out");
  const input = body.querySelector(".term-input");
  const print = (txt, cls = "") => {
    const d = document.createElement("div");
    if (cls) d.className = cls;
    d.textContent = txt;
    out.appendChild(d);
    out.scrollTop = out.scrollHeight;
  };
  print("Microsoft Windows [版本 10.0.22631.4037]", "t-dim");
  print("(c) Microsoft Corporation。保留所有权利。", "t-dim");
  print("输入 help 查看可用命令。", "t-ok");
  print("");
  const FILES = ["桌面/", "下载/", "文档/", "图片/", "音乐/", "欢迎使用.txt", "项目报告.docx"];
  const CMDS = {
    help: () => { ["可用命令：", "  help        显示此帮助", "  dir         列出当前目录文件", "  cls         清空屏幕", "  echo <文本> 输出文本", "  ver         显示版本", "  date / time 显示日期 / 时间", "  whoami      当前用户", "  ipconfig    网络配置", "  systeminfo  系统信息", "  start <应用> 打开应用（如 start notepad）", "  exit        关闭终端"].forEach(l => print(l)); },
    dir: () => { print(` 驱动器 C 中的卷是 System`); print(` 目录: C:\\Users\\Kimi`); print(""); FILES.forEach(f => print(f.endsWith("/") ? `  <DIR>     ${f}` : `            ${f}`)); print(`        ${FILES.length} 个项目`); },
    cls: () => { out.innerHTML = ""; },
    ver: () => print("Microsoft Windows 11 网页版 [版本 10.0.22631.WEB]"),
    date: () => print(new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" })),
    time: () => print(new Date().toLocaleTimeString("zh-CN")),
    whoami: () => print("desktop-web\\kimi"),
    ipconfig: () => { ["", "无线局域网适配器 WLAN:", "", "   IPv4 地址 . . . . . . . . . : 192.168.31.88", "   子网掩码  . . . . . . . . . : 255.255.255.0", "   默认网关. . . . . . . . . . : 192.168.31.1", ""].forEach(l => print(l)); },
    systeminfo: () => { ["主机名:           KIMI-PC", "OS 名称:          Windows 11 网页版", "OS 版本:          10.0.22631 WEB Build 22631", "处理器:           Web Engine (8 核)", "内存:             充足", "浏览器:           " + navigator.userAgent.split(") ").pop()].forEach(l => print(l)); },
    exit: () => closeWindow(w.app),
  };
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const raw = input.value; input.value = "";
    print(`C:\\Users\\Kimi> ${raw}`, "t-dim");
    const [cmd, ...args] = raw.trim().split(/\s+/);
    if (!cmd) return;
    const c = cmd.toLowerCase();
    if (c === "echo") print(args.join(" "));
    else if (c === "start") {
      const target = Object.keys(APPS).find(k => k === args[0]?.toLowerCase() || APPS[k].name === args.join(" "));
      if (target) { openApp(target); print(`已启动 ${APPS[target].name}`, "t-ok"); }
      else print(`找不到应用「${args.join(" ")}」`, "t-err");
    }
    else if (CMDS[c]) CMDS[c]();
    else print(`'${cmd}' 不是内部或外部命令，也不是可运行的程序。输入 help 查看帮助。`, "t-err");
    print("");
  });
  body.querySelector(".terminal").addEventListener("click", () => input.focus());
  setTimeout(() => input.focus(), 50);
}

/* ==========================================================
   应用：设置
   ========================================================== */
const SET_PAGES = [["system", "🖥️", "系统"], ["personal", "🎨", "个性化"], ["account", "👤", "账户"], ["about", "ℹ️", "关于"]];
function buildSettings(w) {
  const body = w.el.querySelector(".win-body");
  body.innerHTML = `
    <div class="settings">
      <div class="set-sidebar">
        <div class="set-user"><span class="avatar">K</span><div><div class="n">Kimi</div><div class="e">kimi@web.local</div></div></div>
        ${SET_PAGES.map(p => `<button class="set-nav-item" data-page="${p[0]}"><span>${p[1]}</span>${p[2]}</button>`).join("")}
      </div>
      <div class="set-content"></div>
    </div>`;
  const content = body.querySelector(".set-content");

  function pageSystem() {
    content.innerHTML = `
      <h2>系统</h2>
      <div class="set-card"><div class="sc-main"><div class="sc-title">☀️ 亮度</div><div class="sc-desc">调整内置显示器的亮度（真的会生效）</div></div>
        <input type="range" min="40" max="100" value="${state.brightness}" id="set-bright" /></div>
      <div class="set-card"><div class="sc-main"><div class="sc-title">🌙 夜览</div><div class="sc-desc">使用较暖的颜色帮助在夜间保护眼睛</div></div>
        <div class="switch${state.night ? " on" : ""}" id="set-night"></div></div>
      <div class="set-card"><div class="sc-main"><div class="sc-title">🔔 通知</div><div class="sc-desc">获取来自应用和系统的通知</div></div>
        <div class="switch on" id="set-notif"></div></div>
      <div class="set-card"><div class="sc-main"><div class="sc-title">🔋 电源和电池</div><div class="sc-desc">电池使用情况、节能模式</div></div>
        <span style="color:var(--subtle-text)">›</span></div>`;
    content.querySelector("#set-bright").addEventListener("input", (e) => {
      state.brightness = +e.target.value;
      localStorage.setItem("w11_bright", state.brightness);
      applyPrefs();
    });
    content.querySelector("#set-night").addEventListener("click", (e) => {
      state.night = !state.night;
      localStorage.setItem("w11_night", state.night ? "1" : "0");
      e.target.classList.toggle("on", state.night);
      applyPrefs();
    });
    content.querySelector("#set-notif").addEventListener("click", (e) => e.target.classList.toggle("on"));
  }

  function pagePersonal() {
    const wps = [["bloom", "盛开"], ["sunset", "日落"], ["forest", "森林"], ["mono", "极简"], ["dawn", "黎明"]];
    content.innerHTML = `
      <h2>个性化</h2>
      <div class="theme-cards">
        <div class="theme-card${state.theme === "light" ? " active" : ""}" data-theme="light"><div class="tc-preview light"></div>浅色</div>
        <div class="theme-card${state.theme === "dark" ? " active" : ""}" data-theme="dark"><div class="tc-preview dark"></div>深色</div>
      </div>
      <h2 style="font-size:15px;margin-top:6px">背景</h2>
      <div class="wp-grid">
        ${wps.map(x => `<div class="wp-item${state.wallpaper === x[0] ? " active" : ""}" data-wp="${x[0]}"><div class="wpi-thumb ${x[0]}"></div><div class="wpi-name">${x[1]}</div></div>`).join("")}
      </div>`;
    $$(".theme-card", content).forEach(c => c.addEventListener("click", () => {
      state.theme = c.dataset.theme;
      localStorage.setItem("w11_theme", state.theme);
      applyPrefs(); pagePersonal();
    }));
    $$(".wp-item", content).forEach(i => i.addEventListener("click", () => {
      state.wallpaper = i.dataset.wp;
      localStorage.setItem("w11_wp", state.wallpaper);
      applyPrefs(); pagePersonal();
      showToast("壁纸已更换");
    }));
  }

  function pageAccount() {
    content.innerHTML = `
      <h2>账户</h2>
      <div class="set-card"><span class="avatar" style="width:56px;height:56px;font-size:26px">K</span>
        <div class="sc-main"><div class="sc-title" style="font-size:16px">Kimi</div><div class="sc-desc">kimi@web.local · 本地账户 · 管理员</div></div></div>
      <div class="set-card"><div class="sc-main"><div class="sc-title">登录选项</div><div class="sc-desc">密码、PIN、Windows Hello</div></div><span style="color:var(--subtle-text)">›</span></div>
      <div class="set-card"><div class="sc-main"><div class="sc-title">同步设置</div><div class="sc-desc">在其他设备上同步你的偏好</div></div><div class="switch on" onclick="this.classList.toggle('on')"></div></div>`;
  }

  function pageAbout() {
    content.innerHTML = `
      <h2>关于</h2>
      <div class="set-card" style="display:block">
        <table class="about-table">
          <tr><td>版本</td><td>Windows 11 网页版</td></tr>
          <tr><td>内部版本</td><td>22631.WEB</td></tr>
          <tr><td>设备名称</td><td>KIMI-PC</td></tr>
          <tr><td>处理器</td><td>Web Engine @ 光速 GHz（8 核）</td></tr>
          <tr><td>机带 RAM</td><td>充足 GB</td></tr>
          <tr><td>系统类型</td><td>64 位网页，基于原生 HTML / CSS / JS</td></tr>
          <tr><td>体验</td><td>Web Feature Experience Pack 1.0</td></tr>
        </table>
        <p class="about-note">本项目仅为前端技术演示，用于学习交流，与 Microsoft 公司无关。Windows 是 Microsoft Corporation 的商标。</p>
      </div>`;
  }

  const pages = { system: pageSystem, personal: pagePersonal, account: pageAccount, about: pageAbout };
  w.setPage = (p) => {
    state.settingsPage = p;
    $$(".set-nav-item", body).forEach(n => n.classList.toggle("active", n.dataset.page === p));
    pages[p]();
    content.scrollTop = 0;
  };
  $$(".set-nav-item", body).forEach(n => n.addEventListener("click", () => w.setPage(n.dataset.page)));
  w.setPage(state.settingsPage);
}
