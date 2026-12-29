import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
globalThis.innerWidth = 1000;
await import("../escape.js");

function fakeRoot() {
  const els = new Map();
  const el = key => {
    if (!els.has(key)) els.set(key, {
      innerHTML: "", attrs: {}, focused: false,
      setAttribute(k, v) { this.attrs[k] = String(v); },
      removeAttribute(k) { delete this.attrs[k]; },
      focus() { this.focused = true; },
      scrollIntoView() {},
      closest() { return null; }
    });
    return els.get(key);
  };
  return {
    innerHTML: "",
    els,
    querySelector(sel) {
      if (sel === "#say") return el("#say");
      if (sel === ".bag") return el(".bag");
      const m = /^\[data-spot="(.+)"\]$/.exec(sel);
      if (m) return el(`spot:${m[1]}`);
      if (sel === "[data-type]") return el("type");
      return null;
    },
    onclick: null, onkeydown: null
  };
}

test("a live room adopts clues found in another tab without closing its panel", () => {
  const root = fakeRoot();
  const saved = [];
  const room = ESCAPE.start(root, "pyramid", () => {}, { hints: 0, solved: ["torch"] }, data => saved.push(data));
  const say = root.querySelector("#say");
  say.innerHTML = "<p>open panel</p>";
  assert.equal(room.adopt({ hints: 2, solved: ["torch", "sphinx"] }), true);
  assert.equal(say.innerHTML, "<p>open panel</p>");
  assert.equal(root.querySelector('[data-spot="sphinx"]').attrs["aria-disabled"], "true");
  assert.match(root.querySelector(".bag").innerHTML, /snake, cat, bird/);
  assert.equal(room.adopt({ hints: 1, solved: [] }), false);
  assert.equal(room.adopt(undefined), false);
  root.onclick({ target: { closest: sel => sel === "[data-spot]" ? { dataset: { spot: "wall" } } : null } });
  assert.deepEqual(saved.at(-1), { hints: 2, solved: ["torch", "sphinx", "wall"] });
});
