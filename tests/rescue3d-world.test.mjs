import test from "node:test";
import assert from "node:assert/strict";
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
