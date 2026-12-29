import test from "node:test";
import assert from "node:assert/strict";

global.window = global;
await import("../race.js");
await import("../progress.js");
const { goalDefs, goalsFor, pauseGoalsFor, par3d, recordOf, merge3DRecord, finish3DResult, commit3DRecord } = await import("../games3d/racer/goals.js");

const TRACKS = ["city", "desert", "space"];

test("3D goals share ids with 2D goals and use a per-circuit 3D time target", () => {
  for (const track of TRACKS) {
    const d3 = goalDefs(track), d2 = RACE.goalDefs(track);
    assert.deepEqual(d3.map(g => g.id), d2.map(g => g.id));
    assert.deepEqual(d3.map(g => g.id), ["finish", "podium", "win", "time", "stars", "clean", "turbo"]);
    for (const g of d3) if (g.id !== "time") assert.equal(g.label, d2.find(x => x.id === g.id).label, `${track} ${g.id} label matches 2D`);
    assert.equal(d3.find(g => g.id === "time").label, `Beat ${par3d(track)} seconds`);
    assert.equal(d2.find(g => g.id === "time").label, `Beat ${RACE.TRACKS[track].par[0]} seconds`);
    assert.equal(RACE.TRACKS[track].par3d, par3d(track), `${track} menu target matches the 3D goal target`);
    assert.ok(par3d(track) > RACE.TRACKS[track].par[0] + 20, `${track} 3D target is not the impossible 2D target`);
    assert.ok(par3d(track) >= 75 && par3d(track) <= 95, `${track} 3D target ${par3d(track)}s is in the 75-95s range`);
  }
});

test("time goals are judged against the 3D target in 3D and the 2D target in 2D", () => {
  for (const track of TRACKS) {
    const par = par3d(track);
    const done3 = goalsFor(track, {}, { place: 1, time: par - 0.1, stars: 12, turboUses: 2, conesHit: 0 });
    assert.ok(done3.every(g => g.done), `${track}: a great 3D race completes every 3D goal`);
    const slow3 = goalsFor(track, {}, { place: 1, time: par + 0.2, stars: 12, turboUses: 2, conesHit: 0 });
    assert.equal(slow3.find(g => g.id === "time").done, false, `${track}: just over the 3D target misses the time goal`);
    const mid3 = goalsFor(track, {}, { time: 47.5 });
    assert.equal(mid3.find(g => g.id === "time").done, true, `${track}: 47.5s beats the 3D target`);
    assert.equal(mid3.find(g => g.id === "podium").done, false, `${track}: live result without a place does not complete podium`);
    const fast2 = RACE.goalsFor(track, {}, { place: 1, time: RACE.TRACKS[track].par[0] - 0.1, stars: 12, turboUses: 2, conesHit: 0 });
    assert.ok(fast2.every(g => g.done), `${track}: 2D target still completes every 2D goal`);
    const slow2 = RACE.goalsFor(track, {}, { time: RACE.TRACKS[track].par[0] + 0.5 });
    assert.equal(slow2.find(g => g.id === "time").done, false, `${track}: 2D time goal uses the 2D target`);
    const threeD = RACE.goalsFor(track, {}, null, true);
    assert.equal(threeD.find(g => g.id === "time").label, `Beat ${par} seconds`, `${track}: menu/results 3D label uses the 3D target`);
    assert.equal(RACE.goalsFor(track, {}, { time: par - 0.1 }, true).find(g => g.id === "time").done, true, `${track}: results 3D time goal uses the 3D target`);
    assert.equal(RACE.goalsFor(track, {}, { time: RACE.TRACKS[track].par[0] + 0.5 }, true).find(g => g.id === "time").done, true, `${track}: a 2D-par time does not look slow in 3D`);
  }
});

test("records load old numbers and old objects, and a 3D race never lowers or replaces the 2D best", () => {
  const legacy = recordOf({ city: 45 }, "city");
  assert.equal(legacy.best, 45);
  assert.equal(legacy.best3d, null);
  const oldObj = recordOf({ city: { best: 44, wins: 2, races: 3, goals: { win: true } } }, "city");
  assert.equal(oldObj.best, 44);
  assert.equal(oldObj.best3d, null);
  assert.equal(oldObj.wins, 2);
  assert.equal(oldObj.goals.win, true);
  const with3d = recordOf({ city: { best: 44, best3d: 80.5 } }, "city");
  assert.equal(with3d.best, 44);
  assert.equal(with3d.best3d, 80.5);
  const prev = recordOf({ city: { best: 45, wins: 1, races: 3, stars: 18, turboUses: 2, cleanRaces: 1, medal: "bronze", goals: { finish: true } } }, "city");
  const r1 = merge3DRecord(prev, { time: 82.4, place: 2, stars: 24, turboUses: 3, conesHit: 0, medal: "silver", goals: [{ id: "finish", done: true }, { id: "time", done: true }] });
  assert.equal(r1.best, 45, "3D race keeps the 2D best");
  assert.equal(r1.best3d, 82.4);
  assert.equal(r1.wins, 1);
  assert.equal(r1.races, 4);
  assert.equal(r1.stars, 24);
  assert.equal(r1.turboUses, 3);
  assert.equal(r1.cleanRaces, 2);
  assert.equal(r1.medal, "silver");
  assert.equal(r1.goals.finish, true);
  assert.equal(r1.goals.time, true);
  const r2 = merge3DRecord(r1, { time: 80.1, place: 1, stars: 30, turboUses: 4, conesHit: 1, medal: "gold", goals: [{ id: "win", done: true }] });
  assert.equal(r2.best, 45, "faster 3D race still never touches the 2D best");
  assert.equal(r2.best3d, 80.1, "faster 3D time becomes the 3D best");
  assert.equal(r2.wins, 2);
  assert.equal(r2.medal, "gold");
  const r3 = merge3DRecord(r2, { time: 90, place: 5, stars: 10, turboUses: 1, conesHit: 2, medal: null, goals: [] });
  assert.equal(r3.best3d, 80.1, "slower 3D race keeps the 3D best");
  assert.equal(r3.best, 45);
  assert.equal(r3.races, 6);
  const fresh = merge3DRecord(recordOf({}, "city"), { time: 84, place: 1, stars: 26, turboUses: 3, conesHit: 0, medal: "gold", goals: [{ id: "win", done: true }] });
  assert.equal(fresh.best, null, "a 3D race never invents a 2D best");
  assert.equal(fresh.best3d, 84);
  const fromNum = merge3DRecord(recordOf({ city: 46 }, "city"), { time: 83, place: 3, stars: 20, turboUses: 2, conesHit: 1, medal: "bronze", goals: [] });
  assert.equal(fromNum.best, 46);
  assert.equal(fromNum.best3d, 83);
  const only3d = merge3DRecord(recordOf({ city: { best3d: 79 } }, "city"), { time: 85, place: 2, stars: 22, turboUses: 3, conesHit: 0, medal: "silver", goals: [] });
  assert.equal(only3d.best3d, 79);
  assert.equal(only3d.best, null);
});

test("a 2D race never touches the 3D best and keeps the 2D best rules", () => {
  const race = { place: 1, stars: 15, turboUses: 2, conesHit: 0, medal: "gold", goals: [{ id: "finish", done: true }] };
  const prev = RACE.recordOf({ city: { best: 45, best3d: 80.5, wins: 1, races: 2 } }, "city");
  assert.equal(prev.best3d, 80.5);
  const faster = RACE.mergeRecord(prev, { ...race, time: 44 });
  assert.equal(faster.best, 44);
  assert.equal(faster.best3d, 80.5, "a faster 2D race keeps the 3D best untouched");
  const slower = RACE.mergeRecord(prev, { ...race, time: 50, place: 4, medal: null });
  assert.equal(slower.best, 45);
  assert.equal(slower.best3d, 80.5);
  const legacy = RACE.mergeRecord(45, { ...race, time: 46 });
  assert.equal(legacy.best, 45);
  assert.equal(legacy.best3d, null);
  assert.equal(RACE.recordOf({ city: 45 }, "city").best3d, null);
  const old = RACE.recordOf({ city: { best: 44, wins: 1 } }, "city");
  assert.equal(old.best3d, null);
  assert.equal(RACE.mergeRecord(old, { ...race, time: 47 }).best3d, null);
});

test("progress merge keeps the best 3D time across tabs while preserving 2D bests and old records", () => {
  const a = PROGRESS.mergeRace({ best: 45, best3d: 82.4, wins: 1, races: 3 }, { best: 45, best3d: 79.2, wins: 1, races: 4 });
  assert.equal(a.best, 45);
  assert.equal(a.best3d, 79.2);
  assert.equal(a.races, 4);
  const b = PROGRESS.mergeRace({ best: 45, best3d: null }, { best: 46, best3d: 80 });
  assert.equal(b.best, 45);
  assert.equal(b.best3d, 80);
  const c = PROGRESS.mergeRace({ best: 45, best3d: 80 }, { best: null, best3d: 83 });
  assert.equal(c.best, 45);
  assert.equal(c.best3d, 80);
  const d = PROGRESS.mergeRace(45, { best: 44, best3d: 81 });
  assert.equal(d.best, 44);
  assert.equal(d.best3d, 81);
  const e = PROGRESS.mergeRace(45, 44);
  assert.equal(e, 44);
  const f = PROGRESS.mergeRace({ best: 44 }, { best: 44, best3d: 78 });
  assert.equal(f.best, 44);
  assert.equal(f.best3d, 78, "an old object without best3d adopts the other tab's 3D best");
  const g = PROGRESS.mergeRace({ best: 45, best3d: null }, { best: null, best3d: 82 });
  assert.equal(g.best, 45, "a 3D-only record never replaces the 2D best");
  assert.equal(g.best3d, 82);
  const base = { city: { best: 45 } }, ours = { city: { best: 45, best3d: 82 } }, theirs = { city: { best: 45, best3d: 80 } };
  const merged = PROGRESS.merge("races", base, ours, theirs);
  assert.equal(merged.city.best, 45);
  assert.equal(merged.city.best3d, 80);
  assert.equal(ours.city.best3d, 80, "merge updates the local record in place");
  const oldNum = PROGRESS.merge("races", { city: 47 }, { city: 47 }, { city: { best: 46, best3d: 81 } });
  assert.equal(oldNum.city.best, 46);
  assert.equal(oldNum.city.best3d, 81);
});

test("an unfinished 3D race awards only stars and turbo, never finish, clean or time", () => {
  for (const track of TRACKS) {
    const live = { place: 1, time: 40, stars: 14, turboUses: 3, conesHit: 0, unfinished: true };
    const freshGoals = goalsFor(track, {}, live);
    const doneIds = freshGoals.filter(g => g.done).map(g => g.id);
    assert.deepEqual(doneIds, ["stars", "turbo"], `${track}: an unfinished race only ticks stars and turbo, even with a clean sheet and a fast clock`);
    for (const id of ["finish", "clean", "time"]) assert.equal(freshGoals.find(g => g.id === id).done, false, `${track}: unfinished race does not award ${id}`);
    const fresh = finish3DResult(track, {}, live, {});
    assert.deepEqual(fresh.newGoals, ["stars", "turbo"], `${track}: new goals for an unfinished race are stars and turbo only`);
    const freshRec = fresh.record;
    assert.equal(freshRec.goals.finish, undefined, `${track}: finish is not saved`);
    assert.equal(freshRec.goals.clean, undefined, `${track}: clean is not saved`);
    assert.equal(freshRec.goals.time, undefined, `${track}: time is not saved`);
    assert.equal(freshRec.goals.stars, true, `${track}: stars is saved`);
    assert.equal(freshRec.goals.turbo, true, `${track}: turbo is saved`);
    assert.equal(freshRec.cleanRaces, 0, `${track}: an unfinished race is not a clean race`);
    assert.equal(freshRec.races, 1, `${track}: an unfinished race counts as a race`);
  }
});

test("an unfinished 3D race keeps saved goals, saves no best time, and ignores stray finish, clean or time flags", () => {
  for (const track of TRACKS) {
    const live = { place: 6, time: 40, stars: 14, turboUses: 3, conesHit: 1, unfinished: true };
    const goals = goalsFor(track, {}, live);
    assert.equal(goals.find(g => g.id === "time").done, false, `${track}: an unfinished race never completes the time goal, even under par`);
    const prev = recordOf({ [track]: { best: 45, best3d: 81, races: 2, wins: 1, bestPlace: 2, stars: 10, turboUses: 2, cleanRaces: 1, medal: "silver", goals: { finish: true } } }, track);
    const result = finish3DResult(track, { [track]: prev }, live, { offroadTime: 0, topSpeed: 0, passes: 0 });
    assert.equal(result.unfinished, true);
    assert.equal(result.newBest, false, `${track}: an unfinished race is not a new best`);
    assert.equal(result.bestTime, 81, `${track}: the previous 3D best is reported`);
    const rec = result.record;
    assert.equal(rec.best3d, 81, `${track}: an unfinished race leaves the 3D best alone`);
    assert.equal(rec.best, 45, `${track}: an unfinished race leaves the 2D best alone`);
    assert.equal(rec.races, 3, `${track}: an unfinished race counts as a race`);
    assert.equal(rec.wins, 1, `${track}: an unfinished race is not a win`);
    assert.equal(rec.medal, "silver", `${track}: an unfinished race cannot take the best medal`);
    assert.equal(rec.goals.time, undefined, `${track}: the time goal is not saved`);
    assert.equal(rec.goals.finish, true, `${track}: earlier goals are kept`);
    const stray = merge3DRecord(prev, { ...result, conesHit: 0, goals: [{ id: "time", done: true }, { id: "finish", done: true }, { id: "clean", done: true }, { id: "stars", done: true }] });
    assert.equal(stray.goals.time, undefined, `${track}: even a stray time flag is ignored for an unfinished race`);
    assert.equal(stray.goals.clean, undefined, `${track}: a stray clean flag is ignored for an unfinished race`);
    assert.equal(stray.goals.stars, true, `${track}: a stars flag still counts for an unfinished race`);
    assert.equal(merge3DRecord(recordOf({}, track), { ...result, conesHit: 0, goals: [{ id: "finish", done: true }, { id: "clean", done: true }] }).goals.finish, undefined, `${track}: finish is not saved from an unfinished race even without an earlier save`);
  }
});

test("the pause panel ticks only saved goals or ones already certain mid-race", () => {
  for (const track of TRACKS) {
    const early = pauseGoalsFor(track, {}, { place: 1, time: 1.2, stars: 0, turboUses: 0, conesHit: 0 });
    assert.deepEqual(early.filter(g => g.done).map(g => g.id), [], `${track}: at 1.2 s in the lead with no cones hit, nothing is ticked yet`);
    const stars = pauseGoalsFor(track, {}, { place: 1, time: 1.2, stars: 12, turboUses: 0, conesHit: 0 });
    assert.deepEqual(stars.filter(g => g.done).map(g => g.id), ["stars"], `${track}: collecting 12 stars is certain and ticks`);
    const turbo = pauseGoalsFor(track, {}, { place: 1, time: 1.2, stars: 0, turboUses: 2, conesHit: 0 });
    assert.deepEqual(turbo.filter(g => g.done).map(g => g.id), ["turbo"], `${track}: using turbo twice is certain and ticks`);
    const saved = pauseGoalsFor(track, { [track]: { goals: { clean: true, win: true, time: true } } }, { place: 6, time: 1.2, stars: 0, turboUses: 0, conesHit: 2 });
    assert.deepEqual(saved.filter(g => g.done).map(g => g.id).sort(), ["clean", "time", "win"], `${track}: goals saved from earlier races tick`);
  }
});

test("a 3D race result merges into the latest stored record when it commits", () => {
  const early = { city: { best: 44, best3d: 84, races: 1, wins: 0, bestPlace: 2, stars: 10, turboUses: 1, cleanRaces: 0, medal: "silver", goals: { finish: true } } };
  const live = { place: 1, time: 82.5, stars: 20, turboUses: 3, conesHit: 0 };
  const result = finish3DResult("city", early, live, { offroadTime: 0, topSpeed: 0, passes: 2 });
  assert.equal(result.newBest, true, "against the snapshot it looked like a new best");
  assert.equal(result.newGoals.length, 6, "six new goals against the snapshot");
  const latest = { best: 42, best3d: 79.5, races: 2, wins: 1, bestPlace: 1, stars: 24, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { finish: true, win: true, clean: true } };
  const committed = result.commit(latest);
  assert.equal(committed.best, 42, "keeps the faster 2D best from the other tab");
  assert.equal(committed.best3d, 79.5, "keeps the faster 3D best from the other tab");
  assert.equal(committed.bestPlace, 1, "keeps the better place from the other tab");
  assert.equal(committed.medal, "gold", "keeps the best medal");
  assert.equal(committed.races, 3, "this race still counts on top of the latest record");
  assert.equal(committed.wins, 2, "this win counts on top of the latest wins");
  assert.equal(committed.stars, 24);
  assert.deepEqual(committed.goals, { finish: true, podium: true, win: true, time: true, stars: true, clean: true, turbo: true }, "goals from both tabs are kept");
  assert.deepEqual(commit3DRecord(latest, result), committed, "the commit helper and the result method agree");
  const fresh = finish3DResult("city", { city: latest }, live, {});
  assert.equal(fresh.newBest, false, "a result built after the other tab arrived knows it is not a new best");
  assert.equal(fresh.bestTime, 79.5);
  const slower = finish3DResult("city", { city: latest }, { place: 4, time: 90.2, stars: 6, turboUses: 1, conesHit: 2 }, {});
  assert.equal(slower.newBest, false);
  assert.equal(slower.record.best3d, 79.5, "a slower race keeps the other tab's 3D best");
  assert.equal(slower.record.races, 3);
});
