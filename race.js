(() => {
"use strict";
const SEG = 200, DRAW = 100, CAM = 1000, DEPTH = .84, ROAD = 2000, TOP = 13200, LENGTH = 2700, BRAKE_DECEL = TOP * .8, LAST_PUSH = 30;
const TRACKS = {
  city: {
    name: "Neon City", emoji: "🌃", blurb: "Night streets, neon glow and tight bends.",
    sky: ["#06051a", "#1b1147", "#7a2b8f"], skyType: "city", fog: "#2a1650",
    grass: ["#141033", "#1a1540"], shoulder: ["#241d4d", "#2a2258"], road: ["#3a3658", "#353152"],
    rumble: ["#ff3ea5", "#f4f1ff"], edge: "#ff3ea5", line: "#ffe66b", lamp: "#ffe9b0", lampGlow: "rgba(255,220,150,.5)",
    side: ["tower", "sign", "tower"], lights: true, curve: 1, par: [47, 53, 61], par3d: 86, pace: 1
  },
  desert: {
    name: "Dino Canyon", emoji: "🦖", blurb: "Sunset canyon, long straights and dinosaur country.",
    sky: ["#2b1a5e", "#ff7a45", "#ffe29a"], skyType: "desert", fog: "#ffb36b",
    grass: ["#d99a4e", "#cf8f44"], shoulder: ["#b87a3a", "#ad7034"], road: ["#75665c", "#6d5e55"],
    rumble: ["#c0392b", "#fff3e0"], edge: "#ffb347", line: "#fff8e7",
    side: ["cactus", "rock", "mesa", "dino"], lights: false, curve: 1.2, par: [47, 53, 61], par3d: 84, pace: 1.01
  },
  space: {
    name: "Galaxy Road", emoji: "🪐", blurb: "Deep-space highway with glowing crystals and big curves.",
    sky: ["#030214", "#0d1a5c", "#3a1f8a"], skyType: "space", fog: "#1b1466",
    grass: ["#0a0726", "#0e0a30"], shoulder: ["#171048", "#1c1454"], road: ["#4a3fb5", "#4338a6"],
    rumble: ["#23e6d5", "#c6ff4a"], edge: "#23e6d5", line: "#ff7cc4",
    side: ["planet", "crystal", "asteroid", "beacon"], lights: false, curve: 1.45, par: [48, 54, 62], par3d: 85, pace: 1.02
  }
};
const PAINT = { red: "#ff3b3b", blue: "#2f8bff", green: "#38c95c", gold: "#ffc531", violet: "#b26bff", teal: "#23e6d5" };
const RIVALS = [
  { color: "#b26bff", pace: .885, corner: .92, start: 5, x: -.55, num: "2", stripe: "rgba(255,255,255,.8)" },
  { color: "#ff8fd0", pace: .875, corner: .91, start: 10, x: .55, num: "3", stripe: "rgba(255,255,255,.8)" },
  { color: "#23e6d5", pace: .865, corner: .90, start: 15, x: 0, num: "4", stripe: "rgba(20,16,43,.7)" },
  { color: "#ff9a3d", pace: .855, corner: .89, start: 20, x: -.55, num: "5", stripe: "rgba(255,255,255,.8)" },
  { color: "#f4f4f4", pace: .845, corner: .88, start: 25, x: .55, num: "6", stripe: "rgba(20,16,43,.7)" }
];
const GOALS = [
  { id: "finish", label: "Finish the race", test: r => r.place >= 1 },
  { id: "podium", label: "Finish in the top 3", test: r => r.place <= 3 },
  { id: "win", label: "Win the race", test: r => r.place === 1 },
  { id: "time", label: T => `Beat ${T.par[0]} seconds`, test: (r, T) => r.time <= T.par[0] },
  { id: "stars", label: "Collect 12 stars in one race", test: r => r.stars >= 12 },
  { id: "clean", label: "Don't hit any cones", test: r => r.conesHit === 0 },
  { id: "turbo", label: "Use turbo twice in one race", test: r => r.turboUses >= 2 }
];
const MEDALS = { gold: 3, silver: 2, bronze: 1 };
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ordinal = n => ["1st", "2nd", "3rd", "4th", "5th", "6th"][n - 1] || `${n}th`;
const medalFor = place => place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
const betterMedal = (a, b) => (MEDALS[b] || 0) > (MEDALS[a] || 0) ? b : a || null;

function recordOf(records, track) {
  const raw = records && records[track];
  if (typeof raw === "number") return { best: raw, best3d: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
  if (raw && typeof raw === "object") return {
    best: typeof raw.best === "number" ? raw.best : (typeof raw.time === "number" ? raw.time : null),
    best3d: typeof raw.best3d === "number" && Number.isFinite(raw.best3d) ? raw.best3d : null,
    bestPlace: raw.bestPlace || 0, wins: raw.wins || 0, races: raw.races || 0,
    stars: raw.stars || 0, turboUses: raw.turboUses || 0, cleanRaces: raw.cleanRaces || 0,
    medal: raw.medal || null, goals: raw.goals && typeof raw.goals === "object" ? raw.goals : {}
  };
  return { best: null, best3d: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
}
function goalDefs(trackId) {
  const T = TRACKS[trackId] || TRACKS.city;
  return GOALS.map(g => ({ id: g.id, label: typeof g.label === "function" ? g.label(T) : g.label }));
}
const UNFINISHED_SKIP = { finish: true, podium: true, win: true, time: true, clean: true };
function goalsFor(trackId, records, live, threeD = false) {
  const T = TRACKS[trackId] || TRACKS.city, rec = recordOf(records, trackId);
  const par = threeD ? T.par3d : T.par[0], unfinished = !!(live && live.unfinished);
  return GOALS.map(g => ({
    id: g.id,
    label: g.id === "time" ? `Beat ${par} seconds` : (typeof g.label === "function" ? g.label(T) : g.label),
    done: !!(rec.goals && rec.goals[g.id]) || !!(live && !(unfinished && UNFINISHED_SKIP[g.id]) && (g.id === "time" ? live.time <= par : g.test(live, T)))
  }));
}
function mergeRecord(prev, r) {
  const base = recordOf({ x: prev }, "x");
  const goals = { ...base.goals };
  const unfinished = !!r.unfinished;
  for (const g of r.goals || []) if (g.done && !(unfinished && UNFINISHED_SKIP[g.id])) goals[g.id] = true;
  return {
    best: unfinished ? base.best : base.best == null || r.time < base.best ? r.time : base.best,
    best3d: base.best3d,
    bestPlace: base.bestPlace ? Math.min(base.bestPlace, r.place) : r.place,
    wins: base.wins + (r.place === 1 ? 1 : 0),
    races: base.races + 1,
    stars: Math.max(base.stars, r.stars),
    turboUses: Math.max(base.turboUses, r.turboUses),
    cleanRaces: base.cleanRaces + (!unfinished && r.conesHit === 0 ? 1 : 0),
    medal: betterMedal(base.medal, r.medal),
    goals
  };
}
function commitRecord(latest, r) {
  return mergeRecord(recordOf({ x: latest }, "x"), r);
}

function build(T) {
  const segs = []; let y = 0;
  const add = (n, curve, hill) => {
    const y0 = y, y1 = y + hill * SEG, dir = Math.sign(curve), amp = Math.min(1, Math.abs(curve) / 4.5 * 1.15);
    for (let i = 0; i < n; i++) {
      const t = i / n, ease = Math.sin(Math.PI * t);
      y = mix(y0, y1, (1 - Math.cos(Math.PI * t)) / 2);
      segs.push({ y, curve: curve * ease * T.curve, line: curve ? dir * (.26 - .81 * Math.sin(Math.PI * t)) * amp : 0, items: [] });
    }
    y = y1;
  };
  add(64, 0, 0);
  while (segs.length < LENGTH + DRAW + 220) {
    const r = Math.random(), len = 46 + Math.random() * 64 | 0, late = segs.length > LENGTH - 130;
    let curve = 0, hill = 0;
    if (!late) {
      if (r < .26) { curve = 0; hill = (Math.random() * 2 - 1) * 16; }
      else if (r < .60) { curve = (Math.random() * 2 - 1) * 2.4; hill = (Math.random() * 2 - 1) * 20; }
      else if (r < .86) { curve = (Math.random() * 2 - 1) * 4.0; hill = (Math.random() * 2 - 1) * 24; }
      else { curve = (Math.random() < .5 ? -1 : 1) * 5.0; hill = (Math.random() * 2 - 1) * 12; }
    }
    add(len, curve, hill);
  }
  const raw = segs.map(s => s.line);
  for (let i = 0; i < segs.length; i++) {
    let sum = 0, w = 0;
    for (let k = -8; k <= 8; k++) { const j = i + k; if (j >= 0 && j < raw.length) { const ww = 9 - Math.abs(k); sum += raw[j] * ww; w += ww; } }
    segs[i].line = sum / w;
  }
  for (let i = 6; i < LENGTH + 60; i += 5 + Math.random() * 5 | 0) {
    for (const s of [-1, 1]) if (Math.random() < .72) {
      const kind = T.side[Math.random() * T.side.length | 0];
      segs[i].items.push({ kind, x: s * (1.45 + Math.random() * 1.9), v: Math.random() });
    }
  }
  if (T.lights) for (let i = 8; i < LENGTH + 40; i += 16) segs[i].items.push({ kind: "lamp", x: (i / 16 % 2 ? 1 : -1) * 1.22, v: Math.random() });
  for (let i = 10; i < LENGTH - 10; i++) {
    const c = segs[i].curve / T.curve;
    if (Math.abs(c) > 3.4 && Math.abs(segs[i - 6].curve / T.curve) < 1.6 && i % 3 === 0) {
      for (let k = 0; k < 3; k++) segs[i + k * 3].items.push({ kind: "chevron", x: -Math.sign(c) * 1.16, v: Math.sign(c) });
    }
  }
  let i = 100;
  while (i < LENGTH - 70) {
    const line = clamp(segs[i].line, -.72, .72);
    if (Math.random() < .72) {
      const n = 4 + (Math.random() * 2 | 0);
      for (let k = 0; k < n; k++) { const j = i + k * 4; if (j < LENGTH - 40) segs[j].items.push({ kind: "star", x: clamp(segs[j].line, -.78, .78) }); }
      i += n * 4 + 62 + Math.random() * 48 | 0;
    } else {
      const x = clamp(line + (Math.random() < .5 ? -1 : 1) * (.28 + Math.random() * .3), -.8, .8);
      segs[i].items.push({ kind: "cone", x });
      if (Math.random() < .45) segs[i + 5].items.push({ kind: "cone", x: clamp(-x * .8, -.8, .8) });
      i += 46 + Math.random() * 34 | 0;
    }
  }
  return segs;
}

function cornerSpeed(T, curve) { return TOP * clamp(1 - .048 * Math.abs(curve / T.curve), .66, 1); }

function createSim(T, segs, wins = 3) {
  const ease = [.93, .945, .96][wins] || .97;
  const at = z => segs[clamp(Math.floor(z / SEG), 0, segs.length - 1)];
  const accel = TOP * .54;
  const cars = RIVALS.map((r, i) => ({ ...r, pace: r.pace * ease * (T.pace || 1), corner: r.corner * ease, z: r.start * SEG, x: r.x, speed: 0, boost: 0, boostCd: 0, delay: .08 + i * .04 }));
  const p = { pos: 0, x: 0, speed: 0, steer: 0, tilt: 0, slide: false, offroad: false, boost: 0, fuel: 0, stars: 0, turboUses: 0, conesHit: 0, offroadTime: 0, topSpeed: 0, passes: 0, time: 0, wait: 3, over: false, unfinished: false, slip: 0, cleanLine: 0, bump: 0, lastPlace: 6, place: 6 };
  let allRivalsAt = -1;
  const place = () => 1 + cars.filter(c => c.z > p.pos).length;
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
    const dzP = p.pos - c.z;
    if (dzP > 0 && dzP < SEG * 2.2 && Math.abs(p.x - best) < .5) best = clamp(best + (best >= p.x ? .45 : -.45), -.85, .85);
    return best;
  }
  function updateRival(c, dt) {
    c.boost = Math.max(0, c.boost - dt); c.boostCd = Math.max(0, c.boostCd - dt);
    if (c.delay > 0) { c.delay -= dt; return; }
    const cNow = at(c.z).curve / T.curve, gap = c.z - p.pos;
    if (c.boost <= 0 && c.boostCd <= 0 && gap < -12 * SEG && Math.abs(cNow) < .55) {
      let straight = true;
      for (let k = 0; k < 20; k += 4) if (Math.abs(at(c.z + k * SEG).curve / T.curve) > .85) straight = false;
      if (straight) { c.boost = 1.8; c.boostCd = 9; }
    }
    let lim = TOP * c.pace * (c.boost > 0 ? 1.09 : 1);
    for (let k = 0; k <= 60; k += 3) {
      const s = at(c.z + k * SEG), vl = cornerSpeed(T, s.curve) * c.corner, dist = Math.max(0, k * SEG - SEG * .5);
      lim = Math.min(lim, Math.sqrt(vl * vl + 2 * BRAKE_DECEL * dist));
    }
    const rb = gap > 0 ? 1 - .3 * clamp((gap / SEG - 12 - 8 * cars.indexOf(c)) / 130, 0, 1) : gap < -55 * SEG ? 1.02 : 1;
    lim *= rb;
    if (c.speed < lim) c.speed = Math.min(lim, c.speed + accel * .9 * dt);
    else c.speed = Math.max(lim, c.speed - BRAKE_DECEL * dt);
    const target = rivalLine(c);
    c.x += clamp(target - c.x, -2 * dt, 2 * dt);
    c.z = Math.min(LENGTH * SEG + 2000, c.z + c.speed * dt);
  }
  function useTurbo() {
    if (p.fuel < 8 || p.wait > 0 || p.over || p.boost > 0) return false;
    p.fuel = 0; p.boost = 2.3; p.turboUses++;
    return true;
  }
  function step(dt, input) {
    const ev = [];
    if (p.over) return ev;
    if (p.wait > 0) {
      p.wait -= dt;
      if (p.wait > 0) return ev;
      p.wait = 0;
      ev.push({ type: "go" });
      return ev;
    }
    p.time += dt; p.boost = Math.max(0, p.boost - dt); p.bump = Math.max(0, p.bump - dt);
    const sNow = at(p.pos), cNow = sNow.curve / T.curve, vLim = cornerSpeed(T, sNow.curve);
    const braking = !!input.brake;
    let slip = 0;
    for (const c of cars) { const d = c.z - p.pos; if (d > 0 && d < 3.2 * SEG && Math.abs(c.x - p.x) < .46) slip = 1; }
    p.slip = mix(p.slip, slip, Math.min(1, dt * 4));
    const onLine = Math.abs(cNow) > .8 && Math.abs(p.x - sNow.line) < .22 && !p.slide;
    p.cleanLine = mix(p.cleanLine, onLine ? 1 : 0, Math.min(1, dt * 5));
    if (!p.slide && p.speed > vLim * 1.055) { p.slide = true; ev.push({ type: "slide" }); }
    if (p.slide && p.speed <= vLim * (braking ? 1 : .60)) p.slide = false;
    const overRatio = Math.max(0, p.speed / vLim - 1);
    const topGoal = TOP * (p.boost > 0 ? 1.26 : 1) * (1 + .07 * p.slip + .05 * p.cleanLine);
    if (p.slide) {
      if (braking) p.speed = Math.max(0, p.speed - BRAKE_DECEL * dt);
      else p.speed = Math.max(vLim * .58, p.speed - TOP * 1.55 * Math.max(.25, overRatio) * dt);
    } else if (braking) p.speed = Math.max(0, p.speed - BRAKE_DECEL * dt);
    else if (p.speed < topGoal) p.speed = Math.min(topGoal, p.speed + accel * (p.boost > 0 ? 1.7 : 1) * (1 - .42 * p.speed / topGoal) * dt);
    else p.speed = Math.max(topGoal, p.speed - TOP * .5 * dt);
    const rate = p.speed / TOP;
    p.topSpeed = Math.max(p.topSpeed, p.speed);
    p.tilt = mix(p.tilt, input.steer || 0, Math.min(1, dt * 11));
    const steerRate = 2.05 * clamp(rate, .3, 1.05) * (1 - .5 * Math.min(1, overRatio)) * (p.offroad ? .72 : 1);
    p.x += (input.steer || 0) * dt * steerRate;
    p.x += cNow * dt * .25 * rate * rate * (1 + overRatio * 7);
    p.offroad = Math.abs(p.x) > 1.02;
    if (p.offroad) { p.speed = Math.max(TOP * .28, p.speed - TOP * 2.3 * dt); p.offroadTime += dt; }
    p.x = clamp(p.x, -1.75, 1.75);
    const s0 = Math.floor(p.pos / SEG);
    p.pos += p.speed * dt;
    const s1 = Math.floor(p.pos / SEG);
    for (let i = s0 + 1; i <= s1; i++) {
      const sg = segs[i + 2]; if (!sg) continue;
      for (const it of sg.items) {
        if (it.gone) continue;
        if (it.kind === "star") {
          if (Math.abs(it.x - p.x) < .34) { it.gone = true; p.stars++; if (p.fuel < 8) { p.fuel++; if (p.fuel === 8) ev.push({ type: "turboReady" }); } ev.push({ type: "star", x: it.x, seg: i + 2 }); }
        } else if (it.kind === "cone") {
          if (Math.abs(it.x - p.x) < .27) { it.gone = true; p.conesHit++; if (p.boost <= 0) p.speed *= .62; p.bump = .45; ev.push({ type: "cone", x: it.x, seg: i + 2 }); }
        }
      }
    }
    for (const c of cars) updateRival(c, dt);
    for (const c of cars) {
      const d = c.z - p.pos;
      if (Math.abs(d) < SEG * 1.05 && Math.abs(c.x - p.x) < .27 && p.bump <= 0) {
        if (d >= 0) p.speed = Math.min(p.speed, c.speed * .95); else c.speed *= .94;
        p.bump = .45;
        const dir = p.x >= c.x ? 1 : -1;
        p.x = clamp(p.x + dir * .2, -1.75, 1.75);
        c.x = clamp(c.x - dir * .34, -.88, .88);
        ev.push({ type: "bump" });
      }
    }
    const pl = place();
    if (pl < p.lastPlace) { p.passes++; ev.push({ type: "pass", place: pl }); }
    p.lastPlace = pl; p.place = pl;
    if (p.pos >= LENGTH * SEG) {
      p.over = true;
      const finalPlace = place();
      p.place = finalPlace;
      ev.push({ type: "finish", place: finalPlace });
    } else if (!p.over) {
      if (allRivalsAt < 0 && cars.every(c => c.z >= LENGTH * SEG)) {
        allRivalsAt = p.time;
        ev.push({ type: "lastPush" });
      }
      if (allRivalsAt >= 0 && p.time - allRivalsAt >= LAST_PUSH) {
        p.over = true; p.unfinished = true;
        const finalPlace = place();
        p.place = finalPlace;
        ev.push({ type: "finish", place: finalPlace, unfinished: true });
      }
    }
    return ev;
  }
  return { p, cars, at, step, useTurbo, place, get lastPushLeft() { return allRivalsAt >= 0 && !p.over ? Math.max(0, LAST_PUSH - (p.time - allRivalsAt)) : 0; } };
}

/* ---------- procedural audio (engine + effects, no music) ---------- */
function createAudio(enabled) {
  let ac = null, master, engGain, engFilter, osc1, osc2, osc3, windGain, windFilter, tireGain, tireFilter, boostGain, boostFilter, noiseBuf, closed = false, muted = false;
  function ensure() {
    if (!enabled || closed) return null;
    if (ac) { if (ac.state === "suspended" && !muted) ac.resume().catch(() => {}); return ac; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.5), ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      engFilter = ac.createBiquadFilter(); engFilter.type = "lowpass"; engFilter.frequency.value = 480; engFilter.Q.value = 1.1;
      engGain = ac.createGain(); engGain.gain.value = 0;
      osc1 = ac.createOscillator(); osc1.type = "sawtooth"; osc1.frequency.value = 58;
      osc2 = ac.createOscillator(); osc2.type = "square"; osc2.frequency.value = 116;
      osc3 = ac.createOscillator(); osc3.type = "triangle"; osc3.frequency.value = 29;
      const g2 = ac.createGain(); g2.gain.value = .32; const g3 = ac.createGain(); g3.gain.value = .55;
      osc1.connect(engFilter); osc2.connect(g2).connect(engFilter); osc3.connect(g3).connect(engFilter);
      engFilter.connect(engGain).connect(master);
      osc1.start(); osc2.start(); osc3.start();
      windFilter = ac.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 650; windFilter.Q.value = .7;
      windGain = ac.createGain(); windGain.gain.value = 0;
      const ws = ac.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true; ws.connect(windFilter).connect(windGain).connect(master); ws.start();
      tireFilter = ac.createBiquadFilter(); tireFilter.type = "bandpass"; tireFilter.frequency.value = 1300; tireFilter.Q.value = 1.3;
      tireGain = ac.createGain(); tireGain.gain.value = 0;
      const ts = ac.createBufferSource(); ts.buffer = noiseBuf; ts.loop = true; ts.connect(tireFilter).connect(tireGain).connect(master); ts.start();
      boostFilter = ac.createBiquadFilter(); boostFilter.type = "highpass"; boostFilter.frequency.value = 500;
      boostGain = ac.createGain(); boostGain.gain.value = 0;
      const bs = ac.createBufferSource(); bs.buffer = noiseBuf; bs.loop = true; bs.connect(boostFilter).connect(boostGain).connect(master); bs.start();
    } catch { ac = null; }
    return ac;
  }
  function tone(freq, dur, type, vol, to, delay = 0) {
    const a = ensure(); if (!a || muted) return;
    try {
      const t = a.currentTime + delay, o = a.createOscillator(), v = a.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
      if (to && to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol || .06, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(v).connect(master); o.start(t); o.stop(t + dur + .03);
    } catch { /* audio unavailable */ }
  }
  function noise(dur, freq, vol, type, to, delay = 0) {
    const a = ensure(); if (!a || muted) return;
    try {
      const t = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain();
      s.buffer = noiseBuf; f.type = type || "lowpass"; f.frequency.setValueAtTime(freq, t);
      if (to && to !== freq) f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
      v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(vol || .08, t + .015); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
      s.connect(f).connect(v).connect(master); s.start(t); s.stop(t + dur + .03);
    } catch { /* audio unavailable */ }
  }
  function sfx(name) {
    if (!enabled || closed) return;
    if (name === "tick") tone(440, .16, "square", .055);
    else if (name === "go") { tone(880, .34, "square", .07); tone(1320, .34, "triangle", .045); }
    else if (name === "star") { tone(1046, .09, "triangle", .07); tone(1568, .12, "triangle", .055, 1568, .08); }
    else if (name === "ready") { tone(660, .1, "square", .05); tone(990, .14, "square", .05, 990, .1); }
    else if (name === "turbo") { noise(.65, 2000, .11, "bandpass", 280); tone(170, .55, "sawtooth", .07, 760); }
    else if (name === "cone") { noise(.22, 340, .16, "lowpass", 90); tone(120, .2, "square", .055, 48); }
    else if (name === "bump") { noise(.18, 520, .14, "lowpass", 120); tone(92, .18, "sawtooth", .055, 44); }
    else if (name === "pass") { tone(660, .1, "triangle", .055); tone(880, .14, "triangle", .055, 880, .09); }
    else if (name === "goal") { tone(784, .12, "triangle", .06); tone(1046, .18, "triangle", .06, 1046, .1); }
    else if (name === "finish") { [523, 659, 784, 1046].forEach((f, i) => tone(f, .22, "triangle", .07, f, i * .11)); }
  }
  function update(s) {
    if (!ac || closed || muted) return;
    try {
      const now = ac.currentTime, sf = clamp(s.speed / TOP, 0, 1.35);
      const g = sf < .16 ? 0 : sf < .32 ? 1 : sf < .48 ? 2 : sf < .64 ? 3 : sf < .82 ? 4 : 5;
      const lo = [0, .16, .32, .48, .64, .82][g], hi = [.16, .32, .48, .64, .82, 1.35][g];
      const rpm = .24 + .76 * clamp((sf - lo) / (hi - lo), 0, 1);
      const f = 42 + rpm * 118 + (s.boost > 0 ? 20 : 0);
      osc1.frequency.setTargetAtTime(f, now, .045);
      osc2.frequency.setTargetAtTime(f * 2.01, now, .045);
      osc3.frequency.setTargetAtTime(f * .5, now, .045);
      engFilter.frequency.setTargetAtTime(360 + rpm * 1500 + sf * 650 + (s.boost > 0 ? 500 : 0), now, .06);
      const idle = s.wait > 0 ? .028 : .04 + .055 * (s.braking ? .3 : 1);
      engGain.gain.setTargetAtTime(idle, now, .08);
      windGain.gain.setTargetAtTime(.012 + .075 * sf * sf, now, .1);
      windFilter.frequency.setTargetAtTime(480 + sf * 950, now, .1);
      const tire = s.slide ? .085 : s.offroad ? .07 : 0;
      tireGain.gain.setTargetAtTime(tire, now, .05);
      tireFilter.frequency.setTargetAtTime(s.offroad ? 520 : 1350, now, .08);
      boostGain.gain.setTargetAtTime(s.boost > 0 ? .1 : 0, now, .06);
      boostFilter.frequency.setTargetAtTime(s.boost > 0 ? 900 + Math.sin(now * 30) * 250 : 500, now, .05);
    } catch { /* audio unavailable */ }
  }
  function setPaused(on) {
    muted = on;
    if (!ac) return;
    try {
      if (on) { master.gain.setTargetAtTime(0, ac.currentTime, .03); ac.suspend().catch(() => {}); }
      else { ac.resume().catch(() => {}); master.gain.setTargetAtTime(.55, ac.currentTime, .03); }
    } catch { /* audio unavailable */ }
  }
  function close() {
    closed = true;
    try { if (ac) ac.close().catch(() => {}); } catch { /* audio unavailable */ }
    ac = null;
  }
  return { ensure, sfx, update, setPaused, close };
}

/* ---------- drawing ---------- */
const shadeCache = new Map();
function shade(hex, amt) {
  const key = hex + amt;
  let v = shadeCache.get(key);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; gg += (255 - gg) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; gg *= 1 + amt; b *= 1 + amt; }
  v = `rgb(${r | 0},${gg | 0},${b | 0})`;
  shadeCache.set(key, v);
  return v;
}

function makeSky(T, W, H) {
  const cv = document.createElement("canvas"), w = Math.ceil(W * 2), h = Math.ceil(H * .62);
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d");
  let seed = T.skyType === "city" ? 7 : T.skyType === "desert" ? 19 : 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const m = Math.min(W, H);
  if (T.skyType === "city") {
    for (let i = 0; i < 170; i++) { const x = rnd() * w, y = rnd() * h * .78, r = rnd() * 1.5 + .3; c.fillStyle = `rgba(255,255,255,${.22 + rnd() * .62})`; c.fillRect(x, y, r, r); }
    const mx = w * .72, my = h * .27, mr = m * .075;
    const mg = c.createRadialGradient(mx, my, mr * .4, mx, my, mr * 3.4); mg.addColorStop(0, "rgba(255,225,245,.38)"); mg.addColorStop(1, "rgba(255,225,245,0)");
    c.fillStyle = mg; c.beginPath(); c.arc(mx, my, mr * 3.4, 0, 7); c.fill();
    c.fillStyle = "#ffe9f7"; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
    c.fillStyle = "rgba(180,140,210,.35)"; c.beginPath(); c.arc(mx - mr * .3, my - mr * .2, mr * .22, 0, 7); c.arc(mx + mr * .35, my + mr * .25, mr * .16, 0, 7); c.fill();
    for (let layer = 0; layer < 2; layer++) {
      const baseY = h * (layer ? .99 : .87), col = layer ? "#1a1140" : "#241a55";
      let x = -20;
      while (x < w) {
        const bw = 30 + rnd() * 72, bh = (layer ? 55 : 105) + rnd() * (layer ? 105 : 185);
        c.fillStyle = col; c.fillRect(x, baseY - bh, bw, bh + h);
        if (rnd() < .3) { c.fillRect(x + bw * .5 - 1, baseY - bh - 18, 2, 18); c.fillStyle = "#ff3ea5"; c.fillRect(x + bw * .5 - 2, baseY - bh - 20, 4, 4); }
        const cols = Math.max(1, Math.floor(bw / 11)), rows = Math.max(1, Math.floor(bh / 14));
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          if (rnd() < (layer ? .26 : .33)) {
            c.fillStyle = rnd() < .5 ? "rgba(255,230,107,.85)" : rnd() < .5 ? "rgba(35,230,213,.8)" : "rgba(255,62,165,.8)";
            c.fillRect(x + 4 + i * 11, baseY - bh + 6 + j * 14, 5, 7);
          }
        }
        x += bw + 4 + rnd() * 14;
      }
    }
  } else if (T.skyType === "desert") {
    const sx = w * .68, sy = h * .5, sr = m * .16;
    const sg = c.createRadialGradient(sx, sy, sr * .2, sx, sy, sr * 3.4); sg.addColorStop(0, "rgba(255,240,180,.75)"); sg.addColorStop(.4, "rgba(255,170,80,.35)"); sg.addColorStop(1, "rgba(255,140,60,0)");
    c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, sr * 3.4, 0, 7); c.fill();
    const sunG = c.createLinearGradient(0, sy - sr, 0, sy + sr); sunG.addColorStop(0, "#fff3b0"); sunG.addColorStop(.55, "#ffb347"); sunG.addColorStop(1, "#ff5e62");
    c.fillStyle = sunG; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
    c.fillStyle = "rgba(255,140,66,.55)"; for (let i = 0; i < 4; i++) c.fillRect(sx - sr, sy + sr * (.15 + i * .2), sr * 2, sr * (.04 + i * .015));
    for (let i = 0; i < 16; i++) { const cx = rnd() * w, cy = h * (.14 + rnd() * .42), cw = 60 + rnd() * 160; c.fillStyle = `rgba(255,${180 + rnd() * 50 | 0},${120 + rnd() * 60 | 0},${.12 + rnd() * .16})`; c.beginPath(); c.ellipse(cx, cy, cw, 6 + rnd() * 8, 0, 0, 7); c.fill(); }
    for (let layer = 0; layer < 2; layer++) {
      const baseY = h * (layer ? .99 : .9), col = layer ? "#8a3f2b" : "#b85a35";
      let x = -40;
      while (x < w) {
        const mw = 90 + rnd() * 180, mh = (layer ? 38 : 68) + rnd() * (layer ? 48 : 78);
        c.fillStyle = col; c.beginPath(); c.moveTo(x, baseY); c.lineTo(x + mw * .12, baseY - mh); c.lineTo(x + mw * .88, baseY - mh); c.lineTo(x + mw, baseY); c.closePath(); c.fill();
        x += mw + rnd() * 80;
      }
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const nx = rnd() * w, ny = rnd() * h * .9, nr = 80 + rnd() * 190;
      const ng = c.createRadialGradient(nx, ny, 0, nx, ny, nr);
      const cols = [["124,77,255", .28], ["255,62,165", .2], ["35,230,213", .22], ["80,120,255", .25]][i % 4];
      ng.addColorStop(0, `rgba(${cols[0]},${cols[1]})`); ng.addColorStop(1, `rgba(${cols[0]},0)`);
      c.fillStyle = ng; c.beginPath(); c.arc(nx, ny, nr, 0, 7); c.fill();
    }
    for (let i = 0; i < 340; i++) { const x = rnd() * w, y = rnd() * h, r = rnd() * 1.7 + .3; c.fillStyle = `rgba(${rnd() < .2 ? "180,230,255" : "255,255,255"},${.3 + rnd() * .7})`; c.fillRect(x, y, r, r); }
    const px = w * .78, py = h * .34, pr = m * .13;
    const pg = c.createRadialGradient(px - pr * .35, py - pr * .35, pr * .1, px, py, pr); pg.addColorStop(0, "#ffd0f0"); pg.addColorStop(.5, "#c86bff"); pg.addColorStop(1, "#4a1f9a");
    c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill();
    c.save(); c.translate(px, py); c.rotate(-.35); c.strokeStyle = "rgba(255,220,250,.7)"; c.lineWidth = pr * .16; c.beginPath(); c.ellipse(0, 0, pr * 1.75, pr * .42, 0, 0, 7); c.stroke(); c.strokeStyle = "rgba(35,230,213,.55)"; c.lineWidth = pr * .07; c.beginPath(); c.ellipse(0, 0, pr * 2.05, pr * .5, 0, 0, 7); c.stroke(); c.restore();
    c.fillStyle = "#7dff9b"; c.beginPath(); c.arc(w * .22, h * .26, m * .035, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.arc(w * .22 - 4, h * .26 - 4, m * .012, 0, 7); c.fill();
  }
  return cv;
}

const PROPS = {
  tower(g, x, y, u, v) {
    const w = (420 + v * 260) * u, h = (900 + v * 1300) * u;
    g.fillStyle = v > .5 ? "#2b1f66" : "#1f2f6b"; g.fillRect(x - w / 2, y - h, w, h);
    g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(x + w * .22, y - h, w * .28, h);
    g.fillStyle = v > .5 ? "#ff3ea5" : "#23e6d5"; g.fillRect(x - w * .5, y - h - 6 * u, w, 6 * u);
    if (w < 8) return;
    const cols = 4, rows = Math.min(14, Math.max(3, Math.floor(h / (70 * u))));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const lit = ((i * 7 + j * 5 + (v * 97 | 0)) % 5) < 2;
      g.fillStyle = lit ? (v > .5 ? "rgba(255,230,107,.9)" : "rgba(35,230,213,.85)") : "rgba(10,8,30,.55)";
      g.fillRect(x - w * .38 + i * w * .2, y - h * .94 + j * h * .085, w * .12, h * .045);
    }
    g.fillStyle = "#8f86c9"; g.fillRect(x - 1.5 * u, y - h - 60 * u, 3 * u, 60 * u);
    g.fillStyle = "#ff3ea5"; g.beginPath(); g.arc(x, y - h - 62 * u, 4 * u, 0, 7); g.fill();
  },
  lamp(g, x, y, u, v, T) {
    const h = 1250 * u, dir = x < 0 ? 1 : -1;
    g.strokeStyle = "#3a3560"; g.lineWidth = Math.max(1, 26 * u); g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.lineTo(x + dir * 260 * u, y - h - 40 * u); g.stroke();
    const lx = x + dir * 260 * u, ly = y - h - 40 * u;
    const gr = g.createRadialGradient(lx, ly, 0, lx, ly, 220 * u);
    gr.addColorStop(0, T.lampGlow || "rgba(255,220,150,.5)"); gr.addColorStop(1, "rgba(255,220,150,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 220 * u, 0, 7); g.fill();
    g.fillStyle = T.lamp || "#ffe9b0"; g.beginPath(); g.ellipse(lx, ly, 46 * u, 18 * u, 0, 0, 7); g.fill();
  },
  sign(g, x, y, u, v, T, t) {
    const w = 520 * u, h = 300 * u, cy = y - 620 * u;
    g.fillStyle = "#2a2450"; g.fillRect(x - 14 * u, y - 620 * u, 28 * u, 620 * u);
    g.fillStyle = "#120e2e"; g.fillRect(x - w / 2, cy - h / 2, w, h);
    const c = ["#ff3ea5", "#23e6d5", "#ffe66b", "#c6ff4a"][(v * 4 | 0) % 4];
    g.strokeStyle = c; g.lineWidth = Math.max(1, 14 * u); g.strokeRect(x - w / 2 + 10 * u, cy - h / 2 + 10 * u, w - 20 * u, h - 20 * u);
    g.fillStyle = c; g.globalAlpha = .82 + .18 * Math.sin(t * 5 + v * 10);
    for (let i = 0; i < 3; i++) g.fillRect(x - w * .34, cy - h * .22 + i * h * .2, w * (.68 - i * .14), h * .1);
    g.globalAlpha = 1;
  },
  cactus(g, x, y, u, v) {
    const h = (520 + v * 380) * u, w = 120 * u;
    g.strokeStyle = "#2f8a45"; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
    g.lineWidth = w * .62;
    g.beginPath(); g.moveTo(x, y - h * .42); g.lineTo(x - w * 1.5, y - h * .42); g.lineTo(x - w * 1.5, y - h * .72); g.stroke();
    g.beginPath(); g.moveTo(x, y - h * .32); g.lineTo(x + w * 1.5, y - h * .32); g.lineTo(x + w * 1.5, y - h * .6); g.stroke();
    g.strokeStyle = "rgba(160,240,150,.35)"; g.lineWidth = Math.max(1, w * .18);
    g.beginPath(); g.moveTo(x - w * .22, y - h * .05); g.lineTo(x - w * .22, y - h * .95); g.stroke();
  },
  rock(g, x, y, u, v) {
    const w = (260 + v * 180) * u, h = (150 + v * 120) * u;
    g.fillStyle = "#8a5636"; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .72, y - h * .72); g.lineTo(x - w * .2, y - h); g.lineTo(x + w * .45, y - h * .82); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.fillStyle = "#b3744a"; g.beginPath(); g.moveTo(x - w * .72, y - h * .72); g.lineTo(x - w * .2, y - h); g.lineTo(x + w * .1, y - h * .62); g.lineTo(x - w * .35, y - h * .5); g.closePath(); g.fill();
    g.fillStyle = "rgba(0,0,0,.2)"; g.beginPath(); g.moveTo(x + w * .1, y - h * .62); g.lineTo(x + w * .45, y - h * .82); g.lineTo(x + w, y); g.lineTo(x + w * .2, y); g.closePath(); g.fill();
  },
  mesa(g, x, y, u, v) {
    const w = (900 + v * 500) * u, h = (520 + v * 380) * u;
    g.fillStyle = "#a24a2e"; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .72, y - h); g.lineTo(x + w * .72, y - h); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.fillStyle = "#c96a3f"; g.fillRect(x - w * .72, y - h, w * 1.44, h * .16);
    g.fillStyle = "rgba(80,25,15,.28)"; for (let i = 1; i < 4; i++) g.fillRect(x - w * (.86 - i * .04), y - h * (.2 + i * .18), w * (1.72 - i * .08), h * .05);
    g.fillStyle = "rgba(255,200,140,.22)"; g.beginPath(); g.moveTo(x - w * .72, y - h); g.lineTo(x - w * .45, y - h); g.lineTo(x - w * .6, y); g.lineTo(x - w, y); g.closePath(); g.fill();
  },
  dino(g, x, y, u, v) {
    const s = (1 + v * .5) * u * (x < 0 ? 1 : -1);
    g.fillStyle = "#4a2a4e"; g.save(); g.translate(x, y); g.scale(s, s);
    g.beginPath(); g.ellipse(0, -420, 300, 150, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(180, -480); g.quadraticCurveTo(330, -620, 300, -860); g.quadraticCurveTo(290, -980, 380, -960); g.quadraticCurveTo(460, -930, 420, -840); g.quadraticCurveTo(400, -640, 300, -420); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-240, -460); g.quadraticCurveTo(-520, -520, -700, -360); g.quadraticCurveTo(-500, -400, -260, -340); g.closePath(); g.fill();
    g.fillRect(-180, -340, 80, 340); g.fillRect(80, -340, 80, 340); g.fillRect(-40, -330, 70, 330);
    g.restore();
  },
  planet(g, x, y, u, v) {
    const r = (200 + v * 260) * u, cy = y - (520 + v * 300) * u;
    const cols = [["#ff7cc4", "#7a2b8f"], ["#ffc531", "#c96a1a"], ["#7dff9b", "#1a7a5a"], ["#6db8ff", "#2a3f9a"]][v * 4 | 0];
    const gr = g.createRadialGradient(x - r * .35, cy - r * .35, r * .1, x, cy, r);
    gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]);
    g.fillStyle = gr; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = Math.max(1, 30 * u); g.beginPath(); g.ellipse(x, cy, r * 1.65, r * .42, -.3, 0, 7); g.stroke();
    g.strokeStyle = "rgba(35,230,213,.45)"; g.lineWidth = Math.max(1, 14 * u); g.beginPath(); g.ellipse(x, cy, r * 1.95, r * .52, -.3, 0, 7); g.stroke();
  },
  crystal(g, x, y, u, v) {
    const h = (500 + v * 500) * u, w = 150 * u, c = v > .5 ? "#23e6d5" : "#ff7cc4";
    const gr = g.createRadialGradient(x, y - h * .5, 0, x, y - h * .5, h * .9);
    gr.addColorStop(0, v > .5 ? "rgba(35,230,213,.35)" : "rgba(255,124,196,.35)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y - h * .5, h * .9, 0, 7); g.fill();
    for (const [ox, sc] of [[-w * .7, .62], [w * .65, .5], [0, 1]]) {
      const hh = h * sc, ww = w * sc;
      g.fillStyle = c; g.beginPath(); g.moveTo(x + ox - ww, y); g.lineTo(x + ox - ww * .35, y - hh * .72); g.lineTo(x + ox, y - hh); g.lineTo(x + ox + ww * .35, y - hh * .72); g.lineTo(x + ox + ww, y); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.moveTo(x + ox, y - hh); g.lineTo(x + ox + ww * .35, y - hh * .72); g.lineTo(x + ox + ww, y); g.lineTo(x + ox + ww * .15, y); g.closePath(); g.fill();
    }
  },
  asteroid(g, x, y, u, v) {
    const r = (160 + v * 180) * u, cy = y - (360 + v * 260) * u;
    g.fillStyle = "#4a4566"; g.beginPath();
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (.78 + ((i * 37 + (v * 100 | 0)) % 10) / 40); g.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.arc(x - r * .3, cy - r * .3, r * .3, 0, 7); g.fill();
    g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.arc(x + r * .25, cy + r * .15, r * .22, 0, 7); g.arc(x - r * .1, cy + r * .4, r * .14, 0, 7); g.fill();
  },
  beacon(g, x, y, u, v, T, t) {
    const h = 900 * u, c = v > .5 ? "#c6ff4a" : "#23e6d5";
    g.fillStyle = "#2a2450"; g.fillRect(x - 22 * u, y - h, 44 * u, h);
    const gr = g.createRadialGradient(x, y - h, 0, x, y - h, 260 * u);
    gr.addColorStop(0, c); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = .55 + .45 * Math.sin(t * 4 + v * 9); g.fillStyle = gr; g.beginPath(); g.arc(x, y - h, 260 * u, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y - h, 34 * u, 0, 7); g.fill();
  }
};

function drawItem(g, it, q, T, t) {
  const u = q.u, x = q.x + it.x * ROAD * u, y = q.y;
  if (it.kind === "star") {
    const r = 130 * u, cy = y - 230 * u, spin = Math.cos(t * 4 + it.x * 9);
    const gr = g.createRadialGradient(x, cy, 0, x, cy, r * 2.4);
    gr.addColorStop(0, "rgba(255,235,120,.5)"); gr.addColorStop(1, "rgba(255,235,120,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, cy, r * 2.4, 0, 7); g.fill();
    g.save(); g.translate(x, cy); g.scale(Math.max(.25, Math.abs(spin)), 1);
    g.fillStyle = "#ffe03a"; g.strokeStyle = "#b06a00"; g.lineWidth = Math.max(1, 22 * u); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .46 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(-r * .18, -r * .2, r * .16, 0, 7); g.fill();
    g.restore();
  } else if (it.kind === "cone") {
    const w = 160 * u, h = 420 * u;
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(x, y, w * 1.15, w * .3, 0, 0, 7); g.fill();
    g.fillStyle = "#ff6a1a"; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y - h); g.lineTo(x + w, y); g.closePath(); g.fill();
    g.fillStyle = "#ffb066"; g.beginPath(); g.moveTo(x - w * .55, y - h * .45); g.lineTo(x - w * .32, y - h * .72); g.lineTo(x, y - h); g.lineTo(x - w * .05, y - h * .72); g.lineTo(x - w * .28, y - h * .45); g.closePath(); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - w * .62, y - h * .42); g.lineTo(x + w * .62, y - h * .42); g.lineTo(x + w * .48, y - h * .62); g.lineTo(x - w * .48, y - h * .62); g.closePath(); g.fill();
    g.fillStyle = "#c94500"; g.beginPath(); g.roundRect(x - w * 1.25, y - h * .1, w * 2.5, h * .1, 3 * u); g.fill();
  } else if (it.kind === "chevron") {
    const bw = 520 * u, bh = 300 * u, cy = y - 560 * u, dir = it.v >= 0 ? 1 : -1;
    g.fillStyle = "#3a3560"; g.fillRect(x - 16 * u, cy, 32 * u, 560 * u);
    g.fillStyle = "#ffd400"; g.beginPath(); g.roundRect(x - bw / 2, cy - bh / 2, bw, bh, 20 * u); g.fill();
    g.strokeStyle = "#14102b"; g.lineWidth = Math.max(1, 44 * u); g.lineJoin = "miter"; g.lineCap = "butt";
    for (let k = -1; k <= 1; k++) {
      const ox = x + k * bw * .26;
      g.beginPath(); g.moveTo(ox - dir * bw * .1, cy - bh * .3); g.lineTo(ox + dir * bw * .1, cy); g.lineTo(ox - dir * bw * .1, cy + bh * .3); g.stroke();
    }
  }
}

function drawGantry(g, q) {
  const u = q.u, x = q.x, y = q.y, rw = ROAD * u, h = 1500 * u, px = 1.22 * rw;
  for (const s of [-1, 1]) {
    const bx = x + s * px;
    g.fillStyle = "#f4f1ff"; g.fillRect(bx - 34 * u, y - h, 68 * u, h);
    g.fillStyle = "#14102b";
    for (let k = 0; k < Math.ceil(h / (68 * u)); k += 2) g.fillRect(bx - 34 * u, y - h + k * 68 * u, 68 * u, 68 * u);
  }
  const bw = px * 2 + 68 * u, bh = 360 * u, by = y - h - bh * .55;
  g.fillStyle = "#14102b"; g.fillRect(x - bw / 2, by, bw, bh);
  g.fillStyle = "#c6ff4a"; g.fillRect(x - bw / 2, by, bw, 22 * u); g.fillRect(x - bw / 2, by + bh - 22 * u, bw, 22 * u);
  const sq = Math.max(4, 34 * u);
  for (let i = 0; i < Math.floor(bw / sq); i++) {
    g.fillStyle = i % 2 ? "#fff" : "#14102b"; g.fillRect(x - bw / 2 + i * sq, by + 22 * u, sq, 26 * u);
    g.fillStyle = i % 2 ? "#14102b" : "#fff"; g.fillRect(x - bw / 2 + i * sq, by + bh - 48 * u, sq, 26 * u);
  }
  g.fillStyle = "#fff"; g.font = `400 ${Math.max(8, 190 * u)}px Bungee,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("FINISH", x, by + bh / 2);
  for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "#ff3ea5" : "#ffe66b"; g.beginPath(); g.arc(x - bw * .36 + i * bw * .12, by - 14 * u, Math.max(1.5, 16 * u), 0, 7); g.fill(); }
}

function drawCar(g, x, y, w, color, o = {}) {
  const u = w / 100, t = o.time || 0, tilt = o.tilt || 0, spin = o.spin || 0, boost = o.boost, brake = o.brake, lod = w < 46;
  g.save(); g.translate(x, y);
  g.fillStyle = "rgba(0,0,0,.42)"; g.beginPath(); g.ellipse(0, 1 * u, 54 * u, 8 * u, 0, 0, 7); g.fill();
  g.rotate(tilt * .055);
  g.translate(0, o.bounce || 0);
  if (brake) {
    const bg = g.createRadialGradient(0, -32 * u, 4 * u, 0, -32 * u, 70 * u);
    bg.addColorStop(0, "rgba(255,40,60,.45)"); bg.addColorStop(1, "rgba(255,40,60,0)");
    g.fillStyle = bg; g.beginPath(); g.arc(0, -32 * u, 70 * u, 0, 7); g.fill();
  }
  if (boost) {
    for (const s of [-1, 1]) {
      const fl = (26 + Math.sin(t * 42 + s) * 8 + Math.random() * 10) * u, fx = s * 17 * u, fy = -9 * u;
      g.fillStyle = "rgba(255,120,30,.85)"; g.beginPath(); g.moveTo(fx - 6 * u, fy); g.lineTo(fx, fy + fl); g.lineTo(fx + 6 * u, fy); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,220,90,.95)"; g.beginPath(); g.moveTo(fx - 3.4 * u, fy); g.lineTo(fx, fy + fl * .68); g.lineTo(fx + 3.4 * u, fy); g.closePath(); g.fill();
      g.fillStyle = "rgba(180,235,255,.95)"; g.beginPath(); g.moveTo(fx - 1.8 * u, fy); g.lineTo(fx, fy + fl * .38); g.lineTo(fx + 1.8 * u, fy); g.closePath(); g.fill();
    }
  }
  const wb = Math.sin(t * 16 + spin * .01) * 1.1 * u * (o.speedFrac || 0);
  for (const s of [-1, 1]) {
    const wx = s * 38 * u;
    g.fillStyle = "#0b0a12"; g.beginPath(); g.roundRect(wx - 9 * u, -27 * u + wb, 18 * u, 27 * u, 4 * u); g.fill();
    if (!lod) {
      g.fillStyle = "rgba(255,255,255,.08)";
      for (let k = 0; k < 3; k++) g.fillRect(wx - 8 * u, (-22 + k * 7) * u + wb, 16 * u, 1.6 * u);
      g.save(); g.translate(wx, -13 * u + wb);
      g.fillStyle = "#2b2940"; g.beginPath(); g.arc(0, 0, 6.4 * u, 0, 7); g.fill();
      g.strokeStyle = "#c9c6e6"; g.lineWidth = 1.3 * u; g.beginPath(); g.arc(0, 0, 6.4 * u, 0, 7); g.stroke();
      g.strokeStyle = "#e8e6ff"; g.lineWidth = 1.4 * u;
      for (let k = 0; k < 5; k++) { const a = spin + k * Math.PI * 2 / 5; g.beginPath(); g.moveTo(Math.cos(a) * 1.4 * u, Math.sin(a) * 1.4 * u); g.lineTo(Math.cos(a) * 5.6 * u, Math.sin(a) * 5.6 * u); g.stroke(); }
      g.fillStyle = "#ff9a3d"; g.beginPath(); g.arc(0, 0, 1.8 * u, 0, 7); g.fill();
      g.restore();
    }
  }
  g.fillStyle = "#14121f"; g.beginPath(); g.roundRect(-44 * u, -17 * u, 88 * u, 13 * u, 4 * u); g.fill();
  if (!lod) { g.fillStyle = "#2a2740"; for (let i = -2; i <= 2; i++) g.fillRect(i * 11 * u - 1.2 * u, -15 * u, 2.4 * u, 9 * u); }
  for (const s of [-1, 1]) { g.fillStyle = "#0a0912"; g.beginPath(); g.arc(s * 17 * u, -10 * u, 4.2 * u, 0, 7); g.fill(); g.strokeStyle = "#8a86b8"; g.lineWidth = 1.2 * u; g.beginPath(); g.arc(s * 17 * u, -10 * u, 4.2 * u, 0, 7); g.stroke(); }
  const bodyG = g.createLinearGradient(0, -44 * u, 0, -12 * u);
  bodyG.addColorStop(0, shade(color, .38)); bodyG.addColorStop(.45, color); bodyG.addColorStop(1, shade(color, -.42));
  g.fillStyle = bodyG; g.beginPath(); g.roundRect(-47 * u, -44 * u, 94 * u, 32 * u, 10 * u); g.fill();
  g.fillStyle = shade(color, -.12);
  g.beginPath(); g.roundRect(-51 * u, -36 * u, 20 * u, 23 * u, 8 * u); g.fill();
  g.beginPath(); g.roundRect(31 * u, -36 * u, 20 * u, 23 * u, 8 * u); g.fill();
  g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.roundRect(-40 * u, -43 * u, 80 * u, 3 * u, 1.5 * u); g.fill();
  if (!lod) {
    g.fillStyle = o.stripe || "rgba(255,255,255,.85)";
    g.fillRect(-9 * u, -64 * u, 5 * u, 50 * u); g.fillRect(4 * u, -64 * u, 5 * u, 50 * u);
  }
  const cab = g.createLinearGradient(0, -62 * u, 0, -42 * u);
  cab.addColorStop(0, "#0f1730"); cab.addColorStop(.55, "#2a3f6e"); cab.addColorStop(1, "#4a6aa8");
  g.fillStyle = shade(color, -.25);
  g.beginPath(); g.moveTo(-33 * u, -42 * u); g.lineTo(-27 * u, -62 * u); g.lineTo(27 * u, -62 * u); g.lineTo(33 * u, -42 * u); g.closePath(); g.fill();
  g.fillStyle = cab;
  g.beginPath(); g.moveTo(-28 * u, -44 * u); g.lineTo(-23 * u, -59 * u); g.lineTo(23 * u, -59 * u); g.lineTo(28 * u, -44 * u); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.16)";
  g.beginPath(); g.moveTo(-20 * u, -58 * u); g.lineTo(-8 * u, -58 * u); g.lineTo(-16 * u, -45 * u); g.lineTo(-26 * u, -45 * u); g.closePath(); g.fill();
  if (!lod) {
    g.fillStyle = "#1b1830"; g.beginPath(); g.arc(-8 * u, -50 * u, 6 * u, 0, 7); g.fill();
    g.fillStyle = o.helmet || "#ff3ea5"; g.beginPath(); g.arc(-8 * u, -50 * u, 6 * u, Math.PI, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(-12 * u, -51 * u, 8 * u, 1.6 * u);
  }
  g.fillStyle = shade(color, -.3); g.beginPath(); g.roundRect(-27 * u, -66 * u, 54 * u, 7 * u, 3.5 * u); g.fill();
  if (!lod) { g.fillStyle = shade(color, -.2); g.beginPath(); g.roundRect(-54 * u, -54 * u, 8 * u, 6 * u, 2 * u); g.fill(); g.beginPath(); g.roundRect(46 * u, -54 * u, 8 * u, 6 * u, 2 * u); g.fill(); }
  g.fillStyle = "#16131f"; g.fillRect(-24 * u, -72 * u, 4 * u, 10 * u); g.fillRect(20 * u, -72 * u, 4 * u, 10 * u);
  g.fillStyle = o.wing || shade(color, -.15); g.beginPath(); g.roundRect(-43 * u, -77 * u, 86 * u, 7 * u, 3 * u); g.fill();
  g.fillStyle = shade(color, .1); g.fillRect(-43 * u, -77 * u, 86 * u, 2 * u);
  if (!lod) { g.fillStyle = o.wing || shade(color, -.3); g.fillRect(-46 * u, -79 * u, 5 * u, 12 * u); g.fillRect(41 * u, -79 * u, 5 * u, 12 * u); }
  const lit = brake ? "#ff9aa2" : "#ff2b3a";
  g.fillStyle = lit;
  g.beginPath(); g.roundRect(-42 * u, -38 * u, 20 * u, 7 * u, 3 * u); g.fill();
  g.beginPath(); g.roundRect(22 * u, -38 * u, 20 * u, 7 * u, 3 * u); g.fill();
  g.fillStyle = brake ? "rgba(255,180,180,.9)" : "rgba(255,120,130,.55)";
  g.beginPath(); g.roundRect(-40 * u, -36.5 * u, 16 * u, 2.4 * u, 1.2 * u); g.fill();
  g.beginPath(); g.roundRect(24 * u, -36.5 * u, 16 * u, 2.4 * u, 1.2 * u); g.fill();
  g.fillStyle = brake ? "#ff6b78" : "#7a1a28"; g.fillRect(-22 * u, -35.5 * u, 44 * u, 2.4 * u);
  if (!lod) {
    g.fillStyle = "#f4f1ff"; g.beginPath(); g.roundRect(-11 * u, -29 * u, 22 * u, 9 * u, 2 * u); g.fill();
    g.fillStyle = "#14102b"; g.font = `900 ${6.5 * u}px Nunito,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(o.num || "07", 0, -24.2 * u);
  }
  g.restore();
}

function drawSpeedo(g, W, H, kmh, maxKmh, gear, boost) {
  const r = Math.min(46, H * .115), cx = W - r - 22, cy = H - r - 18;
  g.save();
  g.fillStyle = "rgba(11,8,32,.62)"; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.fill();
  g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.stroke();
  const a0 = Math.PI * .78, a1 = Math.PI * 2.22, frac = clamp(kmh / maxKmh, 0, 1);
  g.lineWidth = 6; g.lineCap = "round";
  g.strokeStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  const grad = g.createLinearGradient(cx - r, cy, cx + r, cy); grad.addColorStop(0, "#23e6d5"); grad.addColorStop(.6, "#c6ff4a"); grad.addColorStop(1, "#ff3ea5");
  g.strokeStyle = boost > 0 ? "#ff9a3d" : grad; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * frac); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); g.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); g.stroke(); }
  const na = a0 + (a1 - a0) * frac;
  g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + Math.cos(na) * (r * .2), cy + Math.sin(na) * (r * .2)); g.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10)); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill();
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "#fff"; g.font = `400 ${Math.round(r * .46)}px Bungee,sans-serif`; g.fillText(String(Math.round(kmh)), cx, cy + r * .38);
  g.font = `800 ${Math.round(r * .23)}px Nunito,sans-serif`; g.fillStyle = "rgba(255,255,255,.72)"; g.fillText("km/h", cx, cy + r * .72);
  g.fillStyle = boost > 0 ? "#ff9a3d" : "#c6ff4a"; g.font = `400 ${Math.round(r * .28)}px Bungee,sans-serif`; g.fillText(boost > 0 ? "B" : String(gear), cx, cy - r * .44);
  g.restore();
}

const CSS = `
.rw-race{position:relative;overflow:hidden;border:4px solid #6d5fb3;border-radius:20px;background:#05040f;outline:none;box-shadow:0 10px 30px #0007,inset 0 0 0 1px #ffffff14}
.rw-race canvas{display:block;width:100%;height:clamp(220px,calc(100vh - 252px),560px);touch-action:none;cursor:grab}
.rw-race canvas:active{cursor:grabbing}
.rw-hud{position:absolute;inset:8px 8px auto;display:flex;align-items:center;gap:6px;font-weight:900;font-size:.92rem;pointer-events:none;z-index:2}
.rw-hud .rw-pill{display:inline-flex;align-items:center;gap:5px;height:34px;padding:0 11px;border-radius:99px;background:#0b0820d9;border:1.5px solid #ffffff2b;white-space:nowrap;color:#fff;font-variant-numeric:tabular-nums}
.rw-hud .rw-pos{font-family:Bungee,Nunito,sans-serif;font-weight:400;font-size:.84rem;letter-spacing:.01em}
.rw-hud .rw-pos[data-medal=gold]{background:#ffc531;color:#14102b;border-color:#fff}
.rw-hud .rw-pos[data-medal=silver]{background:#dfe6ff;color:#14102b;border-color:#fff}
.rw-hud .rw-pos[data-medal=bronze]{background:#ffb37a;color:#14102b;border-color:#fff}
.rw-hud .rw-time{font-family:Bungee,Nunito,sans-serif;font-weight:400;font-size:.8rem}
.rw-stars{margin-left:auto}
.rw-fuel{display:inline-flex;gap:2px;align-items:center;margin-left:2px}
.rw-fuel i{display:block;width:4px;height:12px;border-radius:2px;background:#ffffff2e;transition:background .12s}
.rw-fuel i.on{background:var(--orange)}
.rw-fuel i.full{background:var(--lime);box-shadow:0 0 6px #c6ff4a99}
.rw-fuel.rw-ready i{animation:rw-pulse .5s ease-in-out infinite alternate}
.rw-pause-btn{pointer-events:auto;display:grid;place-items:center;width:36px;height:36px;padding:0;border:1.5px solid #ffffff44;border-radius:50%;background:#0b0820d9;color:#fff;font-size:1rem;line-height:1;touch-action:manipulation;flex:none}
.rw-pause-btn:hover{background:#2b2450}
.rw-pause-btn[aria-pressed=true]{background:var(--lime);color:var(--ink);border-color:var(--ink)}
.rw-pause-btn svg{display:block;width:13px;height:13px;fill:currentColor}
.rw-track{position:absolute;left:12px;right:12px;top:48px;height:6px;border-radius:99px;background:#0b0820b3;border:1px solid #ffffff1f;z-index:2;pointer-events:none}
.rw-track i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,var(--cyan),var(--lime))}
.rw-track b{position:absolute;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#fff;border:1.5px solid var(--ink);box-shadow:0 0 0 1px #ffffff55}
.rw-track b.rw-me{width:11px;height:11px;margin:-5.5px 0 0 -5.5px;background:var(--lime);z-index:1;box-shadow:0 0 8px #c6ff4acc}
.rw-coach{position:absolute;left:50%;top:62px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;max-width:calc(100% - 24px);padding:4px 11px 4px 6px;border-radius:12px;background:#0b0820e6;border:1.5px solid #ffffff2e;color:#fff;font-weight:800;font-size:.86rem;line-height:1.25;pointer-events:none;box-shadow:0 3px 0 #0006;transition:border-color .15s,background .15s;z-index:2}
.rw-coach b{flex:none;padding:2px 7px;border-radius:7px;background:var(--cyan);color:var(--ink);font:400 .64rem/1.4 Bungee,Nunito,sans-serif;letter-spacing:.02em}
.rw-coach[data-tone=warn]{border-color:var(--pink);background:#2a0b22ee}
.rw-coach[data-tone=warn] b{background:var(--pink);color:#fff}
.rw-coach[data-tone=good]{border-color:var(--lime)}
.rw-coach[data-tone=good] b{background:var(--lime)}
.rw-coach[data-tone=turbo]{border-color:var(--orange);background:#2a160bee}
.rw-coach[data-tone=turbo] b{background:var(--orange)}
#r-count.rw-count{position:absolute;inset:0;display:grid;place-items:center;font:400 clamp(3.4rem,11vw,5.6rem)/1 Bungee,sans-serif;color:var(--lime);text-shadow:4px 4px 0 var(--ink),0 0 30px #c6ff4a66;pointer-events:none;z-index:3}
#r-count.rw-count.rw-pop{animation:rw-pop .32s cubic-bezier(.2,1.6,.4,1)}
.rw-drag{position:absolute;left:50%;bottom:16px;width:132px;height:8px;margin-left:-66px;border-radius:99px;background:#0b0820b3;border:1px solid #ffffff2e;opacity:0;transition:opacity .15s;pointer-events:none;z-index:2}
.rw-drag.on{opacity:1}
.rw-drag i{position:absolute;top:-4px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:var(--lime);border:2px solid var(--ink);box-shadow:0 0 8px #c6ff4acc}
.rw-pause{position:absolute;inset:0;display:grid;place-items:center;padding:10px;background:#0b0820d9;z-index:5}
.rw-pause[hidden]{display:none}
.rw-pause-card{width:min(100%,470px);max-height:100%;overflow:auto;padding:14px 16px;border:3px solid var(--ink);border-radius:18px;background:var(--paper);color:var(--ink);text-align:center;box-shadow:0 6px 0 #0008}
.rw-pause-card h2{font-size:1.3rem;margin-bottom:2px}
.rw-pause-sub{margin:0 0 8px;font-weight:700;font-size:.86rem;color:#3d3566}
.rw-goals{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin:0 0 8px;padding:0;list-style:none;text-align:left}
.rw-goals li{display:flex;align-items:center;gap:5px;padding:3px 7px;border-radius:8px;background:#ece5ff;font-size:.76rem;font-weight:800;line-height:1.2;color:#3d3566}
.rw-goals li.done{background:#dcffb0;color:#1c3a0a}
.rw-goals li b{flex:none;font-size:.8rem}
.rw-pause-keys{display:inline-block;margin-bottom:8px;padding:4px 9px;border-radius:9px;background:#ece5ff;color:#3d3566;font-size:.74rem;font-weight:800}
.rw-resume{width:100%;min-height:46px;padding:6px 18px}
.rw-pads{display:grid;grid-template-columns:1fr 1fr 1fr 1.15fr;gap:8px;margin-top:8px}
.rw-pad{min-height:62px;border:3px solid var(--ink);border-radius:16px;background:#fff;color:var(--ink);font-size:1.55rem;font-weight:900;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;box-shadow:0 4px 0 #0007;transition:transform .07s,background .07s;line-height:1}
.rw-pad:active,.rw-pad.is-down{transform:translateY(3px);box-shadow:0 1px 0 #0007;background:var(--lime)}
.rw-brake{background:#ffd7e6;color:#7a103f;font:400 .82rem/1.1 Bungee,Nunito,sans-serif}
.rw-brake.is-down{background:var(--pink);color:#fff}
.rw-brake.rw-hint{animation:rw-pulse .5s ease-in-out infinite alternate;border-color:var(--pink);background:var(--pink);color:#fff}
.rw-turbo{background:var(--orange);color:var(--ink);font:400 .82rem/1.1 Bungee,Nunito,sans-serif}
.rw-turbo:disabled{background:#453a78;color:#a99fd6;box-shadow:none;opacity:.85}
.rw-turbo.rw-ready{animation:rw-pulse .5s ease-in-out infinite alternate;background:var(--orange);color:var(--ink)}
.rw-turbo.is-down{background:var(--lime)}
.rw-keys{margin:6px 0 0;text-align:center;color:#c5bcf0;font-size:.76rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-keys kbd{display:inline-block;padding:0 5px;border-radius:5px;background:#2b2450;border:1px solid #6d5fb3;color:#fff;font:800 .72rem Nunito,sans-serif}
@keyframes rw-pulse{from{filter:brightness(1)}to{filter:brightness(1.22)}}
@keyframes rw-pop{from{transform:scale(.5);opacity:.2}to{transform:scale(1);opacity:1}}
@media(max-width:560px){
  .rw-pads{grid-template-columns:1fr 1fr;gap:7px}
  .rw-pad{min-height:54px}
  .rw-race canvas{height:clamp(200px,calc(100vh - 330px),420px)}
  .rw-hud{font-size:.8rem;gap:4px}
  .rw-hud .rw-pill{padding:0 8px;height:30px}
  .rw-coach{top:54px;font-size:.72rem;padding:3px 8px 3px 5px;max-width:calc(100% - 16px)}
  .rw-coach b{font-size:.56rem;padding:2px 5px}
  .rw-pause-btn{width:32px;height:32px;font-size:.9rem}
  .rw-goals{grid-template-columns:1fr}
  .rw-keys{font-size:.68rem}
}
@media(prefers-reduced-motion:reduce){
  .rw-brake.rw-hint,.rw-turbo.rw-ready,.rw-fuel.rw-ready i{animation:none}
  #r-count.rw-count.rw-pop{animation:none}
}`;

// Runs one race inside `root`; returns a stop function with .pause()/.resume()/.toggle().
function start(root, opts = {}) {
  const { track: id, paint = "red", sound = true, done, onActive, records } = opts;
  const T = TRACKS[id] || TRACKS.city;
  const segs = build(T), sim = createSim(T, segs, recordOf(records, id).wins), p = sim.p;
  const audio = createAudio(!!sound);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pipsHtml = Array.from({ length: 8 }, () => "<i></i>").join("");
  const dotsHtml = sim.cars.map(c => `<b style="background:${c.color}"></b>`).join("") + `<b class="rw-me"></b>`;
  root.innerHTML = `<style>${CSS}</style>
    <div class="race rw-race" tabindex="-1">
      <canvas aria-label="Racing game. Steer with left and right arrows or drag on the road, hold down to brake for bends, press space for turbo, and press P to pause." role="img"></canvas>
      <div class="hud rw-hud">
        <span id="r-pos" class="rw-pill rw-pos">🏁 6th / 6</span>
        <span id="r-time" class="rw-pill rw-time">⏱ 0.0</span>
        <span id="r-star" class="rw-pill rw-stars">⭐ <b id="r-star-n">0</b><span class="rw-fuel" id="r-fuel" aria-label="Turbo charge">${pipsHtml}</span></span>
        <button class="rw-pause-btn" id="r-pause" type="button" aria-label="Pause race" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="5" height="18" rx="1.4"/><rect x="14" y="3" width="5" height="18" rx="1.4"/></svg></button>
      </div>
      <div class="track-bar rw-track" aria-hidden="true"><i id="r-prog"></i>${dotsHtml}</div>
      <div class="rw-coach" data-tone="info"><b>Coach</b><span id="r-tip" role="status" aria-live="polite">Get ready!</span></div>
      <div id="r-count" class="rw-count" aria-live="polite"></div>
      <div class="rw-drag" id="r-drag" aria-hidden="true"><i></i></div>
      <div class="rw-pause" id="r-pause-panel" hidden role="dialog" aria-modal="true" aria-labelledby="r-pause-title">
        <div class="rw-pause-card">
          <h2 id="r-pause-title">Paused</h2>
          <p class="rw-pause-sub">Race clock frozen. Goals for ${T.name}:</p>
          <ul class="rw-goals" id="r-goals"></ul>
          <div class="rw-pause-keys">← → steer · ↓ brake · Space turbo · P resume · drag on road to steer</div>
          <button class="btn rw-resume" id="r-resume" type="button">Resume race</button>
        </div>
      </div>
    </div>
    <div class="pads rw-pads">
      <button class="pad rw-pad rw-left" data-pad="l" type="button" aria-label="Steer left">◀</button>
      <button class="pad rw-pad rw-right" data-pad="r" type="button" aria-label="Steer right">▶</button>
      <button class="pad rw-pad rw-brake" data-pad="brake" type="button" aria-label="Brake, hold for bends">BRAKE</button>
      <button class="pad fire rw-pad rw-turbo" data-pad="b" type="button" aria-label="Turbo, collect 8 stars to fill" disabled>TURBO</button>
    </div>
    <p class="rw-keys"><kbd>←</kbd> <kbd>→</kbd> steer · <kbd>↓</kbd> brake · <kbd>Space</kbd> turbo · <kbd>P</kbd> pause · or drag on the road to steer</p>`;
  const cv = root.querySelector("canvas"), g = cv.getContext("2d"), el = k => root.querySelector("#r-" + k);
  const raceEl = root.querySelector(".rw-race"), fire = root.querySelector(".rw-turbo"), brakeBtn = root.querySelector(".rw-brake");
  const pauseBtn = root.querySelector("#r-pause"), pausePanel = root.querySelector("#r-pause-panel"), resumeBtn = root.querySelector("#r-resume");
  const coachBox = root.querySelector(".rw-coach"), coachEl = root.querySelector("#r-tip"), styleEl = root.querySelector("style");
  const fuelEl = root.querySelector("#r-fuel"), pips = [...fuelEl.children], dragEl = root.querySelector("#r-drag"), dragKnob = dragEl.firstElementChild;
  const progEl = root.querySelector("#r-prog"), dots = [...root.querySelectorAll(".rw-track b")], meDot = root.querySelector(".rw-track b.rw-me"), goalsEl = root.querySelector("#r-goals");
  const keys = { l: false, r: false, brake: false };
  const drag = { id: null, sx: 0, sy: 0, steer: 0, brake: false, active: false };
  let W = 1, H = 1, raf = 0, paused = false, stopped = false, finished = false, active = false, last = performance.now();
  let bg = 0, camX = 0, shake = 0, time = 0, shown = "", tipKey = "", tipLock = 0, eventTip = null, turboState = "", goTimer = 0;
  let skyCv = null, skyGrad = null, vigGrad = null, dpr = 1, quality = 1, frameAcc = 0, frameN = 0, gear = 1;
  const parts = [], lastHud = { pos: "", time: "", stars: "", fuel: -1, pct: -1 };
  const setActive = on => { if (active === on) return; active = on; try { if (typeof onActive === "function") onActive(on); } catch { /* shell callback */ } };
  const size = () => {
    W = Math.max(1, cv.clientWidth); H = Math.max(1, cv.clientHeight);
    dpr = Math.min(1.5, window.devicePixelRatio || 1) * quality;
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    skyCv = makeSky(T, W, H);
    skyGrad = g.createLinearGradient(0, 0, 0, H * .62);
    skyGrad.addColorStop(0, T.sky[0]); skyGrad.addColorStop(.55, T.sky[1]); skyGrad.addColorStop(1, T.sky[2]);
    vigGrad = g.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .25, W / 2, H * .5, Math.max(W, H) * .72);
    vigGrad.addColorStop(0, "rgba(255,120,40,0)"); vigGrad.addColorStop(1, "rgba(255,110,30,.28)");
  };
  const syncTurbo = () => {
    const ready = p.fuel >= 8 && p.wait <= 0 && !paused && !p.over && p.boost <= 0;
    const state = p.boost > 0 ? "boost" : ready ? "ready" : "off";
    if (state !== turboState) {
      turboState = state;
      fire.disabled = state !== "ready";
      fire.classList.toggle("rw-ready", state === "ready");
      fire.textContent = state === "boost" ? "BOOST!" : "TURBO";
      fire.setAttribute("aria-label", state === "boost" ? "Turbo boosting" : state === "ready" ? "Turbo ready" : "Turbo, collect 8 stars to fill");
    }
    if (lastHud.fuel !== p.fuel) {
      pips.forEach((pip, i) => { pip.classList.toggle("on", i < p.fuel); pip.classList.toggle("full", p.fuel >= 8); });
      fuelEl.classList.toggle("rw-ready", p.fuel >= 8);
      lastHud.fuel = p.fuel;
    }
  };
  const tryTurbo = () => {
    if (paused || stopped || finished || p.over) return;
    audio.ensure();
    if (sim.useTurbo()) {
      audio.sfx("turbo");
      eventTip = { text: "Turbo! Hold your line.", tone: "turbo", time: 1.2 };
      shake = Math.max(shake, .5);
      syncTurbo();
    }
  };
  function say(key, text, tone, urgent = false) {
    if (key === tipKey) return;
    if (!urgent && tipLock > 0) return;
    tipKey = key; tipLock = urgent ? 0 : 1;
    coachEl.textContent = text; coachBox.dataset.tone = tone;
  }
  function coach(dt) {
    if (p.wait > 0 || p.over) return;
    const sNow = sim.at(p.pos), cNow = sNow.curve / T.curve, vLim = cornerSpeed(T, sNow.curve), overRatio = p.speed / vLim - 1;
    let needBrake = false;
    for (let k = 0; k <= 60; k += 3) {
      const s = sim.at(p.pos + k * SEG), c = s.curve / T.curve;
      if (Math.abs(c) < 1.1) continue;
      const vl = cornerSpeed(T, s.curve), dist = k * SEG;
      const brakeDist = Math.max(0, (p.speed * p.speed - vl * vl) / (2 * BRAKE_DECEL));
      if (p.speed > vl * 1.03 && dist < brakeDist + 30 * SEG) { needBrake = true; break; }
    }
    brakeBtn.classList.toggle("rw-hint", needBrake && !p.offroad && !p.slide);
    const remaining = LENGTH * SEG - p.pos, nearFinish = remaining < 45 * SEG;
    let rivalAhead = false;
    for (const c of sim.cars) if (c.z > p.pos && c.z - p.pos < 4 * SEG && Math.abs(c.x - p.x) < .55) rivalAhead = true;
    let straight = true;
    for (let k = 0; k <= 30; k += 5) if (Math.abs(sim.at(p.pos + k * SEG).curve / T.curve) > .9) straight = false;
    if (p.offroad) { say("offroad", "Off the road! Steer back onto the track.", "warn", true); return; }
    if (p.slide || overRatio > .12) { say("slide", "Too fast! Ease off and steer into the bend.", "warn", true); return; }
    if (needBrake) { say("brake", "Bend ahead — hold Brake to slow down!", "warn", true); return; }
    if (eventTip) { say("event:" + eventTip.text, eventTip.text, eventTip.tone, true); return; }
    if (sim.lastPushLeft > 0) { say("lastpush", "Last push to the finish!", "good", false); return; }
    if (nearFinish) { say("finish", "Finish line ahead — full speed!", "good", false); return; }
    if (p.slip > .5 && Math.abs(cNow) < 1.2) { say("slip", "Slipstream! Stay tucked in to go faster.", "good", false); return; }
    if (Math.abs(cNow) > 1.1) {
      if (Math.abs(p.x - sNow.line) > .45) { say("apex", "Aim for the glowing line at the apex.", "info", false); return; }
      say("clean", "Clean line! Power out of the bend.", "good", false); return;
    }
    if (straight) {
      if (p.boost > 0) { say("boost", "Turbo! Hold your line.", "turbo", false); return; }
      if (p.fuel >= 8) { say("turbo", "Straight ahead — hit Turbo!", "turbo", false); return; }
      if (p.fuel >= 5) { say("almost", "Almost full turbo — grab more stars.", "info", false); return; }
      say("stars", "Grab stars on the straight to fill Turbo.", "info", false); return;
    }
    if (rivalAhead) { say("rival", "Rival ahead — slip past on the inside.", "info", false); return; }
    say("line", "Follow the glowing line through the bends.", "info", false);
  }
  function renderGoals() {
    const rec = recordOf(records, id);
    goalsEl.innerHTML = goalDefs(id).map(g => {
      const done = !!(rec.goals && rec.goals[g.id]);
      let extra = "";
      if (g.id === "stars") extra = ` · ${Math.min(12, p.stars)}/12`;
      else if (g.id === "clean") extra = p.conesHit ? ` · ${p.conesHit} hit` : " · on track";
      else if (g.id === "turbo") extra = ` · ${Math.min(2, p.turboUses)}/2`;
      return `<li class="${done ? "done" : ""}"><b>${done ? "✓" : "○"}</b><span>${g.label}${extra}</span></li>`;
    }).join("");
  }
  function spawn(kind, x, y, n, opt = {}) {
    for (let i = 0; i < n && parts.length < 90; i++) {
      const a = opt.angle != null ? opt.angle + (Math.random() - .5) * (opt.spread || 1.2) : Math.random() * Math.PI * 2;
      const sp = (opt.speed || 80) * (.4 + Math.random() * .9);
      parts.push({ kind, x: x + (Math.random() - .5) * (opt.jitter || 10), y: y + (Math.random() - .5) * (opt.jitter || 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (opt.life || .5) * (.6 + Math.random() * .7), max: opt.life || .5, size: (opt.size || 8) * (.6 + Math.random() * .8), color: opt.color || "#fff", rot: Math.random() * 6, vr: (Math.random() - .5) * 8, grav: opt.grav || 0 });
    }
  }
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const pt = parts[i]; pt.life -= dt;
      if (pt.life <= 0) { parts.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pt.grav * dt; pt.rot += pt.vr * dt;
    }
  }
  function drawParts() {
    for (const pt of parts) {
      const a = clamp(pt.life / pt.max, 0, 1);
      g.save(); g.globalAlpha = a * (pt.kind === "smoke" ? .55 : .95); g.translate(pt.x, pt.y); g.rotate(pt.rot);
      if (pt.kind === "smoke") { g.fillStyle = pt.color; g.beginPath(); g.arc(0, 0, pt.size * (1.6 - a * .6), 0, 7); g.fill(); }
      else if (pt.kind === "star") { g.fillStyle = pt.color; g.beginPath(); for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4, rr = k % 2 ? pt.size * .42 : pt.size; g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); } g.closePath(); g.fill(); }
      else { g.fillStyle = pt.color; g.fillRect(-pt.size * .5, -pt.size * .25, pt.size, pt.size * .5); }
      g.restore();
    }
  }
  function finish(place) {
    if (finished) return;
    finished = true;
    setActive(false);
    cancelAnimationFrame(raf); raf = 0;
    audio.setPaused(true);
    const timeR = Math.round(p.time * 10) / 10;
    const medal = medalFor(place);
    const unfinished = !!p.unfinished;
    const live = { place, time: timeR, stars: p.stars, turboUses: p.turboUses, conesHit: p.conesHit, unfinished };
    const prev = recordOf(records, id);
    const goals = goalsFor(id, records, live);
    const newGoals = goals.filter(gr => gr.done && !(prev.goals && prev.goals[gr.id])).map(gr => gr.id);
    const result = {
      track: id, place, time: timeR, stars: p.stars, totalStars: p.stars, turboUses: p.turboUses, conesHit: p.conesHit,
      offroadTime: Math.round(p.offroadTime * 10) / 10, topSpeed: Math.round(p.topSpeed / TOP * 280), passes: p.passes,
      clean: p.conesHit === 0, medal, goals, newGoals, unfinished, bestTime: prev.best,
      newBest: !unfinished && (prev.best == null || timeR < prev.best)
    };
    result.record = mergeRecord(prev, result);
    result.commit = latest => commitRecord(latest, result);
    audio.sfx("finish");
    if (typeof done === "function") done(result);
  }
  function step(dt) {
    if (p.wait > 0) {
      const n = Math.ceil(p.wait), txt = String(n);
      if (txt !== shown) { shown = txt; el("count").textContent = txt; el("count").classList.remove("rw-pop"); void el("count").offsetWidth; el("count").classList.add("rw-pop"); audio.sfx("tick"); }
    }
    let steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    if (drag.active) steer = clamp(steer + drag.steer, -1, 1);
    const evs = sim.step(dt, { steer, brake: keys.brake || drag.brake });
    for (const ev of evs) {
      if (ev.type === "go") {
        setActive(true); audio.sfx("go"); goTimer = .85;
        el("count").textContent = "GO!"; el("count").classList.remove("rw-pop"); void el("count").offsetWidth; el("count").classList.add("rw-pop");
      } else if (ev.type === "star") {
        audio.sfx("star");
        spawn("star", W / 2 + (Math.random() - .5) * 90, H - 90, 8, { color: "#ffe03a", speed: 130, life: .55, size: 9, grav: 160 });
      } else if (ev.type === "turboReady") {
        audio.sfx("ready"); eventTip = { text: "Turbo ready! Save it for a straight.", tone: "turbo", time: 1.5 };
      } else if (ev.type === "cone") {
        audio.sfx("cone"); shake = Math.max(shake, .6);
        spawn("spark", W / 2, H - 70, 12, { color: "#ff8a2a", speed: 220, life: .45, size: 8, grav: 420 });
        eventTip = { text: "Watch out for cones!", tone: "warn", time: .9 };
      } else if (ev.type === "bump") {
        audio.sfx("bump"); shake = Math.max(shake, .5);
        spawn("spark", W / 2 + (Math.random() < .5 ? -50 : 50), H - 80, 10, { color: "#ffe9a0", speed: 200, life: .35, size: 6, grav: 300 });
        eventTip = { text: "Rival close! Steer around them.", tone: "warn", time: .9 };
      } else if (ev.type === "pass") {
        audio.sfx("pass"); eventTip = { text: `Nice pass! You're in ${ordinal(ev.place)}.`, tone: "good", time: 1.2 };
      } else if (ev.type === "lastPush") {
        audio.sfx("ready"); eventTip = { text: "Last push to the finish!", tone: "good", time: 3.5 };
      } else if (ev.type === "finish") {
        finish(ev.place); return;
      }
    }
    if (p.wait <= 0) {
      if (goTimer > 0) { goTimer -= dt; if (goTimer <= 0) { el("count").textContent = ""; shown = ""; } }
      time += dt; shake = Math.max(0, shake - dt * 2.2); tipLock = Math.max(0, tipLock - dt);
      if (eventTip) { eventTip.time -= dt; if (eventTip.time <= 0) eventTip = null; }
      const rate = p.speed / TOP;
      camX = mix(camX, p.x, Math.min(1, dt * 7));
      bg += sim.at(p.pos).curve * rate * dt * 14;
      if (p.slide || p.offroad) {
        if (Math.random() < .6) spawn("smoke", W / 2 + (p.tilt * 12) + (Math.random() < .5 ? -42 : 42), H - 24, 1, { color: p.offroad ? "rgb(232,196,140)" : "rgb(225,225,245)", speed: 34, angle: -Math.PI / 2, spread: 1.4, life: .55, size: 11, jitter: 14 });
      }
      if (p.boost > 0 && Math.random() < .7) spawn("spark", W / 2 + (Math.random() < .5 ? -20 : 20), H - 36, 1, { color: Math.random() < .5 ? "#ffb347" : "#fff3a0", speed: 90, angle: Math.PI / 2, spread: .8, life: .35, size: 5 });
      updateParts(dt);
      coach(dt); syncTurbo();
    }
  }
  function draw() {
    const rate = p.speed / TOP, horizonY = H * .5, baseScale = Math.max(1, H / W * .8);
    const shx = shake > 0 && !reduced ? (Math.random() * 2 - 1) * shake * 5 : 0, shy = shake > 0 && !reduced ? (Math.random() * 2 - 1) * shake * 4 : 0;
    g.fillStyle = skyGrad; g.fillRect(0, 0, W, H * .62);
    if (skyCv) {
      const off = ((bg * .35) % W + W) % W, sh = skyCv.height;
      g.drawImage(skyCv, off, 0, W, sh, 0, 0, W, sh);
    }
    const b = Math.floor(p.pos / SEG), frac = (p.pos % SEG) / SEG, camY = CAM + mix(sim.at(p.pos).y, sim.at(p.pos + SEG).y, frac);
    const pts = []; let cx = 0, dx = -sim.at(p.pos).curve * frac, low = H;
    for (let n = 0; n < DRAW; n++) {
      const s = segs[b + n]; if (!s) break;
      const z = Math.max(1, (n - frac) * SEG), k = DEPTH / z, u = k * W / 2 * baseScale;
      const q = { s, n, idx: b + n, x: W / 2 + shx + k * (cx - camX * ROAD) * W / 2 * baseScale, y: horizonY + shy - k * (s.y - camY) * H * .5, u, clip: low };
      cx += dx; dx += s.curve;
      pts.push(q);
      const pr = pts[n - 1];
      if (!pr || n < 2 || q.y >= low) continue;
      const alt = Math.floor((b + n) / 3) % 2, rw = ROAD;
      const quad = (c, a1, a2, b1, b2) => { g.fillStyle = c; g.beginPath(); g.moveTo(a1, pr.y + 1); g.lineTo(a2, pr.y + 1); g.lineTo(b2, q.y); g.lineTo(b1, q.y); g.fill(); };
      const base = n === 2 ? H : Math.min(low, pr.y);
      g.fillStyle = T.grass[alt]; g.fillRect(0, q.y, W, base - q.y + 1);
      quad(T.shoulder[alt], pr.x - rw * 1.3 * pr.u, pr.x + rw * 1.3 * pr.u, q.x - rw * 1.3 * q.u, q.x + rw * 1.3 * q.u);
      quad(T.rumble[alt], pr.x - rw * 1.13 * pr.u, pr.x + rw * 1.13 * pr.u, q.x - rw * 1.13 * q.u, q.x + rw * 1.13 * q.u);
      const idx = b + n, checker = (idx >= LENGTH && idx < LENGTH + 5) || idx < 2;
      if (checker) {
        const cols = 12, row = (idx >= LENGTH ? idx - LENGTH : idx) % 2;
        for (let c = 0; c < cols; c++) {
          const l0 = -1 + c * 2 / cols, l1 = -1 + (c + 1) * 2 / cols;
          quad((c + row) % 2 ? "#f4f1ff" : "#14102b", pr.x + l0 * rw * pr.u, pr.x + l1 * rw * pr.u, q.x + l0 * rw * q.u, q.x + l1 * rw * q.u);
        }
      } else {
        quad(T.road[alt], pr.x - rw * pr.u, pr.x + rw * pr.u, q.x - rw * q.u, q.x + rw * q.u);
        if (alt) for (const l of [-.33, .33]) quad("rgba(255,255,255,.72)", pr.x + (l - .014) * rw * pr.u, pr.x + (l + .014) * rw * pr.u, q.x + (l - .014) * rw * q.u, q.x + (l + .014) * rw * q.u);
        quad(T.edge, pr.x - rw * 1.0 * pr.u, pr.x - rw * .975 * pr.u, q.x - rw * 1.0 * q.u, q.x - rw * .975 * q.u);
        quad(T.edge, pr.x + rw * .975 * pr.u, pr.x + rw * 1.0 * pr.u, q.x + rw * .975 * q.u, q.x + rw * 1.0 * q.u);
        const lineX = s.line || 0;
        if (n > 2 && idx % 6 < 3) {
          quad("rgba(20,16,43,.35)", pr.x + (lineX - .07) * rw * pr.u, pr.x + (lineX + .07) * rw * pr.u, q.x + (lineX - .07) * rw * q.u, q.x + (lineX + .07) * rw * q.u);
          g.globalAlpha = .62 + .18 * Math.sin(time * 4);
          quad(T.line, pr.x + (lineX - .03) * rw * pr.u, pr.x + (lineX + .03) * rw * pr.u, q.x + (lineX - .03) * rw * q.u, q.x + (lineX + .03) * rw * q.u);
          g.globalAlpha = 1;
        }
      }
      low = q.y;
    }
    const meW = clamp(W * .15, 118, 172);
    for (let n = pts.length - 1; n > 1; n--) {
      const q = pts[n], idx = q.idx;
      const put = f => { g.save(); g.beginPath(); g.rect(0, 0, W, q.clip + 1); g.clip(); f(); g.restore(); };
      if (idx === LENGTH) put(() => drawGantry(g, q));
      for (const it of q.s.items) {
        if (it.gone) continue;
        if (it.kind === "star" || it.kind === "cone" || it.kind === "chevron") {
          if (n < 4) continue;
          put(() => drawItem(g, it, q, T, time));
        } else if (n > 3 || Math.abs(it.x) < 1.5) {
          const fn = PROPS[it.kind];
          if (fn) put(() => fn(g, q.x + it.x * ROAD * q.u, q.y, q.u, it.v, T, time));
        }
      }
      for (const c of sim.cars) if (Math.floor(c.z / SEG) === idx) {
        const cw = Math.min(meW * 1.02, Math.max(16, 420 * q.u));
        put(() => drawCar(g, q.x + c.x * ROAD * q.u, q.y, cw, c.color, { tilt: 0, brake: false, boost: c.boost > 0, spin: c.z * .02, time, num: c.num, stripe: c.stripe, speedFrac: .8 }));
      }
    }
    const fog = g.createLinearGradient(0, horizonY - 16, 0, horizonY + H * .3);
    fog.addColorStop(0, T.fog); fog.addColorStop(1, "rgba(0,0,0,0)");
    g.save(); g.globalAlpha = .72; g.fillStyle = fog; g.fillRect(0, horizonY - 16, W, H * .3 + 16); g.restore();
    drawParts();
    const intensity = clamp((rate - .72) / .28, 0, 1) * .45 + (p.boost > 0 ? .55 : 0);
    if (intensity > .06 && !reduced) {
      g.save(); g.strokeStyle = "#fff"; g.lineCap = "round";
      for (let i = 0; i < 16; i++) {
        const a = i * 2.399 + time * .6, r0 = H * .34 + (i % 3) * 22, r1 = r0 + 50 + intensity * 130;
        g.globalAlpha = (.05 + intensity * .22) * (i % 2 ? 1 : .6); g.lineWidth = i % 3 ? 2 : 3;
        g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, horizonY + Math.sin(a) * r0 * .8); g.lineTo(W / 2 + Math.cos(a) * r1, horizonY + Math.sin(a) * r1 * .8); g.stroke();
      }
      g.restore();
    }
    const bounce = (p.speed > TOP * .25 && !reduced ? Math.sin(time * 34) * 1.1 : 0) + (p.bump > 0 ? Math.sin(p.bump * 55) * 5 : 0);
    drawCar(g, W / 2 + p.tilt * 10 + shx * .3, H - 24 + bounce, meW, PAINT[paint] || PAINT.red, { tilt: p.tilt, brake: keys.brake || drag.brake || p.slide, boost: p.boost > 0, spin: p.pos * .012, time, num: "07", player: true, speedFrac: rate, bounce: 0 });
    if (p.boost > 0) { g.fillStyle = vigGrad; g.fillRect(0, 0, W, H); }
    const kmh = Math.round(p.speed / TOP * 280), sf = clamp(p.speed / TOP, 0, 1.35);
    gear = sf < .16 ? 1 : sf < .32 ? 2 : sf < .48 ? 3 : sf < .64 ? 4 : sf < .82 ? 5 : 6;
    drawSpeedo(g, W, H, kmh, 360, gear, p.boost);
    if (p.wait > 0) {
      const txt = "Drag on the road to steer";
      g.save(); g.font = "800 13px Nunito,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      const tw = g.measureText(txt).width + 26;
      g.fillStyle = "rgba(11,8,32,.78)"; g.beginPath(); g.roundRect(W / 2 - tw / 2, H - 44, tw, 26, 13); g.fill();
      g.fillStyle = "#fff"; g.fillText(txt, W / 2, H - 30); g.restore();
    }
    const place = sim.place(), posTxt = `${ordinal(place)} / 6`;
    if (lastHud.pos !== posTxt) {
      const medal = medalFor(place);
      el("pos").textContent = `🏁 ${posTxt}`;
      if (medal) el("pos").dataset.medal = medal; else delete el("pos").dataset.medal;
      lastHud.pos = posTxt;
    }
    const timeTxt = p.time.toFixed(1);
    if (lastHud.time !== timeTxt) { el("time").textContent = `⏱ ${timeTxt}`; lastHud.time = timeTxt; }
    const starTxt = String(p.stars);
    if (lastHud.stars !== starTxt) { el("star-n").textContent = starTxt; lastHud.stars = starTxt; }
    const pct = clamp(p.pos / (LENGTH * SEG), 0, 1) * 100;
    if (Math.abs(pct - lastHud.pct) > .05) { progEl.style.width = pct.toFixed(1) + "%"; meDot.style.left = pct.toFixed(1) + "%"; lastHud.pct = pct; }
    for (let i = 0; i < sim.cars.length; i++) dots[i].style.left = (clamp(sim.cars[i].z / (LENGTH * SEG), 0, 1) * 100).toFixed(1) + "%";
    if (drag.active) dragKnob.style.left = (50 + drag.steer * 42) + "%";
  }
  function loop(now) {
    if (finished || paused || stopped) return;
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(.05, raw); last = now;
    if (raw > 0 && raw < .2) {
      frameAcc += raw; frameN++;
      if (frameN >= 75) {
        const avg = frameAcc / frameN; frameAcc = 0; frameN = 0;
        if (avg > .026 && quality > .7) { quality = Math.max(.7, quality - .15); size(); }
      }
    }
    step(dt);
    if (finished || stopped) return;
    draw();
    audio.update({ speed: p.speed, boost: p.boost, slide: p.slide, offroad: p.offroad, braking: keys.brake || drag.brake, wait: p.wait });
    raf = requestAnimationFrame(loop);
  }
  function setPaused(on) {
    if (stopped || finished || paused === on) return;
    paused = on;
    keys.l = keys.r = keys.brake = false;
    endDrag();
    root.querySelectorAll(".rw-pad").forEach(pad => pad.classList.remove("is-down"));
    pauseBtn.setAttribute("aria-pressed", String(on)); pauseBtn.setAttribute("aria-label", on ? "Resume race" : "Pause race");
    pausePanel.hidden = !on;
    if (on) {
      cancelAnimationFrame(raf); raf = 0;
      setActive(false);
      audio.setPaused(true);
      renderGoals();
      resumeBtn.focus({ preventScroll: true });
    } else {
      last = performance.now();
      audio.setPaused(false);
      if (p.wait <= 0 && !p.over) setActive(true);
      raceEl.focus({ preventScroll: true });
      raf = requestAnimationFrame(loop);
    }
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
    if (on && (k === " " || k === "ArrowUp" || k === "w" || k === "W")) { e.preventDefault(); if (!e.repeat) tryTurbo(); }
  };
  const down = e => { if (sound) audio.ensure(); key(e, true); }, up = e => key(e, false);
  const blur = () => { keys.l = keys.r = keys.brake = false; endDrag(); root.querySelectorAll(".rw-pad").forEach(pad => pad.classList.remove("is-down")); if (!finished && !paused) setPaused(true); };
  const vis = () => { if (document.hidden && !finished && !paused) setPaused(true); };
  const cleanups = [];
  const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); cleanups.push(() => t.removeEventListener(ev, fn, opt)); };
  function endDrag(e) {
    if (!drag.active || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    drag.active = false; drag.id = null; drag.steer = 0; drag.brake = false; dragEl.classList.remove("on");
  }
  on(cv, "pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (sound) audio.ensure();
    drag.id = e.pointerId; drag.sx = e.clientX; drag.sy = e.clientY; drag.steer = 0; drag.brake = false; drag.active = true;
    try { cv.setPointerCapture(e.pointerId); } catch { /* no pointer capture */ }
    dragEl.classList.add("on"); dragKnob.style.left = "50%";
    e.preventDefault();
  });
  on(cv, "pointermove", e => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const range = Math.max(48, cv.clientWidth * .16);
    drag.steer = clamp((e.clientX - drag.sx) / range, -1, 1);
    drag.brake = (e.clientY - drag.sy) > Math.max(26, cv.clientHeight * .12);
    e.preventDefault();
  });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(cv, t, endDrag);
  on(cv, "contextmenu", e => e.preventDefault());
  root.querySelectorAll(".rw-pad").forEach(pad => {
    const k = pad.dataset.pad;
    on(pad, "contextmenu", e => e.preventDefault());
    if (k === "b") {
      on(pad, "pointerdown", e => { e.preventDefault(); if (sound) audio.ensure(); pad.blur(); tryTurbo(); });
      on(pad, "click", e => { if (e.detail === 0) tryTurbo(); });
      return;
    }
    const set = v => { keys[k] = v; pad.classList.toggle("is-down", v); };
    on(pad, "pointerdown", e => { e.preventDefault(); if (sound) audio.ensure(); pad.blur(); try { pad.setPointerCapture(e.pointerId); } catch { /* no pointer capture */ } set(true); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(pad, t, () => set(false));
    on(pad, "click", e => { if (e.detail === 0) { set(true); setTimeout(() => { if (!stopped) set(false); }, 260); } });
  });
  on(pauseBtn, "click", () => setPaused(!paused));
  on(resumeBtn, "click", () => setPaused(false));
  on(window, "keydown", down); on(window, "keyup", up); on(window, "blur", blur); on(window, "resize", size);
  on(document, "visibilitychange", vis);
  let ro = null;
  if (typeof ResizeObserver === "function") { ro = new ResizeObserver(() => { if (!stopped) size(); }); ro.observe(cv); }
  function stop() {
    if (stopped) return;
    stopped = true;
    setActive(false);
    cancelAnimationFrame(raf); raf = 0;
    for (const f of cleanups) f();
    if (ro) { try { ro.disconnect(); } catch { /* ignore */ } }
    audio.close();
    if (styleEl && styleEl.remove) styleEl.remove();
  }
  stop.pause = () => setPaused(true);
  stop.resume = () => setPaused(false);
  stop.toggle = () => setPaused(!paused);
  if (sound) audio.ensure();
  size(); syncTurbo();
  const nextGoal = goalsFor(id, records).find(gr => !gr.done);
  say("countdown", `Goal: ${nextGoal ? nextGoal.label : "Win the race"}! Steer with ← →, drag, or ◀ ▶. Hold ↓ or BRAKE for bends.`, "info", true);
  raf = requestAnimationFrame(loop);
  return stop;
}

function simulate(trackId, skill = 1) {
  const T = TRACKS[trackId] || TRACKS.city, segs = build(T), sim = createSim(T, segs), p = sim.p;
  let guard = 0;
  while (!p.over && guard++ < 60 * 120) {
    const dt = 1 / 60;
    let steer = 0, brake = false;
    if (p.wait <= 0) {
      const sNow = sim.at(p.pos);
      let need = false;
      for (let k = 0; k <= 60; k += 3) {
        const s = sim.at(p.pos + k * SEG), vl = cornerSpeed(T, s.curve) * skill, dist = k * SEG;
        if (p.speed > vl * 1.02 && dist < Math.max(0, (p.speed * p.speed - vl * vl) / (2 * BRAKE_DECEL)) + 20 * SEG) { need = true; break; }
      }
      brake = need;
      let target = clamp(sNow.line, -.8, .8);
      const segNow = Math.floor(p.pos / SEG);
      for (let k = 1; k <= 8; k++) for (const it of segs[segNow + k + 2]?.items || []) if (it.kind === "cone" && !it.gone && Math.abs(it.x - target) < .3) target = clamp(it.x + (it.x > 0 ? -.42 : .42), -.85, .85);
      steer = clamp((target - p.x) * 4, -1, 1);
      if (p.fuel >= 8 && p.boost <= 0) {
        let straight = true;
        for (let k = 0; k <= 24; k += 4) if (Math.abs(sim.at(p.pos + k * SEG).curve / T.curve) > .8) straight = false;
        if (straight) sim.useTurbo();
      }
    }
    sim.step(dt, { steer, brake });
  }
  return { place: sim.place(), time: Math.round(p.time * 10) / 10, stars: p.stars, conesHit: p.conesHit, turboUses: p.turboUses, topSpeed: Math.round(p.topSpeed / TOP * 280) };
}

window.RACE = { TRACKS, PAINT, start, goalsFor, goalDefs, recordOf, mergeRecord, commitRecord, _test: { build, createSim, cornerSpeed, simulate, TOP, SEG, LENGTH, GOALS, LAST_PUSH } };
})();
