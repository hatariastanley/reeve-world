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
