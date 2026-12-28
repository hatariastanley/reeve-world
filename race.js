(() => {
  "use strict";
  // Apex Kid Grand Prix: an APEX-17-inspired chase-cam racer drawn entirely on canvas.
  // Local only, no network, no eval, no external libraries.
  const INK = "#10131a", M = 200, SEG = 200, DRAW = 132, CAM = 940, DEPTH = .86, ROAD = 2000;
  const STRETCH = 240, PER_BIOME = 2, BIOME_LEN = STRETCH * PER_BIOME, LAPS = 3, LAP = BIOME_LEN * 2;
  const TOUR = LAP * LAPS, LOOK = 3, MAX_FUEL = 8;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const num = (v, max) => Number.isSafeInteger(v) && v > 0 ? Math.min(v, max) : 0;
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const hex = c => c.length === 4
    ? [1, 2, 3].map(i => parseInt(c[i] + c[i], 16))
    : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  function blend(a, b, t) {
    const x = hex(a), y = hex(b);
    return `#${x.map((v, i) => Math.round(mix(v, y[i], t)).toString(16).padStart(2, "0")).join("")}`;
  }
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const fmtTime = v => {
    if (!v || !Number.isFinite(v)) return "--:--.--";
    const m = Math.floor(v / 60), s = v - m * 60;
    return `${m}:${s < 10 ? "0" : ""}${s.toFixed(2)}`;
  };
  const ordinal = n => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;

  /* ---------- garage ---------- */
  const VEHICLES = [
    { id: "f1", name: "Apex Kid", emoji: "🏎️", kind: "f1", color: "#e5322d", accent: "#ffffff",
      blurb: "A real open-wheel single-seater! Low, grippy and quick — just like the big Grand Prix cars.",
      top: 1.18, accel: .96, steer: 1.86, grip: 1.15, boost: 3.0, tough: .55, lean: .05, tag: "REE",
      req: () => true, hint: "Starter · F1 single-seater" },
    { id: "family", name: "Sunny Wagon", emoji: "🚗", kind: "family", color: "#ff6b6b", accent: "#ffd93d",
      blurb: "Steady and friendly. The perfect first ride for exploring every world.",
      top: .88, accel: .46, steer: 1.6, grip: .94, boost: 2.5, tough: .8, lean: .07, tag: "SUN",
      req: () => true, hint: "Starter ride" },
    { id: "roadster", name: "Zip Roadster", emoji: "🚘", kind: "roadster", color: "#1ad6c4", accent: "#fff8ee",
      blurb: "Low and zippy. Turns on a dime and loves a fast straightaway.",
      top: 1.04, accel: .72, steer: 1.95, grip: .98, boost: 2.7, tough: .6, lean: .09, tag: "ZIP",
      req: () => true, hint: "Starter ride" },
    { id: "lambo", name: "Lambo Wedge", emoji: "⚡", kind: "lambo", color: "#ffd23f", accent: "#ff3ea5",
      blurb: "A super-fast Lamborghini-style wedge supercar with a giant wing. Hold on tight!",
      top: 1.22, accel: .92, steer: 1.78, grip: .78, boost: 3.1, tough: .55, lean: .06, tag: "LMB",
      req: (p, s) => s.bestDistance >= 1200 || p.stories >= 2, hint: "Drive 1200 m in one run or finish 2 stories" },
    { id: "moto", name: "Rocket Moto", emoji: "🏍️", kind: "moto", color: "#ff3ea5", accent: "#23e6d5",
      blurb: "Leans way over and darts between lanes like magic.",
      top: 1.14, accel: .88, steer: 2.4, grip: .82, boost: 2.9, tough: .5, lean: .34, tag: "MOT",
      req: (p, s) => s.bestCombo >= 6 || p.mathStars >= 15, hint: "6 sparkles in a row or 15 ⭐ in Math Quest" },
    { id: "truck", name: "Bouncy Truck", emoji: "🛻", kind: "truck", color: "#ff9a3d", accent: "#6db8ff",
      blurb: "Big bouncy wheels! Rolls right over cones and critters without slowing.",
      top: .94, accel: .52, steer: 1.46, grip: 1.06, boost: 2.6, tough: 1, lean: .05, tag: "BNC",
      req: (p, s) => s.biomes.includes("snow") || p.stories >= 4, hint: "Reach Snowy Peaks or finish 4 stories" },
    { id: "rocket", name: "Star Racer", emoji: "🚀", kind: "rocket", color: "#a98cff", accent: "#c6ff4a",
      blurb: "Blasts off with a super-long boost and a sparkly trail of stars.",
      top: 1.28, accel: 1, steer: 2.05, grip: .9, boost: 3.6, tough: .6, lean: .12, tag: "STR",
      req: (p, s) => s.wins >= 1 || p.mathLevel >= 6 || p.stories >= 8, hint: "Finish a Grand Tour, Math Quest level 6, or 8 stories" }
  ];
  const byVehicle = id => VEHICLES.find(v => v.id === id) || VEHICLES[0];

  /* ---------- worlds ---------- */
  const BIOMES = [
    { id: "rainforest", name: "Rainforest", emoji: "🌳", curve: 1.05,
      sky: ["#3a82d6", "#c8eaff"], haze: "#d7efff", sun: "#fff5c8",
      ground: ["#4da255", "#47994f"], road: ["#3e4249", "#40444b"],
      kerbA: "#e53d35", kerbB: "#f5f3ec", barrier: ["#cfd7e0", "#8b97a8"],
      line: "#f7f8f5", side: "jungle", critter: "frog", weather: "drizzle", stand: "#3d4b5e" },
    { id: "desert", name: "Dune Desert", emoji: "🌵", curve: 1.3,
      sky: ["#4a9be0", "#ffe0a3"], haze: "#ffebc4", sun: "#fff0a8",
      ground: ["#e3b66c", "#deb066"], road: ["#48464b", "#4a484d"],
      kerbA: "#df4332", kerbB: "#fff3d6", barrier: ["#e6c79b", "#b98e61"],
      line: "#fff5e2", side: "cactus", critter: "lizard", weather: "sun", stand: "#a97546" },
    { id: "snow", name: "Snowy Peaks", emoji: "❄️", curve: .95,
      sky: ["#5b9ee0", "#e1f3ff"], haze: "#eaf6ff", sun: "#ffffff",
      ground: ["#e8f5ff", "#e1f1fd"], road: ["#4c5565", "#4e5767"],
      kerbA: "#e04442", kerbB: "#ffffff", barrier: ["#f4fbff", "#b1c8dd"],
      line: "#ffffff", side: "pine", critter: "penguin", weather: "snow", stand: "#6e86a4" },
    { id: "beach", name: "Sunny Beach", emoji: "🏖️", curve: 1.1,
      sky: ["#2ba5e6", "#c7f2ff"], haze: "#ddf6ff", sun: "#fff6c4",
      ground: ["#f3d68c", "#eed181"], road: ["#45484f", "#474a51"],
      kerbA: "#ea453d", kerbB: "#ffffff", barrier: ["#ffffff", "#29b6d8"],
      line: "#ffffff", side: "palm", critter: "crab", weather: "shine", stand: "#4bb8d4" },
    { id: "night", name: "City at Night", emoji: "🌃", curve: 1.2,
      sky: ["#0d1333", "#3a2b74"], haze: "#4a3c82", sun: "#fff0c4",
      ground: ["#1b2140", "#1d2342"], road: ["#2a2e3a", "#2c303c"],
      kerbA: "#e33b3b", kerbB: "#f2f3f6", barrier: ["#556180", "#303a58"],
      line: "#e8edf7", side: "tower", critter: "pigeon", weather: "stars", stand: "#242c4b" }
  ];
  const COLORS = ["sky", "haze", "sun", "ground", "road", "kerbA", "kerbB", "barrier", "line", "stand"];
  // Smooth crossfade around each biome gate so the new world is unmistakable right away.
  const paletteAt = d => {
    const i = Math.max(1, Math.floor(d / BIOME_LEN)), b = BIOMES[i % BIOMES.length];
    const t = clamp((d - (i * BIOME_LEN - 24)) / 36, 0, 1);
    if (t >= 1) return b;
    const prev = BIOMES[(i - 1) % BIOMES.length];
    const out = { side: b.side, critter: b.critter, weather: b.weather, biome: b.id };
    for (const k of COLORS) {
      const a = prev[k], c = b[k];
      out[k] = Array.isArray(a) ? [blend(a[0], c[0], t), blend(a[1], c[1], t)] : blend(a, c, t);
    }
    return out;
  };

  /* ---------- progress already stored in reeves-world ---------- */
  function progress(db) {
    const seen = new Set(Array.isArray(db?.hist)
      ? db.hist.filter(h => h && typeof h.id === "string").map(h => h.id) : []);
    const all = Array.isArray(window.STORIES) ? window.STORIES : [];
    const stickers = topic => all.filter(s => seen.has(s.id) && s.topic === topic).length;
    const m = db?.math && typeof db.math === "object" ? db.math : {};
    return {
      stories: seen.size,
      bibleStickers: stickers("bible"),
      geoStickers: stickers("geo"),
      mathLevel: Number.isSafeInteger(m.best) ? m.best + 1 : 1,
      mathStars: Number.isSafeInteger(m.stars) ? Math.max(0, m.stars) : 0,
      mathBadges: Array.isArray(m.badges) ? m.badges.length : 0
    };
  }
  const fresh = () => ({
    selected: "f1", sound: true, bestDistance: 0, bestTime: 0, bestStars: 0,
    bestCombo: 0, runs: 0, wins: 0, stars: 0, nearMiss: 0, biomes: [], bestByVehicle: {}, times: {}
  });
  function clean(raw, db) {
    const s = fresh(), p = progress(db || raw);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
    s.sound = raw.sound !== false;
    s.bestDistance = num(raw.bestDistance, 100000000);
    s.bestTime = Number.isFinite(raw.bestTime) && raw.bestTime > 0 ? Math.min(raw.bestTime, 1000000) : 0;
    s.bestStars = num(raw.bestStars, 1000000);
    s.bestCombo = num(raw.bestCombo, 1000000);
    s.runs = num(raw.runs, 1000000);
    s.wins = num(raw.wins, 1000000);
    s.stars = num(raw.stars, 100000000);
    s.nearMiss = num(raw.nearMiss, 100000000);
    s.biomes = Array.isArray(raw.biomes)
      ? [...new Set(raw.biomes.filter(id => BIOMES.some(b => b.id === id)))] : [];
    if (raw.bestByVehicle && typeof raw.bestByVehicle === "object" && !Array.isArray(raw.bestByVehicle)) {
      for (const [k, v] of Object.entries(raw.bestByVehicle)) {
        if (VEHICLES.some(x => x.id === k)) s.bestByVehicle[k] = num(v, 100000000);
      }
    }
    if (raw.times && typeof raw.times === "object" && !Array.isArray(raw.times)) {
      for (const [k, v] of Object.entries(raw.times)) {
        if (["city", "desert", "space"].includes(k) && Number.isFinite(v) && v > 0) s.times[k] = Math.min(v, 1000000);
      }
    }
    for (const k of ["city", "desert", "space"]) {
      if (s.times[k] === undefined && Number.isFinite(raw[k]) && raw[k] > 0) s.times[k] = Math.min(raw[k], 1000000);
    }
    const unlocked = () => VEHICLES.filter(v => v.req(p, s)).map(v => v.id);
    s.selected = unlocked().includes(raw.selected) ? raw.selected : "f1";
    return s;
  }
  const unlockedIds = (s, p) => VEHICLES.filter(v => v.req(p, s)).map(v => v.id);
  function summary(db) {
    const s = clean(db?.races, db), p = progress(db), un = unlockedIds(s, p);
    const best = s.bestDistance ? `${Math.round(s.bestDistance)} m` : "no distance yet";
    const time = s.bestTime ? `best tour ${s.bestTime.toFixed(1)} sec` : "no tour finished";
    const old = Object.entries(s.times).map(([k, v]) => `${k} ${v} sec`).join(", ");
    return `Apex Kid Grand Prix: ${best} · ${time} · ${un.length} of ${VEHICLES.length} vehicles unlocked · ${s.biomes.length} of ${BIOMES.length} worlds seen · ${s.stars} ⭐ · ${s.nearMiss} near-miss sparkles · ${s.runs} runs${old ? ` · old Turbo Racer bests: ${old}` : ""}`;
  }

  /* ---------- canvas art helpers ---------- */
  const box = (g, c, a, b, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(a, b, w, h, r); g.fill(); };
  const line = (g, c, w, ...pts) => {
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
  };
  const poly = (g, c, stroke, sw, ...pts) => {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fillStyle = c; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.lineJoin = "round"; g.stroke(); }
  };
  const shade = (g, c, dark, x, y, w, h) => {
    const gr = g.createLinearGradient(x, y, x + w, y);
    gr.addColorStop(0, blend(c, "#000000", .38));
    gr.addColorStop(.28, c);
    gr.addColorStop(.68, blend(c, "#ffffff", .16));
    gr.addColorStop(1, blend(c, dark || "#000000", .45));
    return gr;
  };
  const shadow = (g, x, y, rx, ry, a = .38) => {
    g.save(); g.fillStyle = `rgba(8,10,16,${a})`;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore();
  };

  // Rear-view shaded vehicle. Origin is the centre of the contact patch at the bottom.
  function drawVehicle(g, x, y, w, v, tilt = 0, flame = false, t = 0, brake = false) {
    g.save(); g.translate(x, y); g.rotate(-tilt * v.lean);
    const k = v.kind, u = w / (k === "f1" ? 112 : 100), c = v.color, a = v.accent;
    const mono = k === "bike" || k === "moto";
    shadow(g, 0, -2 * u, (mono ? 30 : k === "f1" ? 74 : 56) * u, 10 * u, .44);
    const wheel = (wx, ww, wh, blur) => {
      const px = (wx - ww / 2) * u, py = -(wh + 2) * u;
      const gr = g.createLinearGradient(px, py, px + ww * u, py);
      gr.addColorStop(0, "#0b0d12"); gr.addColorStop(.35, "#222630"); gr.addColorStop(.7, "#13161d"); gr.addColorStop(1, "#06070a");
      box(g, gr, px, py, ww * u, wh * u, Math.max(1, 4 * u));
      g.fillStyle = "rgba(255,255,255,.13)";
      g.fillRect(px + ww * .22 * u, py + 3 * u, Math.max(.6, ww * .13 * u), (wh - 6) * u);
      if (blur) {
        const off = (t * 26) % 8;
        g.fillStyle = "rgba(180,190,210,.13)";
        for (let i = 0; i < 3; i++) g.fillRect(px + 2 * u, py + ((off + i * 9) % (wh - 4)) * u, (ww - 4) * u, Math.max(.7, 1.5 * u));
      }
    };
    const flameAt = (fx, fy) => {
      if (!flame) return;
      const l = (18 + Math.sin(t * 24 + fx) * 8) * u;
      poly(g, "#ff8a2b", null, 0, (fx - 9) * u, fy * u, fx * u, (fy + l) * u, (fx + 9) * u, fy * u);
      poly(g, "#fff2a0", null, 0, (fx - 4) * u, fy * u, fx * u, (fy + l * .6) * u, (fx + 4) * u, fy * u);
    };
    const tail = (tx, ty, tw = 14, th = 6) => {
      box(g, brake ? "#ff3b30" : "#c82424", tx * u, ty * u, tw * u, th * u, 2 * u);
      if (brake) {
        g.save(); g.globalAlpha = .6; box(g, "#ff9c7a", (tx - 2) * u, (ty - 2) * u, (tw + 4) * u, (th + 4) * u, 3 * u); g.restore();
      }
    };
    const fast = w > 30 || flame;

    if (k === "f1") {
      g.save(); g.scale(1, .78);
      // Open-wheel single-seater seen from directly behind, APEX-style.
      // front tyres peeking just outside the sculpted sidepods
      box(g, "#11141b", -39 * u, -78 * u, 10 * u, 10 * u, 2 * u);
      box(g, "#11141b", 29 * u, -78 * u, 10 * u, 10 * u, 2 * u);
      // suspension arms
      line(g, "#1b2029", 3.5 * u, -36 * u, -20 * u, -24 * u, -24 * u);
      line(g, "#1b2029", 3.5 * u, 36 * u, -20 * u, 24 * u, -24 * u);
      // wide rear tyres
      wheel(-56, 22, 36, fast); wheel(34, 22, 36, fast);
      // floor and diffuser
      poly(g, "#14171e", null, 0, -36, -8, -34, -30, 34, -30, 36, -8);
      for (const f of [-18, -8, 8, 18]) line(g, "#39414f", Math.max(.7, 1.5 * u), f * u, -27 * u, f * u, -9 * u);
      // tapered engine cover and sculpted sidepods
      poly(g, shade(g, c, "#000000", -32 * u, -70 * u, 64 * u, 44 * u), "#14171f", Math.max(.7, 1.6 * u),
        -31, -26, -25, -56, -12, -68, 12, -68, 25, -56, 31, -26);
      // white centre livery stripe & dark sidepod undercuts
      poly(g, a, null, 0, -5.5, -67, 5.5, -67, 4, -28, -4, -28);
      poly(g, blend(c, "#000000", .4), null, 0, -31, -27, -23, -49, -17, -49, -22, -27);
      poly(g, blend(c, "#000000", .4), null, 0, 31, -27, 23, -49, 17, -49, 22, -27);
      line(g, "#ffffff55", Math.max(.6, 1.2 * u), -24 * u, -53 * u, -14 * u, -64 * u);
      line(g, "#ffffff55", Math.max(.6, 1.2 * u), 24 * u, -53 * u, 14 * u, -64 * u);
      // cockpit, halo and driver helmet
      poly(g, "#10131b", null, 0, -12, -73, 12, -73, 13, -62, -13, -62);
      g.fillStyle = a; g.beginPath(); g.arc(0, -78 * u, 9 * u, Math.PI, 0); g.fill();
      g.fillStyle = "#f6cba8"; g.beginPath(); g.arc(0, -77 * u, 7.6 * u, 0, Math.PI); g.fill();
      box(g, "#172433", -5.5, -80, 11, 3.5, 1.5);
      line(g, "#1b202a", Math.max(1, 2.6 * u), -13 * u, -71 * u, 0, -87 * u, 13 * u, -71 * u);
      box(g, blend(c, "#000000", .25), -6, -89, 12, 6, 2);
      // rear wing, pylons and endplates
      line(g, "#181c25", 2.8 * u, -11 * u, -46 * u, -11 * u, -60 * u);
      line(g, "#181c25", 2.8 * u, 11 * u, -46 * u, 11 * u, -60 * u);
      box(g, shade(g, blend(c, "#000000", .18), "#000000", -48 * u, -63 * u, 96 * u, 10 * u),
        -48 * u, -63 * u, 96 * u, 10 * u, 2 * u);
      box(g, "#ffffffcc", -34 * u, -62 * u, 68 * u, 2 * u, 1 * u);
      box(g, "#161a22", -51 * u, -67 * u, 6 * u, 18 * u, 1 * u);
      box(g, "#161a22", 45 * u, -67 * u, 6 * u, 18 * u, 1 * u);
      box(g, a, -51 * u, -66 * u, 6 * u, 4 * u, 1 * u);
      box(g, a, 45 * u, -66 * u, 6 * u, 4 * u, 1 * u);
      tail(-7, -25, 14, 4.5);
      flameAt(-7, -8); flameAt(7, -8);
      g.restore();
    } else if (k === "lambo") {
      wheel(-46, 19, 27, fast); wheel(27, 19, 28, fast);
      flameAt(-36, -18); flameAt(36, -18);
      poly(g, shade(g, c, "#000", -48 * u, -60 * u, 96 * u, 42 * u), "#151820", Math.max(.7, 2 * u),
        -50, -22, -42, -41, -18, -58, 18, -58, 42, -41, 50, -22);
      poly(g, "#171c26", null, 0, -22, -55, 22, -55, 16, -38, -16, -38);
      for (let i = -3; i <= 3; i++) line(g, "#3b4352", Math.max(.6, 1.2 * u), i * 5 * u, -53 * u, i * 4 * u, -41 * u);
      box(g, "#191c24", -52, -66, 104, 7, 2);
      box(g, blend(c, "#fff", .3), -40, -65, 80, 2, 1);
      box(g, "#14171f", -54, -70, 5, 14, 1); box(g, "#14171f", 49, -70, 5, 14, 1);
      tail(-44, -30, 16, 5); tail(28, -30, 16, 5);
      box(g, "#1a1d26", -28, -23, 56, 7, 2);
      line(g, "#ffffff55", 1.5 * u, -36 * u, -44 * u, 36 * u, -44 * u);
    } else if (k === "moto") {
      wheel(-12, 22, 34, fast);
      flameAt(24, -24);
      poly(g, shade(g, c, "#000", -18 * u, -66 * u, 42 * u, 46 * u), "#151820", Math.max(.7, 2 * u),
        -16, -28, -18, -56, 8, -64, 24, -54, 20, -26);
      poly(g, "#bac8d8", null, 0, -10, -56, 12, -64, 20, -52);
      tail(-4, -46, 8, 6);
      poly(g, "#232742", null, 0, -26, -84, 10, -88, 20, -58, -18, -54);
      line(g, a, 3 * u, -14 * u, -82 * u, 14 * u, -60 * u);
      g.fillStyle = "#ffd7b5"; g.beginPath(); g.arc(2 * u, -94 * u, 10 * u, 0, 7); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(2 * u, -97 * u, 11 * u, Math.PI, 0); g.fill();
      box(g, "#1b2638", -8, -97, 20, 4, 2);
      line(g, "#dbe3ee", 2.5 * u, -20 * u, -36 * u, -32 * u, -30 * u);
      line(g, "#dbe3ee", 2.5 * u, 20 * u, -36 * u, 34 * u, -30 * u);
    } else if (k === "truck") {
      wheel(-44, 20, 28, fast); wheel(24, 20, 28, fast);
      flameAt(-34, -16);
      box(g, "#171a22", -48, -44, 96, 20, 4);
      box(g, shade(g, c, "#000", -46 * u, -66 * u, 92 * u, 34 * u), "#151820", Math.max(.7, 2 * u), -46, -64, 46, -64, 46, -30, -46, -30);
      box(g, shade(g, c, "#000", -36 * u, -90 * u, 72 * u, 30 * u), "#151820", Math.max(.7, 2 * u), -36, -88, 36, -88, 36, -60, -36, -60);
      box(g, "#9dc6e8", -28, -83, 56, 16, 4);
      line(g, "#ffffff55", 2 * u, -24 * u, -81 * u, 24 * u, -81 * u);
      box(g, a, -38, -95, 76, 5, 2);
      tail(-44, -46, 13, 9); tail(31, -46, 13, 9);
      box(g, "#f3eee4", -14, -43, 28, 9, 2);
    } else if (k === "rocket") {
      wheel(-42, 16, 24, fast); wheel(26, 16, 24, fast);
      flameAt(-20, -16); flameAt(20, -16);
      poly(g, shade(g, c, "#000", -50 * u, -62 * u, 100 * u, 44 * u), "#151820", Math.max(.7, 2 * u),
        -50, -22, -34, -46, -12, -60, 12, -60, 34, -46, 50, -22);
      poly(g, a, "#151820", Math.max(.7, 1.6 * u), -50, -30, -64, -42, -42, -46);
      poly(g, a, "#151820", Math.max(.7, 1.6 * u), 50, -30, 64, -42, 42, -46);
      poly(g, "#1d2a48", null, 0, -17, -58, -8, -76, 8, -76, 17, -58);
      poly(g, "#c9f6ff", null, 0, -12, -60, -5, -73, 5, -73, 12, -60);
      box(g, "#ffe66b", -44, -33, 88, 5, 2);
      tail(-40, -27, 13, 6); tail(27, -27, 13, 6);
    } else if (k === "roadster") {
      wheel(-44, 18, 25, fast); wheel(26, 18, 25, fast);
      flameAt(-34, -16);
      poly(g, shade(g, c, "#000", -48 * u, -54 * u, 96 * u, 36 * u), "#151820", Math.max(.7, 2 * u),
        -48, -22, -40, -42, -22, -52, 22, -52, 40, -42, 48, -22);
      poly(g, "#19202d", null, 0, -24, -50, -17, -63, 17, -63, 24, -50);
      box(g, "#ffd7b5", -12, -61, 11, 11, 5); box(g, "#ffd7b5", 2, -61, 11, 11, 5);
      g.fillStyle = a; g.beginPath(); g.arc(-6.5 * u, -64 * u, 6 * u, Math.PI, 0); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(7.5 * u, -64 * u, 6 * u, Math.PI, 0); g.fill();
      box(g, "#1b1e28", -46, -57, 92, 5, 2);
      box(g, a, -44, -32, 88, 5, 2);
      tail(-42, -34, 14, 6); tail(28, -34, 14, 6);
    } else {
      // family wagon
      wheel(-44, 18, 27, fast); wheel(26, 18, 27, fast);
      box(g, shade(g, c, "#000", -46 * u, -44 * u, 92 * u, 28 * u), "#151820", Math.max(.7, 2 * u), -46, -42, 92, 26, 8);
      box(g, shade(g, c, "#000", -36 * u, -72 * u, 72 * u, 32 * u), "#151820", Math.max(.7, 2 * u), -36, -68, 72, 30, 9);
      box(g, "#a9cdea", -28, -63, 56, 18, 5);
      line(g, "#ffffff66", 2 * u, -24 * u, -60 * u, 24 * u, -60 * u);
      line(g, "#1c1f29", 2 * u, -1 * u, -62 * u, -1 * u, -45 * u);
      box(g, "#1b1e28", -38, -73, 76, 5, 2);
      box(g, a, -32, -77, 64, 4, 2);
      tail(-42, -35, 13, 7); tail(29, -35, 13, 7);
      box(g, "#f4f0e6", -13, -34, 26, 8, 2);
    }
    g.restore();
  }

  // Soft layered cloud sprite, cached once on an offscreen canvas.
  let cloudSprite = null;
  function getCloud() {
    if (cloudSprite) return cloudSprite;
    const c = document.createElement("canvas"); c.width = 220; c.height = 100;
    const g = c.getContext("2d");
    const puffs = [[48, 70, 30], [76, 56, 36], [106, 44, 42], [140, 50, 36], [168, 67, 28], [110, 72, 38]];
    for (const [x, y, r] of puffs) {
      const under = g.createRadialGradient(x, y + r * .2, r * .1, x, y + r * .2, r);
      under.addColorStop(0, "rgba(178,202,228,.72)"); under.addColorStop(1, "rgba(178,202,228,0)");
      g.fillStyle = under; g.beginPath(); g.arc(x, y + r * .16, r * .95, 0, 7); g.fill();
    }
    for (const [x, y, r] of puffs) {
      const gr = g.createRadialGradient(x - r * .18, y - r * .26, r * .1, x, y - r * .08, r);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(.62, "rgba(253,254,255,.97)");
      gr.addColorStop(.86, "rgba(238,247,255,.6)");
      gr.addColorStop(1, "rgba(230,242,255,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y - r * .08, r, 0, 7); g.fill();
    }
    cloudSprite = c; return c;
  }
  function drawSky(g, W, H, pal, bg, t, night) {
    const hy = H * .43;
    const sky = g.createLinearGradient(0, 0, 0, hy + 24);
    sky.addColorStop(0, pal.sky[0]); sky.addColorStop(.68, blend(pal.sky[0], pal.sky[1], .55)); sky.addColorStop(1, pal.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, W, hy + 26);
    // sun / moon glow
    const sx = W * .74 - ((bg * .06) % (W * .4)), sy = hy * .32;
    const glow = g.createRadialGradient(sx, sy, 2, sx, sy, W * .3);
    glow.addColorStop(0, night ? "#fff9dc99" : "#fff9d8cc");
    glow.addColorStop(.22, night ? "#ffeec455" : "#fff4c066");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, hy + 26);
    g.fillStyle = night ? "#fffbe6" : "#fffdf0";
    g.beginPath(); g.arc(sx, sy, night ? 13 : 19, 0, 7); g.fill();
    // drifting volumetric-ish clouds
    if (!night) {
      const sprite = getCloud();
      for (let i = 0; i < 7; i++) {
        const cw = W * (.3 + (i % 3) * .12), ch = cw * .45;
        const cx = ((i * 197 - bg * (.16 + (i % 3) * .05) + t * 3) % (W + cw * 2) + W + cw * 2) % (W + cw * 2) - cw;
        const cy = hy * (.12 + (i % 4) * .16);
        g.globalAlpha = .86 - (i % 3) * .09;
        g.drawImage(sprite, cx, cy, cw, ch);
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 46; i++) {
        const x = ((i * 97.3 - bg * .25) % W + W) % W, y = (i * 43.7) % (hy * .9);
        g.globalAlpha = .25 + (i % 5) * .15;
        g.fillRect(x, y, i % 7 ? 1.4 : 2.4, i % 7 ? 1.4 : 2.4);
      }
      g.globalAlpha = 1;
    }
    // distant hills / treeline silhouette with atmospheric haze
    const hill = blend(pal.ground[0], pal.haze, .62);
    g.fillStyle = hill; g.beginPath(); g.moveTo(0, hy + 4);
    for (let i = 0; i <= 16; i++) {
      g.lineTo(i * W / 16, hy - 4 - Math.sin(i * 1.1 + bg * .012) * 11 - Math.cos(i * .57) * 7);
    }
    g.lineTo(W, hy + 30); g.lineTo(0, hy + 30); g.fill();
    const haze = g.createLinearGradient(0, hy - 18, 0, hy + 38);
    haze.addColorStop(0, pal.haze + "00"); haze.addColorStop(.55, pal.haze + "bb"); haze.addColorStop(1, pal.haze + "00");
    g.fillStyle = haze; g.fillRect(0, hy - 18, W, 56);
    return hy;
  }

  /* ---------- roadside scenery ---------- */
  function stand(g, x, y, u, side, pal) {
    const w = 1380 * u, h = 760 * u;
    const x0 = x - side * w * .1, x1 = x + side * w;
    const L = Math.min(x0, x1), R = Math.max(x0, x1);
    box(g, pal.stand, L, y - h, R - L, h, Math.max(1, 6 * u));
    // tiered seats and crowd dots
    for (let row = 0; row < 4; row++) {
      const ry = y - h * (.2 + row * .17);
      g.fillStyle = row % 2 ? "#273145" : "#36435c";
      g.fillRect(L + 4 * u, ry, R - L - 8 * u, Math.max(1, h * .05));
      if (u > .13) {
        for (let i = 0; i < 9; i++) {
          g.fillStyle = ["#ff6b6b", "#ffe66b", "#5ad6ff", "#c6ff4a", "#ff9ad5"][(i + row * 3) % 5];
          g.beginPath(); g.arc(L + (i + .5) * (R - L) / 9, ry - 3 * u, Math.max(.8, 3.2 * u), 0, 7); g.fill();
        }
      }
    }
    // roof canopy with supports
    poly(g, "#dce4ee", null, 0, L - 24 * u, y - h - 90 * u, R + 24 * u, y - h - 110 * u,
      R + 10 * u, y - h - 60 * u, L - 10 * u, y - h - 50 * u);
    line(g, "#65748c", Math.max(1, 10 * u), L + 10 * u, y - h - 55 * u, L + 10 * u, y);
    line(g, "#65748c", Math.max(1, 10 * u), R - 10 * u, y - h - 60 * u, R - 10 * u, y);
    box(g, pal.kerbA, L, y - h * .18, R - L, Math.max(1, 30 * u), 0);
  }

  const PROPS = {
    jungle(g, x, y, u, v, pal) {
      if (v > .86) return stand(g, x, y, u * 1.3, Math.sign(x) || 1, pal);
      const h = (680 + v * 380) * u, r = (220 + v * 90) * u;
      shadow(g, x, y, r * 1.1, r * .22, .3);
      poly(g, "#5b3f27", null, 0, x - 26 * u, y, x - 14 * u, y - h * .62, x + 14 * u, y - h * .62, x + 26 * u, y);
      const blobs = [[-90, -.66, .72], [70, -.72, .78], [-25, -.96, .88], [35, -1.02, .76], [0, -.74, .95]];
      for (const [dx, dy, s] of blobs) {
        const cx = x + dx * u, cy = y + dy * h, rr = r * s;
        const gr = g.createRadialGradient(cx - rr * .32, cy - rr * .38, rr * .1, cx, cy, rr);
        gr.addColorStop(0, "#79df86"); gr.addColorStop(.5, "#2c934c"); gr.addColorStop(1, "#175530");
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, rr * 1.18, rr * .78, -.12, 0, 7); g.fill();
      }
      if (u > .12) {
        g.fillStyle = "rgba(196,244,168,.28)";
        for (let i = 0; i < 7; i++) {
          const cx = x + (i - 3) * 42 * u, cy = y - h * (.8 + (i % 3) * .09);
          g.beginPath(); g.arc(cx, cy, 14 * u, 0, 7); g.fill();
        }
      }
    },
    cactus(g, x, y, u, v, pal) {
      if (v > .88) return stand(g, x, y, u * 1.3, Math.sign(x) || 1, pal);
      const h = (580 + v * 320) * u, w = Math.max(1, 74 * u);
      shadow(g, x, y, 90 * u, 16 * u, .26);
      line(g, "#357d46", w, x, y, x, y - h);
      line(g, "#3e9151", w * .75, x, y - h * .45, x - 150 * u, y - h * .45, x - 150 * u, y - h * .8);
      line(g, "#3e9151", w * .75, x, y - h * .35, x + 140 * u, y - h * .35, x + 140 * u, y - h * .7);
      if (v > .6) box(g, "#ff6b9d", 12 * u, y - h - 22 * u, 24 * u, 20 * u, 6 * u);
    },
    pine(g, x, y, u, v, pal) {
      if (v > .9) return stand(g, x, y, u * 1.25, Math.sign(x) || 1, pal);
      const h = (750 + v * 400) * u, w = (200 + v * 80) * u;
      shadow(g, x, y, w * .9, 15 * u, .24);
      line(g, "#5b412e", Math.max(1, 48 * u), x, y, x, y - h * .3);
      for (let k = 0; k < 3; k++) {
        const yy = y - h * (.18 + k * .25), ww = w * (1 - k * .2);
        poly(g, k % 2 ? "#1f6c4b" : "#267d56", null, 0, x - ww, yy, x, yy - h * .43, x + ww, yy);
        poly(g, "#f3fbff", null, 0, x - ww * .48, yy - h * .13, x, yy - h * .43, x + ww * .48, yy - h * .13, x, yy - h * .25);
      }
    },
    palm(g, x, y, u, v, pal) {
      if (v > .9) return stand(g, x, y, u * 1.25, Math.sign(x) || 1, pal);
      const h = (700 + v * 260) * u;
      shadow(g, x, y, 120 * u, 16 * u, .25);
      line(g, "#8b5d35", Math.max(1, 52 * u), x, y, x + 60 * u, y - h * .5, x + 30 * u, y - h);
      const cx = x + 30 * u, cy = y - h, r = 220 * u;
      for (const a of [-2.9, -2.25, -1.55, -.85, -.25, .25]) {
        g.fillStyle = a > -1.6 ? "#34b96c" : "#218e54";
        g.beginPath(); g.ellipse(cx + Math.cos(a) * r * .6, cy + Math.sin(a) * r * .35,
          r * .8, r * .2, a, 0, 7); g.fill();
      }
    },
    tower(g, x, y, u, v, pal) {
      const w = 500 * u, h = (900 + v * 1600) * u;
      const gr = shade(g, v > .5 ? "#2d285c" : "#23345f", "#000", x - w / 2, y - h, w, h);
      g.fillStyle = gr; g.fillRect(x - w / 2, y - h, w, h);
      line(g, v > .5 ? "#ff5cc8" : "#32e6ff", Math.max(1, 14 * u), x - w / 2, y - h, x + w / 2, y - h);
      if (w < 8) return;
      g.fillStyle = v > .5 ? "#ffe682" : "#7ef4ff";
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) {
        if ((i * 7 + j * 3 + (v * 13 | 0)) % 3) g.fillRect(x - w * .36 + i * w * .28, y - h * .93 + j * h * .13, w * .16, h * .055);
      }
    }
  };
  const CRITTERS = {
    frog(g, x, y, u) {
      shadow(g, x, y, 150 * u, 20 * u, .25);
      g.fillStyle = "#4ed667"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 16 * u);
      g.beginPath(); g.ellipse(x, y - 85 * u, 140 * u, 90 * u, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 55 * u, y - 150 * u, 38 * u, 0, 7); g.arc(x + 55 * u, y - 150 * u, 38 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 55 * u, y - 150 * u, 17 * u, 0, 7); g.arc(x + 55 * u, y - 150 * u, 17 * u, 0, 7); g.fill();
    },
    lizard(g, x, y, u) {
      shadow(g, x, y, 180 * u, 18 * u, .24);
      g.fillStyle = "#f5a93a"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 16 * u);
      g.beginPath(); g.ellipse(x, y - 65 * u, 175 * u, 58 * u, 0, 0, 7); g.fill(); g.stroke();
      line(g, INK, Math.max(1, 18 * u), x + 140 * u, y - 70 * u, x + 290 * u, y - 25 * u);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 105 * u, y - 90 * u, 22 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 105 * u, y - 90 * u, 10 * u, 0, 7); g.fill();
    },
    penguin(g, x, y, u) {
      shadow(g, x, y, 110 * u, 16 * u, .24);
      g.fillStyle = "#24304f"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 16 * u);
      g.beginPath(); g.ellipse(x, y - 125 * u, 105 * u, 140 * u, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, y - 108 * u, 66 * u, 98 * u, 0, 0, 7); g.fill();
      poly(g, "#ff9a3d", null, 0, x - 25 * u, y - 48 * u, x + 25 * u, y - 48 * u, x, y - 10 * u);
      g.fillStyle = INK; g.beginPath(); g.arc(x - 34 * u, y - 185 * u, 13 * u, 0, 7); g.arc(x + 34 * u, y - 185 * u, 13 * u, 0, 7); g.fill();
    },
    crab(g, x, y, u) {
      shadow(g, x, y, 150 * u, 18 * u, .24);
      g.fillStyle = "#f45b5b"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 16 * u);
      g.beginPath(); g.ellipse(x, y - 70 * u, 140 * u, 80 * u, 0, 0, 7); g.fill(); g.stroke();
      line(g, "#f45b5b", Math.max(1, 30 * u), x - 120 * u, y - 85 * u, x - 210 * u, y - 170 * u);
      line(g, "#f45b5b", Math.max(1, 30 * u), x + 120 * u, y - 85 * u, x + 210 * u, y - 170 * u);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 50 * u, y - 125 * u, 23 * u, 0, 7); g.arc(x + 50 * u, y - 125 * u, 23 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 50 * u, y - 125 * u, 11 * u, 0, 7); g.arc(x + 50 * u, y - 125 * u, 11 * u, 0, 7); g.fill();
    },
    pigeon(g, x, y, u) {
      shadow(g, x, y, 115 * u, 16 * u, .22);
      g.fillStyle = "#8fa4cc"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 14 * u);
      g.beginPath(); g.ellipse(x, y - 80 * u, 115 * u, 72 * u, 0, 0, 7); g.fill(); g.stroke();
      poly(g, "#b69bff", INK, Math.max(1, 14 * u), x - 90 * u, y - 110 * u, x - 240 * u, y - 190 * u, x - 50 * u, y - 60 * u);
      poly(g, "#ff9a3d", null, 0, x + 100 * u, y - 85 * u, x + 160 * u, y - 72 * u, x + 100 * u, y - 60 * u);
      g.fillStyle = INK; g.beginPath(); g.arc(x + 55 * u, y - 108 * u, 14 * u, 0, 7); g.fill();
    }
  };
  const ITEMS = {
    star(g, x, y, u) {
      const r = 150 * u, cy = y - 220 * u;
      shadow(g, x, y, r * .8, r * .18, .25);
      const gr = g.createLinearGradient(x, cy - r, x, cy + r);
      gr.addColorStop(0, "#fff6a8"); gr.addColorStop(.5, "#ffdc34"); gr.addColorStop(1, "#e5a312");
      g.fillStyle = gr; g.strokeStyle = "#8d6508"; g.lineWidth = Math.max(1, 12 * u);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r;
        g.lineTo(x + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      g.closePath(); g.fill(); g.stroke();
    },
    coin(g, x, y, u) {
      const r = 130 * u, cy = y - 200 * u;
      shadow(g, x, y, r * .8, r * .18, .25);
      const gr = g.createLinearGradient(x - r, cy - r, x + r, cy + r);
      gr.addColorStop(0, "#fff2a0"); gr.addColorStop(.5, "#ffc531"); gr.addColorStop(1, "#cf8d10");
      g.fillStyle = gr; g.strokeStyle = "#94640b"; g.lineWidth = Math.max(1, 12 * u);
      g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff8d0"; g.beginPath(); g.arc(x - r * .2, cy - r * .22, r * .26, 0, 7); g.fill();
      g.fillStyle = "#8b5b06"; g.font = `900 ${Math.max(4, 150 * u)}px Nunito,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("★", x, cy + 5 * u);
    },
    cone(g, x, y, u) {
      shadow(g, x, y, 145 * u, 22 * u, .3);
      poly(g, "#ff6a1a", "#b8430a", Math.max(1, 10 * u), x - 130 * u, y, x, y - 370 * u, x + 130 * u, y);
      box(g, "#fff", x - 72 * u, y - 188 * u, 144 * u, 52 * u, 3 * u);
      box(g, "#c94500", x - 165 * u, y - 36 * u, 330 * u, 36 * u, 4 * u);
    },
    dune(g, x, y, u) {
      shadow(g, x, y, 230 * u, 24 * u, .22);
      poly(g, "#e3a64c", "#c18738", Math.max(1, 12 * u), x - 240 * u, y, x - 80 * u, y - 230 * u, x + 90 * u, y - 230 * u, x + 240 * u, y);
      line(g, "#fff0c2", Math.max(1, 12 * u), x - 140 * u, y - 125 * u, x + 120 * u, y - 125 * u);
    },
    snowball(g, x, y, u) {
      shadow(g, x, y, 150 * u, 20 * u, .24);
      const gr = g.createRadialGradient(x - 45 * u, y - 200 * u, 18 * u, x, y - 150 * u, 150 * u);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#bcd9ee");
      g.fillStyle = gr; g.strokeStyle = "#8fb3cf"; g.lineWidth = Math.max(1, 10 * u);
      g.beginPath(); g.arc(x, y - 150 * u, 145 * u, 0, 7); g.fill(); g.stroke();
    },
    pad(g, x, y, u) {
      const gr = g.createLinearGradient(x, y - 100 * u, x, y);
      gr.addColorStop(0, "#c6ff4a"); gr.addColorStop(1, "#4bd36a");
      poly(g, gr, "#1a6b2c", Math.max(1, 10 * u), x - 320 * u, y, x - 220 * u, y - 100 * u, x + 220 * u, y - 100 * u, x + 320 * u, y);
      g.fillStyle = "#123618"; g.font = `900 ${Math.max(5, 180 * u)}px Bungee,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("⚡", x, y - 52 * u);
    }
  };

  /* ---------- sound ---------- */
  let ac = null;
  function blip(on, f, to, len, type = "square", vol = .045) {
    if (!on) return;
    try {
      ac = ac || new AudioContext();
      if (ac.state === "suspended") ac.resume().catch(() => {});
      const o = ac.createOscillator(), v = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, to), ac.currentTime + len);
      v.gain.setValueAtTime(vol, ac.currentTime);
      v.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len);
      o.connect(v).connect(ac.destination);
      o.start(); o.stop(ac.currentTime + len);
    } catch { /* no sound on this device */ }
  }
  const chime = (on, notes) => notes.forEach(([f, at, len], i) => {
    setTimeout(() => blip(on, f, f * 1.02, len, "triangle", .05), at * 1000);
  });

  /* ---------- track builder ---------- */
  function makeTrack(seed) {
    const rnd = rng(seed), segs = [], pending = new Map();
    let y = 0, curve = 0, hill = 0, targetCurve = 0, targetHill = 0;
    let nextProp = 12, nextItem = 48;
    const lanes = [-.6, 0, .6];
    const put = (at, item) => {
      if (at < segs.length) segs[at].items.push(item);
      else { if (!pending.has(at)) pending.set(at, []); pending.get(at).push(item); }
    };
    return {
      segs,
      ensure(n) {
        while (segs.length < n) {
          const i = segs.length, d = i * SEG / M;
          const b = Math.floor(d / BIOME_LEN), bi = b % BIOMES.length, phase = d - b * BIOME_LEN;
          const ease = clamp(Math.min(phase, BIOME_LEN - phase) / 70, 0, 1);
          if (i % 46 === 0) {
            targetCurve = (rnd() * 2 - 1) * 3.3 * ease * BIOMES[bi].curve;
            targetHill = i < 30 ? 0 : (rnd() * 2 - 1) * 24 * ease;
          }
          curve += (targetCurve - curve) * .075;
          hill += (targetHill - hill) * .075;
          y += hill;
          const s = { y, curve, biome: bi, items: pending.get(i) || [] };
          pending.delete(i);
          if (i >= nextProp) {
            for (const side of [-1, 1]) {
              if (rnd() < .86) s.items.push({ kind: "side", side, biome: bi, x: side * (1.32 + rnd() * 1.5), v: rnd() });
            }
            nextProp = i + 6 + (rnd() * 5 | 0);
          }
          if (i > 18 && i % 64 === 0) {
            for (const side of [-1, 1]) s.items.push({ kind: "stand", side, x: side * 1.48, v: 1 });
          }
          if (i >= nextItem && i > 44) {
            const lane = lanes[rnd() * 3 | 0], r = rnd();
            if (r < .34) for (let k = 0; k < 5; k++) put(i + k * 3, { kind: "star", x: lane });
            else if (r < .47) for (let k = 0; k < 3; k++) put(i + k * 4, { kind: "coin", x: lane });
            else if (r < .57) s.items.push({ kind: "pad", x: lane });
            else {
              const kind = r < .7 ? "cone" : bi === 1 ? "dune" : bi === 2 ? "snowball" : BIOMES[bi].critter;
              s.items.push({ kind, x: lane });
              if (rnd() < .3) s.items.push({ kind: "cone", x: lanes.filter(l => l !== lane)[rnd() * 2 | 0] });
            }
            nextItem = i + 18 + (rnd() * 14 | 0);
          }
          segs.push(s);
        }
      }
    };
  }

  /* ---------- module state ---------- */
  let root = null, dbRef = null, saveFn = null, active = false, mode = "garage";
  let onClick = null, onKey = null, race = null, sound = true;
  const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function save() {
    if (dbRef && saveFn) { dbRef.races = state; saveFn(); }
  }
  let state = fresh();

  /* ---------- garage view ---------- */
  function statBar(label, value) {
    return `<div class="g-stat"><span>${label}</span><i><b style="width:${Math.round(clamp(value, 0, 1) * 100)}%"></b></i></div>`;
  }
  function preview(cv, v) {
    const g = cv.getContext("2d"), d = Math.min(2, devicePixelRatio || 1);
    const w = cv.clientWidth || 220, h = cv.clientHeight || 110;
    cv.width = Math.max(1, w * d); cv.height = Math.max(1, h * d); g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#4a90dd"); grad.addColorStop(.58, "#c7e8ff"); grad.addColorStop(.59, "#4c9b55"); grad.addColorStop(1, "#377c42");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    // miniature track vanishing into the horizon
    const hy = h * .58;
    poly(g, "#41454c", null, 0, w * .46, hy, w * .54, hy, w * .95, h, w * .05, h);
    poly(g, "#e53d35", null, 0, w * .45, hy, w * .46, hy, w * .08, h, w * .04, h);
    poly(g, "#e53d35", null, 0, w * .54, hy, w * .55, hy, w * .96, h, w * .92, h);
    line(g, "#ffffffaa", 1.5, w / 2, hy + 3, w / 2, h);
    const tall = v.kind === "moto" ? 110 : v.kind === "truck" ? 100 : v.kind === "f1" ? 96 : 86;
    const u = Math.min(w * .72 / 100, h * .86 / tall);
    drawVehicle(g, w / 2, h * .94, u * 100, v, 0, true, 0, false);
  }
  function renderGarage() {
    const p = progress(dbRef), un = unlockedIds(state, p), v = byVehicle(state.selected);
    const best = state.bestDistance ? `${Math.round(state.bestDistance)} m` : "Not yet";
    root.innerHTML = `<div class="g-wrap">
      <div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button>
        <button class="btn ghost small" data-g=sound aria-pressed="${state.sound}">${state.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
      <h1 class="logo space-logo g-logo">🏁 Apex Kid Grand Prix</h1><div class="checker"></div>
      <p class="sub">Pick your ride and chase the pack through 5 changing worlds! Low chase camera, real racing lines, ⚡ boost and 3-lap Grand Tour.</p>
      <div class="g-stats"><span>🏁 Best: <b>${best}</b></span><span>🌍 Worlds: <b>${state.biomes.length}/5</b></span><span>🚗 Garage: <b>${un.length}/${VEHICLES.length}</b></span>${state.bestTime ? `<span>⏱ Tour: <b>${state.bestTime.toFixed(1)} s</b></span>` : ""}</div>
      <div class="g-detail g-card">
        <div class="g-preview"><canvas class="g-big" aria-label="${esc(v.name)} preview"></canvas></div>
        <div class="g-info"><p class="g-kicker">YOUR RIDE</p><h2>${v.emoji} ${esc(v.name)}</h2><p>${esc(v.blurb)}</p>
          <div class="g-bars">${statBar("Speed", (v.top - .75) / .58)}${statBar("Turn", (v.steer - 1.2) / 1.3)}${statBar("Grip", (v.grip - .7) / .5)}${statBar("Boost", (v.boost - 1.8) / 2)}</div>
          <div class="g-actions"><button class="btn" data-g=start>🏁 Grand Tour (3 laps)</button><button class="btn plain" data-g=endless>∞ Endless Drive</button></div>
        </div>
      </div>
      <h2>Pick a vehicle</h2>
      <div class="g-grid">${VEHICLES.map(x => {
        const got = un.includes(x.id), on = x.id === state.selected;
        return `<button class="g-vehicle${on ? " on" : ""}${got ? "" : " locked"}" data-g=pick data-id="${x.id}" aria-pressed="${on}">
          <span class="g-thumb"><canvas data-preview="${x.id}" aria-hidden="true"></canvas>${got ? "" : `<span class="g-lock">🔒</span>`}</span>
          <span class="g-vname">${x.emoji} ${esc(x.name)}</span>
          <span class="g-vhint">${got ? (on ? "Selected" : "Tap to pick") : esc(x.hint)}</span>
        </button>`;
      }).join("")}</div>
      <p class="g-help">⌨️ <b>← →</b> or <b>A D</b> steer · <b>Space</b> / <b>↑</b> for DRS boost · 📱 tap the on-screen buttons or drag the road</p>
      <footer><button class="btn ghost" data-do="exit">🏠 Back home</button></footer>
    </div>`;
    const big = root.querySelector(".g-big");
    if (big) preview(big, v);
    root.querySelectorAll("[data-preview]").forEach(cv => preview(cv, byVehicle(cv.dataset.preview)));
  }

  /* ---------- APEX-style on-canvas HUD ---------- */
  function drawHUD(g, W, H, h) {
    const s = clamp(W / 430, .62, 1.05);
    const pad = 9 * s, dark = "rgba(13,17,25,.82)", edge = "rgba(255,255,255,.14)";
    const panel = (x, y, w, ht) => { box(g, dark, x, y, w, ht, 7 * s); g.strokeStyle = edge; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, ht - 1); };
    g.textBaseline = "middle";

    // Position + lap (top left)
    const pw = 108 * s, ph = 52 * s;
    panel(pad, pad, pw, ph);
    box(g, "#ffc531", pad, pad, 4 * s, ph, 2 * s);
    g.textAlign = "left"; g.fillStyle = "#ffffff";
    g.font = `900 ${Math.round(30 * s)}px Bungee,Nunito,sans-serif`;
    g.fillText(String(h.place), pad + 11 * s, pad + 19 * s);
    const nw = g.measureText(String(h.place)).width;
    g.font = `800 ${Math.round(12 * s)}px Nunito,sans-serif`; g.fillStyle = "#c8d2e2";
    g.fillText(`/ ${h.field}`, pad + 15 * s + nw, pad + 23 * s);
    g.font = `800 ${Math.round(11 * s)}px Nunito,sans-serif`; g.fillStyle = "#ffc531";
    g.fillText(`Lap ${h.lap}/${LAPS}`, pad + 12 * s, pad + 38 * s);
    g.fillStyle = "#ffffff"; g.textAlign = "right";
    g.font = `900 ${Math.round(11 * s)}px Nunito,sans-serif`;
    g.fillText(h.tag, pad + pw - 8 * s, pad + 38 * s);

    // Compact leaderboard with 3-letter tags and gaps
    const lw = 108 * s, ly = pad + ph + 6 * s, rh = 18 * s;
    panel(pad, ly, lw, rh * 5 + 6 * s);
    h.board.forEach((r, i) => {
      const ry = ly + 3 * s + i * rh, me = r.me;
      if (me) box(g, "#f5f7fb", pad + 3 * s, ry, lw - 6 * s, rh - 2 * s, 3 * s);
      g.fillStyle = me ? "#10131a" : (i === 0 ? "#ffc531" : i === 1 ? "#d8e1ee" : i === 2 ? "#e6a16b" : "#a9b6ca");
      g.textAlign = "left"; g.font = `900 ${Math.round(11 * s)}px Nunito,sans-serif`;
      g.fillText(String(i + 1), pad + 7 * s, ry + rh / 2 - s);
      box(g, r.color, pad + 20 * s, ry + 4 * s, 3 * s, rh - 10 * s, 1 * s);
      g.fillStyle = me ? "#10131a" : "#f2f5fa";
      g.font = `900 ${Math.round(11 * s)}px Nunito,sans-serif`;
      g.fillText(r.tag, pad + 27 * s, ry + rh / 2 - s);
      g.textAlign = "right"; g.font = `800 ${Math.round(10 * s)}px Nunito,sans-serif`;
      g.fillStyle = me ? "#334155" : "#9eacc0";
      g.fillText(r.gap, pad + lw - 7 * s, ry + rh / 2 - s);
    });

    // Lap timer + best lap (top right)
    const tw = 132 * s, tx = W - pad - tw, tht = 56 * s;
    panel(tx, pad, tw, tht);
    g.textAlign = "right"; g.fillStyle = "#ffffff";
    g.font = `900 ${Math.round(21 * s)}px Bungee,Nunito,sans-serif`;
    g.fillText(fmtTime(h.lapTime), tx + tw - 9 * s, pad + 15 * s);
    // sector bar
    box(g, "#283344", tx + 9 * s, pad + 28 * s, tw - 18 * s, 4 * s, 2 * s);
    box(g, "#52e08b", tx + 9 * s, pad + 28 * s, (tw - 18 * s) * clamp(h.lapProgress, 0, 1), 4 * s, 2 * s);
    g.font = `800 ${Math.round(9.5 * s)}px Nunito,sans-serif`;
    g.fillStyle = "#8ee6b2"; g.textAlign = "left"; g.fillText("Last", tx + 9 * s, pad + 40 * s);
    g.fillStyle = "#d5deeb"; g.fillText(fmtTime(h.lastLap), tx + 40 * s, pad + 40 * s);
    g.fillStyle = "#8ee6b2"; g.fillText("Best", tx + 9 * s, pad + 50 * s);
    g.fillStyle = "#d5deeb"; g.fillText(fmtTime(h.bestLap), tx + 40 * s, pad + 50 * s);

    // Ahead / behind delta
    const dy = pad + tht + 6 * s;
    panel(tx, dy, tw, 32 * s);
    const ahead = h.ahead;
    g.textAlign = "left"; g.font = `800 ${Math.round(10 * s)}px Nunito,sans-serif`;
    g.fillStyle = ahead ? "#62e39b" : "#ff8181";
    g.fillText(ahead ? "▲ Ahead" : "▼ Behind", tx + 8 * s, dy + 10 * s);
    g.fillStyle = "#f0f4fa"; g.fillText(h.nearTag, tx + 70 * s, dy + 10 * s);
    g.fillStyle = ahead ? "#62e39b" : "#ff8181"; g.textAlign = "right";
    g.fillText(h.nearGap, tx + tw - 8 * s, dy + 10 * s);
    g.textAlign = "left"; g.fillStyle = "#a9b6ca"; g.font = `700 ${Math.round(9 * s)}px Nunito,sans-serif`;
    g.fillText(`${h.totalTime.toFixed(1)} s · ⭐ ${h.stars}`, tx + 8 * s, dy + 24 * s);

    // Track minimap (bottom left), like APEX
    const mw = 76 * s, mh = 82 * s, mx = pad, my = H - mh - pad;
    panel(mx, my, mw, mh);
    const cx = mx + mw / 2, cy = my + mh / 2 + 3 * s, rx = 25 * s, ry = 28 * s;
    const trackPt = p => {
      const a = p * Math.PI * 2 - Math.PI / 2;
      return [cx + Math.cos(a) * rx * (1 + .16 * Math.sin(a * 2)), cy + Math.sin(a) * ry * (1 + .1 * Math.cos(a * 3))];
    };
    g.beginPath();
    for (let i = 0; i <= 64; i++) { const [px, py] = trackPt(i / 64); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.closePath(); g.strokeStyle = "#dfe7f2"; g.lineWidth = 3.2 * s; g.stroke();
    g.strokeStyle = "#1b2330"; g.lineWidth = 1.5 * s; g.stroke();
    const [sx, sy] = trackPt(0);
    line(g, "#ffc531", Math.max(1, 2 * s), sx - 3 * s, sy - 3 * s, sx + 3 * s, sy + 3 * s);
    for (const r of h.board) {
      const [px, py] = trackPt((r.prog % 1) + 1);
      g.fillStyle = r.me ? "#ffdc34" : r.color;
      g.beginPath(); g.arc(px, py, (r.me ? 4 : 2.6) * s, 0, 7); g.fill();
      if (r.me) { g.strokeStyle = "#10131a"; g.lineWidth = 1.2 * s; g.stroke(); }
    }
    g.textAlign = "center"; g.fillStyle = "#a9b6ca"; g.font = `800 ${Math.round(8.5 * s)}px Nunito,sans-serif`;
    g.fillText("TRACK", cx, my + 9 * s);

    // Speedometer arc + gear + DRS/Boost bar (bottom right)
    const sw = 154 * s, sh = 102 * s, sx0 = W - pad - sw, sy0 = H - sh - pad;
    panel(sx0, sy0, sw, sh);
    const arcX = sx0 + sw - 44 * s, arcY = sy0 + 48 * s, ar = 36 * s;
    g.lineCap = "round";
    g.beginPath(); g.arc(arcX, arcY, ar, Math.PI * 1.08, Math.PI * 1.92);
    g.strokeStyle = "#283344"; g.lineWidth = 6.5 * s; g.stroke();
    const frac = clamp(h.kmh / 300, 0, 1);
    g.beginPath(); g.arc(arcX, arcY, ar, Math.PI * 1.08, Math.PI * (1.08 + .84 * frac));
    g.strokeStyle = h.boostOn ? "#52e08b" : frac > .8 ? "#ff5c4d" : "#f5f8fc"; g.lineWidth = 6.5 * s; g.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (1.08 + .84 * i / 8);
      line(g, i > 6 ? "#ff6b5c" : "#9fb0c6", Math.max(1, (i % 2 ? 1.1 : 1.8) * s),
        arcX + Math.cos(a) * (ar - 8 * s), arcY + Math.sin(a) * (ar - 8 * s),
        arcX + Math.cos(a) * (ar - 4 * s), arcY + Math.sin(a) * (ar - 4 * s));
    }
    g.textAlign = "left"; g.fillStyle = "#ffffff";
    g.font = `900 ${Math.round(33 * s)}px Bungee,Nunito,sans-serif`;
    g.fillText(String(Math.round(h.kmh)), sx0 + 10 * s, sy0 + 32 * s);
    g.font = `800 ${Math.round(10 * s)}px Nunito,sans-serif`; g.fillStyle = "#a9b6ca";
    g.fillText("km/h", sx0 + 11 * s, sy0 + 51 * s);
    g.fillStyle = "#c6ff4a"; g.font = `900 ${Math.round(16 * s)}px Bungee,Nunito,sans-serif`;
    g.fillText(String(h.gear), sx0 + sw - 22 * s, sy0 + 15 * s);
    // DRS + boost charge
    const by = sy0 + sh - 27 * s;
    box(g, h.boostOn ? "#c6ff4a" : "#2b3548", sx0 + 9 * s, by, 34 * s, 18 * s, 3 * s);
    g.fillStyle = h.boostOn ? "#10131a" : "#d9e2ef"; g.textAlign = "center";
    g.font = `900 ${Math.round(9 * s)}px Nunito,sans-serif`;
    g.fillText(h.boostOn ? "DRS!" : "DRS", sx0 + 26 * s, by + 9 * s);
    box(g, "#283344", sx0 + 49 * s, by, sw - 58 * s, 18 * s, 3 * s);
    const charge = h.boostOn ? 1 : h.fuel / MAX_FUEL;
    box(g, h.fuel >= MAX_FUEL || h.boostOn ? "#c6ff4a" : "#42d4e8", sx0 + 49 * s, by, (sw - 58 * s) * charge, 18 * s, 3 * s);
    g.fillStyle = "#10131a"; g.font = `900 ${Math.round(9 * s)}px Nunito,sans-serif`;
    g.fillText(h.boostOn ? "BOOSTING" : (h.fuel >= MAX_FUEL ? "SPACE ⚡" : `${h.fuel}/${MAX_FUEL} ⚡`), sx0 + 49 * s + (sw - 58 * s) / 2, by + 9 * s);
    g.lineCap = "butt";
  }

  /* ---------- race view ---------- */
  function renderPlay(endless) {
    const v = byVehicle(state.selected);
    root.innerHTML = `<div class="g-play">
      <div class="top"><button class="btn ghost small" data-g=quit aria-label="Leave race">✕</button>
        <h1 class="mini" id="g-world">${BIOMES[0].emoji} ${BIOMES[0].name}</h1>
        ${endless ? `<button class="btn ghost small" data-g=finish>🏁 Finish</button>` : `<span class="g-vtag">${v.emoji}</span>`}</div>
      <div class="race g-race"><canvas aria-label="Apex Kid Grand Prix. Steer with the left and right arrows, boost with space." role="img"></canvas>
        <div class="hud g-hud sr-only" aria-live="off"><span id="g-dist">0 m</span><span id="g-score">⭐ 0</span><span id="g-boost">⚡ 0/8</span><span id="g-place">5 of 5</span><span id="g-lap">Lap 1/3</span></div>
        <div class="track-bar g-bar sr-only" aria-hidden="true"><i id="g-prog"></i></div>
        <div id="g-banner" class="g-banner" aria-live="polite"></div>
        <div id="r-count" class="g-count" aria-live="polite"></div>
      </div>
      <div class="pads g-pads"><button class="pad" data-pad="l" aria-label="Steer left">◀</button>
        <button class="pad fire" data-pad="b" aria-label="Boost" disabled>BOOST</button>
        <button class="pad" data-pad="r" aria-label="Steer right">▶</button></div>
    </div>`;
    return startRun(root.querySelector(".g-race"), v, endless);
  }

  function startRun(stage, veh, endless) {
    const cv = stage.querySelector("canvas"), g = cv.getContext("2d");
    const el = id => stage.querySelector("#g-" + id);
    const banner = stage.querySelector("#g-banner"), count = stage.querySelector("#r-count");
    const fire = root.querySelector(".fire"), world = root.querySelector("#g-world");
    const track = makeTrack((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    track.ensure(DRAW + 220);
    if (!state.biomes.includes(BIOMES[0].id)) { state.biomes.push(BIOMES[0].id); save(); }
    const keys = { l: false, r: false };
    let W = 0, H = 0, raf = 0, last = performance.now(), over = false;
    let pos = 0, x = 0, speed = 0, time = 0, wait = 2.8, shown = "", tilt = 0;
    let stars = 0, coins = 0, score = 0, near = 0, combo = 0, bestCombo = 0, fuel = 0, boost = 0, bump = 0;
    let bg = 0, camX = 0, biomeIdx = 0, lapIdx = 0, lapClock = 0, lastLap = 0, bestLap = 0, bannerT = 0;
    let particles = [], pops = [], t = 0, flash = 0;
    const top = 9000 * veh.top, hitW = veh.kind === "moto" ? .24 : veh.kind === "truck" ? .38 : .32;
    // Rivals line up just ahead so Reeve starts 5th and can immediately race past them.
    const RIVALS = [
      { tag: "APX", color: "#ef3b32", accent: "#ffffff", z: 24 * M, lane: -.58, x: -.58, base: 7700, phase: 0 },
      { tag: "BLZ", color: "#18b37a", accent: "#ffe66b", z: 50 * M, lane: .58, x: .58, base: 8000, phase: 1.4 },
      { tag: "JET", color: "#24a8e8", accent: "#ffffff", z: 76 * M, lane: 0, x: 0, base: 8300, phase: 2.8 },
      { tag: "COM", color: "#f7c22e", accent: "#222a3c", z: 102 * M, lane: -.58, x: -.58, base: 8600, phase: 4.1 }
    ];
    const rivals = RIVALS.map(r => ({ ...r, passed: false, near: false }));
    const at = z => track.segs[clamp(Math.floor(z / SEG), 0, track.segs.length - 1)];
    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.max(1, W * d); cv.height = Math.max(1, H * d);
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    const burst = (sx, sy, color, n = 7) => {
      const count = reduced() ? Math.ceil(n / 2) : n;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * 7, sp = 40 + Math.random() * 130;
        particles.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: reduced() ? .4 : .65, color, size: 2.5 + Math.random() * 3.5 });
      }
    };
    const pop = (text, color = "#c6ff4a") => pops.push({ text, x: W / 2 + (Math.random() - .5) * 60, y: H * .74, life: 1.05, color });
    const charge = n => { fuel = Math.min(MAX_FUEL, fuel + n); fire.disabled = fuel < MAX_FUEL; };
    const turbo = () => {
      if (fuel < MAX_FUEL || wait > 0) return;
      fuel = 0; boost = veh.boost; fire.disabled = true;
      blip(sound, 220, 920, .45, "sawtooth", .05);
      pop("⚡ DRS BOOST!", "#c6ff4a");
      burst(W / 2, H - 30, "#ffe66b", 12);
    };

    function step(dt) {
      t += dt;
      if (wait > 0) {
        wait -= dt;
        const n = Math.ceil(wait - .6), txt = n > 0 ? String(n) : "GO!";
        if (txt !== shown) { shown = txt; count.textContent = txt; blip(sound, n > 0 ? 440 : 880, n > 0 ? 440 : 880, .18); }
        if (wait <= 0) count.textContent = "";
        if (wait > .6) return;
      }
      const dist = pos / M;
      time += dt; lapClock += dt; boost = Math.max(0, boost - dt); bump = Math.max(0, bump - dt); flash = Math.max(0, flash - dt);
      const offroad = Math.abs(x) > 1.06;
      const goal = (offroad ? top * .52 : top) * (boost ? 1.3 : 1);
      const accelRate = boost ? 1.15 : veh.accel;
      speed += clamp(goal - speed, -top * 1.5 * dt, top * accelRate * dt);
      const rate = speed / top, steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      tilt = mix(tilt, steer, Math.min(1, dt * 9));
      const here = at(pos);
      x = clamp(x + steer * dt * veh.steer * Math.min(1, rate + .22) - here.curve * dt * .11 * rate / veh.grip, -1.55, 1.55);
      camX = mix(camX, x, Math.min(1, dt * 4.5));
      pos += speed * dt;
      bg += here.curve * rate * dt * 12;
      track.ensure(Math.ceil((pos + (DRAW + 180) * SEG) / SEG));

      // lap boundary
      const nextLap = Math.floor(dist / LAP);
      if (!endless && nextLap > lapIdx && nextLap < LAPS) {
        lastLap = lapClock; lapClock = 0;
        if (!bestLap || lastLap < bestLap) bestLap = lastLap;
        lapIdx = nextLap;
        banner.textContent = `🏁 Lap ${lapIdx + 1} / ${LAPS}!`;
        bannerT = 2.4; score += 150;
        chime(sound, [[520, 0, .13], [780, .14, .22]]);
      } else if (!endless && nextLap >= LAPS && !over) {
        lastLap = lapClock;
        if (!bestLap || lastLap < bestLap) bestLap = lastLap;
        finish(true); return;
      }

      // biome gate
      const bi = Math.floor(dist / BIOME_LEN);
      if (bi !== biomeIdx) {
        biomeIdx = bi;
        const b = BIOMES[bi % BIOMES.length];
        world.textContent = `${b.emoji} ${b.name}`;
        banner.textContent = `${b.emoji} ${b.name}!`;
        bannerT = 2.7; score += 100; flash = .4;
        chime(sound, [[520, 0, .16], [660, .12, .16], [880, .24, .3]]);
        const seen = new Set(state.biomes);
        if (!seen.has(b.id)) { seen.add(b.id); state.biomes = [...seen]; save(); }
      }
      if (bannerT > 0) { bannerT -= dt; banner.classList.toggle("show", bannerT > 0); }

      // items in the segment just ahead of the player
      const s0 = Math.floor(pos / SEG), s1 = Math.floor((pos + speed * dt) / SEG);
      for (let i = s0 + 1; i <= s1; i++) {
        const row = track.segs[i + LOOK];
        if (!row) continue;
        for (const it of row.items) {
          if (it.gone) continue;
          if (it.kind === "side" || it.kind === "pad" || it.kind === "gate") continue;
          const d = Math.abs(it.x - x);
          const good = it.kind === "star" || it.kind === "coin";
          if (good && d < .38) {
            it.gone = true;
            if (it.kind === "star") { stars++; stars > state.bestStars && (state.bestStars = stars); charge(1); score += 10; blip(sound, 900, 1500, .1); pop("+10 ⭐", "#ffe66b"); }
            else { coins++; charge(2); score += 25; blip(sound, 700, 1250, .14, "triangle"); pop("+25 🪙", "#ffc531"); }
            burst(W / 2 + (it.x - x) * 90, H - 80, "#ffe66b", 5);
          } else if (!good && d < hitW) {
            // Friendly bump: a tiny wobble and sparkle, never a hard stop.
            it.gone = true;
            if (boost > 0 || veh.tough >= 1) { score += 20; burst(W / 2, H - 60, "#c6ff4a", 10); blip(sound, 420, 700, .12); pop("SMASH! +20", "#c6ff4a"); }
            else { speed *= veh.tough < .6 ? .93 : .97; bump = .32; combo = 0; blip(sound, 300, 180, .15); pop("Bump!", "#ffd18a"); burst(W / 2, H - 55, "#ff9a3d", 7); }
          } else if (!good && d < hitW + .34 && bump <= 0 && boost <= 0) {
            it.gone = true; near++; combo++; bestCombo = Math.max(bestCombo, combo);
            const pts = 15 * Math.min(combo, 5); score += pts; charge(1);
            blip(sound, 1050, 1650, .12, "triangle"); pop(`✨ ${pts}`, "#23e6d5");
            burst(W / 2 + Math.sign(it.x - x) * 70, H - 70, "#23e6d5", 8);
          }
        }
        const pad = track.segs[i + LOOK]?.items.find(it => it.kind === "pad" && !it.gone && Math.abs(it.x - x) < .44);
        if (pad) { pad.gone = true; boost = Math.max(boost, veh.boost); fire.disabled = true; charge(2); score += 30; blip(sound, 260, 1100, .4, "sawtooth"); pop("⚡ BOOST PAD!", "#c6ff4a"); }
      }

      // AI rivals on the same road: they hold lines, weave to overtake, and can pass Reeve.
      for (const c of rivals) {
        const gap = pos - c.z;
        const pace = c.base * clamp(1 + gap / (SEG * 1500), .9, 1.13) * Math.min(1, time / 2.4 + .55);
        c.z += pace * dt;
        c.x += clamp(c.lane - c.x, -.42 * dt, .42 * dt);
        if (Math.random() < dt * .36) {
          c.lane = [-.62, -.2, .2, .62][Math.random() * 4 | 0];
          // politely pick a clear lane when approaching the player
          if (Math.abs(c.z - pos) < 90 * M && Math.abs(c.lane - x) < .36) c.lane = x > 0 ? -.52 : .52;
        }
        const d = c.z - pos - 4 * SEG;
        if (Math.abs(d) < SEG * 1.4 && Math.abs(c.x - x) < .36 && bump <= 0 && boost <= 0) {
          speed = Math.min(speed, Math.max(speed * .94, c.base * .96)); bump = .38; combo = 0;
          x = clamp(x + (x > c.x ? .1 : -.1), -1.4, 1.4); c.lane = clamp(c.x + (c.x > x ? .48 : -.48), -.7, .7);
          burst(W / 2, H - 65, "#ffe66b", 8); blip(sound, 340, 200, .14); pop("Whoa! ✨", "#ffe66b");
        } else if (Math.abs(d) < SEG * 1.5 && Math.abs(c.x - x) < .66 && Math.abs(c.x - x) >= .36 && !c.near) {
          c.near = true; near++; combo++; bestCombo = Math.max(bestCombo, combo);
          score += 15; charge(1); blip(sound, 1100, 1600, .1, "triangle"); pop("✨ Near miss!", "#23e6d5");
        }
        if (!c.near && Math.abs(d) > SEG * 2.2) c.near = false;
        if (c.z < pos - 220 * M) { c.z = pos + (200 + Math.random() * 150) * M; c.near = false; c.passed = false; }
        else if (c.z > pos + 720 * M) { c.z = pos + 520 * M; c.near = false; c.passed = false; }
        else if (!c.passed && c.z < pos - 5 * SEG) { c.passed = true; score += 30; pop("+30 Overtake!", "#c6ff4a"); }
      }

      if (boost > 0 && Math.random() < dt * (reduced() ? 12 : 26)) burst(W / 2 + (Math.random() - .5) * 40, H - 25, Math.random() < .5 ? "#ffe66b" : "#ff9a3d", 2);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
      particles = particles.filter(p => p.life > 0);
      for (const p of pops) { p.y -= (reduced() ? 24 : 44) * dt; p.life -= dt; }
      pops = pops.filter(p => p.life > 0);
    }

    function gate(q, x, y, u, b, lapMark) {
      const w = ROAD * 1.14 * u, h = 1050 * u;
      box(g, "#1b202c", x - w - 80 * u, y - h - 180 * u, 60 * u, h + 180 * u, 3 * u);
      box(g, "#1b202c", x + w + 20 * u, y - h - 180 * u, 60 * u, h + 180 * u, 3 * u);
      box(g, shade(g, b.barrier[0], "#000", x - w - 80 * u, y - h - 220 * u, w * 2 + 160 * u, 220 * u),
        x - w - 80 * u, y - h - 220 * u, w * 2 + 160 * u, 220 * u, 10 * u);
      g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 ${Math.max(6, 135 * u)}px Bungee,sans-serif`;
      g.fillText(`${b.emoji} ${b.name.toUpperCase()}`, x, y - h - 110 * u);
      if (lapMark) {
        for (let c = 0; c < 10; c++) {
          g.fillStyle = c % 2 ? "#fff" : INK;
          g.fillRect(x - w + c * (w * 2 / 10), y - 70 * u, w * 2 / 10 + 1, 70 * u + 1);
        }
      }
    }
    function finishLine(q, x, y, u) {
      const w = ROAD * 1.14 * u;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) {
        g.fillStyle = (r + c) % 2 ? "#fff" : INK;
        g.fillRect(x - w + c * (w * 2 / 10), y - 240 * u + r * 80 * u, w * 2 / 10 + 1, 80 * u + 1);
      }
      box(g, "#c6ff4a", x - w, y - 330 * u, w * 2, 90 * u, 8 * u);
      g.fillStyle = INK; g.font = `900 ${Math.max(8, 180 * u)}px Bungee,sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("FINISH!", x, y - 285 * u);
    }
    function weather(pal) {
      const w = pal.weather;
      if (w === "stars" || w === "sun" || w === "shine") return;
      const n = reduced() ? 12 : 34;
      g.fillStyle = w === "snow" ? "#ffffffdd" : "#ffffff55";
      for (let i = 0; i < n; i++) {
        const px = ((i * 79.3 - bg * (w === "snow" ? .4 : 1.2) + t * (w === "snow" ? 18 : 0)) % W + W) % W;
        const py = ((i * 61.7 + t * (w === "snow" ? 55 : 340)) % (H * .9));
        if (w === "snow") { g.beginPath(); g.arc(px, py, 1.6 + i % 2, 0, 7); g.fill(); }
        else line(g, "#ffffff55", 1.3, px, py, px - 4, py + 14);
      }
    }
    function speedLines(h) {
      const strength = clamp((h.kmh - 130) / 140 + (h.boostOn ? .55 : 0), 0, 1);
      if (strength <= .05 || reduced()) return;
      const n = Math.round(14 * strength);
      g.strokeStyle = h.boostOn ? "rgba(255,240,160,.34)" : "rgba(255,255,255,.18)";
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, y = ((i * 71 + t * 900 * strength) % H * .7) + H * .16;
        const x0 = W / 2 + side * (W * (.22 + (i % 5) * .06));
        line(g, g.strokeStyle, 1 + (i % 2), x0, y, x0 + side * (24 + 42 * strength), y + 6);
      }
    }
    function draw() {
      const dist = pos / M, pal = paletteAt(dist), night = pal.weather === "stars";
      const hy = drawSky(g, W, H, pal, bg, t, night);
      const b = Math.floor(pos / SEG), frac = pos % SEG / SEG;
      const camY = CAM + mix(at(pos).y, at(pos + SEG).y, frac), pts = [];
      let cx = 0, dx = -at(pos).curve * frac, low = H;
      const sc = Math.max(1, H / W * .8);
      const fogOf = n => clamp(Math.pow(n / DRAW, 1.75) * .88, 0, .88);
      for (let n = 0; n < DRAW; n++) {
        const s = track.segs[b + n]; if (!s) break;
        const z = Math.max(1, (n - frac) * SEG), k = DEPTH / z;
        const q = {
          s, n,
          x: W / 2 + k * (cx - camX * ROAD) * W / 2 * sc,
          y: hy - k * (s.y - camY) * H * .5,
          u: k * W / 2 * sc, clip: low, fog: fogOf(n)
        };
        cx += dx; dx += s.curve; pts.push(q);
        const p = pts[n - 1];
        if (!p || n < 2 || q.y >= low) continue;
        const alt = Math.floor((b + n) / 2) % 2;
        const quad = (c, a1, a2, b1, b2) => { g.fillStyle = c; g.beginPath(); g.moveTo(a1, p.y + 1.6); g.lineTo(a2, p.y + 1.6); g.lineTo(b2, q.y - .6); g.lineTo(b1, q.y - .6); g.fill(); };
        const base = n === 2 ? H : Math.min(low, p.y);
        g.fillStyle = blend(pal.ground[alt], pal.haze, q.fog * .85);
        g.fillRect(0, q.y, W, base - q.y + 1);
        const kerb = alt ? pal.kerbA : pal.kerbB;
        const kc = blend(kerb, pal.haze, q.fog);
        // run-off apron + red/white kerbs (separate left/right strips) + shaded asphalt
        quad(blend(pal.ground[alt], "#000000", .12), p.x - ROAD * 1.42 * p.u, p.x + ROAD * 1.42 * p.u, q.x - ROAD * 1.42 * q.u, q.x + ROAD * 1.42 * q.u);
        for (const side of [-1, 1]) {
          quad(kc, p.x + side * ROAD * 1.12 * p.u, p.x + side * ROAD * .99 * p.u,
            q.x + side * ROAD * 1.12 * q.u, q.x + side * ROAD * .99 * q.u);
        }
        quad(blend(pal.road[alt], pal.haze, q.fog), p.x - ROAD * p.u, p.x + ROAD * p.u, q.x - ROAD * q.u, q.x + ROAD * q.u);
        if (n < 42 && p.u > .12) {
          g.fillStyle = "rgba(255,255,255,.035)";
          const r = rng((b + n) * 7919);
          for (let k = 0; k < 4; k++) {
            const o = (r() * 2 - 1) * .9 * ROAD, yy = mix(p.y, q.y, r());
            g.fillRect(p.x + o * p.u, yy, Math.max(1, p.u * 12), Math.max(.7, p.u * 3));
          }
        }
        if (alt) {
          // crisp white edge lines and centre dashes like a real circuit
          for (const l of [-.97, .97]) quad(blend(pal.line, pal.haze, q.fog), p.x + (l - .014) * ROAD * p.u, p.x + (l + .014) * ROAD * p.u,
            q.x + (l - .014) * ROAD * q.u, q.x + (l + .014) * ROAD * q.u);
          quad(blend(pal.line, pal.haze, q.fog + .22), p.x - .012 * ROAD * p.u, p.x + .012 * ROAD * p.u,
            q.x - .012 * ROAD * q.u, q.x + .012 * ROAD * q.u);
        }
        // circuit barriers with metal rail highlight, sponsor panels and posts
        for (const side of [-1, 1]) {
          const x1 = p.x + side * ROAD * 1.19 * p.u, x2 = q.x + side * ROAD * 1.19 * q.u;
          const bh = 250 * p.u, bh2 = 250 * q.u;
          g.fillStyle = blend(pal.barrier[alt], pal.haze, q.fog);
          g.beginPath(); g.moveTo(x1, p.y); g.lineTo(x1, p.y - bh); g.lineTo(x2, q.y - bh2); g.lineTo(x2, q.y); g.closePath(); g.fill();
          const stripe = Math.floor((b + n) / 14) % 4 === 0 ? pal.kerbA : pal.barrier[1];
          g.fillStyle = blend(stripe, pal.haze, q.fog + .1);
          g.beginPath(); g.moveTo(x1, p.y - bh * .32); g.lineTo(x1, p.y - bh * .55); g.lineTo(x2, q.y - bh2 * .55); g.lineTo(x2, q.y - bh2 * .32); g.closePath(); g.fill();
          g.fillStyle = blend("#ffffff", pal.haze, q.fog + .35);
          g.beginPath(); g.moveTo(x1, p.y - bh * .94); g.lineTo(x1, p.y - bh); g.lineTo(x2, q.y - bh2); g.lineTo(x2, q.y - bh2 * .94); g.closePath(); g.fill();
          if ((b + n) % 7 === 0 && q.u > .04) {
            const pw = Math.max(1, 12 * q.u);
            g.fillStyle = blend("#2d3648", pal.haze, q.fog);
            g.fillRect(x2 - pw / 2, q.y - bh2, pw, bh2);
          }
        }
        low = q.y;
      }
      // back-to-front objects, rivals and gates
      for (let n = pts.length - 1; n > 1; n--) {
        const q = pts[n], si = b + n;
        const put = f => { g.save(); g.beginPath(); g.rect(0, 0, W, q.clip + 1); g.clip(); f(); g.restore(); };
        if (si > 0 && si % (BIOME_LEN * M / SEG) === 0) put(() => gate(q, q.x, q.y, q.u, BIOMES[Math.floor(si / (BIOME_LEN * M / SEG)) % BIOMES.length], si % (LAP * M / SEG) === 0));
        if (!endless && si === TOUR) put(() => finishLine(q, q.x, q.y, q.u));
        for (const it of q.s.items) {
          if (it.gone || (n <= 3 && it.kind === "side")) continue;
          const px = q.x + it.x * ROAD * q.u, py = q.y;
          put(() => {
            g.globalAlpha = clamp(1 - q.fog * .78, .2, 1);
            if (it.kind === "stand") stand(g, px, py, q.u * 1.1, it.side, pal);
            else if (it.kind === "side") {
              const fn = PROPS[it.biome !== undefined ? BIOMES[it.biome].side : pal.side];
              fn?.(g, px, py, q.u, it.v, pal);
            } else if (ITEMS[it.kind]) ITEMS[it.kind](g, px, py, q.u);
            else if (CRITTERS[it.kind]) CRITTERS[it.kind](g, px, py, q.u);
          });
        }
        for (const c of rivals) if (Math.floor(c.z / SEG) === si) {
          put(() => {
            g.globalAlpha = clamp(1 - q.fog * .55, .45, 1);
            drawVehicle(g, q.x + c.x * ROAD * q.u, q.y, 780 * q.u,
              { ...byVehicle("f1"), color: c.color, accent: c.accent, tag: c.tag }, 0, false, t, false);
          });
        }
      }
      weather(pal);
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * .25})`; g.fillRect(0, 0, W, H); }
      const shake = bump && !reduced() ? Math.sin(bump * 60) * 5 : 0;
      const boostShake = boost > 0 && !reduced() ? (Math.random() - .5) * 3 : 0;
      const me = Math.min(W * .38, 180);
      drawVehicle(g, W / 2 + (x - camX) * W * .38 + tilt * 11 + shake + boostShake, H - 16 + (speed > top * .4 && !reduced() ? Math.random() * 1.4 : 0),
        me, veh, tilt, boost > 0, t, boost > 0 || bump > 0);
      speedLines({ kmh: speed / M * 4.6, boostOn: boost > 0 });

      for (const p of particles) { g.globalAlpha = clamp(p.life * 1.5, 0, 1); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (const p of pops) {
        g.globalAlpha = clamp(p.life, 0, 1);
        g.font = "900 17px Bungee,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.strokeStyle = INK; g.lineWidth = 4; g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color; g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;

      // build leaderboard & HUD state
      const field = rivals.length + 1;
      const meZ = pos + 4 * SEG;
      const board = [...rivals.map(c => ({ tag: c.tag, color: c.color, z: c.z, prog: c.z / (LAP * M), gap: "" })),
        { tag: veh.tag || "REE", color: veh.color, z: meZ, prog: meZ / (LAP * M), gap: "", me: true }]
        .sort((a, b) => b.z - a.z);
      const leaderZ = board[0].z;
      const refSpeed = Math.max(5000, speed);
      for (const r of board) r.gap = r.z === leaderZ ? "leader" : `-${((leaderZ - r.z) / refSpeed).toFixed(1)}`;
      const rank = board.findIndex(r => r.me) + 1;
      const above = board[rank - 2], below = board[rank];
      const ahead = rank > 1;
      const nearR = ahead ? above : below;
      const nearGap = nearR ? Math.abs(nearR.z - meZ) / refSpeed : 0;
      const lapFrac = (dist % LAP) / LAP;
      drawHUD(g, W, H, {
        place: rank, field, tag: veh.tag || "REE",
        lap: Math.min(LAPS, Math.floor(dist / LAP) + 1), lapProgress: lapFrac,
        board, lapTime: lapClock, lastLap, bestLap, totalTime: time,
        ahead, nearTag: nearR ? nearR.tag : "--", nearGap: nearR ? nearGap.toFixed(1) : "0.0",
        kmh: speed / M * 4.6, gear: clamp(Math.ceil(speed / top * 6), 1, 6),
        fuel, boostOn: boost > 0, stars
      });

      el("dist").textContent = `${Math.round(dist)} m`;
      el("score").textContent = `⭐ ${score}`;
      el("boost").textContent = `⚡ ${fuel}/${MAX_FUEL}${boost > 0 ? " ON!" : ""}`;
      el("place").textContent = `${rank} of ${field}`;
      el("lap").textContent = `Lap ${Math.min(LAPS, Math.floor(dist / LAP) + 1)}/${LAPS}`;
      el("prog").style.width = `${endless ? lapFrac * 100 : Math.min(100, dist / TOUR * 100)}%`;
    }
    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      step(dt); if (over) return; draw();
      raf = requestAnimationFrame(loop);
    }
    function finish(completed) {
      if (over) return;
      fire.disabled = true;
      const dist = Math.round(pos / M);
      const meZ = pos + 4 * SEG;
      const place = 1 + rivals.filter(c => c.z > meZ).length;
      const tRound = Math.round(time * 10) / 10, record = completed && (!state.bestTime || tRound < state.bestTime);
      if (dist > state.bestDistance) state.bestDistance = dist;
      if (record) state.bestTime = tRound;
      if (bestCombo > state.bestCombo) state.bestCombo = bestCombo;
      if (stars > state.bestStars) state.bestStars = stars;
      state.runs++; state.stars += stars + coins * 2; state.nearMiss += near;
      state.bestByVehicle[veh.id] = Math.max(state.bestByVehicle[veh.id] || 0, dist);
      if (completed) { state.wins++; score += 500; }
      const before = new Set(unlockedIds(state, progress(dbRef)));
      save();
      const gained = unlockedIds(state, progress(dbRef)).filter(id => !before.has(id)).map(byVehicle);
      stopRun(); race = null; mode = "result";
      root.innerHTML = `<div class="g-result"><article class="page end"><div class="big" aria-hidden="true">${completed ? "🏆" : "🌟"}</div>
        <h1>${completed ? "Grand Tour complete!" : "What a great drive!"}</h1>
        <p class="score">${Math.round(score)}</p>
        <p><b>${veh.emoji} ${esc(veh.name)}</b> · ${dist} m · ${time.toFixed(1)} sec · ${completed ? `${ordinal(place)} of ${rivals.length + 1}` : "Endless Drive"}</p>
        <p>⭐ ${stars} stars · 🪙 ${coins} coins · ✨ ${near} near-miss sparkles · Best lap ${bestLap ? fmtTime(bestLap) : "--:--.--"}</p>
        ${gained.length ? `<p class="wow">🎉 <b>New vehicle unlocked!</b> ${gained.map(v => `${v.emoji} ${esc(v.name)}`).join(", ")}</p>` : ""}
        ${record ? "<p>⚡ <b>New best tour time!</b></p>" : ""}
        <p class="sub">${state.bestDistance ? `Best distance on this device: ${Math.round(state.bestDistance)} m` : ""}</p></article>
        <footer><button class="btn" data-g=again data-id="${veh.id}">Race again</button><button class="btn plain" data-g=garage>🎨 Garage</button></footer></div>`;
      if (gained.length) chime(sound, [[520, 0, .14], [660, .12, .14], [780, .24, .14], [1040, .36, .4]]);
      else blip(sound, 660, 990, .3, "triangle", .05);
    }

    const key = (e, on) => {
      const k = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r" }[e.key];
      if (k) { keys[k] = on; e.preventDefault(); }
      else if (on && [" ", "ArrowUp", "w"].includes(e.key) && !e.target.closest?.("button,a,input")) { turbo(); e.preventDefault(); }
    };
    const down = e => key(e, true), up = e => key(e, false), blur = () => { keys.l = keys.r = false; };
    let dragX = null;
    const pointer = e => {
      if (e.target.closest?.("button")) return;
      const rect = cv.getBoundingClientRect();
      if (e.type === "pointerdown") { dragX = e.clientX; try { cv.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ } keys.l = e.clientX < rect.left + rect.width / 2; keys.r = !keys.l; }
      else if (e.type === "pointermove" && dragX !== null) { keys.l = e.clientX < dragX - 12; keys.r = e.clientX > dragX + 12; if (!keys.l && !keys.r) { keys.l = e.clientX < rect.left + rect.width / 2; keys.r = !keys.l; } }
      else { keys.l = keys.r = false; dragX = null; }
    };
    root.querySelectorAll(".pad").forEach(p => {
      const k = p.dataset.pad;
      p.addEventListener("contextmenu", e => e.preventDefault());
      if (k === "b") { p.addEventListener("pointerdown", e => { e.preventDefault(); turbo(); }); return; }
      p.addEventListener("pointerdown", e => { e.preventDefault(); try { p.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ } keys[k] = true; });
      for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) p.addEventListener(ev, () => { keys[k] = false; });
    });
    cv.addEventListener("pointerdown", pointer);
    cv.addEventListener("pointermove", pointer);
    for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, pointer);
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", blur); addEventListener("resize", size);
    size(); raf = requestAnimationFrame(loop);
    function stopRun() {
      if (over) return;
      over = true; cancelAnimationFrame(raf);
      removeEventListener("keydown", down); removeEventListener("keyup", up);
      removeEventListener("blur", blur); removeEventListener("resize", size);
    }
    return Object.assign(stopRun, { finishEndless: () => finish(false) });
  }

  /* ---------- lifecycle ---------- */
  function stop() {
    if (race) { race(); race = null; }
    if (root && onClick) root.removeEventListener("click", onClick);
    if (onClick) removeEventListener("keydown", onClick.key);
    onClick = onKey = null;
    active = false;
  }
  function start(r, db, store) {
    stop();
    root = r; dbRef = db; saveFn = store; active = true; mode = "garage";
    state = clean(db.races, db); sound = state.sound;
    renderGarage();
    save();
    onClick = e => {
      const b = e.target.closest("[data-g]"); if (!b || !active) return;
      const a = b.dataset.g;
      if (a === "sound") { state.sound = !state.sound; sound = state.sound; save(); renderGarage(); root.querySelector("[data-g=sound]")?.focus(); return; }
      if (a === "pick") {
        const p = progress(dbRef);
        if (!unlockedIds(state, p).includes(b.dataset.id)) return;
        state.selected = b.dataset.id; save(); renderGarage();
        root.querySelector(`[data-g=pick][data-id="${state.selected}"]`)?.focus(); return;
      }
      if (a === "start" || a === "endless" || a === "again") {
        if (a === "again") state.selected = b.dataset.id;
        mode = "race"; race = renderPlay(a === "endless"); return;
      }
      if ((a === "finish" || a === "quit") && race) { const end = race.finishEndless; end(); return; }
      if (a === "garage") { if (race) { race(); race = null; } mode = "garage"; renderGarage(); root.querySelector("[data-g=start]")?.focus(); return; }
    };
    onClick.key = e => {
      if (!active || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (mode === "garage" && e.key === "Enter" && e.target === document.body) { e.preventDefault(); mode = "race"; race = renderPlay(false); }
    };
    root.addEventListener("click", onClick);
    addEventListener("keydown", onClick.key);
  }

  window.RACE = { VEHICLES, BIOMES, STRETCH, PER_BIOME, BIOME_LEN, LAPS, LAP, TOUR, progress, clean, summary, start, stop };
})();
