import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { finish3DResult } from "../games3d/racer/goals.js";

const flush = () => new Promise(r => setImmediate(r));
const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

function fakeElement(id) {
  return {
    id, innerHTML: "", textContent: "", open: false, hidden: false, dataset: {}, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, appendChild() {}, remove() {}, focus() {}, blur() {}, click() {},
    insertAdjacentHTML() {}, setAttribute() {}, getAttribute() { return null; }, matches() { return false; }, closest() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; }
  };
}

function env({ races = {}, lock = false } = {}) {
  const ids = {};
  const winListeners = {}, docListeners = {};
  const on = (map, type, fn) => { (map[type] ||= []).push(fn); };
  const store = { data: { "reeves-world": JSON.stringify({ lock, races }) }, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); }, removeItem(k) { delete this.data[k]; } };
  const doc = {
    hidden: false, hasFocus: () => true, body: fakeElement("body"), documentElement: fakeElement("html"),
    getElementById: id => ids[id] ||= fakeElement(id),
    createElement(tag) {
      return {
        tagName: String(tag).toUpperCase(), innerHTML: "", width: 0, height: 0,
        getContext(kind) { return kind === "webgl2" ? { getExtension: () => ({ loseContext() {} }) } : null; },
        addEventListener() {}, removeEventListener() {}, appendChild() {}, remove() {}, focus() {}, setAttribute() {}, querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; }, matches() { return false; }
      };
    },
    addEventListener: (type, fn) => on(docListeners, type, fn), removeEventListener() {},
    querySelector() { return null; }, querySelectorAll() { return []; }
  };
  const history = { state: null, pushState(s) { this.state = s; }, replaceState(s) { this.state = s; }, back() {}, go() {} };
  const sandbox = {
    document: doc, localStorage: store, history, location: { search: "", replace() {} },
    performance: { now: () => Date.now() }, console, URLSearchParams, Date, Math, JSON,
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, scrollTo() {},
    addEventListener: (type, fn) => on(winListeners, type, fn), removeEventListener() {}, matchMedia: () => ({ matches: false }),
    STORIES: [
      { id: "s1", topic: "cars", emoji: "🚗", title: "A Car Story", hook: "Vroom.", tags: [], pages: [["Go", "A car goes."]], quiz: [{ q: "?", a: ["x", "y", "z"], page: 0 }] },
      { id: "s2", topic: "space", emoji: "🚀", title: "A Space Story", hook: "Zoom.", tags: [], pages: [["Up", "A rocket flies."]], quiz: [{ q: "?", a: ["x", "y", "z"], page: 0 }] }
    ],
    GEO: {}, CREDITS: {},
    MATH_GAME: { clean: v => v || { level: 0, best: 0, stars: 0, rounds: 0, correct: 0, answered: 0 }, stop() {}, start() {}, LEVELS: [] },
    SCIENCE_LAB: { clean: v => v || {}, stop() {}, summary: () => "", start() {} },
    HIDEOUT_GAME: { clean: v => v || {}, stop() {}, refresh() {}, summary: () => "", start() {} },
    READER: { stop() {}, play() {}, controls() { return () => {}; } },
    ESCAPE: { ROOMS: {}, start() {} }, RESCUE: { start() {} }
  };
  sandbox.window = sandbox;
  for (const file of ["race.js", "progress.js", "play-time.js", "games3d/loader.js", "app.js"]) vm.runInNewContext(read(file), sandbox, { filename: file });
  const evt = extra => ({
    altKey: false, ctrlKey: false, metaKey: false, repeat: false, preventDefault() {},
    target: { matches: () => false, closest: () => null }, ...extra
  });
  return {
    sandbox, ids, store,
    click(what, id) {
      const b = { dataset: { do: what, id }, closest: sel => sel === "[data-do]" ? b : null, setAttribute() {}, focus() {} };
      for (const fn of docListeners.click || []) fn(evt({ target: { closest: sel => sel === "[data-do]" ? b : null, matches: () => false } }));
    },
    key(key, extra = {}) {
      for (const fn of (winListeners.keydown || []).slice()) fn(evt({ key, ...extra }));
    },
    fireWindow(type, data) { for (const fn of (winListeners[type] || []).slice()) fn(data); }
  };
}

test("track cards use short rivals wording that fits on one line, and the 3D menu shows 3D targets and bests", () => {
  const e = env({ races: { city: { best: 47.5, best3d: 80.2, wins: 2 } } });
  e.click("app", "race");
  const html = e.ids.app.innerHTML;
  assert.match(html, /Three real 3D circuits/, "the 3D menu explains the 3D circuits");
  assert.match(html, /3D · Best 80\.2s · Rivals 3 of 4/, "a 3D best is shown with the short rivals label");
  assert.match(html, /3D · Target 84s · Rivals 1 of 4/, "the 3D target is shown with the short rivals label");
  assert.equal(/Rivals level/.test(html), false, "the long rivals wording that wrapped is gone");
  assert.ok([...html.matchAll(/<span>([^<]*Rivals[^<]*)<\/span>/g)].every(m => m[1].length <= 32), "every card line is short enough to stay on one line");
});

test("after a 3D fallback the race menu remembers the 2D mode for the rest of the page session", async () => {
  const e = env({ races: { city: { best: 47.5, best3d: 80 } } });
  e.click("app", "race");
  assert.match(e.ids.app.innerHTML, /3D · Best 80s · Rivals 1 of 4/);
  let started = 0, opts = null;
  e.sandbox.RACE.start = (root, o) => { started++; opts = o; return () => {}; };
  e.sandbox.GAMES3D._load = async () => { throw new Error("blocked"); };
  e.click("race", "city");
  await flush(); await flush();
  assert.equal(started, 1, "the 2D fallback ran once");
  assert.ok(opts && typeof opts.done === "function");
  e.click("app", "race");
  const html = e.ids.app.innerHTML;
  assert.equal(/Three real 3D circuits/.test(html), false, "the 3D explanation is gone after the fallback");
  assert.equal(/3D ·/.test(html), false, "no card claims to be 3D after the fallback");
  assert.match(html, /Best 47\.5s · Rivals 1 of 4/, "the 2D best is shown");
  assert.match(html, /Target 47s · Rivals 1 of 4/, "the 2D target is shown");
  e.click("race", "city");
  await flush(); await flush();
  assert.equal(started, 2, "the next race goes straight to the 2D game");
});

test("P pauses the loader while a race is loading and does not double-handle once the race runs", async () => {
  const e = env();
  let resolveLoad;
  e.sandbox.GAMES3D._load = () => new Promise(r => { resolveLoad = r; });
  const log = [];
  e.click("app", "race");
  e.click("race", "city");
  await flush();
  e.key("p");
  assert.deepEqual(log, [], "nothing is running yet");
  let paused = false;
  const stop = () => log.push("stop");
  stop.pause = () => { log.push("pause"); paused = true; };
  stop.resume = () => { log.push("resume"); paused = false; };
  stop.toggle = () => { log.push("toggle"); paused = !paused; };
  const mod = { start: async () => {
    e.sandbox.window.addEventListener("keydown", ev => {
      if (ev.key === "p" || ev.key === "P" || ev.key === "Escape") { ev.preventDefault(); log.push("race-key"); paused = !paused; }
    });
    return stop;
  } };
  resolveLoad(mod);
  await flush(); await flush();
  assert.deepEqual(log, ["pause"], "the race module starts paused from the P press during loading");
  assert.equal(paused, true);
  e.key("p");
  assert.deepEqual(log, ["pause", "race-key"], "the running race handles P once and the shell stays out of the way");
  assert.equal(paused, false);
});

test("a 2D finish commits into the latest stored record when it arrives", async () => {
  const e = env({ races: { city: { best: 46, races: 1, wins: 0, bestPlace: 2, stars: 8, turboUses: 1, cleanRaces: 0, medal: "silver", goals: { finish: true } } } });
  let opts = null;
  e.sandbox.RACE.start = (root, o) => { opts = o; return () => {}; };
  e.sandbox.GAMES3D._load = async () => { throw new Error("blocked"); };
  e.click("app", "race");
  e.click("race", "city");
  await flush(); await flush();
  const snapshot = JSON.parse(e.store.data["reeves-world"]).races;
  const result = { track: "city", place: 1, time: 47, stars: 15, turboUses: 2, conesHit: 0, medal: "gold" };
  result.goals = e.sandbox.RACE.goalsFor("city", snapshot, result);
  result.newGoals = result.goals.filter(g => g.done && !snapshot.city.goals[g.id]).map(g => g.id);
  result.record = e.sandbox.RACE.mergeRecord(snapshot.city, result);
  result.commit = latest => e.sandbox.RACE.commitRecord(latest, result);
  const saved = JSON.parse(e.store.data["reeves-world"]);
  saved.races.city = { best: 44, races: 2, wins: 1, bestPlace: 1, stars: 12, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { finish: true, win: true, clean: true } };
  e.store.data["reeves-world"] = JSON.stringify(saved);
  e.fireWindow("storage", { key: "reeves-world" });
  opts.done(result);
  const committed = JSON.parse(e.store.data["reeves-world"]).races.city;
  assert.equal(committed.best, 44, "the other tab's faster 2D best is kept");
  assert.equal(committed.races, 3, "this race counts on top of the other tab's race");
  assert.equal(committed.wins, 2, "this win counts on top of the other tab's win");
  assert.equal(committed.medal, "gold");
  assert.ok(committed.goals.finish && committed.goals.win && committed.goals.clean, "goals from both tabs are kept");
  assert.ok(committed.goals.time, "this race's new goal is saved");
  assert.match(e.ids.app.innerHTML, /1st place/);
});

test("a 3D finish commits into the latest stored record when the done callback fires", async () => {
  const e = env({ races: { city: { best: 45, best3d: 84, races: 1, wins: 0, bestPlace: 2, stars: 10, turboUses: 1, cleanRaces: 0, medal: "silver", goals: { finish: true } } } });
  let args3d = null;
  e.sandbox.GAMES3D._load = async () => ({ start: async (root, a) => { args3d = a; return () => {}; } });
  e.click("app", "race");
  e.click("race", "city");
  await flush(); await flush();
  assert.ok(args3d && typeof args3d.done === "function");
  const snapshot = { city: JSON.parse(e.store.data["reeves-world"]).races.city };
  const result = finish3DResult("city", snapshot, { place: 1, time: 82.5, stars: 20, turboUses: 3, conesHit: 0 }, { offroadTime: 0, topSpeed: 0, passes: 2 });
  const saved = JSON.parse(e.store.data["reeves-world"]);
  saved.races.city = { best: 42, best3d: 79.5, races: 2, wins: 1, bestPlace: 1, stars: 24, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { finish: true, win: true, clean: true } };
  e.store.data["reeves-world"] = JSON.stringify(saved);
  e.fireWindow("storage", { key: "reeves-world" });
  args3d.done(result);
  const committed = JSON.parse(e.store.data["reeves-world"]).races.city;
  assert.equal(committed.best, 42, "the other tab's 2D best is kept");
  assert.equal(committed.best3d, 79.5, "the other tab's faster 3D best is kept");
  assert.equal(committed.bestPlace, 1);
  assert.equal(committed.races, 3);
  assert.equal(committed.wins, 2);
  assert.equal(committed.medal, "gold");
  assert.deepEqual(committed.goals, { finish: true, podium: true, win: true, time: true, stars: true, clean: true, turbo: true }, "goals from both tabs are kept");
});

test("an unfinished 3D race shows encouraging results and saves no best time, finish, clean or time goal", async () => {
  const e = env({ races: { city: { best: 45, best3d: 81, races: 2, wins: 1, bestPlace: 1, stars: 20, turboUses: 2, cleanRaces: 1, medal: "gold", goals: { win: true } } } });
  let args3d = null;
  e.sandbox.GAMES3D._load = async () => ({ start: async (root, a) => { args3d = a; return () => {}; } });
  e.click("app", "race");
  e.click("race", "city");
  await flush(); await flush();
  const records = JSON.parse(e.store.data["reeves-world"]).races;
  const result = finish3DResult("city", records, { place: 6, time: 120.2, stars: 14, turboUses: 3, conesHit: 0, unfinished: true }, {});
  args3d.done(result);
  const html = e.ids.app.innerHTML;
  assert.match(html, /Nice effort! You kept going to the end\./, "the results are encouraging");
  assert.equal(/New best/i.test(html), false, "an unfinished race never claims a new best");
  assert.equal(/Your best 3D time is/.test(html), false, "no stale best line for an unfinished race");
  const rec = JSON.parse(e.store.data["reeves-world"]).races.city;
  assert.equal(rec.best, 45, "the 2D best is untouched");
  assert.equal(rec.best3d, 81, "the 3D best is untouched");
  assert.equal(rec.races, 3, "the unfinished race counts as a race");
  assert.equal(rec.wins, 1, "the unfinished race is not a win");
  assert.equal(rec.medal, "gold", "the best medal is kept");
  assert.equal(rec.cleanRaces, 1, "an unfinished race is not counted as a clean race");
  assert.equal(rec.goals.time, undefined, "no time goal is saved");
  assert.equal(rec.goals.finish, undefined, "no finish goal is saved");
  assert.equal(rec.goals.clean, undefined, "no clean goal is saved even with zero cones");
  assert.equal(rec.goals.stars, true, "the stars goal is saved");
  assert.equal(rec.goals.turbo, true, "the turbo goal is saved");
});
