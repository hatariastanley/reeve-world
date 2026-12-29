import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../progress.js");

test("concurrent races on different circuits keep both", () => {
  const base = { city: { best: 50, bestPlace: 2, wins: 0, races: 1, stars: 5, turboUses: 1, cleanRaces: 0, medal: "silver", goals: { finish: true } } };
  const ours = { city: { ...base.city, best: 48, races: 2, goals: { finish: true, time: true } } };
  const theirs = { city: base.city, desert: { best: 55, bestPlace: 1, wins: 1, races: 1, stars: 8, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { finish: true, win: true } } };
  const merged = PROGRESS.merge("races", base, ours, theirs);
  assert.equal(merged, ours);
  assert.equal(merged.city.best, 48);
  assert.deepEqual(merged.city.goals, { finish: true, time: true });
  assert.equal(merged.desert.best, 55);
  assert.equal(merged.desert.wins, 1);
  assert.equal(merged.desert.medal, "gold");
});

test("same circuit changed in both keeps the best record", () => {
  const base = { city: { best: 50, bestPlace: 3, wins: 0, races: 1, stars: 5, turboUses: 1, cleanRaces: 0, medal: "bronze", goals: { finish: true } } };
  const ours = { city: { best: 48, bestPlace: 2, wins: 0, races: 2, stars: 9, turboUses: 1, cleanRaces: 1, medal: "silver", goals: { finish: true, clean: true } } };
  const theirs = { city: { best: 46, bestPlace: 1, wins: 1, races: 2, stars: 7, turboUses: 3, cleanRaces: 0, medal: "gold", goals: { finish: true, win: true, turbo: true } } };
  const merged = PROGRESS.merge("races", base, ours, theirs);
  assert.equal(merged, ours);
  assert.equal(merged.city, ours.city);
  assert.equal(merged.city.best, 46);
  assert.equal(merged.city.bestPlace, 1);
  assert.equal(merged.city.wins, 1);
  assert.equal(merged.city.races, 2);
  assert.equal(merged.city.stars, 9);
  assert.equal(merged.city.turboUses, 3);
  assert.equal(merged.city.cleanRaces, 1);
  assert.equal(merged.city.medal, "gold");
  assert.deepEqual(merged.city.goals, { finish: true, clean: true, win: true, turbo: true });
});

test("escaped rooms union additions from both tabs", () => {
  const base = ["a"];
  const ours = ["a", "b"];
  const theirs = ["a", "c"];
  const merged = PROGRESS.merge("escaped", base, ours, theirs);
  assert.equal(merged, ours);
  assert.deepEqual(merged, ["a", "b", "c"]);
  assert.deepEqual(PROGRESS.merge("escaped", ["a"], [], ["a", "d"]), ["d"]);
});

test("rescue best fuel and stars keep the best per index", () => {
  const rescues = [17, 24];
  const merged = PROGRESS.merge("rescues", [18, 24], rescues, [16, 25]);
  assert.equal(merged, rescues);
  assert.deepEqual(merged, [16, 24]);
  assert.deepEqual(PROGRESS.merge("rescueStars", [2, 3], [2, 3], [3, 2]), [3, 3]);
  assert.deepEqual(PROGRESS.merge("rescues", [], [17], [16, 22]), [16, 22]);
});

test("3D rescue best fuel keeps the lowest per mission and tolerates gaps", () => {
  const ours = [null, 24.2];
  const merged = PROGRESS.merge("rescue3d", [], ours, [16.4, null, 22.1]);
  assert.equal(merged, ours);
  assert.deepEqual(merged, [16.4, 24.2, 22.1]);
  const gapped = PROGRESS.merge("rescue3d", [], [], [null, 25]);
  assert.equal(gapped.length, 2);
  assert.equal(gapped[0], undefined);
  assert.equal(gapped[1], 25);
  assert.equal(JSON.stringify(gapped), "[null,25]");
});

test("same room changed in both tabs unions solved clues and keeps more hints", () => {
  const base = { pyramid: { hints: 0, solved: ["torch"] } };
  const ours = { pyramid: { hints: 1, solved: ["torch", "wall"] } };
  const theirs = { pyramid: { hints: 2, solved: ["torch", "sphinx"] } };
  const merged = PROGRESS.merge("rooms", base, ours, theirs);
  assert.equal(merged, ours);
  assert.deepEqual(merged.pyramid.solved, ["torch", "wall", "sphinx"]);
  assert.equal(merged.pyramid.hints, 2);
});

test("rooms merge per key and propagate deletions when unchanged here", () => {
  const base = { a: { solved: ["x"] }, b: { solved: ["y"] }, c: { solved: [] } };
  const ours = { a: { solved: ["x"] }, b: { solved: ["y", "z"] }, c: { solved: [] } };
  const theirs = { b: { solved: ["y"] }, c: { solved: ["w"] }, d: { solved: ["q"] } };
  const merged = PROGRESS.merge("rooms", base, ours, theirs);
  assert.equal(merged, ours);
  assert.equal("a" in merged, false);
  assert.deepEqual(merged.b, { solved: ["y", "z"] });
  assert.deepEqual(merged.c, { solved: ["w"] });
  assert.deepEqual(merged.d, { solved: ["q"] });
});

test("wiping history in one tab removes old entries but keeps concurrent additions", () => {
  const base = [{ id: "a", at: 1 }, { id: "b", at: 2 }];
  const ours = [];
  const theirs = [{ id: "a", at: 1 }, { id: "b", at: 2 }, { id: "c", at: 3 }];
  const merged = PROGRESS.merge("hist", base, ours, theirs);
  assert.equal(merged, ours);
  assert.deepEqual(merged, [{ id: "c", at: 3 }]);
  assert.deepEqual(PROGRESS.merge("hist", base, [], base), []);
  assert.deepEqual(PROGRESS.merge("ratings", { a: "love", b: "ok" }, {}, { a: "love", b: "ok", c: "meh" }), { c: "meh" });
  assert.deepEqual(PROGRESS.merge("ratings", { a: "love" }, {}, { a: "love" }), {});
});

test("old-format numeric race records merge by best time", () => {
  const merged = PROGRESS.merge("races", { city: 50 }, { city: 48 }, { city: 46 });
  assert.equal(merged.city, 46);
  const upgraded = PROGRESS.merge("races", { city: 50 }, { city: 48 }, { city: { best: 46, bestPlace: 1, wins: 1, races: 1, stars: 8, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { win: true } } });
  assert.equal(upgraded.city.best, 46);
  assert.equal(upgraded.city.wins, 1);
  assert.equal(upgraded.city.medal, "gold");
});

test("likes and hideout keep this tab's value when both changed", () => {
  const likes = ["a"];
  assert.equal(PROGRESS.merge("likes", ["a"], likes, ["b"]), likes);
  const hideout = { name: "ours" };
  assert.equal(PROGRESS.merge("hideout", { name: "base" }, hideout, { name: "theirs" }), hideout);
});
