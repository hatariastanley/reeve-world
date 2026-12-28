(() => {
  "use strict";
  // Garage Racer: pick a ride, race through changing worlds. Local only, no network, no eval.
  const INK = "#14102b", M = 200, SEG = 200, DRAW = 116, CAM = 1000, DEPTH = .84, ROAD = 2000;
  const STRETCH = 240, PER_BIOME = 2, BIOME_LEN = STRETCH * PER_BIOME, TOUR = BIOME_LEN * 5;
  const LOOK = 3, MAX_FUEL = 8;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const num = (v, max) => Number.isSafeInteger(v) && v > 0 ? Math.min(v, max) : 0;
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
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

  /* ---------- garage ---------- */
  const VEHICLES = [
    { id: "family", name: "Sunny Wagon", emoji: "🚗", kind: "family", color: "#ff6b6b", accent: "#ffd93d",
      blurb: "Steady and friendly. The perfect first ride for exploring every world.",
      top: .88, accel: .44, steer: 1.55, grip: .92, boost: 2.4, tough: .7, lean: .07,
      req: () => true, hint: "Starter ride" },
    { id: "roadster", name: "Zip Roadster", emoji: "🏎️", kind: "roadster", color: "#23e6d5", accent: "#fff8ee",
      blurb: "Low and zippy. Turns on a dime and loves a fast straightaway.",
      top: 1.02, accel: .7, steer: 1.95, grip: .96, boost: 2.6, tough: .55, lean: .09,
      req: () => true, hint: "Starter ride" },
    { id: "bike", name: "Little Bike", emoji: "🚲", kind: "bike", color: "#c6ff4a", accent: "#ff3ea5",
      blurb: "Pedal power! Leans into corners and slips right past the traffic.",
      top: .83, accel: .62, steer: 2.05, grip: 1, boost: 2.2, tough: .45, lean: .3,
      req: () => true, hint: "Starter ride" },
    { id: "lambo", name: "Lambo Wedge", emoji: "⚡", kind: "lambo", color: "#ffd23f", accent: "#ff3ea5",
      blurb: "A super-fast Lamborghini-style wedge supercar with a giant wing. Hold on tight!",
      top: 1.2, accel: .9, steer: 1.78, grip: .74, boost: 3.1, tough: .5, lean: .06,
      req: (p, s) => s.bestDistance >= 1200 || p.stories >= 2, hint: "Drive 1200 m in one run or finish 2 stories" },
    { id: "moto", name: "Rocket Moto", emoji: "🏍️", kind: "moto", color: "#ff3ea5", accent: "#23e6d5",
      blurb: "Leans way over and darts between lanes like magic.",
      top: 1.14, accel: .86, steer: 2.4, grip: .8, boost: 2.8, tough: .45, lean: .36,
      req: (p, s) => s.bestCombo >= 6 || p.mathStars >= 15, hint: "6 sparkles in a row or 15 ⭐ in Math Quest" },
    { id: "truck", name: "Bouncy Truck", emoji: "🛻", kind: "truck", color: "#ff9a3d", accent: "#6db8ff",
      blurb: "Big bouncy wheels! Rolls right over cones and critters without slowing.",
      top: .94, accel: .5, steer: 1.42, grip: 1.05, boost: 2.6, tough: 1, lean: .05,
      req: (p, s) => s.biomes.includes("snow") || p.stories >= 4, hint: "Reach Snowy Peaks or finish 4 stories" },
    { id: "rocket", name: "Star Racer", emoji: "🚀", kind: "rocket", color: "#b69bff", accent: "#c6ff4a",
      blurb: "Blasts off with a super-long boost and a sparkly trail of stars.",
      top: 1.26, accel: 1, steer: 2.05, grip: .88, boost: 3.6, tough: .6, lean: .12,
      req: (p, s) => s.wins >= 1 || p.mathLevel >= 6 || p.stories >= 8, hint: "Finish a Grand Tour, Math Quest level 6, or 8 stories" }
  ];
  const byVehicle = id => VEHICLES.find(v => v.id === id) || VEHICLES[0];

  /* ---------- worlds ---------- */
  const BIOMES = [
    { id: "rainforest", name: "Rainforest", emoji: "🌳", curve: 1.05,
      sky: ["#27b89a", "#b8f7d4"], glow: "#fff7b0", ground: ["#2fa863", "#299357"],
      road: ["#59546e", "#514c66"], edge: ["#f7f1dc", "#2a7a45"], line: "#ffe66b",
      side: "jungle", critter: "frog", weather: "drizzle" },
    { id: "desert", name: "Dune Desert", emoji: "🌵", curve: 1.35,
      sky: ["#ff8c42", "#ffe29a"], glow: "#fff3b0", ground: ["#e9b45f", "#dfa552"],
      road: ["#8a7768", "#817062"], edge: ["#fff0c2", "#c96b3b"], line: "#fff8dc",
      side: "cactus", critter: "lizard", weather: "sun" },
    { id: "snow", name: "Snowy Peaks", emoji: "❄️", curve: .95,
      sky: ["#5da9e9", "#dff4ff"], glow: "#ffffff", ground: ["#eaf7ff", "#d9ecfa"],
      road: ["#7c8ba6", "#74839e"], edge: ["#ffffff", "#9ed8f5"], line: "#ffffff",
      side: "pine", critter: "penguin", weather: "snow" },
    { id: "beach", name: "Sunny Beach", emoji: "🏖️", curve: 1.1,
      sky: ["#32b8e8", "#bff2ff"], glow: "#fff6c0", ground: ["#f6d98b", "#efcf7b"],
      road: ["#d8b47a", "#cfa971"], edge: ["#ffffff", "#23b6d5"], line: "#ffffff",
      side: "palm", critter: "crab", weather: "shine" },
    { id: "night", name: "City at Night", emoji: "🌃", curve: 1.2,
      sky: ["#180e3d", "#5b2a8c"], glow: "#ff7cc4", ground: ["#1c1742", "#231c4e"],
      road: ["#3a3559", "#353050"], edge: ["#23e6d5", "#ff3ea5"], line: "#ffe66b",
      side: "tower", critter: "pigeon", weather: "stars" }
  ];
  // Crossfade around each biome gate so the new world is unmistakable right away.
  const paletteAt = d => {
    const i = Math.max(1, Math.floor(d / BIOME_LEN)), b = BIOMES[i % BIOMES.length];
    const t = clamp((d - (i * BIOME_LEN - 20)) / 30, 0, 1);
    if (t >= 1) return b;
    const prev = BIOMES[(i - 1) % BIOMES.length];
    return {
      sky: [blend(prev.sky[0], b.sky[0], t), blend(prev.sky[1], b.sky[1], t)],
      glow: blend(prev.glow, b.glow, t),
      ground: [blend(prev.ground[0], b.ground[0], t), blend(prev.ground[1], b.ground[1], t)],
      road: [blend(prev.road[0], b.road[0], t), blend(prev.road[1], b.road[1], t)],
      edge: [blend(prev.edge[0], b.edge[0], t), blend(prev.edge[1], b.edge[1], t)],
      line: blend(prev.line, b.line, t), side: b.side, critter: b.critter, weather: b.weather
    };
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
    selected: "family", sound: true, bestDistance: 0, bestTime: 0, bestStars: 0,
    bestCombo: 0, runs: 0, wins: 0, stars: 0, nearMiss: 0, biomes: [], bestByVehicle: {}, times: {}
  });
  // Careful merge, like Math Quest and Hideout: damaged or old saved data can never break the game.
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
    // Keep old Turbo Racer track times (city / desert / space) for grown-ups.
    if (raw.times && typeof raw.times === "object" && !Array.isArray(raw.times)) {
      for (const [k, v] of Object.entries(raw.times)) {
        if (["city", "desert", "space"].includes(k) && Number.isFinite(v) && v > 0) s.times[k] = Math.min(v, 1000000);
      }
    }
    for (const k of ["city", "desert", "space"]) {
      if (s.times[k] === undefined && Number.isFinite(raw[k]) && raw[k] > 0) s.times[k] = Math.min(raw[k], 1000000);
    }
    const unlocked = () => VEHICLES.filter(v => v.req(p, s)).map(v => v.id);
    s.selected = unlocked().includes(raw.selected) ? raw.selected : "family";
    return s;
  }
  const unlockedIds = (s, p) => VEHICLES.filter(v => v.req(p, s)).map(v => v.id);
  function summary(db) {
    const s = clean(db?.races, db), p = progress(db), un = unlockedIds(s, p);
    const best = s.bestDistance ? `${Math.round(s.bestDistance)} m` : "no distance yet";
    const time = s.bestTime ? `best tour ${s.bestTime.toFixed(1)} sec` : "no tour finished";
    const old = Object.entries(s.times).map(([k, v]) => `${k} ${v} sec`).join(", ");
    return `Garage Racer: ${best} · ${time} · ${un.length} of ${VEHICLES.length} vehicles unlocked · ${s.biomes.length} of ${BIOMES.length} worlds seen · ${s.stars} ⭐ · ${s.nearMiss} near-miss sparkles · ${s.runs} runs${old ? ` · old Turbo Racer bests: ${old}` : ""}`;
  }

  /* ---------- original canvas art ---------- */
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

  function drawVehicle(g, x, y, w, v, tilt = 0, flame = false, t = 0) {
    g.save(); g.translate(x, y); g.rotate(tilt * v.lean);
    const u = w / 100, c = v.color, a = v.accent;
    g.fillStyle = "#0005";
    g.beginPath(); g.ellipse(0, 0, (v.kind === "bike" || v.kind === "moto" ? 42 : 56) * u, 8 * u, 0, 0, 7); g.fill();
    const wheel = (wx, r) => {
      g.fillStyle = INK; g.beginPath(); g.arc(wx * u, -r * u, r * u, 0, 7); g.fill();
      g.fillStyle = "#c9d2e6"; g.beginPath(); g.arc(wx * u, -r * u, r * .46 * u, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc((wx - r * .13) * u, (-r - r * .13) * u, r * .15 * u, 0, 7); g.fill();
    };
    const flameAt = (fx, fy) => {
      if (!flame) return;
      const l = (16 + Math.sin(t * 22 + fx) * 7) * u;
      poly(g, "#ff9a3d", null, 0, (fx - 9) * u, fy * u, fx * u, (fy + l) * u, (fx + 9) * u, fy * u);
      poly(g, "#ffe66b", null, 0, (fx - 4) * u, fy * u, fx * u, (fy + l * .62) * u, (fx + 4) * u, fy * u);
    };
    const lights = (ly, yy) => { box(g, "#fff8c4", -ly, yy, 12, 7, 3); box(g, "#fff8c4", ly - 12, yy, 12, 7, 3); };
    const def = (x1, y1, x2, y2) => { line(g, INK, 4 * u, x1 * u, y1 * u, x2 * u, y2 * u); };

    if (v.kind === "bike") {
      wheel(-33, 15); wheel(33, 15);
      line(g, INK, 5 * u, -33 * u, -15 * u, -4 * u, -42 * u, 33 * u, -15 * u);
      line(g, c, 3.5 * u, -33 * u, -15 * u, -4 * u, -42 * u, 33 * u, -15 * u);
      line(g, INK, 4 * u, -4 * u, -42 * u, 26 * u, -48 * u, 33 * u, -15 * u);
      box(g, INK, -12, -50, 30, 5, 2);
      // cheerful rider with helmet
      box(g, "#5a2fd6", -24, -74, 30, 26, 8);
      box(g, "#ffd7b5", -18, -86, 18, 15, 7);
      g.fillStyle = a; g.beginPath(); g.arc(-9 * u, -89 * u, 10 * u, Math.PI, 0); g.fill();
      line(g, INK, 2.5 * u, -18 * u, -89 * u, 1 * u, -89 * u);
      line(g, INK, 4 * u, -6 * u, -62 * u, 24 * u, -48 * u);
      line(g, INK, 3 * u, -24 * u, -52 * u, -36 * u, -32 * u);
    } else if (v.kind === "moto") {
      flameAt(-45, -24);
      wheel(-37, 21); wheel(38, 21);
      poly(g, c, INK, 3.5 * u, -48, -32, -38, -62, 12, -62, 48, -38, 44, -20, -42, -20);
      poly(g, a, INK, 3 * u, 8, -62, 44, -56, 50, -38, 16, -38);
      poly(g, "#bfe9ff", INK, 2.5 * u, 6, -70, 26, -84, 36, -62);
      line(g, INK, 5 * u, 30 * u, -56 * u, 42 * u, -70 * u);
      line(g, "#d9e2f2", 4 * u, -48 * u, -28 * u, -60 * u, -28 * u);
      // leaning rider
      poly(g, "#2b2450", INK, 3 * u, -26, -84, 10, -86, 18, -56, -18, -54);
      g.fillStyle = "#ffd7b5"; g.beginPath(); g.arc(8 * u, -92 * u, 10 * u, 0, 7); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(8 * u, -95 * u, 11 * u, Math.PI, 0); g.fill();
      line(g, INK, 2.5 * u, -3 * u, -95 * u, 19 * u, -95 * u);
      line(g, INK, 4 * u, 14 * u, -62 * u, 40 * u, -70 * u);
      box(g, "#fff8c4", 39, -48, 11, 8, 3);
    } else if (v.kind === "lambo") {
      flameAt(-45, -18); flameAt(-25, -18);
      wheel(-34, 16); wheel(34, 17);
      poly(g, c, INK, 3.5 * u, -50, -22, -42, -41, -18, -58, 26, -58, 50, -37, 50, -20, -48, -20);
      poly(g, "#1a2340", INK, 3 * u, -14, -55, 12, -69, 30, -55, -14, -55);
      poly(g, "#bfe9ff", null, 0, -9, -53, 11, -65, 25, -53);
      poly(g, a, INK, 3 * u, -52, -32, -60, -48, -44, -48);
      poly(g, INK, 0, 0, -46, -40, 46, -40, 40, -36, -40, -36);
      box(g, INK, -50, -66, 100, 7, 2);
      box(g, "#ff3b3b", -46, -30, 15, 6, 2); box(g, "#ff3b3b", 31, -30, 15, 6, 2);
      lights(-42, -33);
      line(g, "#fff8", 2 * u, -32 * u, -46 * u, 32 * u, -46 * u);
    } else if (v.kind === "truck") {
      flameAt(-38, -20);
      wheel(-34, 26); wheel(34, 26);
      box(g, "#15121f", -48, -44, 96, 20, 5);
      box(g, c, -46, -62, 92, 34, 8);
      box(g, a, -32, -86, 60, 28, 7);
      box(g, "#bfe9ff", -25, -81, 46, 17, 5);
      line(g, INK, 3 * u, -2 * u, -81 * u, -2 * u, -64 * u);
      box(g, "#ffe66b", -20, -96, 12, 8, 3); box(g, "#ffe66b", 8, -96, 12, 8, 3);
      box(g, "#fff8c4", -42, -48, 12, 9, 3); box(g, "#fff8c4", 30, -48, 12, 9, 3);
      line(g, INK, 4 * u, -44 * u, -86 * u, -30 * u, -62 * u);
    } else if (v.kind === "rocket") {
      flameAt(-20, -22);
      wheel(-32, 15); wheel(32, 15);
      poly(g, c, INK, 3.5 * u, -50, -20, -34, -44, -12, -56, 34, -56, 50, -26, 50, -18, -48, -18);
      poly(g, a, INK, 3 * u, -50, -32, -62, -42, -42, -48);
      poly(g, a, INK, 3 * u, 50, -32, 62, -42, 42, -48);
      poly(g, "#23e6d5", INK, 3 * u, -16, -52, -8, -72, 14, -72, 24, -52);
      poly(g, "#e8fbff", null, 0, -10, -54, -4, -68, 11, -68, 18, -54);
      box(g, "#ffe66b", -46, -34, 92, 6, 3);
      lights(-42, -30);
    } else if (v.kind === "roadster") {
      flameAt(-45, -18);
      wheel(-34, 16); wheel(34, 16);
      poly(g, c, INK, 3.5 * u, -48, -22, -40, -40, -22, -52, 28, -52, 48, -34, 48, -20, -48, -20);
      poly(g, "#15121f", INK, 3 * u, -24, -50, -18, -63, 12, -63, 22, -50);
      box(g, "#ffd7b5", -10, -62, 14, 13, 6);
      g.fillStyle = "#ff3ea5"; g.beginPath(); g.arc(-3 * u, -64 * u, 8 * u, Math.PI, 0); g.fill();
      box(g, INK, -26, -52, 5, 9, 2); box(g, INK, 20, -52, 5, 9, 2);
      box(g, a, -46, -34, 92, 6, 3);
      lights(-42, -33);
    } else {
      // family wagon
      wheel(-34, 18); wheel(34, 18);
      box(g, c, -46, -40, 92, 26, 9);
      box(g, c, -34, -64, 66, 28, 10);
      box(g, "#bfe9ff", -27, -59, 52, 18, 6);
      line(g, INK, 2 * u, -1 * u, -59 * u, -1 * u, -41 * u);
      box(g, INK, -26, -70, 52, 6, 2);
      box(g, a, -24, -74, 48, 5, 2);
      box(g, "#fff8c4", -42, -34, 12, 8, 3); box(g, "#fff8c4", 30, -34, 12, 8, 3);
      box(g, "#ff3b3b", -42, -31, 8, 5, 2); box(g, "#ff3b3b", 34, -31, 8, 5, 2);
      box(g, a, -46, -27, 92, 5, 2);
    }
    g.restore();
  }

  const PROPS = {
    jungle(g, x, y, u, v) {
      if (v > .8) {
        poly(g, "#ff7cc4", INK, Math.max(1, 24 * u), -140, -240, 0, -520, 140, -240, 0, -300);
        box(g, "#ffe66b", -40, -350, 80, 30, 8);
        return;
      }
      line(g, "#6b4423", Math.max(1, 130 * u), x, y, x + (v - .5) * 90 * u, y - 780 * u);
      const cy = y - 780 * u, r = (280 + v * 90) * u;
      for (const a of [-2.5, -1.9, -1.2, -.5, .1]) {
        g.fillStyle = a % 1 ? "#29a85b" : "#3bc96a";
        g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, cy + Math.sin(a) * r * .35, r, r * .38, a, 0, 7); g.fill();
      }
      g.fillStyle = "#ff9a3d"; g.beginPath(); g.arc(x, y - 460 * u, 55 * u, 0, 7); g.fill();
    },
    cactus(g, x, y, u, v) {
      if (v > .82) {
        poly(g, "#c06135", INK, Math.max(1, 26 * u), -650, 0, -420, -820, 360, -820, 650, 0);
        poly(g, "#e08246", null, 0, -420, -820, 360, -820, 240, -700, -300, -700);
        return;
      }
      const w = Math.max(1, 130 * u);
      line(g, "#3f9b4b", w, x, y, x, y - 720 * u);
      line(g, "#3f9b4b", w * .8, x, y - 280 * u, x - 240 * u, y - 280 * u, x - 240 * u, y - 500 * u);
      line(g, "#3f9b4b", w * .8, x, y - 190 * u, x + 220 * u, y - 190 * u, x + 220 * u, y - 430 * u);
      if (v > .55) box(g, "#ff3ea5", -45 * u + x, y - 760 * u, 90 * u, 60 * u, 20 * u);
    },
    pine(g, x, y, u, v) {
      if (v > .86) {
        g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 160 * u, y - 170 * u, 120 * u, 0, 7); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 140 * u, y - 120 * u, 90 * u, 0, 7); g.fill();
        g.fillStyle = "#ff9a3d"; g.beginPath(); g.arc(x, y - 200 * u, 70 * u, 0, 7); g.fill();
        return;
      }
      line(g, "#6b4423", Math.max(1, 100 * u), x, y, x, y - 220 * u);
      for (let k = 0; k < 3; k++) {
        const w = (420 - k * 90) * u, yy = y - (170 + k * 210) * u;
        poly(g, "#267a57", INK, Math.max(1, 18 * u), x - w, yy, x, yy - 420 * u, x + w, yy);
        poly(g, "#fff", null, 0, x - w * .55, yy - 120 * u, x, yy - 420 * u, x + w * .55, yy - 120 * u, x, yy - 260 * u);
      }
    },
    palm(g, x, y, u, v) {
      if (v > .84) {
        poly(g, "#ff3ea5", INK, Math.max(1, 20 * u), x - 380 * u, y, x, y - 560 * u, x + 380 * u, y);
        poly(g, "#fff", INK, Math.max(1, 20 * u), x - 120 * u, y - 560 * u, x + 120 * u, y - 560 * u, x, y - 420 * u);
        return;
      }
      line(g, "#9c6234", Math.max(1, 120 * u), x, y, x + 120 * u, y - 340 * u, x + 60 * u, y - 760 * u);
      const cx = x + 60 * u, cy = y - 760 * u, r = 340 * u;
      for (const a of [-2.9, -2.3, -1.6, -.9, -.3, .2]) {
        g.fillStyle = a % 1 ? "#2eb872" : "#54d97b";
        g.beginPath(); g.ellipse(cx + Math.cos(a) * r * .65, cy + Math.sin(a) * r * .4, r * .85, r * .22, a, 0, 7); g.fill();
      }
      g.fillStyle = "#8b5728"; g.beginPath(); g.arc(cx - 30 * u, cy + 40 * u, 55 * u, 0, 7); g.fill();
    },
    tower(g, x, y, u, v) {
      const w = 620 * u, h = (900 + v * 1500) * u;
      g.fillStyle = v > .5 ? "#2b1f66" : "#1f2f6b"; g.fillRect(x - w / 2, y - h, w, h);
      line(g, v > .5 ? "#ff3ea5" : "#23e6d5", Math.max(1, 26 * u), x - w / 2, y - h, x + w / 2, y - h);
      if (w < 7) return;
      g.fillStyle = v > .5 ? "#ffe66b" : "#23e6d5";
      for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
        if ((i * 7 + j * 3 + (v * 9 | 0)) % 3) g.fillRect(x - w * .36 + i * w * .28, y - h * .94 + j * h * .15, w * .16, h * .07);
      }
    }
  };
  const CRITTERS = {
    frog(g, x, y, u) {
      g.fillStyle = "#5ce06b"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 22 * u);
      g.beginPath(); g.ellipse(x, y - 100 * u, 165 * u, 110 * u, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 65 * u, y - 180 * u, 45 * u, 0, 7); g.arc(x + 65 * u, y - 180 * u, 45 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 65 * u, y - 180 * u, 20 * u, 0, 7); g.arc(x + 65 * u, y - 180 * u, 20 * u, 0, 7); g.fill();
    },
    lizard(g, x, y, u) {
      g.fillStyle = "#ffb02e"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 22 * u);
      g.beginPath(); g.ellipse(x, y - 75 * u, 200 * u, 70 * u, 0, 0, 7); g.fill(); g.stroke();
      line(g, INK, Math.max(1, 25 * u), x + 160 * u, y - 80 * u, x + 320 * u, y - 30 * u);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 120 * u, y - 105 * u, 26 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 120 * u, y - 105 * u, 12 * u, 0, 7); g.fill();
    },
    penguin(g, x, y, u) {
      g.fillStyle = "#24304f"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 20 * u);
      g.beginPath(); g.ellipse(x, y - 145 * u, 125 * u, 165 * u, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, y - 125 * u, 78 * u, 115 * u, 0, 0, 7); g.fill();
      g.fillStyle = "#ff9a3d"; poly(g, "#ff9a3d", null, 0, x - 30 * u, y - 55 * u, x + 30 * u, y - 55 * u, x, y - 10 * u);
      g.fillStyle = INK; g.beginPath(); g.arc(x - 40 * u, y - 215 * u, 16 * u, 0, 7); g.arc(x + 40 * u, y - 215 * u, 16 * u, 0, 7); g.fill();
    },
    crab(g, x, y, u) {
      g.fillStyle = "#ff5b5b"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 22 * u);
      g.beginPath(); g.ellipse(x, y - 80 * u, 165 * u, 95 * u, 0, 0, 7); g.fill(); g.stroke();
      line(g, "#ff5b5b", Math.max(1, 40 * u), x - 140 * u, y - 100 * u, x - 240 * u, y - 200 * u);
      line(g, "#ff5b5b", Math.max(1, 40 * u), x + 140 * u, y - 100 * u, x + 240 * u, y - 200 * u);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 60 * u, y - 145 * u, 28 * u, 0, 7); g.arc(x + 60 * u, y - 145 * u, 28 * u, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(x - 60 * u, y - 145 * u, 13 * u, 0, 7); g.arc(x + 60 * u, y - 145 * u, 13 * u, 0, 7); g.fill();
    },
    pigeon(g, x, y, u) {
      g.fillStyle = "#8fa4cc"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 20 * u);
      g.beginPath(); g.ellipse(x, y - 95 * u, 135 * u, 90 * u, 0, 0, 7); g.fill(); g.stroke();
      poly(g, "#b69bff", INK, Math.max(1, 18 * u), x - 110 * u, y - 130 * u, x - 300 * u, y - 230 * u, x - 60 * u, y - 70 * u);
      g.fillStyle = "#ff9a3d"; poly(g, "#ff9a3d", null, 0, x + 120 * u, y - 100 * u, x + 190 * u, y - 85 * u, x + 120 * u, y - 70 * u);
      g.fillStyle = INK; g.beginPath(); g.arc(x + 65 * u, y - 130 * u, 18 * u, 0, 7); g.fill();
    }
  };
  const ITEMS = {
    star(g, x, y, u) {
      const r = 165 * u, cy = y - 240 * u;
      g.fillStyle = "#ffe03a"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 22 * u);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r;
        g.lineTo(x + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      g.closePath(); g.fill(); g.stroke();
    },
    coin(g, x, y, u) {
      const r = 145 * u, cy = y - 220 * u;
      g.fillStyle = "#ffc531"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 22 * u);
      g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#fff3a8"; g.beginPath(); g.arc(x - r * .22, cy - r * .22, r * .3, 0, 7); g.fill();
      g.fillStyle = INK; g.font = `900 ${Math.max(4, 180 * u)}px Nunito,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("★", x, cy + 8 * u);
    },
    cone(g, x, y, u) {
      poly(g, "#ff6a1a", INK, Math.max(1, 18 * u), x - 155 * u, y, x, y - 420 * u, x + 155 * u, y);
      box(g, "#fff", -85 * u + x, y - 215 * u, 170 * u, 62 * u, 4 * u);
      box(g, "#c94500", -190 * u + x, y - 42 * u, 380 * u, 42 * u, 6 * u);
    },
    dune(g, x, y, u) {
      poly(g, "#e3a64c", INK, Math.max(1, 20 * u), x - 260 * u, y, x - 90 * u, y - 260 * u, x + 90 * u, y - 260 * u, x + 260 * u, y);
      line(g, "#fff0c2", Math.max(1, 16 * u), x - 150 * u, y - 140 * u, x + 120 * u, y - 140 * u);
    },
    snowball(g, x, y, u) {
      g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = Math.max(1, 20 * u);
      g.beginPath(); g.arc(x, y - 170 * u, 170 * u, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#bfe9ff"; g.beginPath(); g.arc(x - 55 * u, y - 220 * u, 42 * u, 0, 7); g.fill();
    },
    pad(g, x, y, u) {
      poly(g, "#c6ff4a", INK, Math.max(1, 18 * u), x - 360 * u, y, x - 240 * u, y - 110 * u, x + 240 * u, y - 110 * u, x + 360 * u, y);
      g.fillStyle = INK; g.font = `900 ${Math.max(5, 210 * u)}px Bungee,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("⚡", x, y - 60 * u);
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
    let nextProp = 14, nextItem = 58;
    const lanes = [-.62, 0, .62];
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
          if (i % 42 === 0) {
            targetCurve = (rnd() * 2 - 1) * 4.1 * ease * BIOMES[bi].curve;
            targetHill = i < 30 ? 0 : (rnd() * 2 - 1) * 28 * ease;
          }
          curve += (targetCurve - curve) * .075;
          hill += (targetHill - hill) * .075;
          y += hill;
          const s = { y, curve, biome: bi, items: pending.get(i) || [] };
          pending.delete(i);
          if (i >= nextProp) {
            for (const side of [-1, 1]) {
              if (rnd() < .82) s.items.push({ kind: "side", side: BIOMES[bi].side, x: side * (1.3 + rnd() * 1.7), v: rnd() });
            }
            nextProp = i + 7 + (rnd() * 6 | 0);
          }
          if (i >= nextItem && i > 52) {
            const lane = lanes[rnd() * 3 | 0], r = rnd();
            if (r < .36) for (let k = 0; k < 5; k++) put(i + k * 3, { kind: "star", x: lane });
            else if (r < .48) for (let k = 0; k < 3; k++) put(i + k * 4, { kind: "coin", x: lane });
            else if (r < .56) s.items.push({ kind: "pad", x: lane });
            else {
              const kind = r < .68 ? "cone" : bi === 1 ? "dune" : bi === 2 ? "snowball" : BIOMES[bi].critter;
              s.items.push({ kind, x: lane });
              if (rnd() < .35) s.items.push({ kind: "cone", x: lanes.filter(l => l !== lane)[rnd() * 2 | 0] });
            }
            nextItem = i + 20 + (rnd() * 16 | 0);
          }
          segs.push(s);
        }
      }
    };
  }

  /* ---------- module state ---------- */
  let root = null, dbRef = null, saveFn = null, active = false, mode = "garage";
  let onClick = null, onKey = null, onResize = null, race = null, sound = true;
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
    cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#2b2450"); grad.addColorStop(1, "#44387d");
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c6ff4a22"; for (let i = 0; i < 4; i++) g.fillRect(0, h * (.56 + i * .12), w, 3);
    line(g, "#ffffff33", 3, 0, h * .86, w, h * .86);
    const tall = v.kind === "bike" || v.kind === "moto" ? 112 : v.kind === "truck" ? 104 : 80;
    const u = Math.min(w * .76 / 100, h * .84 / tall);
    drawVehicle(g, w / 2, h * .9, u * 100, v, 0, true, 0);
  }
  function renderGarage() {
    const p = progress(dbRef), un = unlockedIds(state, p), v = byVehicle(state.selected);
    const best = state.bestDistance ? `${Math.round(state.bestDistance)} m` : "Not yet";
    root.innerHTML = `<div class="g-wrap">
      <div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button>
        <button class="btn ghost small" data-g=sound aria-pressed="${state.sound}">${state.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
      <h1 class="logo space-logo g-logo">🏎️ Garage Racer</h1><div class="checker"></div>
      <p class="sub">Choose your ride, zoom through 5 changing worlds, grab ⭐ and fire up ⚡ boost!</p>
      <div class="g-stats"><span>🏁 Best: <b>${best}</b></span><span>🌍 Worlds: <b>${state.biomes.length}/5</b></span><span>🚗 Garage: <b>${un.length}/${VEHICLES.length}</b></span>${state.bestTime ? `<span>⏱ Tour: <b>${state.bestTime.toFixed(1)} s</b></span>` : ""}</div>
      <div class="g-detail g-card">
        <div class="g-preview"><canvas class="g-big" aria-label="${esc(v.name)} preview"></canvas></div>
        <div class="g-info"><p class="g-kicker">YOUR RIDE</p><h2>${v.emoji} ${esc(v.name)}</h2><p>${esc(v.blurb)}</p>
          <div class="g-bars">${statBar("Speed", (v.top - .75) / .55)}${statBar("Turn", (v.steer - 1.2) / 1.3)}${statBar("Boost", (v.boost - 1.8) / 2)}</div>
          <div class="g-actions"><button class="btn" data-g=start>🏁 Grand Tour</button><button class="btn plain" data-g=endless>∞ Endless Drive</button></div>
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
      <p class="g-help">⌨️ <b>← →</b> or <b>A D</b> steer · <b>Space</b> or <b>↑</b> boost · 📱 tap the on-screen buttons or drag the road</p>
      <footer><button class="btn ghost" data-do="exit">🏠 Back home</button></footer>
    </div>`;
    const big = root.querySelector(".g-big");
    if (big) preview(big, v);
    root.querySelectorAll("[data-preview]").forEach(cv => preview(cv, byVehicle(cv.dataset.preview)));
  }

  /* ---------- race view ---------- */
  function renderPlay(endless) {
    const v = byVehicle(state.selected);
    root.innerHTML = `<div class="g-play">
      <div class="top"><button class="btn ghost small" data-g=quit aria-label="Leave race">✕</button>
        <h1 class="mini" id="g-world">${BIOMES[0].emoji} ${BIOMES[0].name}</h1>
        ${endless ? `<button class="btn ghost small" data-g=finish>🏁 Finish</button>` : `<span class="g-vtag">${v.emoji}</span>`}</div>
      <div class="race g-race"><canvas aria-label="Garage Racer. Steer with the left and right arrows, boost with space." role="img"></canvas>
        <div class="hud g-hud"><span id="g-dist">0 m</span><span id="g-score">⭐ 0</span><span id="g-boost">⚡ 0/8</span><span id="g-place">1 of 5</span></div>
        <div class="track-bar g-bar" aria-hidden="true"><i id="g-prog"></i></div>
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
    track.ensure(DRAW + 160);
    if (!state.biomes.includes(BIOMES[0].id)) { state.biomes.push(BIOMES[0].id); save(); }
    const keys = { l: false, r: false };
    let W = 0, H = 0, raf = 0, last = performance.now(), over = false;
    let pos = 0, x = 0, speed = 0, time = 0, wait = 2.8, shown = "", tilt = 0;
    let stars = 0, coins = 0, score = 0, near = 0, combo = 0, bestCombo = 0, fuel = 0, boost = 0, bump = 0;
    let bg = 0, biomeIdx = 0, bannerT = 0, particles = [], pops = [], t = 0;
    const top = 9000 * veh.top, hitW = veh.kind === "bike" || veh.kind === "moto" ? .24 : veh.kind === "truck" ? .38 : .31;
    const rivals = ["#b26bff", "#ff8fd0", "#23e6d5", "#ff9a3d"].map((color, i) => ({
      color, z: (48 + i * 72) * SEG, x: [-.6, .6, 0, -.6][i], lane: [-.6, .6, 0, -.6][i],
      base: top * (.68 + i * .045), kind: "family", lean: .07, accent: "#fff8ee", passed: false
    }));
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
        particles.push({ x: sx, y: sy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: reduced() ? .45 : .7, color, size: 3 + Math.random() * 4 });
      }
    };
    const pop = (text, color = "#c6ff4a") => pops.push({ text, x: W / 2 + (Math.random() - .5) * 60, y: H - 100, life: 1.1, color });
    const charge = n => {
      fuel = Math.min(MAX_FUEL, fuel + n);
      fire.disabled = fuel < MAX_FUEL;
    };
    const turbo = () => {
      if (fuel < MAX_FUEL || wait > 0) return;
      fuel = 0; boost = veh.boost; fire.disabled = true;
      blip(sound, 220, 920, .45, "sawtooth", .05);
      pop("⚡ TURBO!", "#ffe66b");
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
      time += dt; boost = Math.max(0, boost - dt); bump = Math.max(0, bump - dt);
      const offroad = Math.abs(x) > 1.05;
      const goal = (offroad ? top * .48 : top) * (boost ? 1.38 : 1);
      const accelRate = boost ? 1.1 : veh.accel;
      speed += clamp(goal - speed, -top * 1.6 * dt, top * accelRate * dt);
      const rate = speed / top, steer = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      tilt = mix(tilt, steer, Math.min(1, dt * 9));
      const here = at(pos);
      x = clamp(x + steer * dt * veh.steer * Math.min(1, rate + .22) - here.curve * dt * .12 * rate / veh.grip, -1.7, 1.7);
      pos += speed * dt;
      bg += here.curve * rate * dt * 12;
      track.ensure(Math.ceil((pos + (DRAW + 130) * SEG) / SEG));

      const bi = Math.floor(dist / BIOME_LEN);
      if (bi !== biomeIdx) {
        biomeIdx = bi;
        const b = BIOMES[bi % BIOMES.length];
        world.textContent = `${b.emoji} ${b.name}`;
        banner.textContent = `${b.emoji} ${b.name}!`;
        bannerT = 2.7; score += 100;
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
          if (good && d < .36) {
            it.gone = true;
            if (it.kind === "star") { stars++; stars > state.bestStars && (state.bestStars = stars); charge(1); score += 10; blip(sound, 900, 1500, .1); pop("+10 ⭐", "#ffe66b"); }
            else { coins++; charge(2); score += 25; blip(sound, 700, 1250, .14, "triangle"); pop("+25 🪙", "#ffc531"); }
            burst(W / 2 + (it.x - x) * 90, H - 80, "#ffe66b", 5);
          } else if (!good && d < hitW) {
            if (boost > 0 || veh.tough >= 1) {
              it.gone = true; score += 20; burst(W / 2, H - 60, "#c6ff4a", 10);
              blip(sound, 420, 700, .12); pop("SMASH! +20", "#c6ff4a");
            } else if (bump <= 0) {
              it.gone = true; speed *= veh.tough < .6 ? .48 : .62; bump = .55; combo = 0;
              blip(sound, 190, 70, .24); pop("Bonk!", "#ff8f8f");
              burst(W / 2, H - 50, "#ff9a3d", 6);
            }
          } else if (!good && d < hitW + .32 && bump <= 0 && boost <= 0) {
            it.gone = true; near++; combo++; bestCombo = Math.max(bestCombo, combo);
            const pts = 15 * Math.min(combo, 5); score += pts; charge(1);
            blip(sound, 1050, 1650, .12, "triangle"); pop(`✨ ${pts}`, "#23e6d5");
            burst(W / 2 + Math.sign(it.x - x) * 70, H - 70, "#23e6d5", 8);
          }
        }
        const pad = track.segs[i + LOOK]?.items.find(it => it.kind === "pad" && !it.gone && Math.abs(it.x - x) < .42);
        if (pad) { pad.gone = true; boost = Math.max(boost, veh.boost); fire.disabled = true; charge(2); score += 30; blip(sound, 260, 1100, .4, "sawtooth"); pop("⚡ BOOST PAD!", "#c6ff4a"); }
      }

      // rival cars
      for (const c of rivals) {
        const gap = pos - c.z;
        c.z += c.base * clamp(1 + gap / (SEG * 800), .88, 1.15) * Math.min(1, time / 2.2) * dt;
        c.x += clamp(c.lane - c.x, -.45 * dt, .45 * dt);
        if (Math.random() < dt * .32) c.lane = [-.62, 0, .62][Math.random() * 3 | 0];
        const d = c.z - pos - 4 * SEG;
        if (Math.abs(d) < SEG * 1.3 && Math.abs(c.x - x) < .38 && bump <= 0 && boost <= 0) {
          speed = Math.min(speed, c.base * .8); bump = .45; combo = 0;
          x += (x > c.x ? 1 : -1) * .12; c.lane = clamp(c.x + (c.x > x ? .5 : -.5), -.7, .7);
          blip(sound, 220, 110, .16); pop("Whoa!", "#ff9a3d");
        } else if (Math.abs(d) < SEG * 1.3 && Math.abs(c.x - x) < .66 && Math.abs(c.x - x) >= .38 && !c.near) {
          c.near = true; near++; combo++; bestCombo = Math.max(bestCombo, combo);
          score += 15; charge(1); blip(sound, 1100, 1600, .1, "triangle"); pop("✨ Near miss!", "#23e6d5");
        }
        if (!c.near && Math.abs(d) > SEG * 2) c.near = false;
        if (c.z < pos - 24 * SEG) { c.z = pos + (140 + Math.random() * 180) * SEG; c.near = false; c.passed = false; }
        else if (!c.passed && c.z < pos - 4 * SEG) { c.passed = true; score += 30; pop("+30 Passed!", "#c6ff4a"); }
      }

      if (boost > 0 && Math.random() < dt * (reduced() ? 12 : 26)) burst(W / 2 + (Math.random() - .5) * 40, H - 25, Math.random() < .5 ? "#ffe66b" : "#ff9a3d", 2);
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt; }
      particles = particles.filter(p => p.life > 0);
      for (const p of pops) { p.y -= (reduced() ? 24 : 48) * dt; p.life -= dt; }
      pops = pops.filter(p => p.life > 0);

      if (!endless && pos >= TOUR * M && !over) finish(true);
    }

    function gate(q, x, y, u, b) {
      const w = ROAD * 1.12 * u, h = 1500 * u;
      box(g, "#14102b", x - w - 90 * u, y - h - 240 * u, 70 * u, h + 240 * u, 8 * u);
      box(g, "#14102b", x + w + 20 * u, y - h - 240 * u, 70 * u, h + 240 * u, 8 * u);
      box(g, b.edge[0], x - w - 90 * u, y - h - 300 * u, w * 2 + 180 * u, 300 * u, 24 * u);
      g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 ${Math.max(6, 180 * u)}px Bungee,sans-serif`;
      g.fillText(`${b.emoji} ${b.name.toUpperCase()}`, x, y - h - 145 * u);
    }
    function finishLine(q, x, y, u) {
      const w = ROAD * 1.15 * u, h = 1500 * u;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) {
        g.fillStyle = (r + c) % 2 ? "#fff" : INK;
        g.fillRect(x - w + c * (w * 2 / 10), y - h + r * (380 * u / 4), w * 2 / 10 + 1, 380 * u / 4 + 1);
      }
      g.fillStyle = "#c6ff4a"; g.font = `900 ${Math.max(8, 260 * u)}px Bungee,sans-serif`;
      g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText("FINISH!", x, y - h - 90 * u);
    }
    function weather(pal) {
      const w = pal.weather;
      if (w === "stars") {
        g.fillStyle = "#fff";
        for (let i = 0; i < 40; i++) g.fillRect(((i * 97.3 - bg * .6) % W + W) % W, i * 43.7 % (H * .42), i % 5 ? 1.5 : 3, i % 5 ? 1.5 : 3);
        g.fillStyle = "#fff8c4"; g.beginPath(); g.arc(W * .76 - (bg * .1 % W), H * .15, 26, 0, 7); g.fill();
      } else if (w === "sun" || w === "shine") {
        g.fillStyle = "#fff3b0"; g.beginPath(); g.arc(W * .72 - (bg * .08 % W), H * .18, 36, 0, 7); g.fill();
        if (w === "shine") { g.strokeStyle = "#fff8c488"; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t * .1; line(g, "#fff8c466", 3, W * .72 + Math.cos(a) * 48, H * .18 + Math.sin(a) * 48, W * .72 + Math.cos(a) * 72, H * .18 + Math.sin(a) * 72); } }
      } else {
        const n = reduced() ? 12 : 32;
        g.strokeStyle = w === "drizzle" ? "#ffffff55" : "#ffffffcc";
        g.fillStyle = "#ffffffcc";
        for (let i = 0; i < n; i++) {
          const px = ((i * 79.3 - bg * (w === "snow" ? .4 : 1.2) + t * (w === "snow" ? 18 : 0)) % W + W) % W;
          const py = ((i * 61.7 + t * (w === "snow" ? 55 : 330)) % (H * .82));
          if (w === "snow") { g.beginPath(); g.arc(px, py, 2 + i % 2, 0, 7); g.fill(); }
          else line(g, "#ffffff55", 1.5, px, py, px - 5, py + 15);
        }
      }
    }
    function draw() {
      const dist = pos / M, pal = paletteAt(dist);
      const sky = g.createLinearGradient(0, 0, 0, H * .62);
      sky.addColorStop(0, pal.sky[0]); sky.addColorStop(1, pal.sky[1]);
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      // soft horizon glow & distant hills
      g.fillStyle = pal.glow + "55"; g.beginPath(); g.arc(W * .5 - (bg % W) * .08, H * .47, W * .22, 0, 7); g.fill();
      g.fillStyle = pal.ground[0] + "88";
      g.beginPath(); g.moveTo(0, H * .52);
      for (let i = 0; i <= 12; i++) g.lineTo(i * W / 12, H * (.49 + Math.sin(i * 1.3 + bg * .015) * .025));
      g.lineTo(W, H * .55); g.lineTo(0, H * .55); g.fill();

      const b = Math.floor(pos / SEG), frac = pos % SEG / SEG;
      const camY = CAM + mix(at(pos).y, at(pos + SEG).y, frac), pts = [];
      let cx = 0, dx = -at(pos).curve * frac, low = H;
      for (let n = 0; n < DRAW; n++) {
        const s = track.segs[b + n]; if (!s) break;
        const z = Math.max(1, (n - frac) * SEG), k = DEPTH / z;
        const sc = Math.max(1, H / W * .8);
        const q = { s, n, x: W / 2 + k * (cx - x * ROAD) * W / 2 * sc, y: H * .5 - k * (s.y - camY) * H * .5, u: k * W / 2 * sc, clip: low };
        cx += dx; dx += s.curve; pts.push(q);
        const p = pts[n - 1];
        if (!p || n < 2 || q.y >= low) continue;
        const alt = Math.floor((b + n) / 3) % 2;
        const quad = (c, a1, a2, b1, b2) => { g.fillStyle = c; g.beginPath(); g.moveTo(a1, p.y + 1); g.lineTo(a2, p.y + 1); g.lineTo(b2, q.y); g.lineTo(b1, q.y); g.fill(); };
        const base = n === 2 ? H : Math.min(low, p.y);
        g.fillStyle = pal.ground[alt]; g.fillRect(0, q.y, W, base - q.y + 1);
        quad(pal.edge[alt], p.x - ROAD * 1.1 * p.u, p.x + ROAD * 1.1 * p.u, q.x - ROAD * 1.1 * q.u, q.x + ROAD * 1.1 * q.u);
        quad(pal.road[alt], p.x - ROAD * p.u, p.x + ROAD * p.u, q.x - ROAD * q.u, q.x + ROAD * q.u);
        if (alt) for (const l of [-.33, .33]) {
          quad(pal.line, p.x + (l - .012) * ROAD * p.u, p.x + (l + .012) * ROAD * p.u,
            q.x + (l - .012) * ROAD * q.u, q.x + (l + .012) * ROAD * q.u);
        }
        low = q.y;
      }
      for (let n = pts.length - 1; n > 1; n--) {
        const q = pts[n], si = b + n;
        const put = f => { g.save(); g.beginPath(); g.rect(0, 0, W, q.clip + 1); g.clip(); f(); g.restore(); };
        if (si > 0 && si % (BIOME_LEN * M / SEG) === 0) put(() => gate(q, q.x, q.y, q.u, BIOMES[Math.floor(si / (BIOME_LEN * M / SEG)) % BIOMES.length]));
        if (!endless && si === TOUR) put(() => finishLine(q, q.x, q.y, q.u));
        for (const it of q.s.items) {
          if (it.gone || (n <= 3 && it.kind === "side")) continue;
          const px = q.x + it.x * ROAD * q.u, py = q.y;
          put(() => {
            if (it.kind === "side") PROPS[it.side](g, px, py, q.u, it.v);
            else if (ITEMS[it.kind]) ITEMS[it.kind](g, px, py, q.u);
            else if (CRITTERS[it.kind]) CRITTERS[it.kind](g, px, py, q.u);
          });
        }
        for (const c of rivals) if (Math.floor(c.z / SEG) === si) {
          put(() => drawVehicle(g, q.x + c.x * ROAD * q.u, q.y, 720 * q.u,
            { ...veh, color: c.color, accent: c.accent, kind: "family", lean: .07 }, 0, false, t));
        }
      }
      weather(pal);
      const shake = bump && !reduced() ? Math.sin(bump * 60) * 6 : 0;
      const me = Math.min(W * .32, 158);
      drawVehicle(g, W / 2 + tilt * 9 + shake, H - 22 + (speed > top * .4 && !reduced() ? Math.random() * 1.5 : 0), me, veh, tilt, boost > 0, t);
      for (const p of particles) { g.globalAlpha = clamp(p.life * 1.4, 0, 1); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      for (const p of pops) {
        g.globalAlpha = clamp(p.life, 0, 1);
        g.font = "900 18px Bungee,sans-serif"; g.textAlign = "center";
        g.strokeStyle = INK; g.lineWidth = 4; g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color; g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;

      const place = 1 + rivals.filter(c => c.z > pos + 4 * SEG).length;
      el("dist").textContent = `🏁 ${Math.round(dist)} m`;
      el("score").textContent = `⭐ ${score}`;
      el("boost").textContent = `⚡ ${fuel}/${MAX_FUEL}${boost > 0 ? " ON!" : ""}`;
      el("place").textContent = `${place} of 5`;
      el("prog").style.width = `${endless ? (dist % BIOME_LEN) / BIOME_LEN * 100 : Math.min(100, dist / TOUR * 100)}%`;
    }
    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      step(dt); if (over) return; draw();
      raf = requestAnimationFrame(loop);
    }
    function finish(completed) {
      if (over) return;
      fire.disabled = true;
      const dist = Math.round(pos / M), place = 1 + rivals.filter(c => c.z > pos + 4 * SEG).length;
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
        <p><b>${veh.emoji} ${esc(veh.name)}</b> · ${dist} m · ${time.toFixed(1)} sec · ${completed ? `${place} of 5` : "Endless Drive"}</p>
        <p>⭐ ${stars} stars · 🪙 ${coins} coins · ✨ ${near} near-miss sparkles · Best combo ${bestCombo}</p>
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
    if (onResize) removeEventListener("resize", onResize);
    onClick = onKey = onResize = null;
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

  window.RACE = { VEHICLES, BIOMES, STRETCH, PER_BIOME, BIOME_LEN, TOUR, progress, clean, summary, start, stop };
})();
