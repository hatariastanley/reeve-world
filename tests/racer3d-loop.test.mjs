import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createSim, PHYS } from "../games3d/racer/sim.js";
import { drivers } from "../games3d/racer/drivers.js";
import { frameSteps, MAX_FRAME, MAX_STEP } from "../games3d/racer/loop.js";

test("the live loop splits a slow frame into bounded substeps and drops only long gaps", () => {
  assert.deepEqual(frameSteps(0.1), [0.05, 0.05], "a 10 fps frame is stepped in full as two 50 ms substeps");
  assert.deepEqual(frameSteps(1 / 60), [1 / 60], "a fast frame is one substep");
  const quarter = frameSteps(MAX_FRAME);
  assert.equal(quarter.length, 5, "a 250 ms frame becomes five substeps");
  assert.ok(quarter.every(d => d > 0 && d <= MAX_STEP + 1e-9), "no substep is longer than 50 ms");
  assert.ok(Math.abs(quarter.reduce((a, b) => a + b, 0) - MAX_FRAME) < 1e-9, "the substeps add up to the whole frame");
  assert.deepEqual(frameSteps(0.3), [], "a gap longer than 250 ms is dropped");
  assert.deepEqual(frameSteps(2), [], "a long tab-switch gap is dropped");
  assert.deepEqual(frameSteps(0), []);
  assert.deepEqual(frameSteps(-1), []);
  assert.deepEqual(frameSteps(NaN), []);
});

test("at 10 fps a live race advances in real time and finishes like a 60 fps race", () => {
  const run = fps => {
    const sim = createSim({ track: "city", wins: 0, seed: 1 });
    const pol = drivers(sim).racingLine;
    let frames = 0, stepped = 0, dropped = 0;
    while (!sim.player.over && frames < 20000) {
      const steps = frameSteps(1 / fps);
      if (!steps.length) dropped++;
      for (const dt of steps) { sim.step(dt, () => pol()); stepped += dt; }
      frames++;
    }
    return { time: sim.player.time, frames, wall: stepped, dropped, over: sim.player.over };
  };
  const fast = run(60), slow = run(10), verySlow = run(4);
  assert.ok(fast.over && slow.over && verySlow.over, "every frame rate finishes the race");
  assert.ok(Math.abs(slow.time - fast.time) / fast.time < 0.005, `10 fps finish ${slow.time.toFixed(2)}s matches 60 fps ${fast.time.toFixed(2)}s`);
  assert.ok(Math.abs(verySlow.time - fast.time) / fast.time < 0.005, `4 fps finish ${verySlow.time.toFixed(2)}s matches 60 fps ${fast.time.toFixed(2)}s`);
  assert.ok(Math.abs(slow.wall - (slow.time + PHYS.COUNTDOWN)) < 0.25, `10 fps steps ${slow.wall.toFixed(2)}s of race time for ${slow.time.toFixed(2)}s of racing plus the countdown`);
  assert.equal(slow.dropped, 0, "no 10 fps frame is dropped");
  assert.equal(slow.frames, Math.ceil(slow.wall * 10), "one frame every 100 ms of wall time");
});

test("main.js uses the frame stepper instead of clamping every frame to 50 ms", () => {
  const main = fs.readFileSync(new URL("../games3d/racer/main.js", import.meta.url), "utf8");
  assert.match(main, /import \{ frameSteps \} from "\.\/loop\.js"/, "the live loop imports the stepper");
  assert.match(main, /const steps = frameSteps\(raw\)/, "the live loop asks for substeps of the elapsed frame");
  assert.match(main, /for \(const step of steps\) \{[\s\S]{0,160}sim\.step\(step, readInput\)/, "every substep steps the simulation");
  assert.equal(/Math\.min\(0\.05, raw\)/.test(main), false, "the old 50 ms cap is gone");
});
