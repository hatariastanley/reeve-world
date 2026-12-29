import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../rescue.js");

const { chart, _test } = RESCUE;

test("charts keep their maps, weighted costs, optimal fuel and tank sizes", () => {
  const expected = [
    ["Beacon Bay", 16, 22, 1],
    ["The Narrows", 24, 28, 2],
    ["Storm Point", 22, 25, 3],
    ["Last light", 26, 28, 4]
  ];
  for (const [i, [name, best, tank, swimmers]] of expected.entries()) {
    const bay = chart(i);
    assert.equal(bay.name, name);
    assert.equal(bay.best, best);
    assert.equal(bay.tank, tank);
    assert.equal(bay.targets.length, swimmers);
    assert.equal(bay.map.length, 36);
    assert.equal(bay.map[bay.home], "H");
    for (let p = 0; p < 36; p++) {
      if (bay.map[p] === "#") continue;
      assert.equal(bay.cost(p), bay.map[p] === "~" ? 3 : 1);
      for (const q of bay.next(p)) {
        assert.ok(q >= 0 && q < 36);
        assert.equal(Math.abs(q % 6 - p % 6) + Math.abs(Math.floor(q / 6) - Math.floor(p / 6)), 1);
        assert.notEqual(bay.map[q], "#");
      }
    }
  }
});

test("optimal routes are valid, weighted correctly and finish within tank", () => {
  for (let i = 0; i < 4; i++) {
    const bay = chart(i);
    const r = bay.route(bay.home, bay.targets);
    assert.equal(r.fuel, bay.best);
    assert.ok(r.fuel <= bay.tank);
    let pos = bay.home, pending = bay.targets.slice(), fuel = 0;
    for (const q of r.path) {
      assert.ok(bay.next(pos).includes(q), `step ${pos}->${q}`);
      fuel += bay.cost(q);
      pending = pending.filter(p => p !== q);
      pos = q;
    }
    assert.equal(pos, bay.home);
    assert.deepEqual(pending, []);
    assert.equal(fuel, bay.best);
  }
});

test("hints from arbitrary states stay optimal and reachable", () => {
  for (let i = 0; i < 4; i++) {
    const bay = chart(i);
    const r = bay.route(bay.home, bay.targets);
    let pos = bay.home, pending = bay.targets.slice(), spent = 0;
    for (const q of r.path) {
      const from = bay.route(pos, pending);
      assert.equal(from.path[0], q);
      assert.equal(from.fuel, bay.best - spent);
      spent += bay.cost(q);
      pending = pending.filter(p => p !== q);
      pos = q;
    }
  }
});

test("star ratings reward optimal fuel and tolerate two extra", () => {
  const { starsFor } = _test;
  assert.equal(starsFor(16, 16), 3);
  assert.equal(starsFor(15, 16), 3);
  assert.equal(starsFor(17, 16), 2);
  assert.equal(starsFor(18, 16), 2);
  assert.equal(starsFor(19, 16), 1);
  assert.equal(starsFor(26, 26), 3);
  assert.equal(starsFor(28, 26), 2);
});

test("best fuel and best stars are preserved across replays", () => {
  const { recordResult } = _test;
  const db = { rescues: [18, 24], rescueStars: [2, 3] };
  let saves = 0;
  const save = () => saves++;
  assert.equal(recordResult(db, 0, 20, save), false);
  assert.equal(db.rescues[0], 18);
  assert.equal(db.rescueStars[0], 2);
  assert.equal(saves, 0);
  assert.equal(recordResult(db, 0, 16, save), true);
  assert.equal(db.rescues[0], 16);
  assert.equal(db.rescueStars[0], 3);
  assert.equal(saves, 1);
  assert.equal(recordResult(db, 0, 17, save), false);
  assert.equal(db.rescues[0], 16);
  assert.equal(db.rescueStars[0], 3);
  assert.equal(saves, 1);
  assert.equal(recordResult(db, 2, 22, save), true);
  assert.equal(db.rescues[2], 22);
  assert.equal(db.rescueStars[2], 3);
  assert.equal(saves, 2);
  assert.equal(recordResult(db, 3, 28, save), true);
  assert.equal(db.rescues[3], 28);
  assert.equal(db.rescueStars[3], 2);
  assert.equal(saves, 3);
});

test("hint previews show the boat and at most the next three moves", () => {
  const { hintPreview } = _test;
  for (let i = 0; i < 4; i++) {
    const bay = chart(i);
    const r = bay.route(bay.home, bay.targets);
    const preview = hintPreview(bay.home, r.path);
    assert.deepEqual(preview, [bay.home, ...r.path.slice(0, 3)]);
    assert.ok(preview.length <= 4);
  }
  assert.deepEqual(hintPreview(0, [1, 2]), [0, 1, 2]);
  assert.deepEqual(hintPreview(0, []), [0]);
});

test("every bay has matching theme and mission metadata", () => {
  assert.equal(_test.meta.length, 4);
  for (let i = 0; i < 4; i++) {
    const meta = _test.meta[i];
    assert.ok(meta.tag.length > 3);
    assert.ok(meta.brief.length > 30);
    assert.ok(_test.themes[meta.theme]);
  }
  assert.equal(new Set(_test.meta.map(m => m.theme)).size, 4);
});
