import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.window = globalThis;
await import("../rescue.js");
const { createSim } = await import("../games3d/rescue/sim.js");
const { createActivity, createQualityGovernor, frameDelta } = await import("../games3d/rescue/runtime.js");

test("blur suspends the game and focus resumes it independently of visibility and pause dialog", () => {
  const events = [];
  const a = createActivity({ focused: true, hidden: false, onRun: () => events.push("run"), onSuspend: () => events.push("suspend") });
  assert.equal(a.running, true);
  a.setFocused(false);
  assert.equal(a.running, false);
  assert.deepEqual(events, ["suspend"]);
  a.setFocused(true);
  assert.equal(a.running, true);
  assert.deepEqual(events, ["suspend", "run"]);

  a.setHidden(true);
  assert.equal(a.running, false);
  a.setFocused(false);
  a.setFocused(true);
  assert.equal(a.running, false, "focus must not resume while the tab is hidden");
  assert.deepEqual(events, ["suspend", "run", "suspend"]);
  a.setHidden(false);
  assert.equal(a.running, true);
  assert.deepEqual(events, ["suspend", "run", "suspend", "run"]);

  a.setPaused(true);
  assert.equal(a.running, false);
  a.setFocused(false);
  a.setFocused(true);
  assert.equal(a.running, false, "focus must not resume while paused");
  a.setHidden(true);
  a.setHidden(false);
  assert.equal(a.running, false);
  a.setPaused(false);
  assert.equal(a.running, true);

  a.setDialogOpen(true);
  assert.equal(a.running, false);
  a.setFocused(false);
  a.setFocused(true);
  assert.equal(a.running, false, "focus must not resume while the pause dialog is open");
  a.setPaused(true);
  a.setPaused(false);
  assert.equal(a.running, false);
  a.setDialogOpen(false);
  assert.equal(a.running, true);
});

test("quality governor grows cooldown after a failed promotion instead of oscillating", () => {
  const g = createQualityGovernor({ initial: 1 });
  let res = g.evaluate(60, 1.2);
  for (let i = 0; i < 3; i++) res = g.evaluate(60, 1.2);
  assert.equal(res.action, "promote");
  assert.equal(g.quality, 2);

  res = g.evaluate(20, 1.2);
  assert.equal(res.action, "demote");
  assert.equal(g.quality, 1);
  const firstCooldown = g.cooldown;
  assert.ok(firstCooldown >= 8, `expected cooldown after failed promotion, got ${firstCooldown}`);

  for (let i = 0; i < 3; i++) {
    res = g.evaluate(60, 1.2);
    assert.notEqual(res.action, "promote", "must not retry high while cooldown is active");
  }
  assert.ok(g.cooldown > 0);

  let promoted = false;
  for (let i = 0; i < 14; i++) {
    res = g.evaluate(60, 1.2);
    if (res.action === "promote") { promoted = true; break; }
  }
  assert.equal(promoted, true, "promotion should resume after cooldown expires");
  assert.equal(g.quality, 2);

  res = g.evaluate(20, 1.2);
  assert.equal(res.action, "demote");
  assert.ok(g.cooldown > firstCooldown, `cooldown should grow: ${g.cooldown} vs ${firstCooldown}`);
  assert.equal(g.failedPromotions, 2);
});

test("10 fps frames advance simulation in real time and gaps over 250 ms are dropped", () => {
  assert.equal(frameDelta(0.1), 0.1);
  assert.equal(frameDelta(0.25), 0.25);
  assert.equal(frameDelta(0.5), 0.25);
  assert.equal(frameDelta(5), 0.25);

  const slowFrames = Array.from({ length: 10 }, () => frameDelta(0.1));
  assert.ok(Math.abs(slowFrames.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const run = steps => {
    const s = createSim(0);
    for (const dt of steps) s.step(dt, { throttle: 1 });
    return s;
  };
  const slow = run(slowFrames);
  const fast = run(Array.from({ length: 60 }, () => frameDelta(1 / 60)));
  assert.ok(Math.abs(slow.time - 1) < 1e-6, `10 fps sim time ${slow.time}`);
  assert.ok(Math.abs(fast.time - 1) < 1e-6);
  assert.ok(Math.abs(slow.z - fast.z) < 1e-6, `10 fps distance ${slow.z} vs 60 fps ${fast.z}`);
  assert.ok(Math.abs(slow.fuelBurned - fast.fuelBurned) < 1e-6);
  assert.ok(125 - slow.z > 1.5, "boat should travel at real speed for one second at 10 fps");
});

test("main wires blur/focus, quality governor and frame delta into the loop", () => {
  const main = readFileSync(new URL("../games3d/rescue/main.js", import.meta.url), "utf8");
  assert.match(main, /on\(window,\s*"blur",\s*onBlur\)/);
  assert.match(main, /on\(window,\s*"focus",\s*onFocus\)/);
  assert.match(main, /activity\.setFocused\(false\)/);
  assert.match(main, /activity\.setFocused\(true\)/);
  assert.match(main, /audio\.suspend\(\)/);
  assert.match(main, /audio\.resume\(\)/);
  assert.match(main, /qualityGov\.evaluate\(/);
  assert.match(main, /frameDelta\(raw\)/);
});
