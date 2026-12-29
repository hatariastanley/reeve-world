import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { releaseRenderer } from "../games3d/rescue/world.js";

test("releaseRenderer does not force context loss when the context is already lost", () => {
  let disposed = 0, forced = 0, lost = true;
  const renderer = {
    dispose() { disposed++; },
    forceContextLoss() { forced++; },
    getContext() { return { isContextLost: () => lost }; }
  };
  releaseRenderer(renderer);
  assert.equal(disposed, 1);
  assert.equal(forced, 0);
  lost = false;
  releaseRenderer(renderer);
  assert.equal(disposed, 2);
  assert.equal(forced, 1);
});

test("disposeInstanced releases every InstancedMesh buffer in mission, boat and tug trees once", async () => {
  const { disposeInstanced, releaseTexture } = await import("../games3d/rescue/world.js");
  const calls = [];
  const node = (isInstancedMesh, name, children = []) => ({
    isInstancedMesh,
    traverse(fn) { fn(this); for (const c of children) c.traverse(fn); },
    dispose() { calls.push(name); }
  });
  const shared = node(true, "shared");
  const mission = node(false, "mission", [node(true, "gulls"), node(false, "group", [shared])]);
  const boat = node(false, "boat", [shared, node(true, "boatInst")]);
  const tug = node(false, "tug", [node(true, "tugInst")]);
  disposeInstanced([mission, boat, tug, null]);
  assert.deepEqual(calls.sort(), ["boatInst", "gulls", "shared", "tugInst"]);

  let disposed = 0;
  const tex = { image: { data: new Uint8Array(4) }, dispose() { disposed++; } };
  releaseTexture(tex);
  assert.equal(disposed, 1);
  assert.equal(tex.image, null);
  assert.doesNotThrow(() => releaseTexture(null));
});

test("world releases instanced meshes, cloud attributes and shore texture data on reset", () => {
  const src = readFileSync(new URL("../games3d/rescue/world.js", import.meta.url), "utf8");
  assert.match(src, /disposeInstanced\(\[mission, boat, tug\]\)/);
  assert.match(src, /releaseMapTexture\(\);\n\s*mapTex = shoreTexture\(levelIdx, bayObj\)/);
  const cloud = src.slice(src.indexOf("function buildClouds("), src.indexOf("function buildGulls("));
  assert.ok(cloud.indexOf("cloudGeo.dispose()") >= 0 && cloud.indexOf("cloudGeo.dispose()") < cloud.indexOf('cloudGeo.setAttribute("position"'), "old cloud geometry attributes must be disposed before replacement");
  assert.match(src, /function releaseMapTexture\(\)[\s\S]*?releaseTexture\(mapTex\)/);
  assert.match(src, /function dispose\(\) \{\n\s*disposeMission\(\);\n\s*releaseMapTexture\(\);/);
});

test("dolphin target is pushed clear of swimmers and never circles one", async () => {
  const { pushAwayFromSwimmers } = await import("../games3d/rescue/world.js");
  const sim = await import("../games3d/rescue/sim.js");
  const p10 = sim.cellCenter(10), p25 = sim.cellCenter(25);
  const pushed = pushAwayFromSwimmers(p10.x + 3, p10.z - 2, [10, 25], 24);
  assert.ok(Math.hypot(pushed.x - p10.x, pushed.z - p10.z) >= 24 - 1e-6);
  assert.ok(Math.hypot(pushed.x - p25.x, pushed.z - p25.z) >= 24 - 1e-6);
  const far = { x: 0, z: 0 };
  const same = pushAwayFromSwimmers(far.x, far.z, [10], 10);
  assert.ok(Math.hypot(same.x - p10.x, same.z - p10.z) >= 10 - 1e-6);
  const free = pushAwayFromSwimmers(12, 34, [], 24);
  assert.deepEqual(free, { x: 12, z: 34 });
  const src = readFileSync(new URL("../games3d/rescue/world.js", import.meta.url), "utf8");
  assert.match(src, /const nearSwimmer = pending\.some/);
  assert.match(src, /if \(nearSwimmer\) \{ pod\.active = false; pod\.next = 4; dolphins\.count = 0; return; \}/);
  assert.match(src, /pushAwayFromSwimmers\(px, pz, pending, 16\)/);
});
