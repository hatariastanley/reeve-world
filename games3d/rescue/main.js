import * as THREE from "../vendor/three.min.js";
import { createSim, cellCenter, nearestOpenCell, islandInfo, recordResult3D, advanceCourseIndex } from "./sim.js";
import { createWorld } from "./world.js";
import { createAudio } from "./audio.js";

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const pad2 = n => String(n).padStart(2, "0");
const STAR = "★", EMPTY = "☆";

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawChart(canvas, o) {
  const { bay, theme, plan, pending, boat, hoverCell, hintCells, mini, planning, level } = o;
  const size = mini ? 140 : 330;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  if (canvas.width !== Math.round(size * dpr)) { canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr); }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  const pad = mini ? 4 : 20, grid = size - pad * 2, cell = grid / 6, gap = mini ? 1.5 : 3.5;
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, "#08283c"); bg.addColorStop(1, "#04131f");
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, size, size, mini ? 10 : 16); ctx.fill();
  const sea0 = theme.sea[0], sea1 = theme.sea[1], foam = theme.foam, accent = theme.accent, accent2 = theme.accent2;
  const planSet = new Map();
  plan.forEach((c, i) => planSet.set(c, i));
  const endCell = plan.length ? plan[plan.length - 1] : -1;
  const nexts = planning && endCell >= 0 ? bay.next(endCell) : [];
  const hintSet = new Set(hintCells || []);
  const swimmerCells = new Set(bay.targets);
  const pendingSet = new Set(pending);

  for (let c = 0; c < 36; c++) {
    const col = c % 6, row = Math.floor(c / 6);
    const x = pad + col * cell + gap / 2, y = pad + row * cell + gap / 2, w = cell - gap, h = cell - gap;
    const type = bay.map[c];
    const g = ctx.createLinearGradient(x, y, x, y + h);
    if (type === "~") { g.addColorStop(0, "#2b8fb0"); g.addColorStop(1, "#0d4a68"); }
    else { g.addColorStop(0, sea0); g.addColorStop(1, sea1); }
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, mini ? 3 : 7); ctx.fill();
    if (type === "~") {
      ctx.strokeStyle = "rgba(255,255,255,0.72)";
      ctx.lineWidth = mini ? 1 : 1.8;
      for (let k = 0; k < 3; k++) {
        const yy = y + h * (0.28 + k * 0.22), amp = h * 0.055;
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const xx = x + w * (0.12 + i * 0.095), py = yy + Math.sin(i * 1.4 + k * 1.7 + c) * amp;
          i ? ctx.lineTo(xx, py) : ctx.moveTo(xx, py);
        }
        ctx.stroke();
      }
      if (!mini) {
        ctx.fillStyle = "rgba(4,22,36,0.82)";
        ctx.beginPath(); ctx.arc(x + w - 9, y + h - 9, 8, 0, 7); ctx.fill();
        ctx.fillStyle = "#ffd6c8"; ctx.font = "900 10px Nunito, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("3", x + w - 9, y + h - 8);
      }
    }
    if (type === "#") {
      const info = o.islandInfo ? o.islandInfo(level, c) : { type: 0 };
      const cx = x + w / 2, cy = y + h / 2;
      ctx.fillStyle = "rgba(232,251,255,0.35)";
      ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.1, w * 0.42, h * 0.34, 0, 0, 7); ctx.fill();
      ctx.fillStyle = theme.rock[1];
      ctx.beginPath(); ctx.ellipse(cx, cy + h * 0.04, w * 0.36, h * 0.3, 0, 0, 7); ctx.fill();
      if (info.type !== 3) {
        ctx.fillStyle = info.type === 2 ? theme.rock[0] : theme.grass[1];
        ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.04, w * 0.29, h * 0.23, 0, 0, 7); ctx.fill();
        if (info.type === 0 || info.type === 1) {
          ctx.fillStyle = theme.grass[0];
          ctx.beginPath(); ctx.ellipse(cx - w * 0.06, cy - h * 0.1, w * 0.17, h * 0.13, 0, 0, 7); ctx.fill();
          ctx.fillStyle = "#5b3b20";
          ctx.fillRect(cx + w * 0.08, cy - h * 0.12, mini ? 1.5 : 2.4, h * 0.16);
          ctx.fillStyle = theme.grass[1];
          ctx.beginPath(); ctx.moveTo(cx + w * 0.08 - w * 0.1, cy - h * 0.1); ctx.lineTo(cx + w * 0.08 + w * 0.1, cy - h * 0.1); ctx.lineTo(cx + w * 0.08, cy - h * 0.28); ctx.closePath(); ctx.fill();
        }
      } else {
        ctx.fillStyle = theme.sand;
        ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.26, h * 0.18, 0, 0, 7); ctx.fill();
      }
    }
    if (type === "H") {
      const cx = x + w / 2, cy = y + h / 2;
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath(); ctx.arc(cx, cy, w * 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#f6f2e8";
      ctx.fillRect(cx - w * 0.1, cy - h * 0.24, w * 0.2, h * 0.46);
      ctx.fillStyle = "#c9483a";
      ctx.fillRect(cx - w * 0.1, cy - h * 0.06, w * 0.2, h * 0.1);
      ctx.fillRect(cx - w * 0.1, cy + h * 0.12, w * 0.2, h * 0.1);
      ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.26, w * 0.09, 0, 7); ctx.fill();
      ctx.fillStyle = "#8a6b46";
      ctx.fillRect(cx + w * 0.16, cy + h * 0.02, w * 0.22, h * 0.08);
      if (!mini) {
        ctx.fillStyle = "#eaf7ff"; ctx.font = "900 11px Nunito, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("H", cx, cy + h * 0.36);
      }
    }
    if (swimmerCells.has(c)) {
      const cx = x + w / 2, cy = y + h / 2, rescued = !pendingSet.has(c);
      ctx.globalAlpha = rescued ? 0.32 : 1;
      ctx.strokeStyle = "#ffc23d"; ctx.lineWidth = mini ? 2 : 3.2;
      ctx.beginPath(); ctx.arc(cx, cy + h * 0.12, w * 0.25, 0, 7); ctx.stroke();
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath(); ctx.arc(cx, cy + h * 0.06, w * 0.13, 0, 7); ctx.fill();
      ctx.fillStyle = "#f2c39a";
      ctx.beginPath(); ctx.arc(cx, cy - h * 0.12, w * 0.1, 0, 7); ctx.fill();
      ctx.strokeStyle = "#f2c39a"; ctx.lineWidth = mini ? 1.5 : 2.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx + w * 0.12, cy); ctx.lineTo(cx + w * 0.24, cy - h * 0.2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (planning && nexts.includes(c)) {
      const cost = bay.cost(c);
      ctx.strokeStyle = hoverCell === c ? "#ffffff" : accent;
      ctx.lineWidth = hoverCell === c ? 3 : 2;
      roundRect(ctx, x + 1, y + 1, w - 2, h - 2, mini ? 3 : 7); ctx.stroke();
      if (!mini) {
        ctx.fillStyle = cost === 3 ? "#ff9a7a" : "#7ef0d4";
        ctx.beginPath(); ctx.arc(x + w - 10, y + h - 10, 9, 0, 7); ctx.fill();
        ctx.fillStyle = "#041826"; ctx.font = "900 11px Nunito, system-ui, sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(cost), x + w - 10, y + h - 9);
      }
    }
    if (hintSet.has(c)) {
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = mini ? 2 : 2.6; ctx.setLineDash([4, 3]);
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, mini ? 3 : 6); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  if (plan.length > 1) {
    ctx.strokeStyle = accent; ctx.lineWidth = mini ? 2 : 3.2; ctx.setLineDash(mini ? [4, 3] : [7, 5]);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    plan.forEach((c, i) => {
      const p = cellCenter(c), px = pad + ((p.x + 150) / 50) * cell, py = pad + ((p.z + 150) / 50) * cell;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
    for (let i = 1; i < plan.length; i++) {
      const p = cellCenter(plan[i]), px = pad + ((p.x + 150) / 50) * cell, py = pad + ((p.z + 150) / 50) * cell;
      const r = mini ? 6.5 : 11;
      ctx.fillStyle = "#041826"; ctx.beginPath(); ctx.arc(px, py, r + 1.5, 0, 7); ctx.fill();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      ctx.fillStyle = "#041826"; ctx.font = `900 ${mini ? 8 : 12}px Nunito, system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(i), px, py + 0.5);
    }
  }

  if (boat) {
    const px = pad + ((boat.x + 150) / 50) * cell, py = pad + ((boat.z + 150) / 50) * cell;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(boat.heading || 0);
    const s = mini ? 5.5 : 9;
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#041826"; ctx.lineWidth = mini ? 1.5 : 2.2;
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.8); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.72, s * 0.8); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e8542f"; ctx.beginPath(); ctx.arc(0, -s * 0.1, s * 0.3, 0, 7); ctx.fill();
    ctx.restore();
  }

  if (!mini) {
    ctx.fillStyle = "rgba(234,247,255,0.82)";
    ctx.font = "900 11px Nunito, system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < 6; i++) {
      ctx.fillText("ABCDEF"[i], pad + (i + 0.5) * cell, pad * 0.52);
      ctx.fillText(String(i + 1), pad * 0.5, pad + (i + 0.5) * cell);
    }
  }
}

export async function start(root, args = {}) {
  const db = args.db || {};
  const save = typeof args.save === "function" ? args.save : () => {};
  const onActive = typeof args.onActive === "function" ? args.onActive : null;
  const onFail = typeof args.onFail === "function" ? args.onFail : null;
  if (!Array.isArray(db.rescues)) db.rescues = [];
  if (!Array.isArray(db.rescueStars)) db.rescueStars = [];
  if (!Array.isArray(db.rescue3d)) db.rescue3d = [];
  const R = globalThis.window && globalThis.window.RESCUE;
  if (!R || typeof R.chart !== "function") { if (onFail) onFail("missing rescue chart"); return () => {}; }
  const metaList = R._test.meta, themes = R._test.themes;
  const reduceMotion = !!(globalThis.matchMedia && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const soundOn0 = db.rescueSound !== false;
  const audio = createAudio(!soundOn0);
  let soundOn = soundOn0;
  const styleLink = document.createElement("link");
  styleLink.rel = "stylesheet";
  styleLink.href = new URL("./style.css", import.meta.url).href;
  styleLink.dataset.rescue3d = "1";
  document.head.appendChild(styleLink);

  const shell = document.createElement("div");
  shell.className = "c3d";
  shell.dataset.theme = "dawn";
  shell.innerHTML = `
    <canvas class="c3d-canvas" aria-label="Coast Rescue 3D sea"></canvas>
    <div class="c3d-top">
      <div class="c3d-tabs" role="group" aria-label="Rescue missions">
        ${[0, 1, 2, 3].map(i => `<button type="button" class="c3d-tab" data-mission="${i}"><span class="c3d-tab-no">${pad2(i + 1)}</span><span class="c3d-tab-name">${R.chart(i).name}</span><span class="c3d-tab-stars" aria-hidden="true"></span></button>`).join("")}
      </div>
      <div class="c3d-tools">
        <button type="button" class="c3d-tool" data-act="chart" aria-label="Open chart" aria-pressed="false">Chart <kbd>C</kbd></button>
        <button type="button" class="c3d-tool" data-act="hint" aria-label="Hint">Hint <kbd>H</kbd></button>
        <button type="button" class="c3d-tool" data-act="sound" aria-label="Mute sound" aria-pressed="${soundOn}">${soundOn ? "🔊" : "🔇"} <kbd>M</kbd></button>
      </div>
    </div>
    <div class="c3d-hud">
      <div class="c3d-fuel">
        <span class="c3d-label">Fuel</span>
        <div class="c3d-bar"><i class="c3d-fill"></i><b class="c3d-mark"></b></div>
        <strong class="c3d-fuel-num">22</strong>
      </div>
      <div class="c3d-swim">
        <span class="c3d-label">Swimmers</span>
        <strong class="c3d-swim-num">1 left</strong>
        <small class="c3d-swim-sub">0 aboard</small>
      </div>
      <div class="c3d-compass">
        <svg class="c3d-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 19 20 12 16 5 20Z" fill="currentColor"/></svg>
        <div><b class="c3d-next">Buoy 1</b><small class="c3d-dist">50 m</small></div>
      </div>
      <div class="c3d-msg" role="status" aria-live="polite"></div>
    </div>
    <button type="button" class="c3d-mini" data-act="chart" aria-label="Open chart"><canvas class="c3d-mini-canvas"></canvas><span>Chart <kbd>C</kbd></span></button>
    <div class="c3d-plan" hidden>
      <div class="c3d-plan-card">
        <div class="c3d-plan-left">
          <div class="c3d-plan-head">
            <p class="c3d-kicker"></p>
            <h2 class="c3d-title"></h2>
            <p class="c3d-brief"></p>
            <div class="c3d-cond"></div>
          </div>
          <canvas class="c3d-chart" width="330" height="330" aria-label="Rescue chart"></canvas>
        </div>
        <div class="c3d-plan-right">
          <div class="c3d-sum" role="status" aria-live="polite"></div>
          <div class="c3d-plan-status"></div>
          <div class="c3d-plan-btns">
            <button type="button" class="c3d-btn primary" data-act="sail">Set sail ⛵</button>
            <button type="button" class="c3d-btn" data-act="undo">↶ Undo</button>
            <button type="button" class="c3d-btn" data-act="hint">✦ Hint +3</button>
            <button type="button" class="c3d-btn" data-act="reset">↻ Restart</button>
          </div>
          <div class="c3d-legend">
            <h3>Chart key</h3>
            <ul>
              <li><i class="k calm"></i>Calm water <b>1 fuel</b></li>
              <li><i class="k rough"></i>Rough water <b>3 fuel</b></li>
              <li><i class="k swim"></i>Swimmer <b>pick up</b></li>
              <li><i class="k home"></i>Harbour <b>return here</b></li>
            </ul>
          </div>
          <p class="c3d-tip">Click a square next to the boat, or use arrows. <b>U</b> undoes. <b>H</b> adds 3 legs. <b>Enter</b> sets sail. <b>Space</b> sounds the horn at sea.</p>
        </div>
      </div>
    </div>
    <div class="c3d-win" hidden>
      <div class="c3d-win-card" role="dialog" aria-modal="false" aria-labelledby="c3d-win-title">
        <p class="c3d-win-kicker"></p>
        <h2 id="c3d-win-title" class="c3d-win-title"></h2>
        <div class="c3d-win-stars" aria-hidden="true"></div>
        <p class="c3d-win-line"></p>
        <dl class="c3d-win-stats"></dl>
        <div class="c3d-win-btns">
          <button type="button" class="c3d-btn primary" data-act="next">Next rescue ▶</button>
          <button type="button" class="c3d-btn" data-act="again">Sail again</button>
          <button type="button" class="c3d-btn" data-act="backchart">Back to chart</button>
        </div>
      </div>
    </div>
    <div class="c3d-tug" hidden></div>`;
  root.innerHTML = "";
  root.appendChild(shell);
  const $ = sel => shell.querySelector(sel);
  const canvas = $(".c3d-canvas"), planEl = $(".c3d-plan"), winEl = $(".c3d-win"), tugEl = $(".c3d-tug");
  const chartCanvas = $(".c3d-chart"), miniCanvas = $(".c3d-mini-canvas");
  const tabs = [...shell.querySelectorAll(".c3d-tab")];
  const hud = {
    fill: $(".c3d-fill"), mark: $(".c3d-mark"), fuelNum: $(".c3d-fuel-num"),
    swimNum: $(".c3d-swim-num"), swimSub: $(".c3d-swim-sub"),
    arrow: $(".c3d-arrow"), next: $(".c3d-next"), dist: $(".c3d-dist"), msg: $(".c3d-msg")
  };
  const planUI = {
    kicker: $(".c3d-kicker"), title: $(".c3d-title"), brief: $(".c3d-brief"), cond: $(".c3d-cond"),
    sum: $(".c3d-sum"), status: $(".c3d-plan-status"), undo: $('[data-act="undo"]'), hint: $('[data-act="hint"]'), sail: $('[data-act="sail"]')
  };
  const winUI = {
    kicker: $(".c3d-win-kicker"), title: $(".c3d-win-title"), stars: $(".c3d-win-stars"), line: $(".c3d-win-line"), stats: $(".c3d-win-stats")
  };
  const soundBtn = $('[data-act="sound"]'), chartBtn = $('.c3d-tool[data-act="chart"]');

  let world = null;
  try {
    world = createWorld({ canvas, reduceMotion, onContextLost: () => {} });
  } catch (e) {
    if (onFail) onFail("webgl");
    try { shell.remove(); } catch {}
    try { styleLink.remove(); } catch {}
    audio.destroy();
    return () => {};
  }

  let level = 0, bay = R.chart(0), meta = metaList[0], themeName = meta.theme;
  let sim = createSim(0);
  let phase = "plan", chartOpen = true, plan = [bay.home], planDirty = false, course = [], courseIdx = 0, hintCells = [], hintUntil = 0, homecomingPlayed = false;
  let hoverCell = -1, winShown = false, ready = false, stopped = false, paused = false, hidden = !!document.hidden, dialogOpen = false;
  let lastActive = null, raf = 0, lastTs = 0, clockT = 0;
  let quality = 1, qAccum = 0, qFrames = 0, qGood = 0;
  let stats = { fps: 0, calls: 0, triangles: 0 };
  let tugTimer = 0, msgText = "", msgUntil = 0, gullIn = 3, fogIn = 8, thunderIn = 6;
  let miniAcc = 0, hudAcc = 0;
  let lostTimer = 0;
  const keys = { up: false, down: false, left: false, right: false };
  const pointer = { active: false, id: null, world: null };
  const cleanups = [];
  const timers = new Set();
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

  function themeRaw() { return themes[themeName]; }
  function syncActive() {
    const active = ready && !stopped && !paused && !hidden && !dialogOpen && !winShown && (phase === "plan" || phase === "sail");
    if (active !== lastActive) {
      lastActive = active;
      try { if (onActive) onActive(active); } catch {}
    }
  }
  function setThemeVars() {
    const th = themeRaw();
    shell.dataset.theme = themeName;
    shell.style.setProperty("--accent", th.accent);
    shell.style.setProperty("--accent2", th.accent2);
    shell.style.setProperty("--foam", th.foam);
  }
  function clearKeys() { keys.up = keys.down = keys.left = keys.right = false; pointer.active = false; pointer.id = null; pointer.world = null; }

  function planPending() { return sim.pending.filter(c => !plan.includes(c)); }
  function planCost() { let c = 0; for (let i = 1; i < plan.length; i++) c += bay.cost(plan[i]); return c; }
  function planComplete() { return plan.length > 1 && plan[plan.length - 1] === bay.home && planPending().length === 0; }
  function tankLeft() { return phase === "plan" ? bay.tank : Math.max(0, Math.floor(sim.fuel + 1e-6)); }
  function syncCourse() {
    if (phase === "plan") course = plan.slice(1);
    world.setPlan(course, hintCells);
  }
  function flashMsg(text, dur = 2.6) { msgText = text; msgUntil = clockT + dur; updateHud(true); }

  function resetMission(i) {
    level = clamp(i, 0, 3);
    bay = R.chart(level);
    meta = metaList[level];
    themeName = meta.theme;
    sim = createSim(level);
    sim._steer = 0; sim._accel = 0;
    phase = "plan"; chartOpen = true; plan = [bay.home]; planDirty = false; course = []; courseIdx = 0; hintCells = []; hintUntil = 0; homecomingPlayed = false;
    hoverCell = -1; winShown = false; tugTimer = 0; msgText = ""; msgUntil = 0;
    clearKeys();
    world.setMission(level, bay, meta);
    world.setSwimmerReset();
    world.setPlan([], []);
    winEl.hidden = true; planEl.hidden = false; tugEl.hidden = true;
    audio.setTheme(themeName);
    setThemeVars();
    updateTabs();
    updatePlanUI();
    updateHud(true);
    syncActive();
  }

  function updateTabs() {
    tabs.forEach((tab, i) => {
      const stars = db.rescueStars[i] || 0;
      tab.classList.toggle("active", i === level);
      tab.setAttribute("aria-pressed", String(i === level));
      tab.querySelector(".c3d-tab-stars").textContent = stars ? STAR.repeat(stars) + EMPTY.repeat(3 - stars) : "";
    });
  }
  function updateSoundBtn() {
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.setAttribute("aria-label", soundOn ? "Mute sound" : "Turn sound on");
    soundBtn.innerHTML = `${soundOn ? "🔊" : "🔇"} <kbd>M</kbd>`;
  }
  function toggleSound() {
    soundOn = !soundOn;
    db.rescueSound = soundOn;
    save();
    audio.setMuted(!soundOn);
    if (soundOn) { audio.unlock(); audio.click(); }
    updateSoundBtn();
  }

  function updatePlanUI() {
    if (phase === "win") { planEl.hidden = true; return; }
    planEl.hidden = !(phase === "plan" || chartOpen);
    if (planEl.hidden) return;
    planUI.kicker.textContent = `Mission ${level + 1} of 4 · ${meta.tag}`;
    planUI.title.textContent = bay.name;
    planUI.brief.textContent = meta.brief;
    planUI.cond.innerHTML = meta.conditions.map(c => `<span>${c}</span>`).join("");
    const cost = planCost(), tank = tankLeft(), left = tank - cost;
    planUI.sum.innerHTML = `Tank <b>${tank}</b> − this course <b>${cost}</b> = <b class="${left < 0 ? "short" : "ok"}">${left >= 0 ? `${left} left` : `${-left} short`}</b>`;
    const pend = planPending().length;
    const end = plan[plan.length - 1];
    let status = "";
    if (plan.length <= 1) status = "Click a square next to the boat to start your course.";
    else if (pend > 0 && end !== bay.home) status = `Swimmers still to collect: ${pend}. Then return to the harbour.`;
    else if (pend > 0) status = `Swimmers still to collect: ${pend}.`;
    else if (end !== bay.home) status = "Everyone is on the course — now return to the harbour.";
    else status = "Course ready! Press Enter or Set sail.";
    if (left < 0) status = `This course needs ${-left} more fuel than the tank. Try a calmer way.`;
    planUI.status.textContent = status;
    planUI.undo.disabled = plan.length <= 1;
    planUI.hint.disabled = planComplete();
    planUI.sail.textContent = phase === "plan" ? "Set sail ⛵" : "Back to sea ⛵";
    drawChart(chartCanvas, { bay, theme: themeRaw(), plan, pending: planPending(), boat: { x: sim.x, z: sim.z, heading: sim.heading }, hoverCell, hintCells, mini: false, planning: true, level, islandInfo: (lv, c) => islandInfo(lv, c) });
  }

  function planEdit(cell) {
    if (phase === "win") return;
    if (!(phase === "plan" || chartOpen)) return;
    if (cell < 0 || cell > 35 || bay.map[cell] === "#") return;
    const end = plan[plan.length - 1];
    if (cell === end) return;
    const adjacent = Math.abs(cell % 6 - end % 6) + Math.abs(Math.floor(cell / 6) - Math.floor(end / 6)) === 1;
    if (!adjacent || plan.length >= 32) return;
    plan.push(cell);
    planDirty = true;
    syncCourse();
    updatePlanUI();
    updateHud(true);
    audio.click();
  }
  function planArrow(dc, dr) {
    if (phase === "win") return;
    if (!(phase === "plan" || chartOpen)) return;
    const end = plan[plan.length - 1], col = end % 6, row = Math.floor(end / 6);
    const nc = col + dc, nr = row + dr;
    if (nc < 0 || nc > 5 || nr < 0 || nr > 5) return;
    planEdit(nr * 6 + nc);
  }
  function planUndo() {
    if (phase === "win" || !(phase === "plan" || chartOpen)) return;
    if (plan.length <= 1) return;
    plan.pop(); planDirty = true;
    syncCourse(); updatePlanUI(); updateHud(true); audio.click();
  }
  function planHint() {
    if (phase === "win" || !(phase === "plan" || chartOpen)) return;
    const end = plan[plan.length - 1], pending = planPending();
    if (end === bay.home && pending.length === 0) return;
    const r = bay.route(end, pending);
    if (!r || !r.path.length) return;
    for (const q of r.path.slice(0, 3)) {
      const last = plan[plan.length - 1];
      if (q === last) continue;
      const adjacent = Math.abs(q % 6 - last % 6) + Math.abs(Math.floor(q / 6) - Math.floor(last / 6)) === 1;
      if (adjacent && bay.map[q] !== "#") plan.push(q);
    }
    planDirty = true;
    syncCourse(); updatePlanUI(); updateHud(true); audio.click();
  }
  function doHint() {
    if (phase === "win") return;
    if (phase === "plan" || chartOpen) return planHint();
    const start = nearestOpenCell(bay, sim.x, sim.z);
    let pending = sim.pending.slice(), prefix = [];
    if (pending.includes(start)) { prefix.push(start); pending = pending.filter(c => c !== start); }
    const r = bay.route(start, pending);
    hintCells = [...prefix, ...(r ? r.path : [])].slice(0, 3);
    hintUntil = clockT + 8;
    world.setPlan(course, hintCells);
    audio.click();
    flashMsg(hintCells.length ? "Hint: follow the gold buoys." : "You are on the best line home!", 3);
  }

  function startSailing() {
    if (phase === "win") return;
    if (phase === "plan") {
      course = plan.slice(1); courseIdx = 0; advanceCourse();
      phase = "sail"; chartOpen = false;
      planEl.hidden = true;
      world.setPlan(course, hintCells);
      clearKeys();
      audio.unlock(); audio.click();
      flashMsg(course.length ? "Follow the lit buoys or steer freely." : "Steer freely — collect every swimmer!", 3);
      syncActive(); updateHud(true);
      return;
    }
    if (phase === "sail" && chartOpen) {
      if (planDirty) { course = plan.slice(1); courseIdx = 0; advanceCourse(); }
      chartOpen = false; planDirty = false;
      planEl.hidden = true;
      world.setPlan(course, hintCells);
      clearKeys();
      audio.unlock(); audio.click();
      syncActive(); updateHud(true);
    }
  }
  function openChart() {
    if (phase !== "sail" || chartOpen) return;
    chartOpen = true;
    plan = [nearestOpenCell(bay, sim.x, sim.z)];
    planDirty = false; hoverCell = -1;
    clearKeys();
    updatePlanUI();
    syncActive(); updateHud(true);
  }
  function toggleChart() {
    if (phase === "sail") { if (chartOpen) startSailing(); else openChart(); }
  }
  function restartMission() { resetMission(level); audio.click(); }
  function nextMission() { resetMission((level + 1) % 4); audio.click(); }

  function onFinish() {
    if (phase === "win") return;
    phase = "win"; chartOpen = false; winShown = true;
    planEl.hidden = true;
    world.setPlan([], []);
    if (world.celebrate) world.celebrate(true);
    const spent = sim.fuelBurned, stars = sim.stars;
    recordResult3D(db, level, spent, stars, save, sim.tugUsed);
    updateTabs();
    winUI.kicker.textContent = `Mission ${level + 1} of 4 complete`;
    winUI.title.textContent = stars === 3 ? "Perfect rescue!" : stars === 2 ? "Great rescue!" : "Crew safe!";
    winUI.stars.innerHTML = [0, 1, 2].map(k => `<span class="c3d-star ${k < stars ? "on" : ""}" style="animation-delay:${0.1 + k * 0.14}s">${STAR}</span>`).join("");
    winUI.line.textContent = sim.tugUsed ? "The friendly tug topped up your tank, so this run earns one star. Try again to save fuel!" : stars === 3 ? "You stayed within 1 fuel of the best plan and brought everyone home." : stars === 2 ? `You used ${spent.toFixed(1)} fuel. The best plan costs ${bay.best} — can you save a little more?` : `You used ${spent.toFixed(1)} fuel. The best plan costs ${bay.best}.`;
    winUI.stats.innerHTML = `<div><dt>Fuel used</dt><dd>${spent.toFixed(1)}</dd></div><div><dt>Best plan</dt><dd>${bay.best}</dd></div><div><dt>Your best</dt><dd>${Number.isFinite(db.rescue3d[level]) ? db.rescue3d[level] : "—"}</dd></div>`;
    winEl.hidden = false;
    audio.win(stars);
    syncActive();
    updateHud(true);
  }

  function drainEvents() {
    for (const ev of sim.drainEvents()) {
      if (ev.type === "pickup") {
        world.setSwimmerPicked(ev.cell);
        audio.pickup();
        const left = sim.pending.length;
        flashMsg(left ? `Swimmer aboard! ${left} still in the water.` : "Everyone aboard! Head for the harbour.", 3);
      } else if (ev.type === "bump") {
        audio.bump();
        flashMsg("Easy does it — soft bump!", 1.6);
      } else if (ev.type === "tug") {
        world.triggerTug(sim.x, sim.z);
        tugTimer = 4.5;
        tugEl.hidden = false;
        tugEl.textContent = "Friendly tug topped up your tank! Finish for one star.";
        audio.tug();
        flashMsg("Friendly tug topped up your tank — finish for one star.", 4.5);
      } else if (ev.type === "finish") {
        onFinish();
      }
    }
  }

  function getInput() {
    if (pointer.active && pointer.world) {
      const dx = pointer.world.x - sim.x, dz = pointer.world.z - sim.z, d = Math.hypot(dx, dz);
      const desired = Math.atan2(dx, -dz), err = wrap(desired - sim.heading);
      const steer = clamp(err * 2.6, -1, 1);
      const throttle = d < 4 ? 0 : d < 17 ? 0.25 : Math.abs(err) > 2.2 ? 0.45 : 1;
      return { steer, throttle };
    }
    return { steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), throttle: (keys.up ? 1 : 0) - (keys.down ? 1 : 0) };
  }

  function stepGame(dt) {
    if (phase === "sail" && !chartOpen) {
      const input = getInput();
      sim._steer = input.steer;
      sim._accel = input.throttle * 4.6 - sim.speed * 0.22;
      sim.step(dt, input);
      advanceCourse();
      if (!homecomingPlayed && sim.pending.length === 0 && !sim.finished) {
        const hp = cellCenter(bay.home), hd = Math.hypot(hp.x - sim.x, hp.z - sim.z);
        if (hd < 48) {
          homecomingPlayed = true;
          if (world.celebrate) world.celebrate(false);
          audio.horn(true);
          flashMsg("Harbour lights are on — bring her in!", 3);
        }
      }
      drainEvents();
      if (sim.finished && phase !== "win") onFinish();
      audio.engine(input.throttle > 0 ? input.throttle : 0.12, sim.speed / 12);
    } else {
      sim._steer = 0; sim._accel = 0;
      audio.engine(0.04, 0);
    }
    if (hintUntil && clockT > hintUntil) { hintCells = []; hintUntil = 0; world.setPlan(course, hintCells); }
    if (tugTimer > 0) {
      tugTimer -= dt;
      if (tugTimer <= 0) { world.endTug(); tugEl.hidden = true; }
    }
    const raw = themeRaw();
    if (raw.gulls && phase !== "win") {
      gullIn -= dt;
      if (gullIn <= 0) { gullIn = 5 + Math.random() * 7; audio.gull(); }
    }
    if (themeName === "night" && phase !== "win") {
      fogIn -= dt;
      if (fogIn <= 0) { fogIn = 14 + Math.random() * 10; audio.foghorn(); }
    }
    if (themeName === "storm" && !reduceMotion && phase !== "win") {
      thunderIn -= dt;
      if (thunderIn <= 0) { thunderIn = 7 + Math.random() * 6; audio.thunder(); }
    }
  }

  function advanceCourse() {
    courseIdx = advanceCourseIndex(course, courseIdx, sim.x, sim.z);
  }
  function nextTarget() {
    if (course.length) {
      const idx = Math.min(courseIdx, course.length - 1);
      const p = cellCenter(course[idx]);
      return { x: p.x, z: p.z, label: idx === course.length - 1 && course[idx] === bay.home ? "Home" : `Buoy ${idx + 1}` };
    }
    if (sim.pending.length) {
      let best = sim.pending[0], bd = Infinity;
      for (const c of sim.pending) { const p = cellCenter(c), d = Math.hypot(p.x - sim.x, p.z - sim.z); if (d < bd) { bd = d; best = c; } }
      const p = cellCenter(best);
      return { x: p.x, z: p.z, label: "Swimmer" };
    }
    const p = cellCenter(bay.home);
    return { x: p.x, z: p.z, label: "Home" };
  }
  let lastHud = {};
  function updateHud(force) {
    if (phase === "win") {
      if (force) { hud.msg.textContent = ""; }
      return;
    }
    const fuel = Math.max(0, Math.floor(sim.fuel + 1e-6));
    const fuelKey = `${fuel}|${sim.tank}|${bay.best}`;
    if (force || lastHud.fuel !== fuelKey) {
      lastHud.fuel = fuelKey;
      hud.fuelNum.textContent = `${fuel} / ${sim.tank}`;
      hud.fill.style.width = clamp(sim.fuel / sim.tank * 100, 0, 100) + "%";
      hud.fill.classList.toggle("low", sim.fuel < sim.tank * 0.2);
      hud.mark.style.left = clamp(bay.best / sim.tank * 100, 0, 100) + "%";
    }
    const left = sim.pending.length, aboard = sim.swimmersAboard;
    const swimKey = `${left}|${aboard}`;
    if (force || lastHud.swim !== swimKey) {
      lastHud.swim = swimKey;
      hud.swimNum.textContent = left ? `${left} left` : "All aboard";
      hud.swimSub.textContent = `${aboard} aboard`;
    }
    const tgt = nextTarget();
    const dx = tgt.x - sim.x, dz = tgt.z - sim.z, dist = Math.hypot(dx, dz);
    const rel = wrap(Math.atan2(dx, -dz) - sim.heading);
    const compKey = `${tgt.label}|${Math.round(dist)}|${rel.toFixed(2)}`;
    if (force || lastHud.comp !== compKey) {
      lastHud.comp = compKey;
      hud.arrow.style.transform = `rotate(${rel}rad)`;
      hud.next.textContent = tgt.label;
      hud.dist.textContent = `${Math.round(dist / 5) * 5} m`;
    }
    let msg;
    if (clockT < msgUntil && msgText) msg = msgText;
    else if (phase === "plan" || chartOpen) msg = planComplete() ? "Course ready! Press Enter or Set sail." : planCost() > tankLeft() ? "That course needs more fuel than the tank." : "Plan a course on the chart, or set sail and steer freely.";
    else if (sim.slowHint) msg = "Slow down to pick up the swimmer!";
    else if (sim.nearSwimmer >= 0) msg = "Glide in slowly to pick them up.";
    else if (sim.pending.length === 0) msg = "Everyone aboard! Head for the harbour.";
    else if (sim.fuel < sim.tank * 0.2) msg = "Fuel is getting low — plan a calm way home.";
    else {
      const tc = course.length ? course[Math.min(courseIdx, course.length - 1)] : nearestOpenCell(bay, tgt.x, tgt.z);
      const roughAhead = bay.map[tc] === "~" || bay.map[nearestOpenCell(bay, sim.x, sim.z)] === "~";
      msg = roughAhead ? "Rough water — 3 fuel a square!" : "Follow the lit buoys or steer freely.";
    }
    if (force || lastHud.msg !== msg) { lastHud.msg = msg; hud.msg.textContent = msg; }
    if (force || lastHud.chart !== chartOpen) {
      lastHud.chart = chartOpen;
      chartBtn.setAttribute("aria-pressed", String(chartOpen));
      chartBtn.setAttribute("aria-label", chartOpen ? "Close chart" : "Open chart");
    }
  }
  function updateMini(dt) {
    miniAcc += dt;
    if (miniAcc < 0.12) return;
    miniAcc = 0;
    const startCell = course.length ? (phase === "plan" ? bay.home : nearestOpenCell(bay, sim.x, sim.z)) : bay.home;
    drawChart(miniCanvas, { bay, theme: themeRaw(), plan: [startCell, ...course], pending: sim.pending, boat: { x: sim.x, z: sim.z, heading: sim.heading }, hoverCell: -1, hintCells, mini: true, planning: false, level, islandInfo: (lv, c) => islandInfo(lv, c) });
  }

  function adaptQuality(dt) {
    qAccum += dt; qFrames++;
    if (qAccum >= 1.2) {
      const fps = qFrames / qAccum;
      stats.fps = stats.fps ? stats.fps * 0.35 + fps * 0.65 : fps;
      if (fps < 24 && quality > 0) { quality--; world.setQuality(quality); qGood = 0; }
      else if (fps > 48 && quality < 2) { qGood += qAccum; if (qGood > 4) { quality++; world.setQuality(quality); qGood = 0; } }
      else qGood = 0;
      qAccum = 0; qFrames = 0;
    }
  }

  function frame(ts) {
    raf = 0;
    if (stopped || paused || hidden || dialogOpen) return;
    if (!root.isConnected) { stop(); return; }
    const raw = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    const dt = Math.min(0.25, Math.max(0.001, raw));
    clockT += dt;
    stepGame(dt);
    const mode = phase === "sail" && !chartOpen ? "chase" : "orbit";
    world.update(dt, clockT, sim, mode);
    world.render();
    const st = world.getStats();
    stats.calls = st.calls; stats.triangles = st.triangles;
    adaptQuality(Math.min(0.5, raw));
    hudAcc += dt;
    if (hudAcc > 0.08) { hudAcc = 0; updateHud(false); }
    updateMini(dt);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() {
    if (stopped || paused || hidden || dialogOpen || raf) return;
    lastTs = 0;
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  function setPaused(p) {
    if (p === paused) return;
    paused = p;
    if (paused) { stopLoop(); audio.suspend(); clearKeys(); }
    else if (!hidden && !dialogOpen) { startLoop(); audio.resume(); }
    syncActive();
  }
  function checkDialog() {
    const open = !!document.querySelector("dialog[open]");
    if (open === dialogOpen) return;
    dialogOpen = open;
    if (open) { stopLoop(); audio.suspend(); clearKeys(); }
    else if (!paused && !hidden) { startLoop(); audio.resume(); }
    syncActive();
  }
  function onVisibility() {
    hidden = !!document.hidden;
    if (hidden) { stopLoop(); audio.suspend(); clearKeys(); }
    else if (!paused && !dialogOpen) { startLoop(); audio.resume(); }
    syncActive();
  }

  function onKeyDown(e) {
    if (stopped || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector("dialog[open]")) return;
    audio.unlock();
    const k = e.key;
    const planning = phase === "plan" || chartOpen;
    const lower = k.toLowerCase();
    if (lower === "arrowup" || lower === "w") {
      if (planning) { e.preventDefault(); planArrow(0, -1); } else { keys.up = true; e.preventDefault(); }
      return;
    }
    if (lower === "arrowdown" || lower === "s") {
      if (planning) { e.preventDefault(); planArrow(0, 1); } else { keys.down = true; e.preventDefault(); }
      return;
    }
    if (lower === "arrowleft" || lower === "a") {
      if (planning) { e.preventDefault(); planArrow(-1, 0); } else { keys.left = true; e.preventDefault(); }
      return;
    }
    if (lower === "arrowright" || lower === "d") {
      if (planning) { e.preventDefault(); planArrow(1, 0); } else { keys.right = true; e.preventDefault(); }
      return;
    }
    if (k === "Enter" || k === " ") {
      if (planning) { e.preventDefault(); startSailing(); }
      else if (k === " " && phase === "sail" && !chartOpen && !e.repeat) {
        e.preventDefault();
        audio.horn();
        if (world.horn) world.horn();
      }
      return;
    }
    if (lower === "c") { e.preventDefault(); toggleChart(); return; }
    if (lower === "h") { e.preventDefault(); doHint(); return; }
    if (lower === "u") { e.preventDefault(); planUndo(); return; }
    if (lower === "r") { e.preventDefault(); restartMission(); return; }
    if (lower === "m") { e.preventDefault(); toggleSound(); return; }
    if (/^[1-4]$/.test(k)) { e.preventDefault(); resetMission(+k - 1); return; }
  }
  function onKeyUp(e) {
    const lower = e.key.toLowerCase();
    if (lower === "arrowup" || lower === "w") keys.up = false;
    else if (lower === "arrowdown" || lower === "s") keys.down = false;
    else if (lower === "arrowleft" || lower === "a") keys.left = false;
    else if (lower === "arrowright" || lower === "d") keys.right = false;
  }
  function onBlur() { clearKeys(); }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    raycaster.setFromCamera(ndc, world.camera);
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    if (d.y >= -0.001) { pointer.world = null; return; }
    const t = -o.y / d.y;
    pointer.world = { x: clamp(o.x + d.x * t, -146, 146), z: clamp(o.z + d.z * t, -146, 146) };
  }
  function onCanvasDown(e) {
    if (phase !== "sail" || chartOpen || e.button > 0) return;
    audio.unlock();
    pointer.active = true; pointer.id = e.pointerId;
    updatePointer(e);
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  }
  function onPointerMove(e) {
    if (!pointer.active || e.pointerId !== pointer.id) return;
    updatePointer(e);
  }
  function onPointerUp(e) {
    if (!pointer.active || e.pointerId !== pointer.id) return;
    pointer.active = false; pointer.id = null; pointer.world = null;
  }
  function chartCellFromEvent(e) {
    const rect = chartCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(1, rect.width) * 330;
    const y = (e.clientY - rect.top) / Math.max(1, rect.height) * 330;
    const pad = 20, cell = (330 - pad * 2) / 6;
    const col = Math.floor((x - pad) / cell), row = Math.floor((y - pad) / cell);
    if (col < 0 || col > 5 || row < 0 || row > 5) return -1;
    return row * 6 + col;
  }
  function onChartDown(e) {
    if (phase === "win") return;
    audio.unlock();
    const c = chartCellFromEvent(e);
    if (c >= 0) planEdit(c);
    e.preventDefault();
  }
  function onChartMove(e) {
    if (phase === "win") return;
    const c = chartCellFromEvent(e);
    if (c !== hoverCell) { hoverCell = c; updatePlanUI(); }
  }
  function onChartLeave() { if (hoverCell !== -1) { hoverCell = -1; updatePlanUI(); } }
  function onClick(e) {
    const b = e.target.closest("[data-act],[data-mission]");
    if (!b || !shell.contains(b)) return;
    audio.unlock();
    if (b.dataset.mission != null) { resetMission(+b.dataset.mission); audio.click(); return; }
    const act = b.dataset.act;
    if (act === "sound") toggleSound();
    else if (act === "chart") toggleChart();
    else if (act === "hint") doHint();
    else if (act === "undo") planUndo();
    else if (act === "reset") restartMission();
    else if (act === "sail") startSailing();
    else if (act === "next") nextMission();
    else if (act === "again") restartMission();
    else if (act === "backchart") resetMission(level);
  }

  on(window, "keydown", onKeyDown);
  on(window, "keyup", onKeyUp);
  on(window, "blur", onBlur);
  on(canvas, "pointerdown", onCanvasDown);
  on(window, "pointermove", onPointerMove);
  on(window, "pointerup", onPointerUp);
  on(window, "pointercancel", onPointerUp);
  on(chartCanvas, "pointerdown", onChartDown);
  on(chartCanvas, "pointermove", onChartMove);
  on(chartCanvas, "pointerleave", onChartLeave);
  on(shell, "click", onClick);
  on(document, "visibilitychange", onVisibility);
  on(window, "resize", resize);
  let ro = null;
  if (globalThis.ResizeObserver) { ro = new ResizeObserver(() => resize()); ro.observe(shell); cleanups.push(() => ro.disconnect()); }
  let mo = null;
  if (globalThis.MutationObserver && document.body) {
    mo = new MutationObserver(checkDialog);
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
    cleanups.push(() => mo.disconnect());
  }
  function onContextLost(e) {
    e.preventDefault();
    if (lostTimer || stopped) return;
    lostTimer = later(() => {
      lostTimer = 0;
      if (stopped) return;
      const cb = onFail;
      stop();
      if (cb) cb("webglcontextlost");
    }, 900);
  }
  function onContextRestored() {
    if (lostTimer) { clearTimeout(lostTimer); timers.delete(lostTimer); lostTimer = 0; }
    lastTs = 0;
  }
  on(canvas, "webglcontextlost", onContextLost);
  on(canvas, "webglcontextrestored", onContextRestored);

  function resize() {
    const r = shell.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    world.resize(w, h);
  }

  Object.defineProperty(globalThis, "__rescueStats", {
    configurable: true,
    get() { return Object.freeze({ fps: Math.round(stats.fps * 10) / 10, calls: stats.calls, triangles: stats.triangles, quality: ["low", "medium", "high"][quality] }); }
  });
  Object.defineProperty(globalThis, "__rescueState", {
    configurable: true,
    get() {
      return Object.freeze({
        level, phase, chartOpen, paused, hidden, dialogOpen, finished: sim.finished, tugUsed: sim.tugUsed,
        fuel: sim.fuel, fuelBurned: sim.fuelBurned, pending: sim.pending.slice(), rescued: sim.rescued.slice(),
        x: sim.x, z: sim.z, heading: sim.heading, speed: sim.speed, course: course.slice(), plan: plan.slice(),
        stars: sim.stars, quality: ["low", "medium", "high"][quality], active: !!lastActive, winShown
      });
    }
  });

  updateSoundBtn();
  resetMission(0);
  resize();
  ready = true;
  syncActive();
  startLoop();

  function stop() {
    if (stopped) return;
    stopped = true;
    stopLoop();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    if (lostTimer) { clearTimeout(lostTimer); lostTimer = 0; }
    cleanups.forEach(fn => { try { fn(); } catch {} });
    cleanups.length = 0;
    audio.destroy();
    try { world.dispose(); } catch {}
    try { shell.remove(); } catch {}
    try { styleLink.remove(); } catch {}
    try { delete globalThis.__rescueStats; } catch {}
    try { delete globalThis.__rescueState; } catch {}
    lastActive = false;
    try { if (onActive) onActive(false); } catch {}
  }
  stop.pause = () => setPaused(true);
  stop.resume = () => setPaused(false);
  stop.toggle = () => setPaused(!paused);
  return stop;
}
