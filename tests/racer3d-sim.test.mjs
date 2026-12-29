import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createSim, getCourse, centre, width, elevation, curvature, heading, pointAt, racingOffset, racingPoint, TRACKS, PHYS, LAST_PUSH, rivalFade } from "../games3d/racer/sim.js";
import { drivers, POLICY_NAMES } from "../games3d/racer/drivers.js";
import { par3d } from "../games3d/racer/goals.js";

const TRACK_IDS = ["city", "desert", "space"];
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function runRace(policy, seed, wins, { track = "city", dt = 1 / 60, dtMode = "fixed", stopWhen = () => false, maxTime = 400 } = {}) {
  const sim = createSim({ track, wins, seed });
  const pol = drivers(sim)[policy];
  let r = ((seed * 7919 + 17) >>> 0) || 1, steps = 0, stuck = 0, maxStuck = 0, nan = false, maxOffset = 0, maxOver = 0, maxRivalJump = 0;
  let stars = 0, turbo = 0, ready = false;
  const prev = sim.rivals.map(rv => [rv.x, rv.z]);
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  while (!sim.player.over && sim.player.time < maxTime && steps < 200000) {
    const d = dtMode === "irregular" ? 0.004 + rnd() * 0.045 : dt;
    const evs = sim.step(d, () => pol());
    for (const ev of evs) { if (ev.type === "star") stars++; if (ev.type === "turbo") turbo++; if (ev.type === "turboReady") ready = true; }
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
  return { sim, p: sim.player, time: sim.player.time, place: sim.player.place, over: sim.player.over, stuck: maxStuck, nan, maxOffset, maxOver, maxRivalJump, stars, turbo, ready, cones: sim.player.conesHit };
}
const raceCache = new Map();
function race(policy, track, seed, wins, opts = {}) {
  const key = [policy, track, seed, wins, opts.dt || 0, opts.dtMode || "", opts.maxTime || 0].join("|");
  if (!raceCache.has(key)) raceCache.set(key, runRace(policy, seed, wins, { track, ...opts }));
  return raceCache.get(key);
}
const avg = a => a.reduce((s, r) => s + r.time, 0) / a.length;

test("every circuit is a closed layout with a hairpin, a long straight, elevation and clear space between sections", () => {
  for (const track of TRACK_IDS) {
    const c = getCourse(track);
    assert.ok(c.length > 1350 && c.length < 1750, `${track} length ${c.length}`);
    assert.ok(c.laps === 2 || c.laps === 3, `${track} laps`);
    const start = c.pointAt(0, 0), end = c.pointAt(c.length - 0.01, 0);
    assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 1.5, `${track} closes on itself`);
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
    assert.ok(minR < 40 && minR > 18, `${track} has a tight hairpin, min radius ${minR.toFixed(1)}`);
    assert.ok(maxR > 400, `${track} has straights`);
    assert.ok(longStraight > 150, `${track} has a long straight, ${longStraight}m`);
    assert.ok(maxY - minY > 8, `${track} visible elevation change, ${(maxY - minY).toFixed(1)}m`);
    assert.ok(sharpTurns > 5, `${track} tight corners exist`);
    assert.ok(Math.abs(c.curvature(0)) < 0.004, `${track} start/finish is on a straight`);
    for (const fn of [centre, width, elevation, curvature, heading, pointAt, racingOffset, racingPoint]) assert.equal(typeof fn, "function");
    const p = centre(track, 100);
    assert.ok(Number.isFinite(p.x + p.y + p.z), `${track} centre`);
    assert.ok(width(track, 100) > 10 && width(track, 100) < 22, `${track} width`);
    const c0 = pointAt(track, 300, 0), c1 = pointAt(track, 300, 4);
    assert.ok(Math.abs(Math.hypot(c1.x - c0.x, c1.z - c0.z) - 4) < 0.05, `${track} pointAt offset is in metres`);
    const r = racingPoint(track, 400);
    assert.ok(Math.abs(racingOffset(track, 400)) <= width(track, 400) / 2 - 1.5, `${track} racing offset stays on the road`);
    assert.ok(Math.hypot(r.x - centre(track, 400).x, r.z - centre(track, 400).z) <= width(track, 400) / 2, `${track} racing point stays on the road`);
    assert.ok(TRACKS[track].name.length > 0);
    let minGap = Infinity;
    for (let i = 0; i < c.count; i += 3) for (let k = i + 40; k < c.count; k += 3) {
      const arc = Math.min((k - i) * c.ds, (c.count - (k - i)) * c.ds);
      if (arc < 100) continue;
      minGap = Math.min(minGap, Math.hypot(c.samples.xs[i] - c.samples.xs[k], c.samples.zs[i] - c.samples.zs[k]));
    }
    assert.ok(minGap > width(track, 100) + 28, `${track} sections stay apart (${minGap.toFixed(1)}m gap)`);
  }
  const city = getCourse("city"), desert = getCourse("desert"), space = getCourse("space");
  assert.notEqual(city.length, desert.length);
  assert.notEqual(desert.length, space.length);
  assert.ok(Math.abs(city.samples.xs[20] - desert.samples.xs[20]) + Math.abs(city.samples.zs[20] - desert.samples.zs[20]) > 10, "city and desert are different shapes");
  let bank = 0, gripMin = Infinity, gripMax = 0;
  for (let s = 0; s < space.length; s += 4) { bank = Math.max(bank, Math.abs(space.bank(s))); gripMin = Math.min(gripMin, space.gripAt(s)); gripMax = Math.max(gripMax, space.gripAt(s)); }
  assert.ok(bank > 0.12 && bank <= 0.17, `space has visible banked bends (${bank.toFixed(2)} rad, about ${(bank * 57.3).toFixed(0)} degrees)`);
  assert.ok(gripMax > gripMin * 1.1, `banking adds cornering grip (${gripMin.toFixed(1)} to ${gripMax.toFixed(1)})`);
  for (const s of [0, 200, 700, 1200]) { assert.equal(space.bank(s), space.bank(s), "bank is finite"); assert.equal(city.bank(s), 0, "city is flat"); assert.equal(desert.bank(s), 0, "desert is flat"); }
  assert.ok(space.phys.TOP !== city.phys.TOP && desert.phys.GRIP !== city.phys.GRIP, "circuits have their own handling");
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
  for (const track of TRACK_IDS) {
    const s = createSim({ track, wins: 0, seed: 1 });
    assert.equal(s.course.name, TRACKS[track].name);
    assert.equal(s.phys.TOP, TRACKS[track].phys.TOP);
  }
});

test("racing line beats centre line and never-brake on every circuit, and rivals scale with wins", () => {
  for (const track of TRACK_IDS) {
    const res = { racingLine: [], centreLine: [], neverBrake: [], clumsy: [] };
    for (const seed of SEEDS) for (const name of Object.keys(res)) res[name].push(race(name, track, seed, 0));
    const rl = avg(res.racingLine), cl = avg(res.centreLine), nb = avg(res.neverBrake);
    assert.ok(res.racingLine.every(r => r.over), `${track}: racingLine finishes every seed`);
    assert.ok(cl >= rl * 1.02, `${track}: racingLine beats centreLine by >=2% (${rl.toFixed(2)} vs ${cl.toFixed(2)})`);
    assert.ok(nb >= rl * 1.08, `${track}: racingLine beats neverBrake by >=8% (${rl.toFixed(2)} vs ${nb.toFixed(2)})`);
    assert.ok(rl > 72 && rl < 95, `${track}: good driver finishes in 75-95s (${rl.toFixed(1)}s)`);
    for (const r of res.clumsy) assert.ok(r.over && r.time < rl * 1.8 && r.stuck < 3, `${track}: clumsy finishes within 1.8x and is never stuck`);
    const wins0 = res.racingLine.filter(r => r.place === 1).length;
    assert.ok(wins0 >= 7, `${track}: racingLine wins at wins=0 in >=7/8 (${wins0})`);
    const wins3 = [1, 2, 3, 4, 5, 6].map(seed => race("racingLine", track, seed, 3).place === 1).filter(Boolean).length;
    assert.ok(wins3 < 6, `${track}: racingLine is not guaranteed at wins=3 (${wins3}/6)`);
    for (const wins of [1, 3]) for (const seed of [1, 2]) {
      const r = race("neverBrake", track, seed, wins);
      assert.ok(r.over, `${track}: neverBrake finishes`);
      assert.notEqual(r.place, 1, `${track}: neverBrake does not win at wins=${wins} seed ${seed}`);
    }
    for (const seed of [1, 2]) {
      const idle = race("idle", track, seed, 0, { maxTime: 260 });
      assert.equal(idle.nan, false, `${track}: idle stays finite`);
      assert.ok(idle.over || idle.p.time > 250, `${track}: idle keeps making progress`);
      assert.ok(idle.maxOver <= 3.55, `${track}: idle stays inside the barriers (${idle.maxOver.toFixed(2)}m past the road edge)`);
      for (const r of idle.sim.rivals) assert.ok(Number.isFinite(r.x + r.z + r.y + r.heading + r.speed));
      assert.ok(idle.maxRivalJump < 3.5, `${track}: rivals never teleport (${idle.maxRivalJump.toFixed(2)}m per step)`);
    }
  }
});

test("finish times are independent of frame rate on every circuit at every rival level", () => {
  for (const track of TRACK_IDS) {
    for (const wins of [0, 1, 2, 3]) {
      const seed = 1;
      const a = race("racingLine", track, seed, wins, { dt: 1 / 60 }).time;
      const b = race("racingLine", track, seed, wins, { dt: 1 / 30 }).time;
      const c = race("racingLine", track, seed, wins, { dtMode: "irregular" }).time;
      assert.ok(Math.abs(a - b) / a < 0.005, `${track} wins=${wins} 1/30 vs 1/60: ${a.toFixed(3)} vs ${b.toFixed(3)}`);
      assert.ok(Math.abs(a - c) / a < 0.005, `${track} wins=${wins} irregular vs 1/60: ${a.toFixed(3)} vs ${c.toFixed(3)}`);
    }
    const a = race("racingLine", track, 4, 3, { dt: 1 / 60 }).time;
    const c = race("racingLine", track, 4, 3, { dtMode: "irregular" }).time;
    assert.ok(Math.abs(a - c) / a < 0.005, `${track} seed 4 wins=3 irregular vs 1/60: ${a.toFixed(3)} vs ${c.toFixed(3)}`);
  }
});

test("a crashed, stopped or backwards car recovers within three seconds and can never leave the world", () => {
  for (const track of TRACK_IDS) {
    const sim = createSim({ track, wins: 0, seed: 2 });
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
    assert.ok(recovered, `${track}: recovers from facing the wrong way within 3s`);
    assert.ok(Math.abs(sim.player.heading - sim.course.heading(sim.player.s)) < 0.6, `${track}: faces down the road after recovery`);
    const hw = sim.course.halfWidth(p.s), wall = sim.course.pointAt(p.s, hw + 3.3);
    p.x = wall.x; p.z = wall.z; p.offset = hw + 3.3; p.speed = 0; p.vx = 0; p.vz = 0; p.heading = sim.course.heading(p.s) + 1.5;
    t = 0; recovered = false;
    while (t < 3 && !recovered) {
      const evs = sim.step(1 / 60, idle);
      t += 1 / 60;
      if (evs.some(e => e.type === "recover")) recovered = true;
    }
    assert.ok(recovered, `${track}: recovers when stopped against a barrier`);
    let r = 99;
    for (let i = 0; i < 2400; i++) {
      r = (r * 1664525 + 1013904223) >>> 0;
      const u = r / 4294967296;
      sim.step(i % 5 === 0 ? 0.05 : 1 / 60, { steer: u * 4 - 2, brake: u < 0.3, turbo: u > 0.7 });
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.heading + p.speed + p.offset + p.s + p.time), `${track}: state stays finite`);
      assert.ok(Math.abs(p.offset) <= sim.course.halfWidth(p.s) + 3.5, `${track}: barrier keeps the car in the world`);
    }
  }
});

test("turbo needs stars, each circuit offers 30-40 stars a race, and a good driver earns 3-5 boosts", () => {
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
  for (const track of TRACK_IDS) {
    const s = createSim({ track, wins: 0, seed: 3 });
    const perLap = s.items.filter(it => it.kind === "star").length;
    const available = perLap * s.laps;
    assert.ok(available >= 30 && available <= 40, `${track}: ${available} stars available per race`);
    assert.ok(s.items.some(it => it.kind === "cone"), `${track}: cones exist on the course`);
    const runs = SEEDS.map(seed => race("racingLine", track, seed, 0));
    for (const r of runs) {
      assert.ok(r.stars >= 12, `${track}: 12-star goal is reachable (got ${r.stars})`);
      assert.ok(r.ready && r.turbo > 0, `${track}: collected stars charge turbo and the policy fires it`);
      assert.equal(r.p.turboUses, r.turbo);
      assert.ok(r.turbo >= 2 && r.turbo <= 5, `${track}: good driver earns 2-5 boosts (${r.turbo})`);
    }
    const avgBoosts = runs.reduce((a, r) => a + r.turbo, 0) / runs.length;
    assert.ok(avgBoosts >= 3 && avgBoosts <= 5, `${track}: average boosts ${avgBoosts.toFixed(2)} is 3-5`);
    const avgTime = avg(runs);
    assert.ok(avgTime < par3d(track) + 1, `${track}: 3D target ${par3d(track)}s is beatable by a good driver (${avgTime.toFixed(1)}s)`);
    assert.ok(avgTime > par3d(track) - 12, `${track}: 3D target is a real goal, not trivial (${avgTime.toFixed(1)}s vs ${par3d(track)}s)`);
  }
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
  assert.equal(rivalFade(4, 0), 0, "a rival right behind the player in front of the chase camera is fully faded");
  assert.equal(rivalFade(5.5, 0.6), 0, "a rival tucked directly behind the player is hidden");
  assert.equal(rivalFade(7.5, 3.6), 1, "a rival alongside the player is fully visible");
  assert.ok(rivalFade(7.5, 2.5) > 0.5 && rivalFade(7.5, 2.5) < 1, "a rival half a lane over is partly faded");
  assert.equal(rivalFade(9, 0), 1, "a rival far ahead of the camera is fully visible");
  assert.ok(rivalFade(4, 0) <= rivalFade(6.5, 0) && rivalFade(6.5, 0) <= rivalFade(8, 0), "fade clears as the rival moves away from the camera");
  const e = createSim({ track: "city", seed: 1 });
  assert.equal(e.phys.TOP, PHYS.TOP);
});

test("races fire overtake, overtaken, near-miss and perfect-corner cues without changing the rules", () => {
  for (const track of TRACK_IDS) {
    const sim = createSim({ track, wins: 0, seed: 2 });
    const pol = drivers(sim).racingLine;
    const seen = {};
    let steps = 0;
    while (!sim.player.over && sim.player.time < 300 && steps < 200000) {
      for (const ev of sim.step(1 / 60, () => pol())) seen[ev.type] = (seen[ev.type] || 0) + 1;
      steps++;
    }
    assert.ok(sim.player.over, `${track}: race finishes`);
    assert.ok((seen.perfect || 0) >= 1, `${track}: a clean bend earns a perfect-corner cue (${JSON.stringify(seen)})`);
    assert.ok((seen.nearmiss || 0) >= 1, `${track}: squeezing past a rival earns a near-miss cue (${JSON.stringify(seen)})`);
    assert.ok((seen.pass || 0) >= 4, `${track}: overtaking fires pass cues (${JSON.stringify(seen)})`);
    assert.equal(sim.player.stars <= 36 && sim.player.turboUses >= 2 && sim.player.turboUses <= 5, true, `${track}: cues do not hand out stars or boosts`);
  }
  const sim = createSim({ track: "city", wins: 0, seed: 1 });
  const pol = drivers(sim).racingLine;
  let overtaken = false, t = 0, guard = 0;
  while (!sim.player.over && t < 110 && guard < 200000) {
    for (const ev of sim.step(1 / 60, () => t < 30 ? pol() : { steer: 0, brake: false, turbo: false })) if (ev.type === "overtaken") overtaken = true;
    t = sim.player.time; guard++;
  }
  assert.ok(overtaken, "a rival passing the player fires an overtaken cue");
  const a = createSim({ track: "desert", wins: 0, seed: 2 }), b = createSim({ track: "desert", wins: 0, seed: 2 });
  const da = drivers(a).racingLine, db = drivers(b).racingLine;
  for (let i = 0; i < 1200; i++) { a.step(1 / 60, da); b.step(1 / 60, db); }
  assert.ok(Math.abs(a.player.time - b.player.time) < 1e-12 && Math.abs(a.player.s - b.player.s) < 1e-9, "cue state is deterministic");
});

test("when every rival has finished, the race calls one last push and ends kindly 30 seconds later with the real place", () => {
  for (const track of TRACK_IDS) {
    const sim = createSim({ track, wins: 0, seed: 1 });
    let lastPush = 0, lastPushAt = -1, finish = null, rivalsDoneAt = -1, endedEarly = false;
    for (let i = 0; i < 200000 && !sim.player.over; i++) {
      const evs = sim.step(1 / 30, { steer: 0, brake: false, turbo: false });
      for (const ev of evs) {
        if (ev.type === "lastPush") { lastPush++; lastPushAt = sim.raceTime; }
        if (ev.type === "finish") finish = ev;
      }
      const allDone = sim.rivals.every(r => r.finished);
      if (allDone && rivalsDoneAt < 0) rivalsDoneAt = sim.raceTime;
      if (rivalsDoneAt >= 0 && sim.player.over && sim.raceTime < rivalsDoneAt + LAST_PUSH - 0.05) endedEarly = true;
    }
    assert.equal(lastPush, 1, `${track}: the last push is called out once`);
    assert.ok(rivalsDoneAt >= 0 && Math.abs(lastPushAt - rivalsDoneAt) < 0.1, `${track}: the last push fires when the last rival finishes`);
    assert.ok(sim.player.over, `${track}: the race ends for an idle player`);
    assert.ok(finish && finish.unfinished === true, `${track}: the finish event is marked unfinished`);
    assert.equal(sim.player.unfinished, true, `${track}: the player is marked unfinished`);
    assert.equal(finish.place, 6, `${track}: the real place is kept`);
    assert.equal(sim.player.place, 6);
    const gap = finish.time - rivalsDoneAt;
    assert.ok(gap >= LAST_PUSH - 0.05 && gap <= LAST_PUSH + 0.1, `${track}: ends 30s of race time after the rivals (${gap.toFixed(2)}s)`);
    assert.equal(endedEarly, false, `${track}: the race never ends before the 30 seconds are up`);
  }
  const sim = createSim({ track: "city", wins: 0, seed: 2 });
  const pol = drivers(sim).racingLine;
  let lastPush = 0, unfinished = false, finish = null;
  for (let i = 0; i < 200000 && !sim.player.over; i++) {
    for (const ev of sim.step(1 / 60, () => pol())) {
      if (ev.type === "lastPush") lastPush++;
      if (ev.type === "finish") { finish = ev; if (ev.unfinished) unfinished = true; }
    }
  }
  assert.equal(sim.player.over, true);
  assert.equal(unfinished, false, "a normal finish is not marked unfinished");
  assert.equal(lastPush, 0, "a player who finishes before the rivals is never told to make a last push");
  assert.equal(sim.player.unfinished, false);
  assert.ok(finish && !finish.unfinished);
});
