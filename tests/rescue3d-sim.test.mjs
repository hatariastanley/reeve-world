import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.window = globalThis;
await import("../rescue.js");
const sim = await import("../games3d/rescue/sim.js");
const { createSim, cellCenter, islandRadius, starsFor3D, recordResult3D, runDriver, createDriver, DRIVERS, waveHeight, waveSlope, advanceCourseIndex, SIM_CONST } = sim;

test("3D sim is pure logic with no DOM or three.js dependency", () => {
  const src = readFileSync(new URL("../games3d/rescue/sim.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /from\s+["']three|require\(["']three/);
  assert.doesNotMatch(src, /\bdocument\./);
  assert.doesNotMatch(src, /\brequestAnimationFrame\b|\bWebGL\b|\bAudioContext\b/);
  assert.equal(typeof createSim(0).step, "function");
});

test("every swimmer and harbour is open water reachable from home", () => {
  for (let level = 0; level < 4; level++) {
    const bay = RESCUE.chart(level);
    assert.notEqual(bay.map[bay.home], "#");
    const seen = new Set([bay.home]), queue = [bay.home];
    while (queue.length) {
      const p = queue.pop();
      for (const q of bay.next(p)) if (!seen.has(q)) { seen.add(q); queue.push(q); }
    }
    for (const c of bay.targets) {
      assert.notEqual(bay.map[c], "#");
      assert.ok(seen.has(c), `level ${level} swimmer ${c} unreachable`);
    }
    assert.ok(seen.has(bay.home));
  }
});

test("followOptimal rescues everyone with three stars and no tug on all four missions", () => {
  for (let level = 0; level < 4; level++) {
    const bay = RESCUE.chart(level);
    const r = runDriver(level, "followOptimal");
    assert.equal(r.finished, true, `level ${level} did not finish`);
    assert.equal(r.tugUsed, false, `level ${level} needed the tug`);
    assert.equal(r.stars, 3, `level ${level} stars`);
    assert.equal(r.pending.length, 0);
    assert.deepEqual([...r.rescued].sort((a, b) => a - b), [...bay.targets].sort((a, b) => a - b));
    assert.ok(r.fuelBurned <= bay.best + SIM_CONST.STEER_ALLOWANCE, `level ${level} fuel ${r.fuelBurned}`);
    assert.ok(r.time < 180, `level ${level} time ${r.time}`);
  }
});

test("greedyNearest burns more fuel on at least two missions and can need the tug", () => {
  let worse = 0, tugs = 0;
  for (let level = 0; level < 4; level++) {
    const opt = runDriver(level, "followOptimal");
    const greedy = runDriver(level, "greedyNearest");
    assert.equal(greedy.finished, true, `level ${level} greedy did not finish`);
    if (greedy.fuelBurned > opt.fuelBurned + 0.25) worse++;
    if (greedy.tugUsed) { tugs++; assert.equal(greedy.stars, 1); }
  }
  assert.ok(worse >= 2, `greedy worse on only ${worse} missions`);
  assert.ok(tugs >= 1, "greedy never needed the tug");
});

test("clumsy driver still completes missions across seeds", () => {
  for (let level = 0; level < 4; level++) {
    for (let seed = 1; seed <= 6; seed++) {
      const r = runDriver(level, "clumsy", { seed });
      assert.equal(r.finished, true, `level ${level} seed ${seed} stuck at ${r.x.toFixed(0)},${r.z.toFixed(0)}`);
      assert.equal(r.pending.length, 0);
      assert.ok(r.stars >= 1 && r.stars <= 3);
    }
  }
});

test("idle driver burns no fuel and stays at the harbour", () => {
  const r = runDriver(0, "idle", { maxTime: 5 });
  const home = cellCenter(RESCUE.chart(0).home);
  assert.equal(r.finished, false);
  assert.equal(r.fuelBurned, 0);
  assert.equal(r.fuel, r.tank);
  assert.equal(r.tugUsed, false);
  assert.equal(r.stars, 0);
  assert.ok(Math.hypot(r.x - home.x, r.z - home.z) < 1e-9);
  assert.deepEqual(r.pending, RESCUE.chart(0).targets);
});

test("simulation result is stable across frame rates and irregular steps", () => {
  const base = runDriver(0, "followOptimal");
  const half = runDriver(0, "followOptimal", { dt: 1 / 30 });
  const irregular = runDriver(0, "followOptimal", { irregular: true, seed: 7 });
  for (const r of [half, irregular]) {
    assert.equal(r.finished, true);
    assert.ok(Math.abs(r.fuelBurned - base.fuelBurned) / base.fuelBurned < 0.01);
    assert.ok(Math.abs(r.time - base.time) / base.time < 0.01);
  }
});

test("stars allow one unit of steering slack and cap tug runs at one star", () => {
  assert.equal(starsFor3D(16, 16), 3);
  assert.equal(starsFor3D(17, 16), 3);
  assert.equal(starsFor3D(17.01, 16), 2);
  assert.equal(starsFor3D(19, 16), 2);
  assert.equal(starsFor3D(19.01, 16), 1);
  assert.equal(starsFor3D(0, 16, true), 1);
  assert.equal(starsFor3D(16, 16, true), 1);
});

test("recordResult3D keeps best fuel and stars, ignores tug runs for fuel, and saves", () => {
  let saves = 0;
  const save = () => { saves++; };
  const db = {};
  assert.equal(recordResult3D(db, 1, 25.04, 2, save), true);
  assert.equal(db.rescue3d.length, 2);
  assert.equal(db.rescue3d[0], undefined);
  assert.equal(db.rescue3d[1], 25);
  assert.equal(db.rescueStars.length, 2);
  assert.equal(db.rescueStars[0], undefined);
  assert.equal(db.rescueStars[1], 2);
  assert.equal(saves, 1);
  assert.equal(recordResult3D(db, 1, 23.02, 3, save), true);
  assert.equal(db.rescue3d[1], 23);
  assert.equal(db.rescueStars[1], 3);
  assert.equal(saves, 2);
  assert.equal(recordResult3D(db, 1, 30, 1, save), false);
  assert.equal(db.rescue3d[1], 23);
  assert.equal(db.rescueStars[1], 3);
  assert.equal(saves, 2);
  assert.equal(recordResult3D(db, 2, 99, 1, save, true), true);
  assert.equal(db.rescue3d[2], undefined);
  assert.equal(db.rescueStars[2], 1);
  assert.equal(saves, 3);
  const gapped = { rescue3d: [null, 24.2], rescueStars: [3, 3] };
  assert.equal(recordResult3D(gapped, 0, 16.4, 3, null), true);
  assert.equal(gapped.rescue3d[0], 16.4);
  assert.equal(gapped.rescue3d[1], 24.2);
  assert.equal(recordResult3D(gapped, 1, 24.2, 3, null), false);
});

test("pickup needs slow speed, harbour needs everyone aboard, and tug refills the tank", () => {
  const slow = createSim(0), p = cellCenter(slow.pending[0]);
  slow.x = p.x + 5; slow.z = p.z; slow.heading = -Math.PI / 2; slow.vx = -3; slow.vz = 0;
  slow.step(1 / 60, {});
  assert.deepEqual(slow.pending, []);
  assert.deepEqual(slow.rescued, [10]);
  assert.equal(slow.events[0].type, "pickup");

  const fast = createSim(0);
  fast.x = p.x + 5; fast.z = p.z; fast.heading = -Math.PI / 2; fast.vx = -8; fast.vz = 0;
  fast.step(1 / 60, {});
  assert.deepEqual(fast.pending, [10]);
  assert.equal(fast.slowHint, true);
  assert.equal(fast.events.length, 0);

  const home = cellCenter(RESCUE.chart(0).home);
  const early = createSim(0);
  early.x = home.x + 5; early.z = home.z; early.vx = 0; early.vz = 0;
  early.step(1 / 60, {});
  assert.equal(early.finished, false);

  const done = createSim(0);
  done.pending = []; done.rescued = [10]; done.x = home.x + 5; done.z = home.z; done.vx = 0; done.vz = 0;
  done.step(1 / 60, {});
  assert.equal(done.finished, true);
  assert.equal(done.stars, 3);
  assert.equal(done.events.at(-1).type, "finish");

  const tug = createSim(0);
  tug.fuel = 0.005; tug.x = home.x; tug.z = home.z; tug.heading = 0; tug.vx = 0; tug.vz = -5;
  tug.step(0.1, { throttle: 1 });
  assert.equal(tug.tugUsed, true);
  assert.equal(tug.tugCount, 1);
  assert.ok(tug.fuel > tug.tank - 0.05 && tug.fuel <= tug.tank);
  assert.equal(tug.events[0].type, "tug");
});

test("island bumps are soft and never leave the boat inside an island", () => {
  const s = createSim(0);
  const island = 13, ic = cellCenter(island), r = islandRadius(0, island) + SIM_CONST.BOAT_RADIUS;
  s.x = -75; s.z = 25; s.heading = 0; s.vx = 0; s.vz = -10;
  let minD = Infinity;
  for (let i = 0; i < 240; i++) {
    s.step(1 / 60, { throttle: 1 });
    minD = Math.min(minD, Math.hypot(s.x - ic.x, s.z - ic.z));
  }
  assert.ok(s.collisions >= 1);
  assert.ok(s.events.some(e => e.type === "bump"));
  assert.ok(minD >= r - 0.05, `boat entered island: ${minD} < ${r}`);
  assert.ok(s.speed < 10, "bump should scrub speed");
});

test("fuel burns three times faster in rough water", () => {
  const burns = [];
  for (const cell of [24, 28]) {
    const s = createSim(1), q = cellCenter(cell);
    s.x = q.x; s.z = q.z; s.heading = Math.PI / 2; s.vx = 10; s.vz = 0;
    s.step(0.1, {});
    assert.equal(s.bay.cost(cell), cell === 28 ? 3 : 1);
    burns.push(s.fuelBurned);
  }
  assert.ok(burns[0] > 0.015 && burns[0] < 0.025);
  assert.ok(Math.abs(burns[1] / burns[0] - 3) < 0.05);
});

test("wave helpers are finite, zero at zero amplitude, and scale with rough water", () => {
  assert.equal(waveHeight(12, -34, 2.5, 0), 0);
  assert.deepEqual(waveSlope(12, -34, 2.5, 0), { x: 0, z: 0 });
  const calm = waveHeight(12, -34, 2.5, 1, 0), rough = waveHeight(12, -34, 2.5, 1, 1);
  assert.ok(Number.isFinite(calm) && Number.isFinite(rough));
  assert.ok(Math.abs(rough) > Math.abs(calm));
  const slope = waveSlope(12, -34, 2.5, 1, 1);
  assert.ok(Number.isFinite(slope.x) && Number.isFinite(slope.z));
});

test("course guidance advances in order and never points back at a passed buoy", () => {
  const course = [24, 18, 19, 20];
  const p24 = cellCenter(24), p18 = cellCenter(18), p20 = cellCenter(20);
  assert.equal(advanceCourseIndex(course, 0, p24.x + 30, p24.z), 0);
  assert.equal(advanceCourseIndex(course, 0, p24.x, p24.z), 1);
  const dx = p18.x - p24.x, dz = p18.z - p24.z, d = Math.hypot(dx, dz);
  assert.equal(advanceCourseIndex(course, 1, p24.x + dx / d * 22, p24.z + dz / d * 22), 1);
  assert.equal(advanceCourseIndex(course, 1, p18.x, p18.z), 2);
  assert.equal(advanceCourseIndex(course, 3, p20.x, p20.z), 3);
  assert.equal(advanceCourseIndex([], 0, 0, 0), 0);
});

test("driver registry exposes the four named drivers and rejects unknown names", () => {
  for (const name of ["followOptimal", "greedyNearest", "clumsy", "idle"]) {
    assert.equal(typeof DRIVERS[name], "function");
    assert.equal(typeof createDriver(name), "function");
  }
  assert.throws(() => createDriver("nope"), /unknown driver/);
});

test("island hull collision keeps the boat clear of the visible island edge", () => {
  const s = createSim(0);
  const island = 13, ic = cellCenter(island);
  const edge = islandRadius(0, island) * 1.18 + SIM_CONST.BOAT_RADIUS;
  s.x = -75; s.z = 25; s.heading = 0; s.vx = 0; s.vz = -10;
  let minD = Infinity;
  for (let i = 0; i < 240; i++) {
    s.step(1 / 60, { throttle: 1 });
    minD = Math.min(minD, Math.hypot(s.x - ic.x, s.z - ic.z));
  }
  assert.ok(s.collisions >= 1);
  assert.ok(minD >= edge - 0.05, `boat entered island mesh edge: ${minD.toFixed(2)} < ${edge.toFixed(2)}`);
});

test("harbour lighthouse, boathouse and pier push the boat back softly", () => {
  const lighthouse = { x: -136.9, z: 107.6, r: 7.4 };
  const s = createSim(0);
  s.x = -120; s.z = 107.6; s.heading = -Math.PI / 2; s.vx = -10; s.vz = 0;
  let minD = Infinity;
  for (let i = 0; i < 180; i++) {
    s.step(1 / 60, { throttle: 1 });
    minD = Math.min(minD, Math.hypot(s.x - lighthouse.x, s.z - lighthouse.z));
  }
  assert.ok(minD >= lighthouse.r + SIM_CONST.BOAT_RADIUS - 0.05, `boat entered lighthouse: ${minD.toFixed(2)}`);
  assert.ok(s.collisions >= 1);

  const boathouse = { x: -108, z: 108, r: 7.4 };
  const b = createSim(0);
  b.x = -125; b.z = 108; b.heading = Math.PI / 2; b.vx = 10; b.vz = 0;
  let minB = Infinity;
  for (let i = 0; i < 180; i++) {
    b.step(1 / 60, { throttle: 1 });
    minB = Math.min(minB, Math.hypot(b.x - boathouse.x, b.z - boathouse.z));
  }
  assert.ok(minB >= boathouse.r + SIM_CONST.BOAT_RADIUS - 0.05, `boat entered boathouse: ${minB.toFixed(2)}`);
  assert.ok(b.collisions >= 1);

  const pier = { x0: -105, x1: -101.4, z0: 101.5, z1: 116.5 };
  const p = createSim(0);
  p.x = -92; p.z = 109; p.heading = -Math.PI / 2; p.vx = -10; p.vz = 0;
  let minGap = Infinity;
  for (let i = 0; i < 180; i++) {
    p.step(1 / 60, { throttle: 1 });
    const dx = Math.max(pier.x0 - p.x, 0, p.x - pier.x1);
    const dz = Math.max(pier.z0 - p.z, 0, p.z - pier.z1);
    minGap = Math.min(minGap, Math.hypot(dx, dz));
  }
  assert.ok(minGap >= SIM_CONST.BOAT_RADIUS - 0.05, `boat passed through pier: gap ${minGap.toFixed(2)}`);
  assert.ok(p.events.some(e => e.type === "bump"));
});

test("optimal routes never bump harbour footprints", () => {
  for (let level = 0; level < 4; level++) {
    const r = runDriver(level, "followOptimal");
    assert.equal(r.finished, true);
    assert.equal(r.collisions, 0, `level ${level} bumped scenery ${r.collisions} times`);
  }
});

test("compass skips passed buoys and points to the next reachable one", () => {
  const course = [24, 18, 19, 20];
  const p19 = cellCenter(19), p20 = cellCenter(20);
  const dx = p20.x - p19.x, dz = p20.z - p19.z, d = Math.hypot(dx, dz);
  const heading = Math.atan2(dx / d, -dz / d);
  const t = sim.compassTarget(RESCUE.chart(0), course, 0, p19.x, p19.z, heading, []);
  assert.equal(t.label, "Buoy 4");
  assert.equal(t.x, p20.x);
  assert.equal(t.z, p20.z);
  const stale = sim.compassTarget(RESCUE.chart(0), [33, 34, 28, 29, 23, 17, 11, 5, 4, 3, 2, 1, 0, 6, 12, 18, 24, 25, 26, 32], 2, 125, -125, -Math.PI / 2, [0, 25]);
  assert.equal(stale.label, "Buoy 9");
  assert.equal(stale.x, cellCenter(4).x);
  assert.equal(stale.z, cellCenter(4).z);
  const home = cellCenter(30);
  const done = sim.compassTarget(RESCUE.chart(0), [24, 18, 19, 20, 30], 0, p19.x, p19.z, heading, []);
  assert.equal(done.label, "Home");
  assert.equal(done.x, home.x);
  assert.equal(done.z, home.z);
});

test("compass offers the nearest remaining swimmer when off course and drops a pending home buoy", () => {
  const bay = RESCUE.chart(0);
  const boat = { x: -125, z: 175 };
  const t = sim.compassTarget(bay, [24], 0, boat.x, boat.z, Math.PI, [10]);
  const p10 = cellCenter(10);
  assert.equal(t.label, "Swimmer");
  assert.equal(t.x, p10.x);
  assert.equal(t.z, p10.z);
  const t2 = sim.compassTarget(bay, [bay.home], 0, boat.x, boat.z, Math.PI / 2, [10]);
  assert.equal(t2.label, "Swimmer");
  const t3 = sim.compassTarget(bay, [], 0, boat.x, boat.z, Math.PI, []);
  const home = cellCenter(bay.home);
  assert.equal(t3.label, "Home");
  assert.equal(t3.x, home.x);
  assert.equal(t3.z, home.z);
});

test("compass chooses the nearer of the next buoy and nearest swimmer", () => {
  const bay = RESCUE.chart(0);
  const p24 = cellCenter(24), p10 = cellCenter(10);
  const boat = { x: p24.x, z: p24.z + 20 };
  const heading = 0;
  const t = sim.compassTarget(bay, [24], 0, boat.x, boat.z, heading, [10]);
  assert.equal(t.label, "Buoy 1");
  assert.equal(t.x, p24.x);
  assert.equal(t.z, p24.z);
  const near = { x: p10.x, z: p10.z + 30 };
  const t2 = sim.compassTarget(bay, [24], 0, near.x, near.z, heading, [10]);
  assert.equal(t2.label, "Swimmer");
});
