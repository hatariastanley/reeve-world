import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { startPausedFor } from "../games3d/racer/main.js";

test("a race that loads while the window is unfocused or hidden starts paused", () => {
  assert.equal(startPausedFor({ hidden: false, hasFocus: () => true }), false, "visible and focused starts running");
  assert.equal(startPausedFor({ hidden: false, hasFocus: () => false }), true, "an unfocused window starts paused");
  assert.equal(startPausedFor({ hidden: true, hasFocus: () => true }), true, "a hidden tab starts paused");
  assert.equal(startPausedFor({ hidden: true, hasFocus: () => false }), true);
  assert.equal(startPausedFor({ hidden: false }), false, "a document without hasFocus counts as focused");
  assert.equal(startPausedFor(null), false);
});

test("main.js pauses at start with the pause card and resumes normally", () => {
  const main = fs.readFileSync(new URL("../games3d/racer/main.js", import.meta.url), "utf8");
  assert.match(main, /export function startPausedFor\(doc\)/, "the start-paused decision is a pure helper");
  assert.match(main, /if \(startPausedFor\(document\)\) pause\(true\);\s*\n\s*else raf = requestAnimationFrame\(loop\);/, "an unattended start pauses before the loop runs");
  assert.match(main, /hud\.setPaused\(onPause\)/, "the pause card is shown");
  assert.match(main, /hud\.renderGoals\(pauseGoalsFor\(track, records, p\)\)/, "the pause card lists the goals");
  assert.match(main, /on\(hud\.el\.resume, "click", \(\) => pause\(false\)\)/, "the resume button resumes");
  assert.match(main, /if \(k === "p" \|\| k === "P" \|\| k === "Escape"\) \{ if \(e\.repeat\) return; e\.preventDefault\(\); pause\(!paused\); return; \}/, "P toggles pause and resume");
  assert.match(main, /if \(paused\) \{ if \(k === "Enter" \|\| k === " "\) \{ e\.preventDefault\(\); pause\(false\); \} return; \}/, "Enter or Space resumes the pause card");
});
