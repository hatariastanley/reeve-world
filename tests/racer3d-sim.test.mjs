import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createSim, getCourse, centre, width, elevation, curvature, heading, pointAt, racingOffset, racingPoint, TRACKS } from "../games3d/racer/sim.js";
import { drivers, POLICY_NAMES } from "../games3d/racer/drivers.js";

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function runRace(policy, seed, wins, { dt = 1 / 60, dtMode = "fixed", stopWhen = () => false, maxTime = 400 } = {}) {
  const sim = createSim({ track: "city", wins, seed });
  const pol = drivers(sim)[policy];
  let r = ((seed * 7919 + 17) >>> 0) || 1, steps = 0, stuck = 0, maxStuck = 0, nan = false, maxOffset = 0, maxOver = 0, maxRivalJump = 0;
  const prev = sim.rivals.map(rv => [rv.x, rv.z]);
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  while (!sim.player.over && sim.player.time < maxTime && steps < 200000) {
    const d = dtMode === "irregular" ? 0.004 + rnd() * 0.045 : dt;
    sim.step(d, pol());
    steps++;
    const p = sim.player;
    if (!Number.isFinite(p.x + p.y + p.z + p.heading + p.speed + p.vx + p.vz + p.offset + p.s + p.progress + p.time + p.lateral)) nan = true;
    maxOffset = Math.max(maxOffset, Math.abs(p.offset));
    maxOver = Math.max(maxOver, Math.abs(p.offset) - sim.course.halfWidth(p.s));
    if (p.time > 0 && p.speed < 3) { stuck += d; maxStuck = Math.max(maxStuck, stuck); } else stuck = 0;
    sim.rivals.forEach((rv, i) => {
      const j = Math.hypot(rv.x - prev[i][0], rv.z - prev[i][1]);
      maxRivalJump = Math.max(maxRivalJump, j);
      prev[i] = [rv.x, rv.z];
    });
    if (stopWhen(sim)) break;
  }
  return { sim, p: sim.player, time: sim.player.time, place: sim.player.place, over: sim.player.over, stuck: maxStuck, nan, maxOffset, maxOver, maxRivalJump };
}

test("the city course is a closed circuit with sampling functions, a hairpin, a chicane, straights and elevation", () => {
  const c = getCourse("city");
  assert.ok(c.length > 1300 && c.length < 1900, `length ${c.length}`);
  assert.ok(c.laps === 2 || c.laps === 3);
  const start = c.pointAt(0, 0), end = c.pointAt(c.length - 0.01, 0);
  assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 1.5, "closes on itself");
  let minR = Infinity, maxR = 0, maxY = -Infinity, minY = Infinity, longStraight = 0, run = 0, sharpTurns = 0;
  const step = 2;
  for (let s = 0; s < c.length; s += step) {
    const k = Math.abs(c.curvature(s));
    if (k > 1e-4) minR = Math.min(minR, 1 / k);
    maxR = Math.max(maxR, 1 / Math.max(k, 1e-4));
    maxY = Math.max(maxY, c.elevation(s)); minY = Math.min(minY, c.elevation(s));
    if (k < 0.004) { run += step; longStraight = Math.max(longStraight, run); } else run = 0;
    if (k > 0.02) sharpTurns++;
  }
  assert.ok(minR < 40, `has a tight hairpin, min radius ${minR}`);
  assert.ok(maxR > 400, "has straights");
  assert.ok(longStraight > 150, `has a long straight, ${longStraight}m`);
  assert.ok(maxY - minY > 8, `visible elevation change, ${(maxY - minY).toFixed(1)}m`);
  assert.ok(sharpTurns > 5, "tight corners exist");
  assert.ok(Math.abs(c.curvature(0)) < 0.004, "start/finish is on a straight");
  for (const fn of [centre, width, elevation, curvature, heading, pointAt, racingOffset, racingPoint]) assert.equal(typeof fn, "function");
  const p = centre("city", 100);
  assert.ok(Number.isFinite(p.x + p.y + p.z));
  assert.ok(width("city", 100) > 10 && width("city", 100) < 22);
  const c0 = pointAt("city", 300, 0), c1 = pointAt("city", 300, 4);
  assert.ok(Math.abs(Math.hypot(c1.x - c0.x, c1.z - c0.z) - 4) < 0.05, "pointAt offset is in metres");
  const r = racingPoint("city", 400);
  assert.ok(Math.abs(racingOffset("city", 400)) <= width("city", 400) / 2 - 1.5);
  assert.ok(Math.hypot(r.x - centre("city", 400).x, r.z - centre("city", 400).z) <= width("city", 400) / 2);
  assert.ok(TRACKS.city.name.length > 0);
});

test("sim exposes the full player and rival state and steps with fixed physics", () => {
  const sim = createSim({ track: "city", wins: 0, seed: 1 });
  for (const k of ["position", "heading", "speed", "slide", "offroad", "progress", "lap", "place", "stars", "turboUses", "conesHit", "time", "over"]) assert.ok(k in sim.player, `player.${k}`);
  assert.equal(sim.rivals.length, 5);
  assert.equal(sim.player.place, 6);
  assert.equal(sim.player.wait, 3);
  let evs = [], go = false, n = 0;
  while (!go && n++ < 200) {
    evs = sim.step(1 / 60, { steer: 0, brake: false, turbo: false });
    if (evs.some(e => e.type === "go")) go = true;
    else assert.equal(sim.player.time, 0, "race clock waits for the countdown");
  }
  assert.ok(go, "countdown ends with go");
  assert.ok(n >= 178 && n <= 181, `countdown is about 3 seconds (${n} frames)`);
  const before = sim.player.time;
  sim.step(1 / 30, { steer: 0, brake: false, turbo: false });
  assert.ok(Math.abs(sim.player.time - before - 1 / 30) < 1e-6, "fixed substeps consume the full dt");
  for (const r of sim.rivals) for (const k of ["x", "y", "z", "heading", "speed", "offset", "s", "lap", "progress", "place"]) assert.ok(k in r, `rival.${k}`);
});

test("racing line beats centre line and never-brake, and rivals scale with wins", () => {
  const res = { racingLine: [], centreLine: [], neverBrake: [], clumsy: [] };
  for (const seed of SEEDS) for (const name of Object.keys(res)) res[name].push(runRace(name, seed, 0));
  const avg = a => a.reduce((s, r) => s + r.time, 0) / a.length;
  const rl = avg(res.racingLine), cl = avg(res.centreLine), nb = avg(res.neverBrake);
  assert.ok(res.racingLine.every(r => r.over), "racingLine finishes every seed");
  assert.ok(cl >= rl * 1.02, `racingLine beats centreLine by >=2% (${rl.toFixed(2)} vs ${cl.toFixed(2)})`);
  assert.ok(nb >= rl * 1.08, `racingLine beats neverBrake by >=8% (${rl.toFixed(2)} vs ${nb.toFixed(2)})`);
  assert.ok(rl > 72 && rl < 100, `good driver finishes in 75-100s (${rl.toFixed(1)}s)`);
  for (const r of res.clumsy) assert.ok(r.time < rl * 1.8 && r.stuck < 3, "clumsy finishes and is never stuck");
  const wins0 = res.racingLine.filter(r => r.place === 1).length;
  assert.ok(wins0 >= 7, `racingLine wins at wins=0 in >=7/8 (${wins0})`);
  const wins3 = SEEDS.map(seed => runRace("racingLine", seed, 3).place === 1).filter(Boolean).length;
  assert.ok(wins3 < 8, `racingLine is not guaranteed at wins=3 (${wins3}/8)`);
  for (const wins of [1, 2, 3]) for (const seed of SEEDS) {
    const r = runRace("neverBrake", seed, wins);
    assert.ok(r.over, "neverBrake finishes");
    assert.notEqual(r.place, 1, `neverBrake does not win at wins=${wins} seed ${seed}`);
  }
  for (const seed of [1, 2, 3]) {
    const idle = runRace("idle", seed, 0, { maxTime: 260 });
    assert.equal(idle.nan, false, "idle stays finite");
    assert.ok(idle.over || idle.p.time > 250, "idle keeps making progress");
    assert.ok(idle.maxOver <= 3.55, `idle stays inside the barriers (${idle.maxOver.toFixed(2)}m past the road edge)`);
    for (const r of idle.sim.rivals) assert.ok(Number.isFinite(r.x + r.z + r.y + r.heading + r.speed));
    assert.ok(idle.maxRivalJump < 3.5, `rivals never teleport (${idle.maxRivalJump.toFixed(2)}m per step)`);
  }
});

test("finish times are independent of frame rate within 1%", () => {
  for (const seed of [1, 2, 4, 6]) {
    const a = runRace("racingLine", seed, 0, { dt: 1 / 60 }).time;
    const b = runRace("racingLine", seed, 0, { dt: 1 / 30 }).time;
    const c = runRace("racingLine", seed, 0, { dtMode: "irregular" }).time;
    assert.ok(Math.abs(a - b) / a < 0.01, `1/30 vs 1/60 seed ${seed}: ${a.toFixed(2)} vs ${b.toFixed(2)}`);
    assert.ok(Math.abs(a - c) / a < 0.01, `irregular vs 1/60 seed ${seed}: ${a.toFixed(2)} vs ${c.toFixed(2)}`);
  }
});

test("a crashed, stopped or backwards car recovers within three seconds and can never leave the world", () => {
  const sim = createSim({ track: "city", wins: 0, seed: 2 });
  const idle = drivers(sim).idle;
  for (let i = 0; i < 240; i++) sim.step(1 / 60, idle);
  const p = sim.player;
  p.heading = p.heading + Math.PI; p.vx = 0; p.vz = 0; p.speed = 0;
  let t = 0, recovered = false;
  while (t < 3 && !recovered) {
    const evs = sim.step(1 / 60, idle);
    t += 1 / 60;
    if (evs.some(e => e.type === "recover")) recovered = true;
  }
  assert.ok(recovered, "recovers from facing the wrong way within 3s");
  assert.ok(Math.abs(sim.player.heading - sim.course.heading(sim.player.s)) < 0.6, "faces down the road after recovery");
  const hw = sim.course.halfWidth(p.s), wall = sim.course.pointAt(p.s, hw + 3.3);
  p.x = wall.x; p.z = wall.z; p.offset = hw + 3.3; p.speed = 0; p.vx = 0; p.vz = 0; p.heading = sim.course.heading(p.s) + 1.5;
  t = 0; recovered = false;
  while (t < 3 && !recovered) {
    const evs = sim.step(1 / 60, idle);
    t += 1 / 60;
    if (evs.some(e => e.type === "recover")) recovered = true;
  }
  assert.ok(recovered, "recovers when stopped against a barrier");
  let r = 99;
  for (let i = 0; i < 3600; i++) {
    r = (r * 1664525 + 1013904223) >>> 0;
    const u = r / 4294967296;
    sim.step(i % 5 === 0 ? 0.05 : 1 / 60, { steer: u * 4 - 2, brake: u < 0.3, turbo: u > 0.7 });
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.heading + p.speed + p.offset + p.s + p.time));
    assert.ok(Math.abs(p.offset) <= sim.course.halfWidth(p.s) + 3.5, "barrier keeps the car in the world");
  }
});

test("turbo needs stars, fills from pickups, and only fires when charged", () => {
  const sim = createSim({ track: "city", wins: 0, seed: 1 });
  for (let i = 0; i < 190; i++) sim.step(1 / 60, { steer: 0, brake: false, turbo: false });
  assert.equal(sim.player.wait, 0);
  assert.equal(sim.useTurbo(), false);
  sim.player.fuel = 8;
  assert.equal(sim.useTurbo(), true);
  assert.equal(sim.player.turboUses, 1);
  assert.equal(sim.player.fuel, 0);
  assert.equal(sim.player.boost > 0, true);
  assert.equal(sim.useTurbo(), false);
  const sim2 = createSim({ track: "city", wins: 0, seed: 1 });
  const d = drivers(sim2);
  let stars = 0, turbo = 0, ready = false;
  for (let i = 0; i < 60 * 60 && !sim2.player.over; i++) {
    for (const ev of sim2.step(1 / 60, d.racingLine())) {
      if (ev.type === "star") stars++;
      if (ev.type === "turbo") turbo++;
      if (ev.type === "turboReady") ready = true;
    }
  }
  assert.ok(sim2.items.some(it => it.kind === "star"), "stars exist on the course");
  assert.ok(sim2.items.some(it => it.kind === "cone"), "cones exist on the course");
  assert.ok(stars > 0, "driving collects stars");
  assert.ok(ready && turbo > 0, "collected stars charge turbo and the policy fires it");
  assert.equal(sim2.player.turboUses, turbo);
});

test("sim and drivers are pure, seeded, and three-free", () => {
  const simSrc = fs.readFileSync(new URL("../games3d/racer/sim.js", import.meta.url), "utf8");
  const drvSrc = fs.readFileSync(new URL("../games3d/racer/drivers.js", import.meta.url), "utf8");
  for (const src of [simSrc, drvSrc]) {
    assert.equal(/Math\.random\s*\(/.test(src), false, "no unseeded Math.random");
    assert.equal(/document|window|requestAnimationFrame/.test(src), false, "no DOM access");
    assert.equal(/from\s+["']three|vendor\/three/.test(src), false, "no three import");
  }
  assert.deepEqual(POLICY_NAMES, ["racingLine", "centreLine", "neverBrake", "clumsy", "idle"]);
  const a = createSim({ track: "city", wins: 1, seed: 7 }), b = createSim({ track: "city", wins: 1, seed: 7 });
  const da = drivers(a), db = drivers(b);
  for (let i = 0; i < 600; i++) { a.step(1 / 60, da.clumsy()); b.step(1 / 60, db.clumsy()); }
  assert.ok(Math.abs(a.player.x - b.player.x) < 1e-9 && Math.abs(a.player.z - b.player.z) < 1e-9, "same seed is deterministic");
  const names = Object.keys(drivers(createSim({ track: "city", seed: 1 })));
  for (const n of POLICY_NAMES) assert.equal(typeof drivers(createSim({ track: "city", seed: 1 }))[n], "function", n);
  assert.ok(names.includes("clumsy"));
  assert.deepEqual(drivers(createSim({ track: "city", seed: 1 })).idle(), { steer: 0, brake: false, turbo: false });
});
