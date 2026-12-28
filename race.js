(() => {
"use strict";
const SEG = 200, DRAW = 110, CAM = 1000, DEPTH = .84, ROAD = 2000, TOP = 12600, LENGTH = 2700;
const TRACKS = {
  city: { name: "Neon City", emoji: "🌃", sky: ["#1b1147", "#7a2b8f"], grass: ["#181338", "#1e1848"], road: ["#3a3658", "#353152"], edge: ["#ff3ea5", "#fff"], line: "#ffe66b", side: "tower", curve: 1 },
  desert: { name: "Dino Canyon", emoji: "🦖", sky: ["#ff8c42", "#ffe29a"], grass: ["#d99a4e", "#cf8f44"], road: ["#75665c", "#6d5e55"], edge: ["#c0392b", "#fff"], line: "#fff", side: "cactus", curve: 1.35 },
  space: { name: "Galaxy Road", emoji: "🪐", sky: ["#05021a", "#1c2f7a"], grass: ["#0a0726", "#0e0a30"], road: ["#4a3fb5", "#4338a6"], edge: ["#23e6d5", "#c6ff4a"], line: "#ff7cc4", side: "planet", curve: 1.7 }
};
const PAINT = { red: "#ff3b3b", blue: "#2f8bff", green: "#38c95c", gold: "#ffc531" };
const RIVALS = [
  { color: "#b26bff", pace: .94, corner: .96, start: 5, x: -.55 },
  { color: "#ff8fd0", pace: .93, corner: .98, start: 10, x: .55 },
  { color: "#23e6d5", pace: .92, corner: .94, start: 15, x: 0 },
  { color: "#ff9a3d", pace: .91, corner: .97, start: 20, x: -.55 },
  { color: "#f4f4f4", pace: .90, corner: .91, start: 25, x: .55 }
];
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ordinal = n => ["1st", "2nd", "3rd", "4th", "5th", "6th"][n - 1] || `${n}th`;

function build(track) {
  const segs = []; let y = 0;
  const add = (n, curve, hill) => {
    const y0 = y, y1 = y + hill * SEG, dir = Math.sign(curve), amp = Math.min(1, Math.abs(curve) / 4.5 * 1.15);
    for (let i = 0; i < n; i++) {
      const t = i / n, ease = Math.sin(Math.PI * t);
      y = mix(y0, y1, (1 - Math.cos(Math.PI * t)) / 2);
      segs.push({ y, curve: curve * ease * track.curve, line: curve ? dir * (.26 - .81 * Math.sin(Math.PI * t)) * amp : 0, items: [] });
    }
    y = y1;
  };
  add(70, 0, 0);
  while (segs.length < LENGTH + DRAW + 200) add(60 + Math.random() * 90 | 0, (Math.random() * 2 - 1) * 4.5, segs.length > LENGTH - 150 ? 0 : (Math.random() * 2 - 1) * 26);
  const raw = segs.map(s => s.line);
  for (let i = 0; i < segs.length; i++) {
    let sum = 0, w = 0;
    for (let k = -8; k <= 8; k++) { const j = i + k; if (j >= 0 && j < raw.length) { const ww = 9 - Math.abs(k); sum += raw[j] * ww; w += ww; } }
    segs[i].line = sum / w;
  }
  for (let i = 0; i < segs.length; i += 7) for (const s of [-1, 1]) if (Math.random() < .75) segs[i].items.push({ kind: track.side, x: s * (1.35 + Math.random() * 1.6), v: Math.random() });
  for (let i = 90; i < LENGTH - 60; i += 26 + Math.random() * 22 | 0) {
    const x = [-.62, 0, .62][Math.random() * 3 | 0], r = Math.random();
    if (r < .62) for (let k = 0; k < 4; k++) segs[i + k * 4].items.push({ kind: "star", x });
    else { segs[i].items.push({ kind: "cone", x }); if (Math.random() < .5) segs[i].items.push({ kind: "cone", x: x > .3 ? 0 : x + .62 }); }
  }
  return segs;
}
function car(g, x, y, w, color, tilt = 0, flame = false, brake = false) {
  g.save(); g.translate(x, y); g.rotate(tilt * .06); const u = w / 100;
  g.fillStyle = "#0006"; g.beginPath(); g.ellipse(0, 0, 56 * u, 8 * u, 0, 0, 7); g.fill();
  if (flame) for (const s of [-1, 1]) { g.fillStyle = "#ff9a3d"; g.beginPath(); g.moveTo(s * 24 * u - 9 * u, -12 * u); g.lineTo(s * 24 * u, (14 + Math.random() * 22) * u); g.lineTo(s * 24 * u + 9 * u, -12 * u); g.fill(); }
  const box = (c, a, b, ww, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(a * u, b * u, ww * u, h * u, r * u); g.fill(); };
  box("#15121f", -48, -24, 20, 24, 5); box("#15121f", 28, -24, 20, 24, 5);
  box(color, -46, -40, 92, 28, 9); box(color, -34, -62, 68, 30, 12); box("#bfe9ff", -27, -57, 54, 17, 7);
  box("#15121f", -50, -70, 100, 7, 3);
  if (brake) { g.fillStyle = "#ff2d2d55"; g.beginPath(); g.ellipse(0, -30 * u, 54 * u, 16 * u, 0, 0, 7); g.fill(); }
  box(brake ? "#ff6b6b" : "#ff2d2d", -42, -34, 18, 8, 3); box(brake ? "#ff6b6b" : "#ff2d2d", 24, -34, 18, 8, 3); box("#fff", -13, -32, 26, 12, 3);
  g.restore();
}
const PROPS = {
  tower(g, x, y, u, v) { const w = 620 * u, h = (900 + v * 1500) * u; g.fillStyle = v > .5 ? "#2b1f66" : "#1f2f6b"; g.fillRect(x - w / 2, y - h, w, h); if (w < 7) return; g.fillStyle = v > .5 ? "#ffe66b" : "#23e6d5"; for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) if ((i * 7 + j * 3 + (v * 9 | 0)) % 3) g.fillRect(x - w * .36 + i * w * .28, y - h * .94 + j * h * .15, w * .16, h * .07); },
  cactus(g, x, y, u, v) { if (v > .82) { g.fillStyle = "#a9552b"; g.beginPath(); g.moveTo(x - 600 * u, y); g.lineTo(x - 380 * u, y - 900 * u); g.lineTo(x + 380 * u, y - 900 * u); g.lineTo(x + 600 * u, y); g.fill(); return; } g.strokeStyle = "#3f9b4b"; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = Math.max(1, 130 * u); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 700 * u); g.moveTo(x, y - 260 * u); g.lineTo(x - 230 * u, y - 260 * u); g.lineTo(x - 230 * u, y - 500 * u); g.moveTo(x, y - 180 * u); g.lineTo(x + 230 * u, y - 180 * u); g.lineTo(x + 230 * u, y - 430 * u); g.stroke(); },
  planet(g, x, y, u, v) { const r = (160 + v * 260) * u, cy = y - 700 * u; g.fillStyle = ["#ff7cc4", "#ffc531", "#7dff9b", "#6db8ff"][v * 4 | 0]; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); g.strokeStyle = "#ffffffaa"; g.lineWidth = Math.max(1, 34 * u); g.beginPath(); g.ellipse(x, cy, r * 1.6, r * .4, -.3, 0, 7); g.stroke(); },
  star(g, x, y, u) { const r = 150 * u, cy = y - 230 * u; g.fillStyle = "#ffe03a"; g.strokeStyle = "#b06a00"; g.lineWidth = Math.max(1, 20 * u); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); },
  cone(g, x, y, u) { g.fillStyle = "#ff6a1a"; g.beginPath(); g.moveTo(x - 150 * u, y); g.lineTo(x, y - 400 * u); g.lineTo(x + 150 * u, y); g.fill(); g.fillStyle = "#fff"; g.fillRect(x - 85 * u, y - 210 * u, 170 * u, 60 * u); g.fillStyle = "#c94500"; g.fillRect(x - 190 * u, y - 40 * u, 380 * u, 40 * u); }
};
let ac;
const wake = () => { try { ac = ac || new AudioContext(); if (ac.state === "suspended") ac.resume().catch(() => {}); } catch { /* no sound on this device */ } };
function blip(on, f, to, len) {
  if (!on) return;
  try { wake(); const o = ac.createOscillator(), v = ac.createGain(); o.type = "square"; o.frequency.setValueAtTime(f, ac.currentTime); o.frequency.exponentialRampToValueAtTime(to, ac.currentTime + len); v.gain.setValueAtTime(.05, ac.currentTime); v.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len); o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + len); } catch { /* no sound on this device */ }
}

const CSS = `
.rw-race{position:relative;overflow:hidden;border:4px solid #6d5fb3;border-radius:22px;background:#000;outline:none}
.rw-race canvas{display:block;width:100%;height:min(58vh,560px)}
.rw-hud{position:absolute;inset:8px 8px auto;display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:900;font-size:1rem;pointer-events:none}
.rw-hud .rw-pill{padding:3px 10px;border-radius:99px;background:#0b0820d9;border:2px solid #ffffff22;white-space:nowrap}
.rw-hud .rw-pill.rw-ready{background:var(--orange);color:var(--ink);border-color:#fff}
.rw-pause-btn{pointer-events:auto;display:grid;place-items:center;width:40px;height:40px;padding:0;border:2px solid #ffffff44;border-radius:50%;background:#0b0820d9;color:#fff;font-size:1.1rem;line-height:1;touch-action:manipulation}
.rw-pause-btn:hover{background:#2b2450}
.rw-pause-btn[aria-pressed=true]{background:var(--lime);color:var(--ink);border-color:var(--ink)}
.rw-coach{position:absolute;left:50%;top:60px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100% - 24px);padding:6px 12px 6px 8px;border-radius:14px;background:#0b0820e6;border:2px solid #ffffff2e;color:#fff;font-weight:800;font-size:.95rem;line-height:1.25;pointer-events:none;box-shadow:0 4px 0 #0006;transition:border-color .15s,background .15s}
.rw-coach b{flex:none;padding:2px 8px;border-radius:9px;background:var(--cyan);color:var(--ink);font:400 .72rem/1.4 Bungee,Nunito,sans-serif;letter-spacing:.02em}
.rw-coach[data-tone=warn]{border-color:var(--pink);background:#2a0b22ee}
.rw-coach[data-tone=warn] b{background:var(--pink);color:#fff}
.rw-coach[data-tone=good]{border-color:var(--lime)}
.rw-coach[data-tone=good] b{background:var(--lime)}
.rw-coach[data-tone=turbo]{border-color:var(--orange);background:#2a160bee}
.rw-coach[data-tone=turbo] b{background:var(--orange)}
.rw-count{font-size:clamp(4rem,14vw,6rem)}
.rw-pause{position:absolute;inset:0;display:grid;place-items:center;padding:16px;background:#0b0820cc;backdrop-filter:blur(3px);z-index:5}
.rw-pause[hidden]{display:none}
.rw-pause-card{width:min(100%,360px);padding:20px;border:4px solid var(--ink);border-radius:24px;background:var(--paper);color:var(--ink);text-align:center;box-shadow:0 8px 0 #0008}
.rw-pause-card h2{font-size:1.6rem;margin-bottom:6px}
.rw-pause-card p{margin:0 0 10px;font-weight:700;color:#3d3566}
.rw-pause-keys{display:inline-block;margin-bottom:14px;padding:6px 10px;border-radius:12px;background:#ece5ff;color:#3d3566;font-size:.85rem;font-weight:800}
.rw-resume{width:100%}
.rw-pads{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-top:12px}
.rw-pad{min-height:78px;border:4px solid var(--ink);border-radius:20px;background:#fff;color:var(--ink);font-size:1.9rem;font-weight:900;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;box-shadow:0 4px 0 #0007;transition:transform .08s,background .08s}
.rw-pad:active,.rw-pad.is-down{transform:translateY(3px);box-shadow:0 1px 0 #0007;background:var(--lime)}
.rw-brake{background:#ffd7e6;color:#7a103f;font:400 .95rem/1.1 Bungee,Nunito,sans-serif}
.rw-brake.is-down{background:var(--pink);color:#fff}
.rw-brake.rw-hint{animation:rw-pulse .55s ease-in-out infinite alternate;border-color:var(--pink);background:var(--pink);color:#fff}
.rw-turbo{background:var(--orange);color:var(--ink);font:400 .95rem/1.1 Bungee,Nunito,sans-serif}
.rw-turbo:disabled{background:#453a78;color:#a99fd6;box-shadow:none;opacity:.85}
.rw-turbo.rw-ready{animation:rw-pulse .55s ease-in-out infinite alternate;background:var(--orange);color:var(--ink)}
.rw-turbo.is-down{background:var(--lime)}
.rw-keys{margin:10px 0 0;text-align:center;color:#c5bcf0;font-size:.82rem;font-weight:700}
.rw-keys kbd{display:inline-block;padding:1px 6px;border-radius:6px;background:#2b2450;border:1px solid #6d5fb3;color:#fff;font:800 .78rem Nunito,sans-serif}
@keyframes rw-pulse{from{filter:brightness(1)}to{filter:brightness(1.25)}}
@media(max-width:520px){
  .rw-pads{grid-template-columns:1fr 1fr;gap:8px}
  .rw-pad{min-height:68px}
  .rw-hud{font-size:.86rem;gap:4px}
  .rw-hud .rw-pill{padding:2px 8px}
  .rw-coach{top:54px;font-size:.82rem;padding:5px 9px 5px 6px}
  .rw-coach b{font-size:.62rem;padding:2px 6px}
  .rw-pause-btn{width:34px;height:34px;font-size:.95rem}
}
@media(prefers-reduced-motion:reduce){
  .rw-brake.rw-hint,.rw-turbo.rw-ready{animation:none}
}`;

// Runs one race inside `root`; returns a function that stops it.
function start(root, { track: id, paint, sound, done }) {
  const T = TRACKS[id], segs = build(T), keys = { l: false, r: false, brake: false };
  const brakeDecel = TOP * 1.7, accel = TOP * .42;
  const cornerSpeed = curve => TOP * clamp(1 - .06 * Math.abs(curve / T.curve), .6, 1);
  root.innerHTML = `<style>${CSS}</style>
    <div class="race rw-race" tabindex="-1">
      <canvas aria-label="Racing game. Steer with left and right arrows, hold down to brake for bends, press space for turbo, and press P to pause." role="img"></canvas>
      <div class="hud rw-hud"><span id="r-pos" class="rw-pill">🏁 6th of 6</span><span id="r-time" class="rw-pill">⏱ 0.0</span><span id="r-star" class="rw-pill">⭐ 0/8</span><button class="rw-pause-btn" id="r-pause" type="button" aria-label="Pause race" aria-pressed="false">⏸</button></div>
      <div class="track-bar" aria-hidden="true"><i id="r-prog"></i></div>
      <div class="rw-coach" data-tone="info"><b>Coach</b><span id="r-tip" role="status" aria-live="polite">Get ready!</span></div>
      <div id="r-count" class="rw-count" aria-live="polite"></div>
      <div class="rw-pause" id="r-pause-panel" hidden role="dialog" aria-modal="true" aria-labelledby="r-pause-title">
        <div class="rw-pause-card"><h2 id="r-pause-title">Paused</h2><p>Your race clock is frozen. Take a breath, then go again.</p><div class="rw-pause-keys">← → steer · ↓ brake · Space turbo · P resume</div><button class="btn rw-resume" id="r-resume" type="button">Resume race</button></div>
      </div>
    </div>
    <div class="pads rw-pads">
      <button class="pad rw-pad rw-left" data-pad="l" type="button" aria-label="Steer left">◀</button>
      <button class="pad rw-pad rw-right" data-pad="r" type="button" aria-label="Steer right">▶</button>
      <button class="pad rw-pad rw-brake" data-pad="brake" type="button" aria-label="Brake, hold for bends">BRAKE</button>
      <button class="pad fire rw-pad rw-turbo" data-pad="b" type="button" aria-label="Turbo, collect 8 stars to fill" disabled>TURBO</button>
    </div>
    <p class="rw-keys"><kbd>←</kbd> <kbd>→</kbd> steer · <kbd>↓</kbd> brake · <kbd>Space</kbd> turbo · <kbd>P</kbd> pause</p>`;
  const cv = root.querySelector("canvas"), g = cv.getContext("2d"), el = k => root.querySelector("#r-" + k);
  const raceEl = root.querySelector(".rw-race"), fire = root.querySelector(".rw-turbo"), brakeBtn = root.querySelector(".rw-brake");
  const pauseBtn = root.querySelector("#r-pause"), pausePanel = root.querySelector("#r-pause-panel"), resumeBtn = root.querySelector("#r-resume");
  const coachBox = root.querySelector(".rw-coach"), coachEl = root.querySelector("#r-tip"), styleEl = root.querySelector("style");
  let W, H, raf = 0, pos = 0, x = 0, speed = 0, time = 0, wait = 3.6, stars = 0, fuel = 0, boost = 0, bump = 0, tilt = 0, over = false, paused = false, stopped = false, last = performance.now(), shown = "", bg = 0, sliding = false, offroad = false, tipKey = "", tipLock = 0, eventTip = null, lastPlace = 6, turboState = "";
  const cars = RIVALS.map(r => ({ ...r, z: r.start * SEG, x: r.x, speed: 0, boost: 0, boostCd: 0 }));
  const at = z => segs[clamp(Math.floor(z / SEG), 0, segs.length - 1)];
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.max(1, Math.round(W * d)); cv.height = Math.max(1, Math.round(H * d)); g.setTransform(d, 0, 0, d, 0, 0); };
  const syncTurbo = () => {
    const ready = fuel >= 8 && wait <= 0 && !paused && !over && boost <= 0;
    const state = boost > 0 ? "boost" : ready ? "ready" : "off";
    if (state === turboState) return;
    turboState = state;
    fire.disabled = state !== "ready";
    fire.classList.toggle("rw-ready", state === "ready");
    fire.textContent = state === "boost" ? "BOOST!" : "TURBO";
    fire.setAttribute("aria-label", state === "boost" ? "Turbo boosting" : state === "ready" ? "Turbo ready" : "Turbo, collect 8 stars to fill");
    el("star").classList.toggle("rw-ready", fuel >= 8);
  };
  const turbo = () => {
    if (fuel < 8 || wait > 0 || paused || over || boost > 0) return;
    fuel = 0; boost = 2.2; eventTip = { text: "Turbo! Hold your line.", tone: "turbo", time: 1.2 };
    blip(sound, 200, 900, .5); syncTurbo();
  };
  function say(key, text, tone, urgent = false) {
    if (key === tipKey) return;
    if (!urgent && tipLock > 0) return;
    tipKey = key; tipLock = urgent ? 0 : 1;
    coachEl.textContent = text; coachBox.dataset.tone = tone;
  }
  function rivalLine(c) {
    const base = at(c.z).line;
    let best = base, bestScore = -1e9;
    const segNow = clamp(Math.floor(c.z / SEG), 0, segs.length - 1);
    for (const cand of [-.85, -.6, -.35, -.1, .15, .4, .65, .85]) {
      let score = -Math.abs(cand - base) * .8;
      for (let k = 1; k <= 10; k++) {
        const sg = segs[clamp(segNow + k + 3, 0, segs.length - 1)];
        for (const it of sg.items) if (it.kind === "cone" && !it.gone) { const d = Math.abs(it.x - cand); if (d < .45) score -= (.45 - d) * 10; }
      }
      if (score > bestScore) { bestScore = score; best = cand; }
    }
    for (const o of cars) if (o !== c) { const dz = o.z - c.z; if (dz > 0 && dz < SEG * 2.2 && Math.abs(o.x - best) < .5) best = clamp(best + (best >= o.x ? .45 : -.45), -.85, .85); }
    const dzP = pos - c.z;
    if (dzP > 0 && dzP < SEG * 2.2 && Math.abs(x - best) < .5) best = clamp(best + (best >= x ? .45 : -.45), -.85, .85);
    return best;
  }
  function updateRival(c, dt) {
    c.boost = Math.max(0, c.boost - dt); c.boostCd = Math.max(0, c.boostCd - dt);
    const cNow = at(c.z).curve / T.curve, gap = c.z - pos;
    if (c.boost <= 0 && c.boostCd <= 0 && gap < -10 * SEG && Math.abs(cNow) < .6) {
      let straight = true;
      for (let k = 0; k < 16; k += 4) if (Math.abs(at(c.z + k * SEG).curve / T.curve) > .9) straight = false;
      if (straight) { c.boost = 2; c.boostCd = 5; }
    }
    let lim = TOP * c.pace * (c.boost > 0 ? 1.1 : 1);
    for (let k = 0; k <= 60; k += 3) {
      const s = at(c.z + k * SEG), vl = cornerSpeed(s.curve) * c.corner, dist = Math.max(0, k * SEG - SEG * .5);
      lim = Math.min(lim, Math.sqrt(vl * vl + 2 * brakeDecel * dist));
    }
    const rb = gap > 70 * SEG ? .96 : gap < -50 * SEG ? 1.045 : 1;
    lim *= rb;
    if (c.speed < lim) c.speed = Math.min(lim, c.speed + accel * dt);
    else c.speed = Math.max(lim, c.speed - brakeDecel * dt);
    const target = rivalLine(c);
    c.x += clamp(target - c.x, -1.8 * dt, 1.8 * dt);
    c.z = Math.min(LENGTH * SEG + 2000, c.z + c.speed * dt);
  }
  function coach(dt) {
    if (wait > .6) return;
    const cNow = at(pos).curve / T.curve, vLim = cornerSpeed(at(pos).curve), overRatio = speed / vLim - 1;
    let needBrake = false;
    for (let k = 0; k <= 60; k += 3) {
      const s = at(pos + k * SEG), c = s.curve / T.curve;
      if (Math.abs(c) < 1.1) continue;
      const vl = cornerSpeed(s.curve), dist = k * SEG;
      const brakeDist = Math.max(0, (speed * speed - vl * vl) / (2 * brakeDecel));
      if (speed > vl * 1.03 && dist < brakeDist + 30 * SEG) { needBrake = true; break; }
    }
    brakeBtn.classList.toggle("rw-hint", needBrake && !offroad && !sliding);
    const remaining = LENGTH * SEG - pos, nearFinish = remaining < 45 * SEG;
    let rivalAhead = false;
    for (const c of cars) if (c.z > pos && c.z - pos < 4 * SEG && Math.abs(c.x - x) < .55) rivalAhead = true;
    let straight = true;
    for (let k = 0; k <= 30; k += 5) if (Math.abs(at(pos + k * SEG).curve / T.curve) > .9) straight = false;
    if (offroad) { say("offroad", "Off the road! Steer back onto the track.", "warn", true); return; }
    if (sliding || overRatio > .12) { say("slide", "Too fast! Ease off and steer into the bend.", "warn", true); return; }
    if (needBrake) { say("brake", "Bend ahead — hold Brake to slow down!", "warn", true); return; }
    if (eventTip) { say("event:" + eventTip.text, eventTip.text, eventTip.tone, true); return; }
    if (nearFinish) { say("finish", "Finish line ahead — full speed!", "good", false); return; }
    if (Math.abs(cNow) > 1.1) {
      if (Math.abs(x - at(pos).line) > .45) { say("apex", "Aim for the glowing line at the apex.", "info", false); return; }
      say("clean", "Clean line! Power out of the bend.", "good", false); return;
    }
    if (straight) {
      if (boost > 0) { say("boost", "Turbo! Hold your line.", "turbo", false); return; }
      if (fuel >= 8) { say("turbo", "Straight ahead — hit Turbo!", "turbo", false); return; }
      if (fuel >= 5) { say("almost", "Almost full turbo — grab more stars.", "info", false); return; }
      say("stars", "Grab stars on the straight to fill Turbo.", "info", false); return;
    }
    if (rivalAhead) { say("rival", "Rival ahead — slip past on the inside.", "info", false); return; }
    say("line", "Follow the glowing line through the bends.", "info", false);
  }
  function step(dt) {
    if (wait > 0) {
      wait -= dt;
      const n = Math.ceil(wait - .6), t = n > 0 ? String(n) : "GO!";
      if (t !== shown) { shown = t; el("count").textContent = t; blip(sound, n > 0 ? 440 : 880, n > 0 ? 440 : 880, .2); }
      if (wait <= 0) el("count").textContent = "";
      if (wait > .6) { say("countdown", "Steer with ← → or ◀ ▶. Hold ↓ or BRAKE for bends. Space or TURBO on straights.", "info", true); syncTurbo(); return; }
    }
    time += dt; boost = Math.max(0, boost - dt); bump = Math.max(0, bump - dt); tipLock = Math.max(0, tipLock - dt);
    if (eventTip) { eventTip.time -= dt; if (eventTip.time <= 0) eventTip = null; }
    const cNow = at(pos).curve / T.curve, vLim = cornerSpeed(at(pos).curve), braking = keys.brake;
    if (!sliding && speed > vLim * 1.02) sliding = true;
    let overRatio = Math.max(0, speed / vLim - 1);
    const topGoal = boost > 0 ? TOP * 1.24 : TOP;
    if (sliding) {
      if (braking) speed = Math.max(0, speed - brakeDecel * dt);
      else speed = Math.max(vLim * .78, speed - TOP * 2.2 * Math.max(.15, overRatio) * dt);
    } else if (braking) speed = Math.max(0, speed - brakeDecel * dt);
    else if (speed < topGoal) speed = Math.min(topGoal, speed + accel * (boost > 0 ? 1.6 : 1) * dt);
    else speed = Math.max(topGoal, speed - brakeDecel * dt);
    if (sliding && speed <= vLim * .88) sliding = false;
    overRatio = Math.max(0, speed / vLim - 1);
    const rate = speed / TOP, steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    tilt = mix(tilt, steer, Math.min(1, dt * 10));
    const steerRate = 2 * clamp(rate, .28, 1.05) * (1 - .7 * Math.min(1, overRatio));
    x += steer * dt * steerRate;
    x += cNow * dt * .26 * rate * rate * (1 + overRatio * 5.5);
    offroad = Math.abs(x) > 1;
    if (offroad) { speed = Math.max(TOP * .26, speed - TOP * 2.4 * dt); bump = Math.max(bump, .1); }
    x = clamp(x, -1.7, 1.7);
    const s0 = Math.floor(pos / SEG);
    pos += speed * dt;
    bg += at(pos).curve * rate * dt * 14;
    for (let i = s0 + 1; i <= Math.floor(pos / SEG); i++) for (const it of segs[i + 4]?.items || []) {
      if (it.gone || Math.abs(it.x - x) > (it.kind === "star" ? .36 : .28)) continue;
      if (it.kind === "star") {
        it.gone = true; stars++;
        if (fuel < 8) { fuel++; if (fuel === 8) eventTip = { text: "Turbo ready! Save it for a straight.", tone: "turbo", time: 1.5 }; }
        blip(sound, 900, 1500, .1);
      } else if (it.kind === "cone") {
        it.gone = true; if (!boost) { speed *= .65; bump = .5; }
        blip(sound, 160, 60, .25); eventTip = { text: "Watch out for cones!", tone: "warn", time: .9 };
      }
    }
    for (const c of cars) updateRival(c, dt);
    for (const c of cars) {
      const d = c.z - pos;
      if (Math.abs(d) < SEG * 1.3 && Math.abs(c.x - x) < .42 && bump <= 0) {
        if (d >= 0) speed = Math.min(speed, c.speed * .85); else c.speed *= .9;
        bump = .35; x += (x > c.x ? 1 : -1) * .12; c.x = clamp(c.x + (c.x > x ? .35 : -.35), -.85, .85);
        blip(sound, 220, 110, .15); eventTip = { text: "Rival close! Steer around them.", tone: "warn", time: .9 };
      }
    }
    const place = 1 + cars.filter(c => c.z > pos).length;
    if (place < lastPlace) { eventTip = { text: `Nice pass! You're in ${ordinal(place)}.`, tone: "good", time: 1.2 }; blip(sound, 660, 990, .12); }
    lastPlace = place;
    coach(dt); syncTurbo();
    if (pos >= LENGTH * SEG && !over) {
      over = true;
      const finalPlace = 1 + cars.filter(c => c.z > pos).length;
      stop();
      done({ track: id, place: finalPlace, time: Math.round(time * 10) / 10, stars });
    }
  }
  function draw() {
    const sky = g.createLinearGradient(0, 0, 0, H * .6); sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = id === "desert" ? "#fff3b0" : "#fff"; if (id === "desert") { g.beginPath(); g.arc(W * .7 - bg % W * .2, H * .2, 34, 0, 7); g.fill(); } else for (let i = 0; i < 50; i++) g.fillRect(((i * 97.3 - bg * .6) % W + W) % W, i * 53.7 % (H * .48), i % 4 ? 1.5 : 3, i % 4 ? 1.5 : 3);
    const b = Math.floor(pos / SEG), frac = pos % SEG / SEG, camY = CAM + mix(at(pos).y, at(pos + SEG).y, frac), pts = []; let cx = 0, dx = -at(pos).curve * frac, low = H;
    for (let n = 0; n < DRAW; n++) {
      const s = segs[b + n]; if (!s) break;
      const z = Math.max(1, (n - frac) * SEG), k = DEPTH / z, q = { s, n, x: W / 2 + k * (cx - x * ROAD) * W / 2 * Math.max(1, H / W * .8), y: H * .5 - k * (s.y - camY) * H * .5, u: k * W / 2 * Math.max(1, H / W * .8), clip: low };
      cx += dx; dx += s.curve; pts.push(q); const p = pts[n - 1];
      if (!p || n < 2 || q.y >= low) continue;
      const alt = Math.floor((b + n) / 3) % 2, rw = ROAD, quad = (c, a1, a2, b1, b2) => { g.fillStyle = c; g.beginPath(); g.moveTo(a1, p.y + 1); g.lineTo(a2, p.y + 1); g.lineTo(b2, q.y); g.lineTo(b1, q.y); g.fill(); };
      const base = n === 2 ? H : Math.min(low, p.y); g.fillStyle = T.grass[alt]; g.fillRect(0, q.y, W, base - q.y + 1);
      quad(T.edge[alt], p.x - rw * 1.1 * p.u, p.x + rw * 1.1 * p.u, q.x - rw * 1.1 * q.u, q.x + rw * 1.1 * q.u);
      quad(b + n >= LENGTH && b + n < LENGTH + 5 ? (n % 2 ? "#fff" : "#111") : T.road[alt], p.x - rw * p.u, p.x + rw * p.u, q.x - rw * q.u, q.x + rw * q.u);
      if (alt) for (const l of [-.33, .33]) quad(T.line, p.x + (l - .012) * rw * p.u, p.x + (l + .012) * rw * p.u, q.x + (l - .012) * rw * q.u, q.x + (l + .012) * rw * q.u);
      const idx = b + n, lineX = segs[idx]?.line || 0;
      if (n > 2 && idx % 5 < 3) {
        quad("rgba(20,16,43,.38)", p.x + (lineX - .062) * rw * p.u, p.x + (lineX + .062) * rw * p.u, q.x + (lineX - .062) * rw * q.u, q.x + (lineX + .062) * rw * q.u);
        quad("rgba(255,255,255,.62)", p.x + (lineX - .028) * rw * p.u, p.x + (lineX + .028) * rw * p.u, q.x + (lineX - .028) * rw * q.u, q.x + (lineX + .028) * rw * q.u);
      }
      low = q.y;
    }
    for (let n = pts.length - 1; n > 1; n--) {
      const q = pts[n], put = f => { g.save(); g.beginPath(); g.rect(0, 0, W, q.clip + 1); g.clip(); f(); g.restore(); };
      if (b + n === LENGTH) put(() => { const w = ROAD * 1.15 * q.u, h = 1500 * q.u; g.fillStyle = "#fff"; g.fillRect(q.x - w, q.y - h, 60 * q.u, h); g.fillRect(q.x + w, q.y - h, 60 * q.u, h); g.fillStyle = "#c6ff4a"; g.fillRect(q.x - w, q.y - h, w * 2 + 60 * q.u, 380 * q.u); g.fillStyle = "#14102b"; g.font = `900 ${300 * q.u}px Bungee,sans-serif`; g.textAlign = "center"; g.fillText("FINISH", q.x, q.y - h + 290 * q.u); });
      for (const it of q.s.items) if (!it.gone && (n > 3 || Math.abs(it.x) < 1.2)) put(() => PROPS[it.kind](g, q.x + it.x * ROAD * q.u, q.y, q.u, it.v));
      for (const c of cars) if (Math.floor(c.z / SEG) === b + n) put(() => car(g, q.x + c.x * ROAD * q.u, q.y, 720 * q.u, c.color, 0, c.boost > 0));
    }
    const me = Math.min(W * .3, 150);
    if (sliding || offroad) { g.save(); for (let i = 0; i < 6; i++) { const a = Math.random() * Math.PI * 2, r = 18 + Math.random() * 26; g.fillStyle = offroad ? "rgba(255,230,180,.35)" : "rgba(255,255,255,.3)"; g.beginPath(); g.arc(W / 2 + Math.cos(a) * r * 1.4, H - 18 + Math.sin(a) * r * .5, 6 + Math.random() * 10, 0, 7); g.fill(); } g.restore(); }
    car(g, W / 2 + tilt * 8, H - 24 + (speed > TOP * .3 ? Math.random() * 2 : 0) + (bump ? Math.sin(bump * 50) * 5 : 0), me, PAINT[paint], tilt, boost > 0, keys.brake || sliding);
    if (boost) { g.strokeStyle = "#ffffff66"; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = Math.random() * 7, r = W * .45; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r, H * .45 + Math.sin(a) * r); g.lineTo(W / 2 + Math.cos(a) * r * 1.4, H * .45 + Math.sin(a) * r * 1.4); g.stroke(); } }
    const place = 1 + cars.filter(c => c.z > pos).length; el("pos").textContent = `🏁 ${ordinal(place)} of 6`; el("time").textContent = `⏱ ${time.toFixed(1)}`; el("star").textContent = `⭐ ${Math.min(8, fuel)}/8`; el("prog").style.width = `${Math.min(100, pos / LENGTH / SEG * 100)}%`;
  }
  function loop(now) { if (over || paused) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; step(dt); if (over) return; draw(); raf = requestAnimationFrame(loop); }
  function setPaused(on) {
    if (over || paused === on) return;
    paused = on; keys.l = keys.r = keys.brake = false;
    root.querySelectorAll(".pad").forEach(p => p.classList.remove("is-down"));
    pauseBtn.setAttribute("aria-pressed", String(on)); pauseBtn.setAttribute("aria-label", on ? "Resume race" : "Pause race");
    pausePanel.hidden = !on;
    if (on) { cancelAnimationFrame(raf); raf = 0; resumeBtn.focus({ preventScroll: true }); }
    else { last = performance.now(); raceEl.focus({ preventScroll: true }); raf = requestAnimationFrame(loop); }
  }
  const interactive = e => e.target && e.target.closest && e.target.closest("input,textarea,select");
  const outsideBtn = e => e.target && e.target.closest && e.target.closest("button,a") && !e.target.closest(".rw-race,.rw-pads");
  const key = (e, on) => {
    if (interactive(e) || outsideBtn(e)) return;
    const k = e.key;
    if (on && (k === "p" || k === "P" || k === "Escape")) { if (e.repeat) return; e.preventDefault(); setPaused(!paused); return; }
    if (paused) { if (on && (k === "Enter" || k === " ")) { e.preventDefault(); setPaused(false); } return; }
    const steer = { ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r" }[k];
    if (steer) { keys[steer] = on; e.preventDefault(); return; }
    if (k === "ArrowDown" || k === "s" || k === "S") { keys.brake = on; e.preventDefault(); return; }
    if (on && (k === " " || k === "ArrowUp" || k === "w" || k === "W")) { e.preventDefault(); if (!e.repeat) turbo(); }
  };
  const down = e => { if (sound) wake(); key(e, true); }, up = e => key(e, false);
  const blur = () => { keys.l = keys.r = keys.brake = false; root.querySelectorAll(".pad").forEach(p => p.classList.remove("is-down")); if (!over && !paused) setPaused(true); };
  const vis = () => { if (document.hidden && !over && !paused) setPaused(true); };
  const cleanups = [];
  const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); cleanups.push(() => t.removeEventListener(ev, fn, opt)); };
  root.querySelectorAll(".pad").forEach(p => {
    const k = p.dataset.pad;
    on(p, "contextmenu", e => e.preventDefault());
    if (k === "b") { on(p, "pointerdown", e => { e.preventDefault(); if (sound) wake(); p.blur(); turbo(); }); return; }
    const set = v => { keys[k] = v; p.classList.toggle("is-down", v); };
    on(p, "pointerdown", e => { e.preventDefault(); if (sound) wake(); p.blur(); try { p.setPointerCapture(e.pointerId); } catch { /* no pointer capture */ } set(true); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(p, t, () => set(false));
  });
  on(pauseBtn, "click", () => setPaused(!paused));
  on(resumeBtn, "click", () => setPaused(false));
  on(window, "keydown", down); on(window, "keyup", up); on(window, "blur", blur); on(window, "resize", size);
  on(document, "visibilitychange", vis);
  function stop() {
    if (stopped) return;
    stopped = true; over = true; cancelAnimationFrame(raf);
    for (const f of cleanups) f();
    if (styleEl && styleEl.remove) styleEl.remove();
  }
  if (sound) wake(); size(); syncTurbo();
  say("countdown", "Steer with ← → or ◀ ▶. Hold ↓ or BRAKE for bends. Space or TURBO on straights.", "info", true);
  raf = requestAnimationFrame(loop);
  return stop;
}
window.RACE = { TRACKS, PAINT, start };
})();
