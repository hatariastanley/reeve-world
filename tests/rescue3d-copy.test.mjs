import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.window = globalThis;
await import("../rescue.js");
const { C3D_META, c3dMeta, planSummary } = await import("../games3d/rescue/copy.js");

const BANNED = [
  /\bwind\s*\d+\s*kn\b/i,
  /\bvisibility\b/i,
  /\bbreakers\b/i,
  /before the tide turns/i,
  /\blegs\b/i,
  /hint\s*\+\s*3/i
];

test("3D mission copy uses plain age-8 words and leaves the 2D copy untouched", () => {
  assert.equal(C3D_META.length, 4);
  for (const m of C3D_META) {
    for (const line of [...m.conditions, m.brief]) {
      for (const re of BANNED) assert.doesNotMatch(line, re, `3D copy still says: ${line}`);
    }
  }
  const meta2d = RESCUE._test.meta;
  assert.ok(meta2d[0].conditions.includes("Wind 4 kn"));
  assert.ok(meta2d[0].brief.includes("before the tide turns"));
  assert.ok(meta2d[2].brief.includes("breakers"));
  const m = c3dMeta(0, meta2d[0]);
  assert.equal(m.theme, meta2d[0].theme);
  assert.equal(m.tag, meta2d[0].tag);
  assert.deepEqual(m.conditions, C3D_META[0].conditions);
  assert.equal(m.brief, C3D_META[0].brief);
});

test("3D plan sum reads like a subtraction and the page drops the cost-like hint label", () => {
  assert.equal(planSummary(22, 16, 6).text, "Tank 22 - course 16 = 6 left");
  assert.equal(planSummary(22, 24, -2).text, "Tank 22 - course 24 = need 2 more");
  assert.equal(planSummary(22, 16, 6).ok, true);
  assert.equal(planSummary(22, 24, -2).ok, false);
  const main = readFileSync(new URL("../games3d/rescue/main.js", import.meta.url), "utf8");
  assert.doesNotMatch(main, /Hint\s*\+\s*3/);
  assert.doesNotMatch(main, /adds 3 legs/);
  assert.doesNotMatch(main, /this course/);
  assert.match(main, /from "\.\/copy\.js"/);
});
