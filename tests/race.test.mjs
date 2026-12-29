import test from "node:test";
import assert from "node:assert/strict";

global.window = global;
await import("../race.js");

test("finishing a race preserves faster legacy times and completed goals", () => {
  const race = {place:1, stars:15, turboUses:2, time:46, conesHit:0, medal:"gold"};
  const goals = RACE.goalsFor("city", {city:45}, race);
  assert.equal(goals.filter(g => g.done).length, 7);
  const first = RACE.mergeRecord(45, {...race, goals});
  const second = RACE.mergeRecord(first, {...race, place:6, stars:0, time:55, conesHit:3, medal:"bronze"});
  assert.equal(second.best, 45);
  assert.equal(second.races, 2);
  assert.equal(second.wins, 1);
  assert.equal(second.cleanRaces, 1);
  assert.equal(second.medal, "gold");
  assert.ok(RACE.goalsFor("city", {city:second}).every(g => g.done));
});

test("rivals start gently on a new circuit and speed up with wins", () => {
  const {build, createSim} = RACE._test, T = RACE.TRACKS.city, segs = build(T);
  const pace = wins => createSim(T, segs, wins).cars[0].pace;
  assert.ok(pace(0) < pace(1) && pace(1) < pace(2) && pace(2) < pace(3));
  assert.equal(pace(9), pace(3));
});

test("sliding into a bend loses more speed than braking for it", () => {
  const {build, createSim, cornerSpeed, TOP, SEG} = RACE._test;
  const random = Math.random, WINDOW = 72;
  const seeded = seed => {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  };
  try {
    for (const track of ["city", "desert", "space"]) {
      const T = RACE.TRACKS[track];
      for (const seed of [1, 2, 3, 4, 6]) {
        Math.random = seeded(seed);
        const segs = build(T);
        segs.forEach(s => { s.items = []; });
        const bend = segs.findIndex((s, i) => segs.slice(i, i + WINDOW).every(x => x.curve / T.curve > 1));
        assert.ok(bend > 0, `${track} seed ${seed} has a long bend`);
        const lowest = brakes => {
          const sim = createSim(T, segs), p = sim.p;
          sim.cars.length = 0;
          Object.assign(p, {wait:0, pos:bend * SEG, speed:TOP});
          let low = p.speed;
          for (let i = 0; i < 60; i++) {
            sim.step(1/60, {steer:0, brake:brakes && p.speed > cornerSpeed(T, sim.at(p.pos).curve)});
            low = Math.min(low, p.speed);
          }
          return low;
        };
        assert.ok(lowest(true) > lowest(false), `${track} seed ${seed}`);
      }
    }
  } finally {
    Math.random = random;
  }
});
