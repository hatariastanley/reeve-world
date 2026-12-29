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

test("a 2D result committed later merges into the latest stored record", () => {
  const early = { city: { best: 46, races: 1, wins: 0, bestPlace: 2, stars: 8, turboUses: 1, cleanRaces: 0, medal: "silver", goals: { finish: true } } };
  const live = { place: 1, time: 47, stars: 15, turboUses: 2, conesHit: 0, medal: "gold" };
  const goals = RACE.goalsFor("city", early, live);
  const result = { track: "city", ...live, goals, newGoals: [], clean: true };
  const latest = { best: 44, races: 2, wins: 1, bestPlace: 1, stars: 12, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { finish: true, win: true } };
  const committed = RACE.commitRecord(latest, result);
  assert.equal(committed.best, 44, "keeps the faster time from the other tab");
  assert.equal(committed.races, 3, "this race still counts on top of the latest record");
  assert.equal(committed.wins, 2, "this win counts on top of the latest wins");
  assert.equal(committed.bestPlace, 1);
  assert.equal(committed.medal, "gold");
  assert.equal(committed.goals.win, true, "keeps goals earned in the other tab");
  assert.equal(committed.goals.time, true, "adds goals earned in this race");
  assert.equal(committed.goals.clean, true);
  assert.equal(committed.goals.stars, true);
  assert.equal(RACE.commitRecord({ best: 46, races: 1 }, result).best, 46, "a slower time never replaces the stored best");
});

test("an unfinished 2D race awards only stars and turbo and saves no best time, finish, clean or time", () => {
  const prev = { best: 45, races: 1, wins: 0, bestPlace: 1, stars: 8, turboUses: 1, cleanRaces: 0, medal: "gold", goals: {} };
  const live = { place: 1, time: 40, stars: 14, turboUses: 3, conesHit: 0, medal: null, unfinished: true };
  const goals = RACE.goalsFor("city", { city: prev }, live);
  assert.deepEqual(goals.filter(g => g.done).map(g => g.id), ["stars", "turbo"], "an unfinished race only ticks stars and turbo");
  for (const id of ["finish", "clean", "time"]) assert.equal(goals.find(g => g.id === id).done, false, `an unfinished race does not award ${id}`);
  const rec = RACE.mergeRecord(prev, { track: "city", ...live, goals });
  assert.equal(rec.best, 45, "an unfinished race leaves the 2D best alone");
  assert.equal(rec.races, 2, "an unfinished race counts as a race");
  assert.equal(rec.goals.time, undefined, "the time goal is not saved");
  assert.equal(rec.goals.finish, undefined, "the finish goal is not saved");
  assert.equal(rec.goals.clean, undefined, "the clean goal is not saved");
  assert.equal(rec.goals.stars, true, "stars is saved");
  assert.equal(rec.goals.turbo, true, "turbo is saved");
  assert.equal(rec.cleanRaces, 0, "an unfinished race is not counted as a clean race");
  const stray = RACE.mergeRecord(prev, { track: "city", ...live, goals: [{ id: "time", done: true }, { id: "finish", done: true }, { id: "clean", done: true }, { id: "stars", done: true }] });
  assert.equal(stray.goals.time, undefined, "a stray time flag is ignored too");
  assert.equal(stray.goals.finish, undefined, "a stray finish flag is ignored too");
  assert.equal(stray.goals.clean, undefined, "a stray clean flag is ignored too");
  assert.equal(stray.goals.stars, true, "stars still counts");
});

test("a 2D race calls one last push and ends kindly 30 seconds after the rivals finish", () => {
  const { build, createSim, LENGTH, SEG, LAST_PUSH } = RACE._test, T = RACE.TRACKS.city;
  const sim = createSim(T, build(T), 0);
  let lastPush = 0, lastPushAt = -1, rivalsDoneAt = -1, finish = null, endedEarly = false;
  for (let i = 0; i < 200000 && !sim.p.over; i++) {
    for (const ev of sim.step(1 / 30, { steer: 0, brake: true })) {
      if (ev.type === "lastPush") { lastPush++; lastPushAt = sim.p.time; }
      if (ev.type === "finish") finish = ev;
    }
    if (rivalsDoneAt < 0 && sim.cars.every(c => c.z >= LENGTH * SEG)) rivalsDoneAt = sim.p.time;
    if (rivalsDoneAt >= 0 && sim.p.over && sim.p.time < rivalsDoneAt + LAST_PUSH - 0.05) endedEarly = true;
  }
  assert.equal(lastPush, 1, "the last push is called out once");
  assert.ok(rivalsDoneAt >= 0 && Math.abs(lastPushAt - rivalsDoneAt) < 0.1, "the last push fires when the last rival finishes");
  assert.ok(sim.p.over, "a car held on the brake still ends the race");
  assert.ok(finish && finish.unfinished === true, "the finish event is marked unfinished");
  assert.equal(sim.p.unfinished, true);
  assert.equal(finish.place, 6, "the real place is kept");
  const gap = sim.p.time - rivalsDoneAt;
  assert.ok(gap >= LAST_PUSH - 0.05 && gap <= LAST_PUSH + 0.1, `ends 30s of race time after the rivals (${gap.toFixed(2)}s)`);
  assert.equal(endedEarly, false, "the race never ends before the 30 seconds are up");
  assert.equal(sim.lastPushLeft, 0);
});

test("a normal 2D finish is not marked unfinished and never calls a last push", () => {
  const { build, createSim, LENGTH, SEG } = RACE._test, T = RACE.TRACKS.city;
  const sim = createSim(T, build(T), 0);
  let lastPush = 0, finish = null;
  for (let i = 0; i < 200000 && !sim.p.over; i++) {
    const line = sim.at(sim.p.pos).line;
    const steer = Math.max(-1, Math.min(1, (line - sim.p.x) * 4));
    for (const ev of sim.step(1 / 30, { steer, brake: false })) {
      if (ev.type === "lastPush") lastPush++;
      if (ev.type === "finish") finish = ev;
    }
    if (sim.p.pos >= LENGTH * SEG) break;
  }
  assert.ok(sim.p.over && finish, "the player finishes the race");
  assert.equal(finish.unfinished, undefined, "a normal finish is not marked unfinished");
  assert.equal(sim.p.unfinished, false);
  assert.equal(lastPush, 0, "a player who finishes before the rivals is never told to make a last push");
});
