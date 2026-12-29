import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../games3d/rescue/style.css", import.meta.url), "utf8");

function ruleFor(selector, start = 0) {
  const idx = css.indexOf(selector + "{", start);
  assert.ok(idx >= 0, `missing rule ${selector}`);
  return css.slice(idx, css.indexOf("}", idx) + 1);
}
function zIndex(selector) {
  const m = ruleFor(selector).match(/z-index:(\d+)/);
  assert.ok(m, `${selector} has no z-index`);
  return Number(m[1]);
}

test("mission tabs sit above the plan overlay so every mission stays clickable from the first chart", () => {
  assert.ok(zIndex(".c3d-top") > zIndex(".c3d-plan"), "top bar must stack above the plan overlay");
  assert.ok(zIndex(".c3d-top") > zIndex(".c3d-hud"), "top bar must stack above the HUD");
});

test("phone layout stacks the top bar and fits the plan card with sum and Set sail visible", () => {
  const mq = css.indexOf("@media (max-width:560px)");
  assert.ok(mq >= 0, "missing phone breakpoint");
  const block = css.slice(mq, css.indexOf("@media", mq + 1));
  assert.match(block, /\.c3d-top\{flex-direction:column/);
  assert.match(block, /\.c3d-plan\{padding:(\d+)px/);
  const padTop = Number(block.match(/\.c3d-plan\{padding:(\d+)px/)[1]);
  assert.ok(padTop >= 90, `plan padding-top ${padTop} would sit under the two-row top bar`);
  assert.match(block, /\.c3d-plan-card\{[^}]*overflow:auto/);
  assert.match(block, /\.c3d-plan-left,\.c3d-plan-right\{display:contents\}/);
  const sumOrder = Number(block.match(/\.c3d-sum\{[^}]*order:(\d+)/)[1]);
  const chartOrder = Number(block.match(/\.c3d-chart\{[^}]*order:(\d+)/)[1]);
  const btnsOrder = Number(block.match(/\.c3d-plan-btns\{[^}]*order:(\d+)/)[1]);
  assert.ok(sumOrder < chartOrder && chartOrder < btnsOrder, "sum and Set sail must come before the long lower content");
  assert.match(block, /\.c3d-btn\.primary\{[^}]*min-height:40px/);
});
