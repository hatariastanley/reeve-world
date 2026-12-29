import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { wheelGeometry, releaseRenderer } from "../games3d/racer/render.js";
import { PAUSE_ICON } from "../games3d/racer/hud.js";

const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");

test("the player's wheels use the detailed wheel at high and medium quality and the cheap wheel at low", () => {
  const carGeo = { wheelHigh: { name: "high" }, wheelLow: { name: "low" } };
  assert.equal(wheelGeometry(carGeo, 2).player, carGeo.wheelHigh, "high quality uses the detailed player wheel");
  assert.equal(wheelGeometry(carGeo, 1).player, carGeo.wheelHigh, "medium quality uses the detailed player wheel");
  assert.equal(wheelGeometry(carGeo, 0).player, carGeo.wheelLow, "low quality keeps the cheap player wheel");
  for (const q of [0, 1, 2]) assert.equal(wheelGeometry(carGeo, q).rivals, carGeo.wheelLow, `rivals keep the cheap wheel at quality ${q}`);
  const render = read("../games3d/racer/render.js");
  assert.match(render, /new THREE\.InstancedMesh\(carGeo\.wheelLow, wheelMat, 5 \* 4\)/, "five rivals share twenty cheap wheels");
  assert.match(render, /new THREE\.InstancedMesh\(carGeo\.wheelHigh, wheelMat, 4\)/, "the player has four detailed wheels");
  assert.match(render, /playerWheels\.setMatrixAt\(w, dummy\.matrix\)/, "the player's wheel instances are written to the detailed mesh");
  assert.match(render, /wheelMesh\.setMatrixAt\(\(i - 1\) \* 4 \+ w, dummy\.matrix\)/, "rival wheel instances go to the rival mesh");
});

test("the pause button draws vector bars instead of a font glyph", () => {
  assert.match(PAUSE_ICON, /^<svg viewBox="0 0 24 24"/, "the pause icon is an inline SVG");
  assert.equal((PAUSE_ICON.match(/<rect /g) || []).length, 2, "two pause bars");
  assert.match(PAUSE_ICON, /aria-hidden="true"/, "the icon is hidden from screen readers");
  assert.equal(/[\u23f8\u25b6\u23f9\u275a]/.test(PAUSE_ICON), false, "no font pause glyph is used");
  const hud = read("../games3d/racer/hud.js");
  assert.equal(hud.includes("⏸"), false, "the 3D HUD no longer uses the pause character");
  assert.match(hud, /class="r3-pausebtn"[^>]*>\$\{PAUSE_ICON\}<\/button>/, "the 3D pause button renders the vector icon");
  assert.match(hud, /\.r3-pausebtn svg\{[^}]*fill:currentColor/, "the icon takes the button colour");
  const race = read("../race.js");
  assert.equal(race.includes("⏸"), false, "the 2D HUD no longer uses the pause character either");
  assert.match(race, /class="rw-pause-btn"[^>]*><svg viewBox="0 0 24 24"/, "the 2D pause button also draws bars as SVG");
});

test("disposing a lost renderer does not force context loss again", () => {
  let disposed = 0, forced = 0, lost = true;
  const renderer = { dispose() { disposed++; }, forceContextLoss() { forced++; }, getContext() { return { isContextLost: () => lost }; } };
  releaseRenderer(renderer);
  assert.equal(disposed, 1, "resources are disposed");
  assert.equal(forced, 0, "a context that is already lost is not forced to lose again");
  lost = false;
  releaseRenderer(renderer);
  assert.equal(disposed, 2);
  assert.equal(forced, 1, "a live context is released");
  let forcedNoGl = 0;
  releaseRenderer({ dispose() {}, forceContextLoss() { forcedNoGl++; } });
  assert.equal(forcedNoGl, 1, "a renderer without a context getter is still released");
  let forcedThrowing = 0;
  releaseRenderer({ dispose() { throw new Error("gone"); }, forceContextLoss() { forcedThrowing++; }, getContext() { return { isContextLost: () => false }; } });
  assert.equal(forcedThrowing, 1, "a failing dispose still releases the context");
  const render = read("../games3d/racer/render.js");
  assert.match(render, /export function releaseRenderer\(renderer\)/, "the release helper is exported");
  assert.match(render, /releaseRenderer\(renderer\);\s*\n  \}/, "dispose uses the release helper");
  assert.equal(/renderer\.forceContextLoss\(\)/.test(render.replace(/releaseRenderer[\s\S]*?\n\}/, "")), false, "no unguarded forceContextLoss remains in dispose");
});
