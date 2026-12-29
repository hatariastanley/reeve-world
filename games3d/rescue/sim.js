import { harbourLayout, harbourFootprints } from "./harbour.js";

const CELL = 50;
const BOAT_RADIUS = 3.2;
export const ISLAND_COLLISION_SCALE = 1.18;
const PICKUP_RADIUS = 10;
const PICKUP_SPEED = 5;
const HOME_RADIUS = 12;
const MAX_SPEED = 12.5;
const REVERSE_SPEED = 3.5;
const ACCEL = 4.6;
const BRAKE = 7.5;
const DRAG_LIN = 0.18;
const DRAG_QUAD = 0.015;
const LATERAL_DRAG = 2.8;
const TURN_RATE = 1.15;
const MAX_SUBSTEP = 1 / 120;
const STEER_ALLOWANCE = 1;
const AMP_SCALE = { dawn: 0.65, day: 0.85, storm: 1.75, night: 0.55 };
const WAVES = [
  { dx: 1, dz: 0.35, len: 38, amp: 0.55, ph: 0.0 },
  { dx: -0.6, dz: 1, len: 23, amp: 0.32, ph: 1.3 },
  { dx: 0.8, dz: -0.7, len: 13, amp: 0.18, ph: 2.1 },
  { dx: -0.3, dz: -1, len: 7.5, amp: 0.09, ph: 0.7 },
  { dx: 0.5, dz: 0.9, len: 4.2, amp: 0.045, ph: 3.4 }
].map(w => {
  const n = Math.hypot(w.dx, w.dz), k = Math.PI * 2 / w.len;
  return { ...w, dx: w.dx / n, dz: w.dz / n, k, omega: Math.sqrt(9.81 * k) * 0.85 };
});

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const hash = (level, cell, salt = 0) => {
  let s = (Math.imul(level + 1, 73856093) ^ Math.imul(cell + 1, 19349663) ^ Math.imul(salt + 1, 83492791)) >>> 0;
  s = Math.imul(s ^ (s >>> 16), 2246822507) >>> 0;
  s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
  return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
};
const mulberry = seed => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

function bayFor(level) {
  const R = globalThis.window && globalThis.window.RESCUE;
  if (!R || typeof R.chart !== "function") throw new Error("RESCUE chart is not loaded");
  return R.chart(level);
}
function metaFor(level) {
  const R = globalThis.window && globalThis.window.RESCUE;
  return R && R._test && R._test.meta ? R._test.meta[level] : null;
}

export function cellCenter(cell) {
  return { x: (cell % 6 - 2.5) * CELL, z: (Math.floor(cell / 6) - 2.5) * CELL };
}
export function cellAt(x, z) {
  const col = clamp(Math.floor((x + 3 * CELL) / CELL), 0, 5);
  const row = clamp(Math.floor((z + 3 * CELL) / CELL), 0, 5);
  return row * 6 + col;
}
export function nearestOpenCell(bay, x, z) {
  const c0 = cellAt(x, z);
  if (bay.map[c0] !== "#") return c0;
  let best = c0, bestD = Infinity;
  for (let c = 0; c < 36; c++) {
    if (bay.map[c] === "#") continue;
    const p = cellCenter(c), d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}
export function islandInfo(level, cell) {
  const type = Math.floor(hash(level, cell, 1) * 4);
  const base = [0.32, 0.30, 0.27, 0.25][type];
  const radius = CELL * base * (0.94 + 0.12 * hash(level, cell, 2));
  return { type, radius, seed: hash(level, cell, 3) };
}
export function islandRadius(level, cell) {
  return islandInfo(level, cell).radius;
}
export function advanceCourseIndex(course, idx, x, z, radius = 14) {
  if (!course.length) return 0;
  let i = clamp(idx, 0, course.length - 1);
  while (i < course.length - 1) {
    const p = cellCenter(course[i]);
    if (Math.hypot(p.x - x, p.z - z) > radius) break;
    i++;
  }
  return i;
}
export function compassTarget(bay, course, courseIdx, x, z, heading, pending = []) {
  const home = cellCenter(bay.home);
  const homeT = { x: home.x, z: home.z, label: "Home", d: Math.hypot(home.x - x, home.z - z) };
  if (!pending || !pending.length) {
    if (!course || !course.length || course[course.length - 1] === bay.home) return homeT;
  }
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  let nextBuoy = null;
  if (course && course.length) {
    let i = clamp(courseIdx, 0, course.length - 1);
    while (i < course.length - 1) {
      const p = cellCenter(course[i]);
      if (Math.hypot(p.x - x, p.z - z) <= 14) { i++; continue; }
      const q = cellCenter(course[i + 1]);
      const sx = q.x - p.x, sz = q.z - p.z, l2 = sx * sx + sz * sz;
      if (l2 > 1e-6) {
        const t = ((x - p.x) * sx + (z - p.z) * sz) / l2;
        if (t >= 1) { i++; continue; }
      }
      break;
    }
    let limit = course.length - 1;
    if (pending && pending.length) {
      for (let j = i; j < course.length; j++) {
        if (pending.includes(course[j]) && course[j] !== bay.home) { limit = j - 1; break; }
      }
    }
    let bestJ = -1, bestD = Infinity;
    for (let j = i; j <= limit; j++) {
      const isHome = j === course.length - 1 && course[j] === bay.home;
      if (isHome && pending && pending.length) continue;
      const p = cellCenter(course[j]);
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d <= 14) continue;
      if (dx * fx + dz * fz < -4) continue;
      if (d < bestD) { bestD = d; bestJ = j; }
    }
    if (bestJ >= 0) {
      const p = cellCenter(course[bestJ]);
      const isHome = bestJ === course.length - 1 && course[bestJ] === bay.home;
      nextBuoy = { x: p.x, z: p.z, label: isHome ? "Home" : `Buoy ${bestJ + 1}`, isHome, d: bestD };
    }
  }
  let swimmer = null;
  if (pending && pending.length) {
    let best = pending[0], bd = Infinity;
    for (const c of pending) {
      const p = cellCenter(c), d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = c; }
    }
    const p = cellCenter(best);
    swimmer = { x: p.x, z: p.z, label: "Swimmer", d: bd };
  }
  const cands = [];
  if (nextBuoy) cands.push(nextBuoy);
  if (swimmer) cands.push(swimmer);
  if (!pending || !pending.length) cands.push(homeT);
  if (!cands.length) return { x: homeT.x, z: homeT.z, label: homeT.label };
  cands.sort((a, b) => a.d - b.d);
  const b = cands[0];
  return { x: b.x, z: b.z, label: b.label };
}
export function waveHeight(x, z, t, ampScale = 1, rough = 0) {
  const a = ampScale * (1 + rough * 0.9);
  let y = 0;
  for (const w of WAVES) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.omega * t + w.ph;
    y += w.amp * (Math.sin(ph) + 0.18 * Math.sin(2 * ph + 0.7));
  }
  return y * a;
}
export function waveSlope(x, z, t, ampScale = 1, rough = 0) {
  const a = ampScale * (1 + rough * 0.9);
  let sx = 0, sz = 0;
  for (const w of WAVES) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.omega * t + w.ph;
    const d = w.amp * w.k * (Math.cos(ph) + 0.36 * Math.cos(2 * ph + 0.7)) * a;
    sx += d * w.dx; sz += d * w.dz;
  }
  return { x: sx, z: sz };
}
export function roughAt(bay, x, z) {
  return bay.map[cellAt(x, z)] === "~" ? 1 : 0;
}

export function starsFor3D(spent, best, tugUsed = false) {
  if (tugUsed) return 1;
  return spent <= best + STEER_ALLOWANCE ? 3 : spent <= best + 2 + STEER_ALLOWANCE ? 2 : 1;
}
export function recordResult3D(db, level, spent, stars, save, tugUsed = false) {
  if (!Array.isArray(db.rescue3d)) db.rescue3d = [];
  if (!Array.isArray(db.rescueStars)) db.rescueStars = [];
  let changed = false;
  if (!tugUsed) {
    const value = Math.round(spent * 10) / 10;
    if (!Number.isFinite(db.rescue3d[level]) || value < db.rescue3d[level]) { db.rescue3d[level] = value; changed = true; }
  }
  if (!(db.rescueStars[level] >= stars)) { db.rescueStars[level] = stars; changed = true; }
  if (changed && typeof save === "function") save();
  return changed;
}

export function createSim(level) {
  const bay = bayFor(level);
  const meta = metaFor(level);
  const home = cellCenter(bay.home);
  const theme = meta ? meta.theme : "day";
  const ampScale = AMP_SCALE[theme] || 1;
  const sim = {
    level, bay, meta, theme, ampScale, cell: CELL,
    x: home.x, z: home.z, heading: 0, vx: 0, vz: 0,
    fuel: bay.tank, tank: bay.tank, fuelBurned: 0,
    pending: bay.targets.slice(), rescued: [], swimmersAboard: 0,
    finished: false, stars: 0, tugUsed: false, tugCount: 0,
    time: 0, collisions: 0, events: [], nearSwimmer: -1, slowHint: false,
    get speed() { return Math.hypot(this.vx, this.vz); },
    get spent() { return this.fuelBurned; },
    get cellIndex() { return cellAt(this.x, this.z); },
    drainEvents() { return this.events.splice(0, this.events.length); },
    step(dt, input = {}) {
      if (this.finished) return;
      dt = Math.min(Math.max(Number(dt) || 0, 0), 0.25);
      if (dt <= 0) return;
      const steer = clamp(Number(input.steer) || 0, -1, 1);
      const throttle = clamp(Number(input.throttle) || 0, -1, 1);
      let left = dt;
      while (left > 1e-9) {
        const h = Math.min(left, MAX_SUBSTEP);
        substep(this, h, steer, throttle);
        left -= h;
        if (this.finished) break;
      }
    }
  };
  return sim;
}

function substep(s, h, steer, throttle) {
  s.time += h;
  const fx = Math.sin(s.heading), fz = -Math.cos(s.heading);
  const rx = Math.cos(s.heading), rz = Math.sin(s.heading);
  let vf = s.vx * fx + s.vz * fz;
  let vl = s.vx * rx + s.vz * rz;
  let accel = 0;
  if (throttle > 0) accel = vf < MAX_SPEED ? throttle * ACCEL : 0;
  else if (throttle < 0) {
    if (vf > 0.5) accel = throttle * BRAKE;
    else accel = throttle * ACCEL * 0.55 * (1 - Math.max(0, -vf) / REVERSE_SPEED);
  }
  vf += accel * h;
  if (vf > MAX_SPEED) vf = MAX_SPEED;
  vf -= (vf * DRAG_LIN + vf * Math.abs(vf) * DRAG_QUAD) * h;
  vl *= Math.exp(-LATERAL_DRAG * h);
  const rough = roughAt(s.bay, s.x, s.z);
  if (rough) {
    const slope = waveSlope(s.x, s.z, s.time, s.ampScale, rough);
    vf -= (slope.x * fx + slope.z * fz) * 1.6 * h;
    vl -= (slope.x * rx + slope.z * rz) * 1.6 * h;
  }
  const speed = Math.hypot(vf, vl);
  const authority = clamp(speed / 3.5, 0.12, 1);
  const dir = vf >= -0.2 ? 1 : -1;
  s.heading = wrap(s.heading + steer * TURN_RATE * authority * dir * h);
  s.vx = vf * fx + vl * rx;
  s.vz = vf * fz + vl * rz;
  const px = s.x, pz = s.z;
  s.x += s.vx * h;
  s.z += s.vz * h;

  const softBump = (nx, nz, x, z) => {
    s.x = x; s.z = z;
    const vn = s.vx * nx + s.vz * nz;
    if (vn < 0) {
      s.vx -= vn * nx * 1.04; s.vz -= vn * nz * 1.04;
      const impact = -vn;
      if (impact > 1.2) {
        s.vx *= 0.55; s.vz *= 0.55;
        s.collisions++;
        s.events.push({ type: "bump", impact, x: s.x, z: s.z });
      }
    }
  };
  for (let c = 0; c < 36; c++) {
    if (s.bay.map[c] !== "#") continue;
    const p = cellCenter(c), r = islandRadius(s.level, c) * ISLAND_COLLISION_SCALE + BOAT_RADIUS;
    let dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
    const nx = dx / d, nz = dz / d;
    softBump(nx, nz, p.x + nx * r, p.z + nz * r);
  }
  for (const f of harbourFootprints(harbourLayout(s.bay.home))) {
    if (f.kind === "circle") {
      const r = f.r + BOAT_RADIUS;
      let dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d < 1e-6) { dx = 1; dz = 0; d = 1; }
      const nx = dx / d, nz = dz / d;
      softBump(nx, nz, f.x + nx * r, f.z + nz * r);
    } else {
      const cx = clamp(s.x, f.x0, f.x1), cz = clamp(s.z, f.z0, f.z1);
      let dx = s.x - cx, dz = s.z - cz, d = Math.hypot(dx, dz);
      if (d >= BOAT_RADIUS) continue;
      let nx, nz, tx, tz;
      if (d < 1e-6) {
        const dl = s.x - f.x0, dr = f.x1 - s.x, dn = s.z - f.z0, ds = f.z1 - s.z;
        const m = Math.min(dl, dr, dn, ds);
        if (m === dl) { nx = -1; nz = 0; tx = f.x0 - BOAT_RADIUS; tz = s.z; }
        else if (m === dr) { nx = 1; nz = 0; tx = f.x1 + BOAT_RADIUS; tz = s.z; }
        else if (m === dn) { nx = 0; nz = -1; tx = s.x; tz = f.z0 - BOAT_RADIUS; }
        else { nx = 0; nz = 1; tx = s.x; tz = f.z1 + BOAT_RADIUS; }
      } else {
        nx = dx / d; nz = dz / d;
        tx = cx + nx * BOAT_RADIUS; tz = cz + nz * BOAT_RADIUS;
      }
      softBump(nx, nz, tx, tz);
    }
  }
  const lim = 3 * CELL - 2.5;
  if (s.x < -lim) { s.x = -lim; if (s.vx < 0) s.vx = 0; }
  if (s.x > lim) { s.x = lim; if (s.vx > 0) s.vx = 0; }
  if (s.z < -lim) { s.z = -lim; if (s.vz < 0) s.vz = 0; }
  if (s.z > lim) { s.z = lim; if (s.vz > 0) s.vz = 0; }

  const moved = Math.abs(s.x - px) + Math.abs(s.z - pz);
  const cost = s.bay.cost(cellAt(s.x, s.z));
  const burn = moved / CELL * cost;
  s.fuelBurned += burn;
  s.fuel = Math.max(0, s.fuel - burn);

  s.nearSwimmer = -1;
  s.slowHint = false;
  const speedNow = Math.hypot(s.vx, s.vz);
  for (let i = s.pending.length - 1; i >= 0; i--) {
    const c = s.pending[i], p = cellCenter(c), d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < PICKUP_RADIUS * 1.6) s.nearSwimmer = c;
    if (d < PICKUP_RADIUS) {
      if (speedNow < PICKUP_SPEED) {
        s.pending.splice(i, 1);
        s.rescued.push(c);
        s.swimmersAboard++;
        s.events.push({ type: "pickup", cell: c, x: s.x, z: s.z });
      } else s.slowHint = true;
    }
  }
  if (!s.pending.length) {
    const hc = cellCenter(s.bay.home);
    if (Math.hypot(s.x - hc.x, s.z - hc.z) < HOME_RADIUS) {
      s.finished = true;
      s.stars = starsFor3D(s.fuelBurned, s.bay.best, s.tugUsed);
      s.vx *= 0.15; s.vz *= 0.15;
      s.events.push({ type: "finish", spent: s.fuelBurned, stars: s.stars });
      return;
    }
  }
  if (s.fuel <= 0 && !s.finished) {
    s.tugUsed = true;
    s.tugCount++;
    s.fuel = s.tank;
    s.events.push({ type: "tug", x: s.x, z: s.z });
  }
}

function unweightedRoute(bay, pos, pending) {
  const queue = [{ pos, pending, steps: 0, path: [] }], seen = new Set();
  while (queue.length) {
    queue.sort((a, b) => b.steps - a.steps);
    const s = queue.pop(), key = `${s.pos}:${s.pending.join(",")}`;
    if (seen.has(key)) continue;
    if (!s.pending.length && s.pos === bay.home) return s;
    seen.add(key);
    for (const q of bay.next(s.pos)) queue.push({ pos: q, pending: s.pending.filter(i => i !== q), steps: s.steps + 1, path: [...s.path, q] });
  }
  return null;
}

function makePilot(mode, opts = {}) {
  const rng = mulberry(Number.isFinite(opts.seed) ? opts.seed : 1);
  const st = { path: [], idx: 0, key: "", replan: 0, stuck: 0, wobble: 0, phase: rng() * 6.28 };
  return (sim, ctx = {}) => {
    if (mode === "idle") return { steer: 0, throttle: 0 };
    const cell = nearestOpenCell(sim.bay, sim.x, sim.z);
    const pendingKey = sim.pending.join(",");
    let near = -1, nearD = Infinity;
    for (const c of sim.pending) {
      const p = cellCenter(c), d = Math.hypot(p.x - sim.x, p.z - sim.z);
      if (d < nearD) { nearD = d; near = c; }
    }
    let target, targetCell = null, dist;
    if (mode === "greedyNearest") {
      targetCell = near >= 0 ? near : sim.bay.home;
      target = cellCenter(targetCell);
      dist = Math.hypot(target.x - sim.x, target.z - sim.z);
      st.path = [];
    } else if (near >= 0 && nearD < 40) {
      targetCell = near;
      target = cellCenter(near);
      dist = nearD;
      st.path = [];
    } else {
      st.replan -= ctx.dt || 1 / 60;
      if (st.key !== pendingKey || !st.path.length || st.replan <= 0) {
        st.key = pendingKey;
        st.replan = 0.35;
        const route = sim.bay.route(cell, sim.pending);
        st.path = route ? route.path : [];
        st.idx = 0;
      }
      targetCell = st.path[st.idx];
      target = targetCell != null ? cellCenter(targetCell) : cellCenter(sim.bay.home);
      dist = Math.hypot(target.x - sim.x, target.z - sim.z);
      const advance = mode === "clumsy" ? 14 : 11;
      while (targetCell != null && dist < advance && st.idx < st.path.length - 1) {
        st.idx++;
        targetCell = st.path[st.idx];
        target = cellCenter(targetCell);
        dist = Math.hypot(target.x - sim.x, target.z - sim.z);
      }
      if (targetCell == null || (st.idx >= st.path.length - 1 && dist < advance)) st.replan = 0;
    }
    let desired = Math.atan2(target.x - sim.x, -(target.z - sim.z));
    if (mode === "greedyNearest") {
      let avoid = 0;
      for (let c = 0; c < 36; c++) {
        if (sim.bay.map[c] !== "#") continue;
        const p = cellCenter(c), r = islandRadius(sim.level, c) * ISLAND_COLLISION_SCALE + BOAT_RADIUS + 9;
        const dx = p.x - sim.x, dz = p.z - sim.z, d = Math.hypot(dx, dz);
        if (d > r + 16) continue;
        const rel = wrap(Math.atan2(dx, -dz) - desired);
        if (Math.abs(rel) < 1.25) avoid += (rel >= 0 ? -1 : 1) * (1 - d / (r + 16)) * 2.8;
      }
      desired += avoid;
    }
    const err = wrap(desired - sim.heading);
    let steer = clamp(err * 2.4, -1, 1);
    let targetSpeed = 10.5;
    if (Math.abs(err) > 0.75) targetSpeed = 6.5;
    if (near >= 0 && nearD < 36) targetSpeed = Math.min(targetSpeed, 3.2);
    let throttle = clamp((targetSpeed - sim.speed) * 0.65 + 0.22, -1, 1);
    if (sim.speed < 0.6) { st.stuck += ctx.dt || 1 / 60; } else st.stuck = 0;
    if (st.stuck > 1.2) { throttle = 1; steer = clamp(err * 3, -1, 1); }
    if (mode === "clumsy") {
      st.wobble += (ctx.dt || 1 / 60);
      const wob = Math.sin(st.wobble * 1.9 + st.phase) * 0.42 + (rng() - 0.5) * 0.5;
      steer = clamp(steer + wob * (st.stuck > 1.2 ? 0.2 : 1), -1, 1);
      if (rng() < 0.012) throttle = Math.max(0.2, throttle - 0.5);
      if (st.stuck > 1.2) throttle = 1;
    }
    return { steer, throttle };
  };
}

export function createDriver(name, opts = {}) {
  if (!["followOptimal", "greedyNearest", "clumsy", "idle"].includes(name)) throw new Error(`unknown driver ${name}`);
  return makePilot(name, opts);
}
export const DRIVERS = {
  followOptimal: makePilot("followOptimal"),
  greedyNearest: makePilot("greedyNearest"),
  clumsy: makePilot("clumsy"),
  idle: makePilot("idle")
};
export function runDriver(level, name, opts = {}) {
  const sim = createSim(level);
  const driver = createDriver(name, opts);
  const dt = opts.dt || 1 / 60;
  const maxTime = opts.maxTime || 600;
  const rng = mulberry((opts.seed || 1) ^ 0x9e3779b9);
  let nextControl = 0, input = { steer: 0, throttle: 0 };
  while (!sim.finished && sim.time < maxTime) {
    let remaining = opts.irregular ? 0.008 + rng() * 0.03 : dt;
    while (remaining > 1e-9 && !sim.finished) {
      if (sim.time >= nextControl - 1e-9) {
        input = driver(sim, { dt: 1 / 60, time: sim.time });
        nextControl += 1 / 60;
      }
      const chunk = Math.min(remaining, Math.max(1e-9, nextControl - sim.time));
      sim.step(chunk, input);
      remaining -= chunk;
    }
  }
  return sim;
}
export const SIM_CONST = { CELL, BOAT_RADIUS, PICKUP_RADIUS, PICKUP_SPEED, HOME_RADIUS, MAX_SPEED, STEER_ALLOWANCE, AMP_SCALE, WAVES, ISLAND_COLLISION_SCALE };
