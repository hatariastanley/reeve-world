(() => {
"use strict";
const bays = [
  ["Beacon Bay", ["...#..", ".#..R.", ".#.#..", "...##.", ".##...", "H....."]],
  ["The Narrows", [".R..#.", ".##.~R", "..~.#.", ".#~.#.", ".#..~.", "H..#.."]],
  ["Storm Point", ["R.~..R", ".##~#.", "..~.~.", ".#.#~.", ".R.#..", "..H..#"]],
  ["Last light", ["..R.#.", ".#.~.R", "R##~#.", "..~...", "~#.#~#", ".R..H."]]
];
const coord = p => "ABCDEF"[p % 6] + (1 + Math.floor(p / 6));
const step = (p, q) => Math.abs(p % 6 - q % 6) + Math.abs(Math.floor(p / 6) - Math.floor(q / 6)) === 1;
function chart(index) {
  const [name, rows] = bays[index], map = rows.join(""), home = map.indexOf("H");
  const targets = [...map].flatMap((c, i) => c === "R" ? [i] : []);
  const cost = p => map[p] === "~" ? 3 : 1;
  const next = p => [p-6,p+1,p+6,p-1].filter(q => map[q] && map[q] !== "#" && step(p,q));
  function route(pos, pending) {
    const queue = [{pos, pending, fuel:0, path:[]}], visited = new Set();
    while (queue.length) {
      queue.sort((a,b) => b.fuel - a.fuel);
      const s = queue.pop(), key = `${s.pos}:${s.pending}`;
      if (visited.has(key)) continue;
      if (!s.pending.length && s.pos === home) return s;
      visited.add(key);
      for (const q of next(s.pos)) queue.push({pos:q, pending:s.pending.filter(i => i !== q), fuel:s.fuel+cost(q), path:[...s.path,q]});
    }
  }
  const best = route(home, targets).fuel;
  return {name, map, home, targets, cost, next, route, best, tank:best + [6,4,3,2][index]};
}

const BAY_META = [
  { theme: "dawn", tag: "Dawn watch", conditions: ["Sea calm", "Wind 4 kn", "Good visibility"], brief: "A kayaker is drifting off the lighthouse rocks. Collect them and bring them home before the tide turns." },
  { theme: "day", tag: "Tidal channel", conditions: ["Sea choppy", "Wind 9 kn", "Clear visibility"], brief: "Two sailors are caught in the narrows. Watch the tide race — waves burn 3 fuel instead of 1." },
  { theme: "storm", tag: "Storm front", conditions: ["Sea rough", "Wind 24 kn", "Poor visibility"], brief: "Three swimmers are scattered around the point as the storm rolls in. Keep the engine steady and dodge the breakers." },
  { theme: "night", tag: "Last light", conditions: ["Sea calm", "Wind 2 kn", "Night watch"], brief: "Four swimmers are lost in the dark. Follow the lighthouse beam and bring every one back to base." }
];

const THEMES = {
  dawn: {
    sky: ["#0a2238", "#1d4f6b", "#e88f5c", "#ffd39a"], sea: ["#12506b", "#082c42"],
    orb: "#ffe3a8", orbGlow: "#ffb86b", orbX: 0.07, orbY: 0.62, orbR: 26,
    cloud: "#ffd9b8", cloudAlpha: 0.24, cloudSpeed: 5, headland: "#0a2a3c", headland2: "#123c50",
    wave: "#a8ecff", stars: 0.35, gulls: true, rain: 0, lightning: false, beam: true, beamAlpha: 0.22,
    rock: ["#93a8b0", "#334a57"], grass: ["#a6e08a", "#3d8a5f"], sand: "#f2d49b", foam: "#e8fbff",
    accent: "#ffc857", accent2: "#ff8a5c", waterGlow: "#ffd9a0"
  },
  day: {
    sky: ["#0d5a8a", "#2f93c4", "#8fd8ee", "#e6fbff"], sea: ["#0f7f9c", "#064a68"],
    orb: "#fffbe6", orbGlow: "#fff2b0", orbX: 0.06, orbY: 0.3, orbR: 22,
    cloud: "#ffffff", cloudAlpha: 0.55, cloudSpeed: 9, headland: "#0b3f55", headland2: "#155a70",
    wave: "#c8f6ff", stars: 0, gulls: true, rain: 0, lightning: false, beam: false, beamAlpha: 0,
    rock: ["#a8b8bd", "#3d5562"], grass: ["#b4ef8f", "#3f9b63"], sand: "#f7e0ad", foam: "#ffffff",
    accent: "#5fe6e0", accent2: "#ffd166", waterGlow: "#d9fbff"
  },
  storm: {
    sky: ["#060d16", "#111d2b", "#243545", "#3d5061"], sea: ["#0d2f40", "#04141f"],
    orb: "#c9d8e6", orbGlow: "#8fa8bd", orbX: 0.08, orbY: 0.4, orbR: 18,
    cloud: "#2a3a4a", cloudAlpha: 0.75, cloudSpeed: 22, headland: "#071520", headland2: "#0d2230",
    wave: "#b8d8e8", stars: 0, gulls: false, rain: 1, lightning: true, beam: true, beamAlpha: 0.16,
    rock: ["#6f8590", "#263a46"], grass: ["#6fae7a", "#2a6a4c"], sand: "#c9b58a", foam: "#d8eef8",
    accent: "#ff7a5c", accent2: "#9fd8ff", waterGlow: "#bfe4f5"
  },
  night: {
    sky: ["#030814", "#081530", "#12264c", "#1e3a68"], sea: ["#0a2440", "#03101f"],
    orb: "#eef5ff", orbGlow: "#9fc4ff", orbX: 0.07, orbY: 0.34, orbR: 22,
    cloud: "#3a5580", cloudAlpha: 0.25, cloudSpeed: 4, headland: "#040d1c", headland2: "#0a1a30",
    wave: "#7fe8e0", stars: 1, gulls: false, rain: 0, lightning: false, beam: true, beamAlpha: 0.4,
    rock: ["#6a8496", "#22384a"], grass: ["#5fb8a0", "#1f6a62"], sand: "#c9c3a0", foam: "#bff6ff",
    accent: "#5ff0d4", accent2: "#ffc857", waterGlow: "#7ff5e6"
  }
};

function starsFor(spent, best) {
  return spent <= best ? 3 : spent <= best + 2 ? 2 : 1;
}
function hintPreview(pos, path) {
  return [pos, ...path.slice(0, 3)];
}
function recordResult(db, level, spent, save) {
  if (!Array.isArray(db.rescues)) db.rescues = [];
  if (!Array.isArray(db.rescueStars)) db.rescueStars = [];
  let changed = false;
  if (!Number.isInteger(db.rescues[level]) || spent < db.rescues[level]) { db.rescues[level] = spent; changed = true; }
  const stars = starsFor(spent, chart(level).best);
  if (!(db.rescueStars[level] >= stars)) { db.rescueStars[level] = stars; changed = true; }
  if (changed && typeof save === "function") save();
  return changed;
}

/* ---------- deterministic scatter for scenery ---------- */
const rnd = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const STARS = (() => { const r = rnd(7); return Array.from({ length: 70 }, () => ({ x: r(), y: r(), r: 0.5 + r() * 1.3, tw: 0.6 + r() * 2.2, ph: r() * 6.3 })); })();
const CLOUDS = (() => { const r = rnd(21); return Array.from({ length: 7 }, () => ({ x: r(), y: 0.1 + r() * 0.75, s: 0.55 + r() * 0.9, sp: 0.6 + r() * 0.9, a: 0.5 + r() * 0.5 })); })();
const GULLS = (() => { const r = rnd(33); return Array.from({ length: 5 }, () => ({ x: r(), y: 0.15 + r() * 0.6, s: 0.6 + r() * 0.7, sp: 14 + r() * 22, flap: 5 + r() * 3, ph: r() * 6.3 })); })();
const RAIN = (() => { const r = rnd(51); return Array.from({ length: 130 }, () => ({ x: r(), y: r(), sp: 0.7 + r() * 0.8 })); })();
const SPARKLES = (() => { const r = rnd(77); return Array.from({ length: 34 }, () => ({ x: r(), y: r(), r: 0.8 + r() * 1.6, sp: 0.8 + r() * 2.4, ph: r() * 6.3 })); })();

/* ---------- SVG art ---------- */
function islandArt(i, th) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="rk${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.rock[0]}"/><stop offset="1" stop-color="${th.rock[1]}"/></linearGradient>
      <linearGradient id="gr${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.grass[0]}"/><stop offset="1" stop-color="${th.grass[1]}"/></linearGradient>
    </defs>
    <ellipse class="foam" cx="50" cy="73" rx="42" ry="15" fill="none" stroke="${th.foam}" stroke-opacity=".5" stroke-width="3" stroke-dasharray="9 7"/>
    <ellipse cx="50" cy="78" rx="34" ry="10" fill="#00131f" opacity=".28"/>
    <path d="M9 66 Q12 48 30 40 Q46 26 68 34 Q88 42 92 64 Q86 82 52 86 Q20 84 9 66Z" fill="url(#rk${i})"/>
    <path d="M15 63 Q20 49 38 42 Q54 33 72 41 Q84 48 85 62 Q74 76 50 79 Q28 77 15 63Z" fill="${th.sand}"/>
    <path d="M21 59 Q27 44 45 38 Q61 33 76 44 Q82 51 78 60 Q64 71 46 71 Q30 69 21 59Z" fill="url(#gr${i})"/>
    <path d="M29 53 Q39 42 53 41 Q64 42 69 50" fill="none" stroke="${th.grass[0]}" stroke-opacity=".8" stroke-width="2.4" stroke-linecap="round"/>
    <g transform="${i % 2 ? "translate(100 0) scale(-1 1)" : ""}">
      <path d="M58 54 Q60 42 67 33" fill="none" stroke="#7a4d24" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M67 33 Q78 24 88 30 Q78 33 69 38Z" fill="${th.grass[1]}"/>
      <path d="M67 33 Q74 20 84 20 Q76 26 70 35Z" fill="${th.grass[0]}"/>
      <path d="M67 33 Q56 24 47 28 Q57 31 65 37Z" fill="${th.grass[1]}"/>
      <path d="M67 33 Q62 20 54 18 Q62 25 65 34Z" fill="${th.grass[0]}"/>
      <circle cx="66" cy="34" r="2.2" fill="#6b3f1d"/>
    </g>
    <ellipse cx="${i % 3 === 0 ? 24 : i % 3 === 1 ? 30 : 20}" cy="78" rx="6" ry="3.6" fill="${th.rock[1]}"/>
    <ellipse cx="${i % 3 === 0 ? 80 : i % 3 === 1 ? 72 : 84}" cy="74" rx="5" ry="3" fill="${th.rock[1]}"/>
    <path d="M30 68 Q40 74 52 73" fill="none" stroke="${th.rock[1]}" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;
}
function baseArt(i, th) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="brk${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${th.rock[0]}"/><stop offset="1" stop-color="${th.rock[1]}"/></linearGradient>
      <radialGradient id="bgl${i}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3b0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse class="foam" cx="50" cy="76" rx="43" ry="14" fill="none" stroke="${th.foam}" stroke-opacity=".55" stroke-width="3" stroke-dasharray="9 7"/>
    <ellipse cx="50" cy="80" rx="34" ry="9" fill="#00131f" opacity=".3"/>
    <path d="M8 70 Q14 56 34 52 Q50 46 68 52 Q88 56 92 70 Q84 86 50 88 Q16 86 8 70Z" fill="url(#brk${i})"/>
    <path d="M14 68 Q22 58 40 55 Q56 51 74 57 Q84 62 86 68 Q74 80 50 82 Q26 80 14 68Z" fill="${th.sand}"/>
    <path d="M20 66 Q30 58 46 56 Q62 54 78 62 Q66 74 48 75 Q30 74 20 66Z" fill="${th.grass[1]}"/>
    <path d="M40 58 L43 26 H57 L60 58Z" fill="#fff6e6"/>
    <path d="M42 44 L43.6 32 H56.4 L58 44Z" fill="#ff5d47"/>
    <path d="M41 52 L42 46 H58 L59 52Z" fill="#ff5d47"/>
    <rect x="41" y="22" width="18" height="5" rx="2" fill="#17384a"/>
    <rect x="44" y="14" width="12" height="9" rx="2" fill="#ffe08a"/>
    <path d="M42 14 L50 7 L58 14Z" fill="#ff5d47"/>
    <circle cx="50" cy="18.5" r="11" fill="url(#bgl${i})" class="lamp-glow"/>
    <rect x="47" y="52" width="6" height="6" rx="1" fill="#17384a"/>
    <path d="M62 66 H84 V70 H62Z" fill="#8a5a2b"/>
    <path d="M66 70 V76 M74 70 V76 M82 70 V76" stroke="#5c3a1a" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M34 58 V40" stroke="#e8f4ff" stroke-width="2" stroke-linecap="round"/>
    <path d="M34 40 L24 44 L34 48Z" fill="#ffd166"/>
  </svg>`;
}
function swimmerArt() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <circle class="rip" cx="50" cy="56" r="30" fill="none" stroke="#dff8ff" stroke-opacity=".5" stroke-width="2.5"/>
    <circle class="rip rip2" cx="50" cy="56" r="30" fill="none" stroke="#dff8ff" stroke-opacity=".35" stroke-width="2"/>
    <circle cx="50" cy="56" r="22" fill="#ff5d47"/>
    <circle cx="50" cy="56" r="22" fill="none" stroke="#fff6e6" stroke-width="8" stroke-dasharray="11.5 11.5"/>
    <circle cx="50" cy="56" r="11" fill="#0d4a63"/>
    <circle cx="50" cy="56" r="11" fill="none" stroke="#c93a26" stroke-width="2"/>
    <circle cx="50" cy="42" r="8" fill="#ffd9b3"/>
    <path d="M42 40 Q50 30 58 40 Q54 36 50 37 Q46 36 42 40Z" fill="#3a2a1a"/>
    <path d="M58 48 Q68 40 72 30" fill="none" stroke="#ffd9b3" stroke-width="5" stroke-linecap="round"/>
    <circle cx="72" cy="29" r="3.4" fill="#ffd9b3"/>
    <path d="M30 70 Q22 66 18 72" fill="none" stroke="#dff8ff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>
    <path d="M70 72 Q78 68 82 74" fill="none" stroke="#dff8ff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>
  </svg>`;
}
function waveArt(th) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <path class="wave w1" d="M4 46 Q18 24 32 42 T60 40 T96 42" fill="none" stroke="${th.wave}" stroke-width="7" stroke-linecap="round"/>
    <path class="wave w2" d="M4 66 Q18 44 32 62 T60 60 T96 62" fill="none" stroke="${th.wave}" stroke-width="6" stroke-linecap="round" opacity=".75"/>
    <path class="wave w3" d="M8 82 Q22 66 36 80 T64 78 T92 80" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
    <path d="M22 34 Q28 26 34 34" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <path d="M64 30 Q70 22 76 30" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
  </svg>`;
}
const BOAT_ART = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <defs><linearGradient id="hull" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a4d"/><stop offset="1" stop-color="#e8452a"/></linearGradient></defs>
  <path d="M50 4 C62 18 70 38 72 60 L72 78 Q72 90 50 90 Q28 90 28 78 L28 60 C30 38 38 18 50 4Z" fill="url(#hull)" stroke="#8f2412" stroke-width="2.5"/>
  <path d="M50 12 C59 24 64 40 66 58 L66 76 Q66 83 50 83 Q34 83 34 76 L34 58 C36 40 41 24 50 12Z" fill="#fff4e2"/>
  <path d="M50 12 C55 20 59 30 62 42 L57 44 C55 34 52 24 50 18Z" fill="#ffd166"/>
  <rect x="39" y="40" width="22" height="24" rx="6" fill="#0e4a63" stroke="#072c3d" stroke-width="2"/>
  <path d="M42 44 Q50 38 58 44 L56 52 Q50 55 44 52Z" fill="#8fe6ff" opacity=".85"/>
  <rect x="41" y="32" width="18" height="6" rx="3" fill="#ffd166" class="boat-glow"/>
  <rect x="44" y="84" width="12" height="10" rx="3" fill="#223b4a"/>
  <path d="M50 88 V96" stroke="#0b1f2b" stroke-width="3" stroke-linecap="round"/>
  <path d="M34 68 H66" stroke="#ffd166" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="50" cy="22" r="2.6" fill="#fff6e6"/>
  <path d="M34 74 Q50 80 66 74" fill="none" stroke="#c93a26" stroke-width="2" opacity=".6"/>
</svg>`;
const SPEAKER_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const SPEAKER_OFF = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const STAR_PATH = "M12 2.2l2.9 6.1 6.7.9-4.9 4.7 1.2 6.7L12 17.4 6.1 20.6l1.2-6.7L2.4 9.2l6.7-.9z";

/* ---------- procedural audio ---------- */
function makeAudio(initialMuted) {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, noiseBuf = null;
  let surfGain, hissGain, rainGain, engOsc, engGain, engFilter, chugGain;
  let muted = !!initialMuted, ambientTheme = "dawn";
  function init() {
    if (ctx || muted || !AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.296516; b2 = 0.57 * b2 + w * 1.052691;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      }
      const surf = ctx.createBufferSource(); surf.buffer = noiseBuf; surf.loop = true;
      const sf = ctx.createBiquadFilter(); sf.type = "lowpass"; sf.frequency.value = 480; sf.Q.value = 0.6;
      surfGain = ctx.createGain(); surfGain.gain.value = 0.16;
      surf.connect(sf).connect(surfGain).connect(master); surf.start();
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
      const lg = ctx.createGain(); lg.gain.value = 0.07;
      lfo.connect(lg).connect(surfGain.gain); lfo.start();
      const hiss = ctx.createBufferSource(); hiss.buffer = noiseBuf; hiss.loop = true; hiss.playbackRate.value = 1.3;
      const hf = ctx.createBiquadFilter(); hf.type = "bandpass"; hf.frequency.value = 1900; hf.Q.value = 0.5;
      hissGain = ctx.createGain(); hissGain.gain.value = 0.025;
      hiss.connect(hf).connect(hissGain).connect(master); hiss.start();
      const rain = ctx.createBufferSource(); rain.buffer = noiseBuf; rain.loop = true; rain.playbackRate.value = 0.8;
      const rf = ctx.createBiquadFilter(); rf.type = "highpass"; rf.frequency.value = 2200;
      rainGain = ctx.createGain(); rainGain.gain.value = 0;
      rain.connect(rf).connect(rainGain).connect(master); rain.start();
      engOsc = ctx.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 54;
      engFilter = ctx.createBiquadFilter(); engFilter.type = "lowpass"; engFilter.frequency.value = 240; engFilter.Q.value = 1.2;
      engGain = ctx.createGain(); engGain.gain.value = 0;
      engOsc.connect(engFilter).connect(engGain).connect(master); engOsc.start();
      const chug = ctx.createBufferSource(); chug.buffer = noiseBuf; chug.loop = true; chug.playbackRate.value = 0.5;
      const cf = ctx.createBiquadFilter(); cf.type = "bandpass"; cf.frequency.value = 110; cf.Q.value = 1.5;
      chugGain = ctx.createGain(); chugGain.gain.value = 0;
      chug.connect(cf).connect(chugGain).connect(master); chug.start();
      applyTheme(ambientTheme);
      return true;
    } catch (e) { ctx = null; return false; }
  }
  function applyTheme(name) {
    if (!ctx) return;
    const th = THEMES[name] || THEMES.dawn, now = ctx.currentTime;
    surfGain.gain.setTargetAtTime(name === "storm" ? 0.24 : name === "night" ? 0.12 : 0.16, now, 0.8);
    hissGain.gain.setTargetAtTime(name === "storm" ? 0.05 : 0.025, now, 0.8);
    rainGain.gain.setTargetAtTime(th.rain ? 0.12 : 0, now, 0.8);
  }
  function resume() { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); }
  function suspend() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); }
  function tone(freq, dur, type = "sine", vol = 0.12, delay = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, type, freq, vol, delay = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(master); src.start(t0); src.stop(t0 + dur + 0.03);
  }
  const raw = {
    click() { tone(620, 0.05, "triangle", 0.05); },
    move() { noise(0.16, "bandpass", 900, 0.07, 0, 500); tone(210, 0.09, "triangle", 0.05, 0, 170); },
    wave() { noise(0.36, "lowpass", 850, 0.16, 0, 240); tone(95, 0.28, "sine", 0.12, 0, 55); },
    pickup() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, "triangle", 0.11, i * 0.07)); noise(0.2, "highpass", 2400, 0.04); },
    win(stars) {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { tone(f, 0.34, "triangle", 0.12, i * 0.09); tone(f / 2, 0.34, "sine", 0.06, i * 0.09); });
      if (stars === 3) [1568, 2093].forEach((f, i) => tone(f, 0.5, "sine", 0.07, 0.55 + i * 0.1));
      noise(0.6, "highpass", 3000, 0.03, 0.5);
    },
    error() { tone(120, 0.16, "sawtooth", 0.07, 0, 85); },
    undo() { tone(440, 0.1, "sine", 0.07, 0, 330); tone(330, 0.14, "sine", 0.06, 0.07, 220); },
    hint() { tone(880, 0.12, "sine", 0.09); tone(1174.7, 0.2, "sine", 0.08, 0.1); },
    thunder() { noise(1.8, "lowpass", 180, 0.3, 0.15, 45); tone(46, 1.4, "sine", 0.12, 0.15, 28); },
    gull() { for (let i = 0; i < 3; i++) { tone(1500, 0.16, "sine", 0.028, i * 0.18, 1050); tone(1500, 0.12, "sine", 0.02, i * 0.18 + 0.16, 1750); } },
    foghorn() { tone(98, 1.5, "sine", 0.05, 0, 92); tone(147, 1.5, "triangle", 0.025, 0, 138); }
  };
  const sfx = new Proxy(raw, { get: (o, k) => (...a) => { if (!muted && ctx) o[k](...a); } });
  return {
    unlock() { if (!muted && init()) resume(); },
    setTheme(n) { ambientTheme = n; applyTheme(n); },
    engine(speed) {
      if (!ctx || !engGain) return;
      const now = ctx.currentTime;
      engGain.gain.setTargetAtTime(0.012 + speed * 0.075, now, 0.08);
      engOsc.frequency.setTargetAtTime(50 + speed * 46, now, 0.1);
      engFilter.frequency.setTargetAtTime(210 + speed * 260, now, 0.1);
      chugGain.gain.setTargetAtTime(0.006 + speed * 0.03, now, 0.1);
    },
    sfx,
    setMuted(m) {
      muted = m;
      if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05);
      if (!m && init()) resume();
    },
    suspend, resume,
    destroy() { try { ctx && ctx.close(); } catch (e) {} ctx = null; }
  };
}

/* ---------- scene drawing ---------- */
function drawHeadland(ctx, W, horizon, color, alpha, amp, freq, phase) {
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, horizon + 2);
  for (let x = 0; x <= W; x += 16) {
    const h = (Math.sin(x * freq + phase) * 0.5 + 0.5) * amp * 26 + Math.sin(x * freq * 2.7 + phase * 2) * 5;
    ctx.lineTo(x, horizon - Math.max(0, h));
  }
  ctx.lineTo(W, horizon + 2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
}
function drawScene(ctx, W, H, t, th, flash, bolt) {
  const horizon = H * 0.44;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, th.sky[0]); sky.addColorStop(0.45, th.sky[1]); sky.addColorStop(0.8, th.sky[2]); sky.addColorStop(1, th.sky[3]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 1);
  if (th.stars > 0) {
    ctx.fillStyle = "#eaf4ff";
    for (const s of STARS) {
      ctx.globalAlpha = th.stars * (0.35 + 0.65 * Math.abs(Math.sin(t * s.tw + s.ph)));
      ctx.beginPath(); ctx.arc(s.x * W, s.y * horizon * 0.85, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const ox = W * th.orbX, oy = horizon * th.orbY, or = th.orbR;
  const glow = ctx.createRadialGradient(ox, oy, or * 0.4, ox, oy, or * 5.5);
  glow.addColorStop(0, th.orbGlow + "cc"); glow.addColorStop(0.35, th.orbGlow + "55"); glow.addColorStop(1, th.orbGlow + "00");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ox, oy, or * 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = th.orb; ctx.beginPath(); ctx.arc(ox, oy, or, 0, 7); ctx.fill();
  for (const c of CLOUDS) {
    const span = W + 360;
    const x = ((c.x * span + t * th.cloudSpeed * c.sp) % span) - 180;
    const y = c.y * horizon * 0.82 + 8, sc = c.s * (0.7 + W / 1400);
    ctx.globalAlpha = th.cloudAlpha * c.a; ctx.fillStyle = th.cloud;
    ctx.beginPath();
    ctx.ellipse(x, y, 70 * sc, 18 * sc, 0, 0, 7);
    ctx.ellipse(x - 38 * sc, y + 6 * sc, 42 * sc, 13 * sc, 0, 0, 7);
    ctx.ellipse(x + 44 * sc, y + 5 * sc, 48 * sc, 14 * sc, 0, 0, 7);
    ctx.ellipse(x + 8 * sc, y - 10 * sc, 38 * sc, 15 * sc, 0, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawHeadland(ctx, W, horizon, th.headland2, 0.55, 0.9, 0.018, 1.7);
  drawHeadland(ctx, W, horizon, th.headland, 1, 1.35, 0.026, 4.2);
  if (th.beam && th.beamAlpha > 0) {
    const bx = W * 0.14, by = horizon - 12, ang = Math.sin(t * 0.32) * 0.55 - 0.15, len = W * 0.62;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
    const bg = ctx.createLinearGradient(0, 0, len, 0);
    bg.addColorStop(0, `rgba(255,243,176,${th.beamAlpha})`); bg.addColorStop(1, "rgba(255,243,176,0)");
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -len * 0.16); ctx.lineTo(len, len * 0.16); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(bx, by, 3.5, 0, 7); ctx.fill();
  }
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, th.sea[0]); sea.addColorStop(1, th.sea[1]);
  ctx.fillStyle = sea; ctx.fillRect(0, horizon, W, H - horizon);
  const rx = W * th.orbX;
  ctx.fillStyle = th.orb;
  for (let k = 0; k < 14; k++) {
    const yy = horizon + 6 + k * (H - horizon) / 16;
    const ww = (18 + k * 5) * (0.7 + 0.3 * Math.sin(t * 1.3 + k));
    ctx.globalAlpha = 0.22 * (1 - k / 16) * (0.6 + 0.4 * Math.sin(t * 2 + k * 1.7));
    ctx.fillRect(rx - ww / 2 + Math.sin(t * 0.8 + k) * 8, yy, ww, 2.2);
  }
  ctx.globalAlpha = 1;
  for (let k = 0; k < 7; k++) {
    const yy = horizon + 14 + k * (H - horizon) / 8;
    ctx.strokeStyle = th.wave; ctx.globalAlpha = 0.07 + k * 0.012; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = yy + Math.sin(x * 0.012 + t * (0.5 + k * 0.08) + k * 1.3) * (2 + k * 0.8);
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (th.gulls) {
    ctx.strokeStyle = th.stars > 0.5 ? "#cfe4ff" : "#0a2233";
    ctx.globalAlpha = 0.55; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (const g of GULLS) {
      const span = W + 120;
      const x = ((g.x * span + t * g.sp) % span) - 60;
      const y = horizon * (0.25 + g.y * 0.5) + Math.sin(t * 0.7 + g.ph) * 10;
      const flap = Math.sin(t * g.flap + g.ph) * 0.5 + 0.5, s = g.s * (0.8 + W / 1800);
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y - 4 * s * flap);
      ctx.quadraticCurveTo(x - 4 * s, y - 7 * s * flap, x, y);
      ctx.quadraticCurveTo(x + 4 * s, y - 7 * s * flap, x + 10 * s, y - 4 * s * flap);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (th.rain) {
    ctx.strokeStyle = "#cfe8f8"; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.28;
    ctx.beginPath();
    for (const r of RAIN) {
      const y = ((r.y * H + t * r.sp * 900) % (H + 40)) - 20;
      const x = ((r.x * W - t * 120 + W * 40) % W);
      ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (flash > 0) {
    ctx.fillStyle = `rgba(220,238,255,${flash * 0.35})`; ctx.fillRect(0, 0, W, H);
    if (bolt && flash > 0.55) {
      ctx.strokeStyle = `rgba(240,250,255,${Math.min(1, flash * 1.4)})`;
      ctx.lineWidth = 2.4; ctx.shadowColor = "#bfe4ff"; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(bolt[0].x * W, 0);
      for (let i = 1; i < bolt.length; i++) ctx.lineTo(bolt[i].x * W, bolt[i].y * horizon);
      ctx.stroke(); ctx.shadowBlur = 0;
    }
  }
  const vg = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,8,16,.55)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
function drawWater(ctx, W, H, t, th, map, cellPx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, th.sea[0]); g.addColorStop(1, th.sea[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(W * 0.3, H * 0.2, 10, W * 0.3, H * 0.2, W * 0.8);
  rg.addColorStop(0, th.waterGlow + "22"); rg.addColorStop(1, th.waterGlow + "00");
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  for (let k = 0; k < 6; k++) {
    const y0 = H * (0.08 + k * 0.17);
    ctx.beginPath();
    for (let x = 0; x <= W; x += 10) {
      const y = y0 + Math.sin(x * 0.018 + t * (0.5 + k * 0.07) + k * 1.7) * (4 + k * 0.6);
      x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = th.wave; ctx.globalAlpha = 0.06 + k * 0.008; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = th.wave;
  for (const s of SPARKLES) {
    ctx.globalAlpha = 0.12 + 0.3 * Math.max(0, Math.sin(t * s.sp + s.ph));
    const x = s.x * W + Math.sin(t * 0.4 + s.ph) * 6, y = s.y * H + Math.cos(t * 0.5 + s.ph) * 4;
    ctx.beginPath(); ctx.ellipse(x, y, s.r * 2.4, s.r * 0.7, 0, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < map.length; i++) {
    if (map[i] !== "#" && map[i] !== "H") continue;
    const cx = ((i % 6) + 0.5) * cellPx, cy = (Math.floor(i / 6) + 0.5) * cellPx;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + i);
    ctx.strokeStyle = th.foam; ctx.globalAlpha = 0.16 + pulse * 0.14; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy + cellPx * 0.22, cellPx * (0.38 + pulse * 0.04), cellPx * 0.14, 0, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (th.rain) {
    ctx.strokeStyle = "#e6f6ff"; ctx.lineWidth = 2; ctx.lineCap = "round";
    for (let k = 0; k < 10; k++) {
      const x = ((k * 97 + t * 26) % (W + 60)) - 30;
      const y = H * (0.15 + ((k * 37) % 70) / 100) + Math.sin(t * 1.6 + k) * 4;
      ctx.globalAlpha = 0.18 + 0.12 * Math.sin(t * 2 + k);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - 5, x + 16, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

/* ---------- game ---------- */
function start(root, db, save, onActive) {
  if (!Array.isArray(db.rescues)) db.rescues = [];
  if (!Array.isArray(db.rescueStars)) db.rescueStars = [];
  const persist = () => { if (typeof save === "function") save(); };
  const reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let level = 0, bay = chart(0), log = [], hint = null, hintPath = null;
  let running = true, paused = false, won = false, usedUndo = false, usedHint = false;
  let soundOn = db.rescueSound !== false;
  let lastActive = null;
  const notify = v => { try { if (typeof onActive === "function") onActive(v); } catch (e) {} };
  function syncActive() {
    const active = running && !paused && !won;
    if (active !== lastActive) { lastActive = active; notify(active); }
  }
  const audio = makeAudio(!soundOn);

  root.innerHTML = `<div class="coast" data-bay="0">
    <canvas class="coast-scene" aria-hidden="true"></canvas>
    <div class="coast-ui">
      <header class="coast-top">
        <div class="coast-tabs" role="group" aria-label="Rescue missions">${bays.map(([n], i) => `<button type="button" class="coast-tab" data-bay="${i}" aria-pressed="${i === 0}"><span class="tab-no">${String(i + 1).padStart(2, "0")}</span><span class="tab-name">${n}</span><span class="tab-stars" aria-hidden="true"></span></button>`).join("")}</div>
        <button type="button" class="coast-sound" data-act="sound" aria-label="Mute sound" aria-pressed="${soundOn}"></button>
      </header>
      <div class="coast-body">
        <section class="coast-stage" aria-label="Rescue chart">
          <div class="coast-board">
            <div class="coast-coords coast-coords-x" aria-hidden="true">${[..."ABCDEF"].map(c => `<b>${c}</b>`).join("")}</div>
            <div class="coast-coords coast-coords-y" aria-hidden="true">${[..."123456"].map(c => `<b>${c}</b>`).join("")}</div>
            <div class="coast-map">
              <canvas class="coast-water" aria-hidden="true"></canvas>
              <div class="coast-cells"></div>
              <canvas class="coast-fx" aria-hidden="true"></canvas>
              <div class="coast-boat" aria-hidden="true">${BOAT_ART}</div>
            </div>
          </div>
        </section>
        <aside class="coast-hud" aria-label="Mission briefing">
          <div class="hud-head">
            <p class="hud-kicker"></p>
            <h2 class="hud-title"></h2>
            <p class="hud-brief"></p>
            <div class="hud-conditions"></div>
          </div>
          <div class="hud-objectives">
            <h3>Rescue plan</h3>
            <ul class="obj-list"></ul>
          </div>
          <div class="hud-fuel">
            <div class="fuel-top"><span>Fuel</span><strong class="fuel-now"></strong></div>
            <div class="fuel-track"><i class="fuel-fill"></i><b class="fuel-target" title="Optimal fuel"></b></div>
            <div class="fuel-meta"><span class="fuel-best"></span><span class="fuel-opt"></span></div>
          </div>
          <p class="hud-msg" role="status" aria-live="polite"></p>
          <div class="hud-controls">
            <button type="button" class="cbtn" data-act="undo"><span aria-hidden="true">↶</span> Undo</button>
            <button type="button" class="cbtn" data-act="hint"><span aria-hidden="true">✦</span> Hint</button>
            <button type="button" class="cbtn" data-act="reset"><span aria-hidden="true">↻</span> Restart</button>
          </div>
          <div class="hud-legend" aria-label="Chart key">
            <h3>Chart key</h3>
            <ul>
              <li><i class="key key-water"></i>Calm water <b>1 fuel</b></li>
              <li><i class="key key-wave"></i>Waves <b>3 fuel</b></li>
              <li><i class="key key-swimmer"></i>Swimmer <b>pick up</b></li>
              <li><i class="key key-base"></i>Base <b>return here</b></li>
            </ul>
          </div>
          <p class="hud-tip">Arrows sail · U undo · H hint · R restart · 1–4 bays</p>
        </aside>
      </div>
    </div>
    <div class="coast-win" hidden>
      <div class="win-card" role="dialog" aria-modal="false" aria-labelledby="coast-win-title">
        <p class="win-kicker"></p>
        <h2 id="coast-win-title" class="win-title"></h2>
        <div class="win-stars" aria-hidden="true"></div>
        <p class="win-line"></p>
        <dl class="win-stats"></dl>
        <div class="win-badges"></div>
        <div class="win-actions">
          <button type="button" class="cbtn primary" data-act="next"></button>
          <button type="button" class="cbtn" data-act="reset">Sail again</button>
        </div>
      </div>
    </div>
  </div>`;

  const $ = sel => root.querySelector(sel);
  const shell = $(".coast"), stage = $(".coast-stage"), board = $(".coast-board"), mapEl = $(".coast-map");
  const sceneCanvas = $(".coast-scene"), waterCanvas = $(".coast-water"), fxCanvas = $(".coast-fx");
  const cellsEl = $(".coast-cells"), boatEl = $(".coast-boat"), winEl = $(".coast-win");
  const tabs = [...root.querySelectorAll(".coast-tab")];
  const soundBtn = $(".coast-sound");
  const hud = {
    kicker: $(".hud-kicker"), title: $(".hud-title"), brief: $(".hud-brief"), conditions: $(".hud-conditions"), objs: $(".obj-list"),
    fuelNow: $(".fuel-now"), fuelFill: $(".fuel-fill"), fuelTarget: $(".fuel-target"), fuelBest: $(".fuel-best"), fuelOpt: $(".fuel-opt"),
    msg: $(".hud-msg"), undo: $('[data-act="undo"]'), hint: $('[data-act="hint"]'), reset: $('[data-act="reset"]')
  };
  const win = {
    kicker: $(".win-kicker"), title: $(".win-title"), stars: $(".win-stars"), line: $(".win-line"),
    stats: $(".win-stats"), badges: $(".win-badges"), next: $('[data-act="next"]')
  };
  let cellEls = [];
  let sceneCtx, waterCtx, fxCtx, sceneW = 1, sceneH = 1, mapW = 1, mapH = 1;
  let raf = 0, lastTs = 0, clock = 0, flash = 0, bolt = null, lightningIn = 3.5, gullIn = 4, fogIn = 9;
  let suppressClickUntil = 0;
  const boat = { x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, t: 1, dur: 0.26, angle: 0, targetAngle: 0, speed: 0 };
  const particles = [], trail = [], ripples = [];
  let wakeAcc = 0, trailAcc = 0;

  function fitCanvas(canvas, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }
  function resizeAll() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    let size;
    if (window.innerWidth <= 760) size = Math.min(sw, Math.max(260, window.innerHeight * 0.6));
    else size = Math.min(sw, sh);
    size = Math.max(220, Math.min(540, Math.floor(size || 300)));
    shell.style.setProperty("--board", size + "px");
    const sr = shell.getBoundingClientRect();
    sceneW = Math.max(1, Math.round(sr.width)); sceneH = Math.max(1, Math.round(sr.height));
    sceneCtx = fitCanvas(sceneCanvas, sceneW, sceneH);
    const mr = mapEl.getBoundingClientRect();
    mapW = Math.max(1, Math.round(mr.width)); mapH = Math.max(1, Math.round(mr.height));
    waterCtx = fitCanvas(waterCanvas, mapW, mapH);
    fxCtx = fitCanvas(fxCanvas, mapW, mapH);
    if (reduceMotion) renderStatic();
  }
  function resizeIfNeeded() {
    const mr = mapEl.getBoundingClientRect();
    if (Math.abs(mr.width - mapW) > 0.5 || Math.abs(mr.height - mapH) > 0.5) resizeAll();
  }

  function applyTheme() {
    const meta = BAY_META[level], th = THEMES[meta.theme];
    shell.dataset.bay = String(level);
    shell.dataset.theme = meta.theme;
    shell.style.setProperty("--accent", th.accent);
    shell.style.setProperty("--accent2", th.accent2);
    audio.setTheme(meta.theme);
  }
  function buildBoard() {
    const th = THEMES[BAY_META[level].theme];
    cellsEl.innerHTML = [...bay.map].map((c, i) => {
      const art = c === "#" ? islandArt(i, th) : c === "H" ? baseArt(i, th) : c === "R" ? `<span class="swimmer">${swimmerArt()}</span>` : c === "~" ? waveArt(th) : "";
      return `<button type="button" class="coast-cell" data-cell="${i}" data-type="${c}">${art}<span class="coast-cost" aria-hidden="true"></span></button>`;
    }).join("");
    cellEls = [...cellsEl.querySelectorAll(".coast-cell")];
  }
  function snapBoat(pos) {
    const col = pos % 6, row = Math.floor(pos / 6);
    boat.x = boat.toX = boat.fromX = col + 0.5;
    boat.y = boat.toY = boat.fromY = row + 0.5;
    boat.t = 1; boat.speed = 0; boat.angle = boat.targetAngle = 0;
    particles.length = trail.length = ripples.length = 0;
    updateBoat(0, 0);
  }
  function animateBoatTo(q, cost) {
    const col = q % 6, row = Math.floor(q / 6);
    boat.fromX = boat.x; boat.fromY = boat.y;
    boat.toX = col + 0.5; boat.toY = row + 0.5;
    const dx = boat.toX - boat.fromX, dy = boat.toY - boat.fromY;
    if (dx || dy) boat.targetAngle = Math.atan2(dx, -dy) * 180 / Math.PI;
    if (reduceMotion) {
      boat.x = boat.toX; boat.y = boat.toY; boat.t = 1; boat.speed = 0;
      updateBoat(0, 0);
    } else {
      boat.t = 0; boat.dur = cost === 3 ? 0.38 : 0.26;
    }
  }
  function updateBoat(dt, t) {
    if (boat.t < 1) {
      boat.t = Math.min(1, boat.t + dt / boat.dur);
      const k = boat.t, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      boat.x = boat.fromX + (boat.toX - boat.fromX) * e;
      boat.y = boat.fromY + (boat.toY - boat.fromY) * e;
      boat.speed = Math.sin(Math.PI * boat.t);
    } else {
      boat.x = boat.toX; boat.y = boat.toY; boat.speed = 0;
    }
    let da = ((boat.targetAngle - boat.angle + 540) % 360) - 180;
    boat.angle += da * Math.min(1, dt * 12);
    const bob = reduceMotion ? 0 : Math.sin(t * 2.1) * 1.8;
    const rock = reduceMotion ? 0 : Math.sin(t * 1.6 + 0.5) * 2.2 + boat.speed * 4 * Math.sin(t * 9);
    boatEl.style.left = (boat.x / 6 * 100) + "%";
    boatEl.style.top = (boat.y / 6 * 100) + "%";
    boatEl.style.transform = `translate(-50%, calc(-50% + ${bob}px)) rotate(${boat.angle + rock}deg) scale(${1 + boat.speed * 0.05})`;
  }
  function emitWake(dt) {
    const rad = boat.angle * Math.PI / 180;
    const dirX = Math.sin(rad), dirY = -Math.cos(rad);
    const sx = boat.x - dirX * 0.34, sy = boat.y - dirY * 0.34;
    wakeAcc += dt;
    while (wakeAcc > 0.018) {
      wakeAcc -= 0.018;
      const spread = (Math.random() - 0.5) * 1.6;
      particles.push({
        x: sx + (Math.random() - 0.5) * 0.1, y: sy + (Math.random() - 0.5) * 0.1,
        vx: -dirX * (0.25 + Math.random() * 0.3) + dirY * spread * 0.35,
        vy: -dirY * (0.25 + Math.random() * 0.3) - dirX * spread * 0.35,
        life: 0.55 + Math.random() * 0.45, max: 1, size: 1.2 + Math.random() * 2.4,
        color: Math.random() < 0.3 ? "#ffd166" : "#e8fbff"
      });
    }
    trailAcc += dt;
    if (trailAcc > 0.035) {
      trailAcc = 0;
      trail.push({ x: boat.x, y: boat.y, life: 1.9, max: 1.9 });
      if (trail.length > 90) trail.shift();
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = trail.length - 1; i >= 0; i--) {
      trail[i].life -= dt;
      if (trail[i].life <= 0) trail.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].life -= dt;
      if (ripples[i].life <= 0) ripples.splice(i, 1);
    }
  }
  function drawFx(ctx, W, H, t) {
    ctx.clearRect(0, 0, W, H);
    const cell = W / 6;
    if (hintPath && hintPath.length > 1) {
      ctx.save();
      ctx.strokeStyle = "#ffc857"; ctx.lineWidth = Math.max(2, cell * 0.045);
      ctx.setLineDash([cell * 0.12, cell * 0.14]); ctx.lineDashOffset = -t * cell * 0.5;
      ctx.globalAlpha = 0.85; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      hintPath.forEach((p, idx) => {
        const x = ((p % 6) + 0.5) * cell, y = (Math.floor(p / 6) + 0.5) * cell;
        idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = "#e8fbff";
    for (const p of trail) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a * 0.4;
      ctx.beginPath(); ctx.arc(p.x * cell, p.y * cell, cell * (0.05 + (1 - a) * 0.1), 0, 7); ctx.fill();
    }
    for (const p of particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a * 0.85; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x * cell, p.y * cell, p.size * (0.5 + a * 0.5), 0, 7); ctx.fill();
    }
    for (const r of ripples) {
      const k = 1 - r.life / r.max;
      ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = r.color; ctx.lineWidth = Math.max(1.5, cell * 0.035);
      ctx.beginPath(); ctx.arc(r.x * cell, r.y * cell, cell * (0.12 + k * r.maxR), 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function renderStatic() {
    const th = THEMES[BAY_META[level].theme];
    if (sceneCtx) drawScene(sceneCtx, sceneW, sceneH, 0, th, 0, null);
    if (waterCtx) drawWater(waterCtx, mapW, mapH, 0, th, bay.map, mapW / 6);
    if (fxCtx) drawFx(fxCtx, mapW, mapH, 0);
  }
  function makeBolt() {
    const pts = [{ x: 0.25 + Math.random() * 0.5, y: 0 }];
    let x = pts[0].x;
    for (let i = 1; i <= 6; i++) { x += (Math.random() - 0.5) * 0.09; pts.push({ x: Math.max(0.05, Math.min(0.95, x)), y: i / 6 }); }
    return pts;
  }
  function frame(ts) {
    raf = 0;
    if (paused) return;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts; clock += dt;
    resizeIfNeeded();
    const th = THEMES[BAY_META[level].theme];
    if (th.lightning) {
      lightningIn -= dt;
      if (lightningIn <= 0) { lightningIn = 4 + Math.random() * 5; flash = 1; bolt = makeBolt(); audio.sfx.thunder(); }
    }
    if (flash > 0) flash = Math.max(0, flash - dt * 2.6);
    if (th.gulls) { gullIn -= dt; if (gullIn <= 0) { gullIn = 5 + Math.random() * 7; audio.sfx.gull(); } }
    if (th.stars > 0.5) { fogIn -= dt; if (fogIn <= 0) { fogIn = 12 + Math.random() * 8; audio.sfx.foghorn(); } }
    updateBoat(dt, clock);
    if (boat.speed > 0.08) emitWake(dt);
    updateParticles(dt);
    if (sceneCtx) drawScene(sceneCtx, sceneW, sceneH, clock, th, flash, bolt);
    if (waterCtx) drawWater(waterCtx, mapW, mapH, clock, th, bay.map, mapW / 6);
    if (fxCtx) drawFx(fxCtx, mapW, mapH, clock);
    audio.engine(boat.speed);
    raf = requestAnimationFrame(frame);
  }
  function startLoop() {
    if (reduceMotion || raf || paused) return;
    lastTs = 0;
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  function ripple(i, color, maxR = 0.55) {
    if (reduceMotion) return;
    const x = (i % 6) + 0.5, y = Math.floor(i / 6) + 0.5;
    ripples.push({ x, y, life: 0.7, max: 0.7, maxR, color });
    ripples.push({ x, y, life: 0.95, max: 0.95, maxR: maxR * 1.35, color });
  }
  function splash(i) {
    if (reduceMotion) return;
    const x = (i % 6) + 0.5, y = Math.floor(i / 6) + 0.5;
    for (let k = 0; k < 16; k++) {
      const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 0.9;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.4, max: 0.85, size: 1.4 + Math.random() * 2.6, color: k % 3 ? "#e8fbff" : "#9fe8ff" });
    }
  }
  function popup(i, text, kind = "") {
    if (reduceMotion) return;
    const el = document.createElement("span");
    el.className = "coast-pop " + kind;
    el.textContent = text;
    el.style.left = (((i % 6) + 0.5) / 6 * 100) + "%";
    el.style.top = ((Math.floor(i / 6) + 0.5) / 6 * 100) + "%";
    mapEl.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  function updateCells() {
    const s = log.at(-1), nexts = bay.next(s.pos);
    cellEls.forEach((btn, i) => {
      const c = bay.map[i];
      const rescued = c === "R" && !s.pending.includes(i);
      const move = running && nexts.includes(i) && s.fuel >= bay.cost(i);
      const label = i === s.pos ? "Boat" : rescued ? "Water" : ({ "#": "Island", R: "Swimmer", H: "Base", "~": "Waves", ".": "Water" })[c];
      btn.disabled = !move;
      btn.classList.toggle("can", move);
      btn.classList.toggle("suggest", hint === i);
      btn.classList.toggle("here", i === s.pos);
      btn.classList.toggle("rescued", rescued);
      btn.setAttribute("aria-label", `${coord(i)} ${label}${move ? `, ${bay.cost(i)} fuel` : ""}`);
      const costEl = btn.querySelector(".coast-cost");
      if (costEl) costEl.textContent = move ? String(bay.cost(i)) : "";
    });
  }
  function updateTabs() {
    tabs.forEach((tab, i) => {
      const stars = db.rescueStars[i] || 0;
      tab.setAttribute("aria-pressed", String(i === level));
      tab.classList.toggle("active", i === level);
      tab.classList.toggle("cleared", Number.isInteger(db.rescues[i]));
      const starEl = tab.querySelector(".tab-stars");
      if (starEl) starEl.textContent = stars ? "★".repeat(stars) + "☆".repeat(3 - stars) : "";
    });
  }
  function updateSoundBtn() {
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.setAttribute("aria-label", soundOn ? "Mute sound" : "Turn sound on");
    soundBtn.innerHTML = soundOn ? SPEAKER_ON : SPEAKER_OFF;
  }
  let lastMsg = "";
  function updateHud() {
    const s = log.at(-1), done = !s.pending.length && s.pos === bay.home;
    const spent = bay.tank - s.fuel, meta = BAY_META[level];
    const total = bay.targets.length, rescued = total - s.pending.length;
    const possible = bay.route(s.pos, s.pending) || { fuel: 0, path: [] };
    const message = done ? `Crew safe! You used ${spent} fuel. ${spent === bay.best ? "That’s the most efficient route!" : `Can you do it in ${bay.best}?`}`
      : possible.fuel > s.fuel ? `You need at least ${possible.fuel} more fuel to finish from here. Undo a move or restart.`
      : hint != null ? `Steer to ${coord(hint)}. The best finish from here needs ${possible.fuel} fuel.`
      : s.pending.length ? `Pick up ${s.pending.length === 1 ? "the last swimmer" : `all ${s.pending.length} swimmers`}, then return to base ${coord(bay.home)}.` : `Everyone aboard! Return to ${coord(bay.home)}.`;
    hud.kicker.textContent = `Mission ${level + 1} of ${bays.length} · ${meta.tag}`;
    hud.title.textContent = bay.name;
    hud.brief.textContent = meta.brief;
    hud.conditions.innerHTML = meta.conditions.map(c => `<span>${c}</span>`).join("");
    hud.fuelNow.textContent = `${s.fuel} / ${bay.tank}`;
    hud.fuelFill.style.width = Math.max(0, Math.min(100, s.fuel / bay.tank * 100)) + "%";
    hud.fuelTarget.style.left = Math.max(0, Math.min(100, bay.best / bay.tank * 100)) + "%";
    hud.fuelFill.classList.toggle("low", possible.fuel > s.fuel);
    hud.fuelFill.classList.toggle("tight", !done && possible.fuel <= s.fuel && s.fuel - possible.fuel <= 2);
    const stars = db.rescueStars[level] || 0;
    hud.fuelBest.innerHTML = `Best ${Number.isInteger(db.rescues[level]) ? db.rescues[level] : "—"}${stars ? ` <b class="stars-inline">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</b>` : ""}`;
    hud.fuelOpt.textContent = `Optimal ${bay.best}`;
    hud.objs.innerHTML = [
      { done: rescued === total, text: `Swimmers aboard <b>${rescued}/${total}</b>` },
      { done, text: `Return to base <b>${coord(bay.home)}</b>` },
      { done: done && spent <= bay.best, text: done && spent > bay.best ? `Used <b>${spent}</b> fuel — optimal is ${bay.best}` : `Finish on <b>${bay.best} fuel</b> or less` }
    ].map(o => `<li class="${o.done ? "done" : ""}"><i class="obj-check" aria-hidden="true"></i><span>${o.text}</span></li>`).join("");
    if (message !== lastMsg) { lastMsg = message; hud.msg.textContent = message; }
    hud.undo.disabled = log.length <= 1 || !running;
    hud.hint.disabled = !running;
    hud.reset.disabled = false;
    updateCells();
    updateTabs();
  }
  function update() { updateHud(); if (reduceMotion) renderStatic(); }

  function reset(i, opts = {}) {
    level = i; bay = chart(i);
    log = [{ pos: bay.home, pending: bay.targets.slice(), fuel: bay.tank }];
    hint = null; hintPath = null; usedUndo = false; usedHint = false;
    running = true; won = false;
    winEl.hidden = true;
    applyTheme();
    buildBoard();
    snapBoat(bay.home);
    update();
    resizeAll();
    syncActive();
    if (opts.sound !== false) audio.sfx.click();
    if (opts.focus) {
      const first = cellEls.find(b => !b.disabled);
      if (first) first.focus({ preventScroll: true });
    }
  }
  function move(q) {
    if (!running) return;
    const s = log.at(-1);
    if (!bay.next(s.pos).includes(q) || s.fuel < bay.cost(q)) { audio.sfx.error(); return; }
    const cost = bay.cost(q), wasSwimmer = s.pending.includes(q);
    log.push({ pos: q, pending: s.pending.filter(i => i !== q), fuel: s.fuel - cost });
    hint = null; hintPath = null;
    animateBoatTo(q, cost);
    if (wasSwimmer) { audio.sfx.pickup(); ripple(q, "#ffd166", 0.7); splash(q); popup(q, "Rescued!", "good"); }
    else if (cost === 3) { audio.sfx.wave(); ripple(q, "#bfeaff", 0.6); splash(q); popup(q, "−3 fuel", "bad"); }
    else { audio.sfx.move(); ripple(q, "#dff8ff", 0.35); popup(q, "−1", "cost"); }
    update();
    checkWin();
  }
  function checkWin() {
    const s = log.at(-1);
    if (!running || s.pending.length || s.pos !== bay.home) return;
    running = false;
    const spent = bay.tank - s.fuel, prevBest = db.rescues[level];
    const isNewBest = !Number.isInteger(prevBest) || spent < prevBest;
    recordResult(db, level, spent, persist);
    const stars = starsFor(spent, bay.best);
    showWin({ spent, stars, isNewBest, prevBest });
    audio.sfx.win(stars);
    syncActive();
    update();
  }
  function showWin({ spent, stars, isNewBest, prevBest }) {
    win.kicker.textContent = `Mission ${level + 1} of ${bays.length} complete`;
    win.title.textContent = stars === 3 ? "Perfect rescue!" : "Crew safe!";
    win.line.textContent = stars === 3 ? `Optimal route — ${spent} fuel, every swimmer home.` : `You used ${spent} fuel. The optimal route costs ${bay.best}.`;
    win.stars.innerHTML = [0, 1, 2].map(k => `<svg viewBox="0 0 24 24" class="win-star ${k < stars ? "on" : ""}" style="animation-delay:${0.12 + k * 0.14}s" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`).join("");
    win.stats.innerHTML = `<div><dt>Fuel used</dt><dd>${spent}</dd></div><div><dt>Optimal</dt><dd>${bay.best}</dd></div><div><dt>Best</dt><dd>${db.rescues[level]}</dd></div>`;
    const badges = [];
    if (isNewBest) badges.push(`<span class="win-badge gold">${Number.isInteger(prevBest) ? "New best fuel!" : "First rescue!"}</span>`);
    if (!usedUndo && !usedHint) badges.push(`<span class="win-badge mint">Clean run — no hints or undos</span>`);
    if (stars < 3) badges.push(`<span class="win-badge">Optimal is ${bay.best} fuel</span>`);
    win.badges.innerHTML = badges.join("");
    win.next.textContent = level === bays.length - 1 ? "Back to Beacon Bay" : "Next rescue";
    winEl.hidden = false;
    requestAnimationFrame(() => { if (!winEl.hidden) win.next.focus({ preventScroll: true }); });
  }
  function undo() {
    if (!running || log.length <= 1) return;
    log.pop();
    usedUndo = true; hint = null; hintPath = null;
    const s = log.at(-1);
    animateBoatTo(s.pos, 1);
    audio.sfx.undo();
    update();
  }
  function doHint() {
    if (!running) return;
    const s = log.at(-1), r = bay.route(s.pos, s.pending);
    if (!r || !r.path.length) return;
    hint = r.path[0]; hintPath = hintPreview(s.pos, r.path); usedHint = true;
    audio.sfx.hint();
    update();
  }
  function toggleSound() {
    soundOn = !soundOn;
    db.rescueSound = soundOn;
    persist();
    audio.setMuted(!soundOn);
    if (soundOn) audio.unlock();
    updateSoundBtn();
    if (soundOn) audio.sfx.click();
  }
  function onAct(act) {
    if (act === "undo") return undo();
    if (act === "hint") return doHint();
    if (act === "reset") return reset(level, { focus: true });
    if (act === "next") return reset((level + 1) % bays.length, { focus: true });
    if (act === "sound") return toggleSound();
  }
  function onClick(e) {
    audio.unlock();
    if (Date.now() < suppressClickUntil) { e.preventDefault(); return; }
    const b = e.target.closest("button");
    if (!b || !root.contains(b)) return;
    const { cell, bay: index, act } = b.dataset;
    if (index != null) { if (+index !== level) reset(+index, { sound: true }); return; }
    if (cell != null) { move(+cell); return; }
    if (act) onAct(act);
  }
  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.querySelector("dialog[open]")) return;
    audio.unlock();
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6, a: -1, A: -1, d: 1, D: 1, w: -6, W: -6, s: 6, S: 6 }[e.key];
    if (delta) {
      if (!running) return;
      e.preventDefault();
      move(log.at(-1).pos + delta);
      return;
    }
    if (e.key === "u" || e.key === "U") { e.preventDefault(); undo(); }
    else if (e.key === "r" || e.key === "R") { e.preventDefault(); reset(level, { focus: true }); }
    else if (e.key === "h" || e.key === "H") { e.preventDefault(); doHint(); }
    else if (e.key === "m" || e.key === "M") { e.preventDefault(); toggleSound(); }
    else if (/^[1-4]$/.test(e.key)) { e.preventDefault(); reset(+e.key - 1, { focus: true }); }
  }
  let drag = null;
  function onPointerDown(e) {
    audio.unlock();
    if (!running || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function onPointerUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = null;
    if (Math.hypot(dx, dy) < 26) return;
    suppressClickUntil = Date.now() + 280;
    const delta = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : (dy > 0 ? 6 : -6);
    move(log.at(-1).pos + delta);
  }
  function onPointerCancel() { drag = null; }
  function onVisibility() {
    if (document.hidden) setPaused(true);
    else if (!document.querySelector("dialog[open]")) setPaused(false);
  }
  function setPaused(p) {
    if (p === paused) return;
    paused = p;
    if (paused) {
      stopLoop();
      audio.suspend();
    } else {
      startLoop();
      audio.resume();
      if (reduceMotion) renderStatic();
    }
    syncActive();
  }
  let observer = null;
  function checkDialog() {
    const open = !!document.querySelector("dialog[open]");
    if (open && !paused) setPaused(true);
    else if (!open && paused && !document.hidden) setPaused(false);
  }

  root.addEventListener("click", onClick);
  window.addEventListener("keydown", onKey);
  mapEl.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerCancel);
  document.addEventListener("visibilitychange", onVisibility);
  let ro = null;
  if (window.ResizeObserver) { ro = new ResizeObserver(() => resizeAll()); ro.observe(shell); ro.observe(stage); }
  window.addEventListener("resize", resizeAll);
  if (window.MutationObserver && document.body) {
    observer = new MutationObserver(checkDialog);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
  }

  updateSoundBtn();
  reset(0, { sound: false });
  startLoop();
  if (reduceMotion) renderStatic();

  return () => {
    running = false; paused = true;
    stopLoop();
    root.removeEventListener("click", onClick);
    window.removeEventListener("keydown", onKey);
    mapEl.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("resize", resizeAll);
    if (ro) ro.disconnect();
    if (observer) observer.disconnect();
    audio.destroy();
    lastActive = false;
    notify(false);
  };
}
window.RESCUE = { start, chart, _test: { starsFor, recordResult, hintPreview, themes: THEMES, meta: BAY_META } };
})();
