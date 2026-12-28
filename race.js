(() => {
"use strict";
const SEG = 200, DRAW = 110, CAM = 1000, DEPTH = .84, ROAD = 2000, TOP = 11000, LENGTH = 2700;
const TRACKS = {
  city: { name: "Neon City", emoji: "🌃", sky: ["#1b1147", "#7a2b8f"], grass: ["#181338", "#1e1848"], road: ["#3a3658", "#353152"], edge: ["#ff3ea5", "#fff"], line: "#ffe66b", side: "tower", curve: 1 },
  desert: { name: "Dino Canyon", emoji: "🦖", sky: ["#ff8c42", "#ffe29a"], grass: ["#d99a4e", "#cf8f44"], road: ["#75665c", "#6d5e55"], edge: ["#c0392b", "#fff"], line: "#fff", side: "cactus", curve: 1.35 },
  space: { name: "Galaxy Road", emoji: "🪐", sky: ["#05021a", "#1c2f7a"], grass: ["#0a0726", "#0e0a30"], road: ["#4a3fb5", "#4338a6"], edge: ["#23e6d5", "#c6ff4a"], line: "#ff7cc4", side: "planet", curve: 1.7 }
};
const PAINT = { red: "#ff3b3b", blue: "#2f8bff", green: "#38c95c", gold: "#ffc531" };
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function build(track) {
  const segs = []; let y = 0;
  const add = (n, curve, hill) => { const y0 = y, y1 = y + hill * SEG; for (let i = 0; i < n; i++) { const t = i / n, ease = Math.sin(Math.PI * t); y = mix(y0, y1, (1 - Math.cos(Math.PI * t)) / 2); segs.push({ y, curve: curve * ease * track.curve, items: [] }); } y = y1; };
  add(70, 0, 0);
  while (segs.length < LENGTH + DRAW + 200) add(60 + Math.random() * 90 | 0, (Math.random() * 2 - 1) * 4.5, segs.length > LENGTH - 150 ? 0 : (Math.random() * 2 - 1) * 26);
  for (let i = 0; i < segs.length; i += 7) for (const s of [-1, 1]) if (Math.random() < .75) segs[i].items.push({ kind: track.side, x: s * (1.35 + Math.random() * 1.6), v: Math.random() });
  for (let i = 90; i < LENGTH - 60; i += 26 + Math.random() * 22 | 0) {
    const x = [-.62, 0, .62][Math.random() * 3 | 0], r = Math.random();
    if (r < .62) for (let k = 0; k < 4; k++) segs[i + k * 4].items.push({ kind: "star", x });
    else { segs[i].items.push({ kind: "cone", x }); if (Math.random() < .5) segs[i].items.push({ kind: "cone", x: x > .3 ? 0 : x + .62 }); }
  }
  return segs;
}
function car(g, x, y, w, color, tilt = 0, flame = false) {
  g.save(); g.translate(x, y); g.rotate(tilt * .06); const u = w / 100;
  g.fillStyle = "#0006"; g.beginPath(); g.ellipse(0, 0, 56 * u, 8 * u, 0, 0, 7); g.fill();
  if (flame) for (const s of [-1, 1]) { g.fillStyle = "#ff9a3d"; g.beginPath(); g.moveTo(s * 24 * u - 9 * u, -12 * u); g.lineTo(s * 24 * u, (14 + Math.random() * 22) * u); g.lineTo(s * 24 * u + 9 * u, -12 * u); g.fill(); }
  const box = (c, a, b, ww, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(a * u, b * u, ww * u, h * u, r * u); g.fill(); };
  box("#15121f", -48, -24, 20, 24, 5); box("#15121f", 28, -24, 20, 24, 5);
  box(color, -46, -40, 92, 28, 9); box(color, -34, -62, 68, 30, 12); box("#bfe9ff", -27, -57, 54, 17, 7);
  box("#15121f", -50, -70, 100, 7, 3); box("#ff2d2d", -42, -34, 18, 8, 3); box("#ff2d2d", 24, -34, 18, 8, 3); box("#fff", -13, -32, 26, 12, 3);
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

// Runs one race inside `root`; returns a function that stops it.
function start(root, { track: id, paint, sound, done }) {
  const T = TRACKS[id], segs = build(T), keys = { l: false, r: false };
  root.innerHTML = `<div class="race"><canvas aria-label="Racing game. Steer with the left and right arrows." role="img"></canvas>
    <div class="hud"><span id="r-pos"></span><span id="r-time"></span><span id="r-star"></span></div><div class="track-bar" aria-hidden="true"><i id="r-prog"></i></div><div id="r-count" aria-live="polite"></div></div>
    <div class="pads"><button class="pad" data-pad="l" aria-label="Steer left">◀</button><button class="pad fire" data-pad="b" aria-label="Turbo" disabled>TURBO</button><button class="pad" data-pad="r" aria-label="Steer right">▶</button></div>`;
  const cv = root.querySelector("canvas"), g = cv.getContext("2d"), el = k => root.querySelector("#r-" + k), fire = root.querySelector(".fire");
  let W, H, raf, pos = 0, x = 0, speed = 0, time = 0, wait = 3.6, stars = 0, fuel = 0, boost = 0, bump = 0, tilt = 0, over = false, last = performance.now(), shown = "", bg = 0;
  const cars = ["#b26bff", "#ff8fd0", "#23e6d5", "#ff9a3d", "#f4f4f4"].map((color, i) => ({ color, z: (5 + i * 5) * SEG, x: [-.6, .6, 0, -.6, .6][i], base: TOP * (.8 + i * .028), lane: 0 }));
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  const turbo = () => { if (fuel < 8 || wait > 0) return; fuel = 0; boost = 2.6; fire.disabled = true; blip(sound, 200, 900, .5); };
  const at = z => segs[clamp(Math.floor(z / SEG), 0, segs.length - 1)];

  function step(dt) {
    if (wait > 0) { wait -= dt; const n = Math.ceil(wait - .6), t = n > 0 ? String(n) : "GO!"; if (t !== shown) { shown = t; el("count").textContent = t; blip(sound, n > 0 ? 440 : 880, n > 0 ? 440 : 880, .2); } if (wait <= 0) el("count").textContent = ""; if (wait > .6) return; }
    time += dt; boost = Math.max(0, boost - dt); bump = Math.max(0, bump - dt);
    const goal = Math.abs(x) > 1.05 ? TOP * .45 : boost ? TOP * 1.3 : TOP;
    speed += clamp(goal - speed, -TOP * 1.4 * dt, TOP * (boost ? 1 : .42) * dt);
    const steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), rate = speed / TOP, s0 = Math.floor(pos / SEG);
    tilt = mix(tilt, steer, Math.min(1, dt * 10));
    x = clamp(x + steer * dt * 1.9 * Math.min(1, rate + .2) - at(pos).curve * dt * .13 * rate, -1.7, 1.7);
    pos += speed * dt; bg += at(pos).curve * rate * dt * 14;
    for (let i = s0 + 1; i <= Math.floor(pos / SEG); i++) for (const it of segs[i + 4]?.items || []) {
      if (it.gone || Math.abs(it.x - x) > (it.kind === "star" ? .36 : .28)) continue;
      if (it.kind === "star") { it.gone = true; stars++; if (fuel < 8 && ++fuel === 8) { fire.disabled = false; } blip(sound, 900, 1500, .1); }
      else if (it.kind === "cone") { it.gone = true; if (!boost) { speed *= .5; bump = .5; } blip(sound, 160, 60, .25); }
    }
    for (const c of cars) {
      const gap = pos - c.z;
      c.z += c.base * clamp(1 + gap / (SEG * 900), .9, 1.12) * Math.min(1, time / 2.5) * dt;
      c.x += clamp(c.lane - c.x, -.4 * dt, .4 * dt); if (Math.random() < dt * .35) c.lane = [-.62, 0, .62][Math.random() * 3 | 0];
      const d = c.z - pos - 4 * SEG;
      if (Math.abs(d) < SEG * 1.4 && Math.abs(c.x - x) < .42 && !bump) { if (d >= 0) { speed = Math.min(speed, c.base * .8); bump = .4; } x += (x > c.x ? 1 : -1) * .12; c.lane = clamp(c.x + (c.x > x ? .5 : -.5), -.7, .7); blip(sound, 220, 110, .15); }
    }
    if (pos >= LENGTH * SEG && !over) { over = true; const place = 1 + cars.filter(c => c.z > pos).length; stop(); done({ track: id, place, time: Math.round(time * 10) / 10, stars }); }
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
      low = q.y;
    }
    for (let n = pts.length - 1; n > 1; n--) {
      const q = pts[n], put = f => { g.save(); g.beginPath(); g.rect(0, 0, W, q.clip + 1); g.clip(); f(); g.restore(); };
      if (b + n === LENGTH) put(() => { const w = ROAD * 1.15 * q.u, h = 1500 * q.u; g.fillStyle = "#fff"; g.fillRect(q.x - w, q.y - h, 60 * q.u, h); g.fillRect(q.x + w, q.y - h, 60 * q.u, h); g.fillStyle = "#c6ff4a"; g.fillRect(q.x - w, q.y - h, w * 2 + 60 * q.u, 380 * q.u); g.fillStyle = "#14102b"; g.font = `900 ${300 * q.u}px Bungee,sans-serif`; g.textAlign = "center"; g.fillText("FINISH", q.x, q.y - h + 290 * q.u); });
      for (const it of q.s.items) if (!it.gone && (n > 3 || Math.abs(it.x) < 1.2)) put(() => PROPS[it.kind](g, q.x + it.x * ROAD * q.u, q.y, q.u, it.v));
      for (const c of cars) if (Math.floor(c.z / SEG) === b + n) put(() => car(g, q.x + c.x * ROAD * q.u, q.y, 720 * q.u, c.color));
    }
    const me = Math.min(W * .3, 150); car(g, W / 2 + tilt * 8, H - 24 + (speed > TOP * .3 ? Math.random() * 2 : 0) + (bump ? Math.sin(bump * 50) * 5 : 0), me, PAINT[paint], tilt, boost > 0);
    if (boost) { g.strokeStyle = "#ffffff66"; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = Math.random() * 7, r = W * .45; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r, H * .45 + Math.sin(a) * r); g.lineTo(W / 2 + Math.cos(a) * r * 1.4, H * .45 + Math.sin(a) * r * 1.4); g.stroke(); } }
    const place = 1 + cars.filter(c => c.z > pos + 4 * SEG).length; el("pos").textContent = `🏁 ${place} of 6`; el("time").textContent = `⏱ ${time.toFixed(1)}`; el("star").textContent = `⭐ ${Math.min(8, fuel)}/8`; el("prog").style.width = `${Math.min(100, pos / LENGTH / SEG * 100)}%`;
  }
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); if (over) return; draw(); raf = requestAnimationFrame(loop); }
  const interactive = e => e.target && e.target.closest && e.target.closest("button,a,input,select,textarea");
  const key = (e, on) => { const k = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r" }[e.key]; if (k) { keys[k] = on; e.preventDefault(); } else if (on && e.key === " " && interactive(e)) return; else if (on && (e.key === " " || e.key === "ArrowUp")) { turbo(); e.preventDefault(); } };
  const down = e => { if (sound) wake(); key(e, true); }, up = e => key(e, false), blur = () => { keys.l = keys.r = false; };
  root.querySelectorAll(".pad").forEach(p => { const k = p.dataset.pad; p.addEventListener("contextmenu", e => e.preventDefault()); if (k === "b") return p.addEventListener("pointerdown", () => { if (sound) wake(); turbo(); }); p.addEventListener("pointerdown", e => { if (sound) wake(); p.setPointerCapture(e.pointerId); keys[k] = true; }); for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) p.addEventListener(t, () => { keys[k] = false; }); });
  addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", blur); addEventListener("resize", size);
  function stop() { over = true; cancelAnimationFrame(raf); removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", blur); removeEventListener("resize", size); }
  if (sound) wake(); size(); raf = requestAnimationFrame(loop);
  return stop;
}
window.RACE = { TRACKS, PAINT, start };
})();
