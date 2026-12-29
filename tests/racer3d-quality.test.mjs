import test from "node:test";
import assert from "node:assert/strict";
import { createQualityController, PROMOTE_MAX, PROMOTE_RETRY } from "../games3d/racer/quality.js";

function simulate(level, fpsAt, seconds, step = 1) {
  const changes = [];
  let clock = 0, prev = level;
  const ctrl = createQualityController({ level, apply: q => { changes.push({ q, at: clock, from: prev }); prev = q; } });
  const run = () => {
    while (clock < seconds) {
      const fps = fpsAt(ctrl.quality);
      const dt = Math.min(1 / fps, seconds - clock);
      clock += dt;
      ctrl.frame(dt);
    }
  };
  run();
  const ups = [], downs = [];
  for (const c of changes) (c.q > c.from ? ups : downs).push(c.at);
  return { ctrl, changes, ups, downs, clock };
}

test("60 fps at medium and 20 fps at high settles at medium with a growing cooldown", () => {
  const { ctrl, ups, downs } = simulate(2, q => q === 2 ? 20 : 60, 180);
  assert.equal(ctrl.quality, 1, "after 3 minutes the game sits at medium");
  assert.ok(downs.length >= 2 && downs[0] < 2, "the slow high setting is demoted straight away");
  assert.ok(ups.length >= 2, "a fast medium setting is tried at high again");
  assert.ok(ups.length <= 6, `high is retried only a handful of times in 3 minutes (${ups.length})`);
  const gaps = ups.slice(1).map((t, i) => t - ups[i]);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1] * 1.3, `each failed promotion waits longer than the last (${gaps.map(g => g.toFixed(1)).join(", ")})`);
  assert.ok(gaps[gaps.length - 1] >= PROMOTE_MAX * 0.9, `the retry wait grows to the cap (${gaps[gaps.length - 1].toFixed(1)}s)`);
  assert.ok(ctrl.retryWait === PROMOTE_MAX, "the retry wait is capped");
  let highTime = 0;
  for (let i = 0; i < ups.length; i++) highTime += (downs.find(t => t > ups[i]) ?? 180) - ups[i];
  assert.ok(highTime < 25, `the slow high setting is only held briefly (${highTime.toFixed(1)}s of 180s)`);
});

test("a steady 60 fps machine climbs from low to high and stays there", () => {
  const { ctrl, ups, downs } = simulate(0, () => 60, 30);
  assert.equal(ctrl.quality, 2, "a fast machine reaches high");
  assert.equal(downs.length, 0, "no demotions at a steady 60 fps");
  assert.equal(ups.length, 2, "low promotes to medium and medium promotes to high");
  assert.ok(ups[1] > ups[0], "each promotion needs its own cooldown and streak");
});

test("a slow machine drops to low and stays there, and a steady machine recovers afterwards", () => {
  const slow = simulate(2, () => 20, 20);
  assert.equal(slow.ctrl.quality, 0, "20 fps everywhere drops all the way to low");
  assert.equal(slow.ups.length, 0, "a slow machine never promotes");
  let fast = false;
  const recovered = simulate(2, q => fast ? 60 : (q === 2 ? 20 : 60), 60);
  assert.equal(recovered.ctrl.quality, 1);
  fast = true;
  const ctrl = recovered.ctrl;
  for (let i = 0; i < 60 * 60; i++) ctrl.frame(1 / 60);
  assert.equal(ctrl.quality, 2, "once high can hold 60 fps the game promotes back to high");
});

test("the first failed promotion already waits longer than the base retry", () => {
  const { ctrl, ups } = simulate(2, q => q === 2 ? 20 : 60, 30);
  assert.ok(ctrl.retryWait >= PROMOTE_RETRY, "a failed promotion sets a retry wait");
  assert.ok(ups.length >= 2 && ups[1] - ups[0] >= PROMOTE_RETRY, `the second promotion waits for the retry cooldown (${(ups[1] - ups[0]).toFixed(1)}s)`);
});
