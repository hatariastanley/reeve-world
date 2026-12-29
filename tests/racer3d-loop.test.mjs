import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createSim, PHYS } from "../games3d/racer/sim.js";
import { drivers } from "../games3d/racer/drivers.js";
import { frameSteps, createFrameClock, MAX_FRAME, MAX_STEP } from "../games3d/racer/loop.js";

const sum = steps => steps.reduce((a, b) => a + b, 0);

test("a slow frame is split into bounded substeps and always advances up to 250 ms", () => {
  assert.deepEqual(frameSteps(0.1), [0.05, 0.05], "a 10 fps frame is stepped in full as two 50 ms substeps");
  assert.deepEqual(frameSteps(1 / 60), [1 / 60], "a fast frame is one substep");
  const quarter = frameSteps(MAX_FRAME);
  assert.equal(quarter.length, 5, "a 250 ms frame becomes five substeps");
  assert.ok(quarter.every(d => d > 0 && d <= MAX_STEP + 1e-9), "no substep is longer than 50 ms");
  assert.ok(Math.abs(sum(quarter) - MAX_FRAME) < 1e-9, "the substeps add up to the whole frame");
  for (const slow of [0.3, 1, 5, 60]) {
    const steps = frameSteps(slow);
    assert.equal(steps.length, 5, `a ${slow}s frame becomes five substeps`);
    assert.ok(Math.abs(sum(steps) - MAX_FRAME) < 1e-9, `a ${slow}s frame advances 250 ms instead of freezing`);
  }
  assert.deepEqual(frameSteps(0), []);
  assert.deepEqual(frameSteps(-1), []);
  assert.deepEqual(frameSteps(NaN), []);
});

test("below 4 fps the race and countdown still advance instead of freezing", () => {
  const run = frameSeconds => {
    const sim = createSim({ track: "city", wins: 0, seed: 1 });
    const pol = drivers(sim).racingLine;
    let frames = 0;
    while (!sim.player.over && frames < 20000) {
      for (const dt of frameSteps(frameSeconds)) sim.step(dt, () => pol());
      frames++;
    }
    return { time: sim.player.time, frames, over: sim.player.over };
  };
  const half = run(0.5);
  assert.ok(half.over, "a race still finishes at 2 fps");
  assert.ok(Math.abs(half.time - (half.frames * MAX_FRAME - PHYS.COUNTDOWN)) < 0.2, `2 fps advances 250 ms per frame (${half.time.toFixed(2)}s over ${half.frames} frames)`);
  const one = run(1);
  assert.ok(one.over, "a race still finishes at 1 fps");
  assert.ok(Math.abs(one.time - (one.frames * MAX_FRAME - PHYS.COUNTDOWN)) < 0.2, `1 fps advances 250 ms per frame (${one.time.toFixed(2)}s over ${one.frames} frames)`);
  assert.ok(one.time > 70, `the 1 fps race took real race time (${one.time.toFixed(1)}s)`);
});

test("at 10 fps a live race advances in real time and finishes like a 60 fps race", () => {
  const run = fps => {
    const sim = createSim({ track: "city", wins: 0, seed: 1 });
    const pol = drivers(sim).racingLine;
    let frames = 0, stepped = 0;
    while (!sim.player.over && frames < 20000) {
      const steps = frameSteps(1 / fps);
      for (const dt of steps) { sim.step(dt, () => pol()); stepped += dt; }
      frames++;
    }
    return { time: sim.player.time, frames, wall: stepped, over: sim.player.over };
  };
  const fast = run(60), slow = run(10);
  assert.ok(fast.over && slow.over);
  assert.ok(Math.abs(slow.time - fast.time) / fast.time < 0.005, `10 fps finish ${slow.time.toFixed(2)}s matches 60 fps ${fast.time.toFixed(2)}s`);
  assert.ok(Math.abs(slow.wall - (slow.time + PHYS.COUNTDOWN)) < 0.25, `10 fps steps ${slow.wall.toFixed(2)}s of race time for ${slow.time.toFixed(2)}s of racing plus the countdown`);
  assert.equal(slow.frames, Math.ceil(slow.wall * 10), "one frame every 100 ms of wall time");
});

test("resuming resets the frame clock so a pause never causes a jump", () => {
  const clock = createFrameClock();
  assert.deepEqual(clock.steps(1000), [], "the first frame after a reset advances nothing");
  assert.deepEqual(clock.steps(1100), [0.05, 0.05], "a 100 ms frame advances 100 ms");
  assert.deepEqual(clock.steps(1400), frameSteps(0.3), "a 300 ms frame advances 250 ms");
  clock.reset();
  assert.deepEqual(clock.steps(11400), [], "the first frame after a 10 s pause advances nothing");
  assert.deepEqual(clock.steps(11500), [0.05, 0.05], "the race picks up at normal speed after resume");
  const sim = createSim({ track: "city", wins: 0, seed: 1 });
  for (let i = 0; i < 200; i++) for (const dt of clock.steps(11500 + i * 100)) sim.step(dt, { steer: 0, brake: false, turbo: false });
  const before = sim.raceTime;
  clock.reset();
  assert.deepEqual(clock.steps(100000), [], "a long pause is never fed to the simulation");
  assert.equal(sim.raceTime, before, "the race clock does not jump across the pause");
  for (const dt of clock.steps(100100)) sim.step(dt, { steer: 0, brake: false, turbo: false });
  assert.ok(Math.abs(sim.raceTime - before - 0.1) < 1e-6, "after resume the race advances one frame");
});

test("main.js uses the frame clock and resets it on resume instead of clamping to 50 ms", () => {
  const main = fs.readFileSync(new URL("../games3d/racer/main.js", import.meta.url), "utf8");
  assert.match(main, /import \{ createFrameClock \} from "\.\/loop\.js"/, "the live loop imports the frame clock");
  assert.match(main, /const frameClock = createFrameClock\(\)/, "the live loop keeps a frame clock");
  assert.match(main, /const steps = frameClock\.steps\(now\)/, "the live loop asks the clock for substeps");
  assert.match(main, /for \(const step of steps\) \{[\s\S]{0,160}sim\.step\(step, readInput\)/, "every substep steps the simulation");
  assert.match(main, /function pause\(onPause\) \{[\s\S]{0,900}frameClock\.reset\(\)/, "resuming resets the frame clock");
  assert.equal(/Math\.min\(0\.05, raw\)/.test(main), false, "the old 50 ms cap is gone");
  assert.equal(/frameSteps\(raw\)/.test(main), false, "main no longer drops frames itself");
});
