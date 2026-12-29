import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync(new URL("../games3d/loader.js", import.meta.url), "utf8");
const flush = () => new Promise(r => setImmediate(r));

function loader({ webgl2 = true } = {}) {
  const calls = { create: 0, lose: 0 };
  const sandbox = {
    document: {
      createElement() {
        calls.create++;
        return {
          getContext(kind) {
            if (kind !== "webgl2" || !webgl2) return null;
            return { getExtension: name => name === "WEBGL_lose_context" ? { loseContext: () => { calls.lose++; } } : null };
          }
        };
      }
    },
    setTimeout,
    clearTimeout
  };
  sandbox.window = sandbox;
  vm.runInNewContext(source, sandbox, { filename: "games3d/loader.js" });
  return { GAMES3D: sandbox.GAMES3D, calls };
}

function fakeStop(log) {
  const stop = () => log.push("stop");
  stop.pause = () => log.push("pause");
  stop.resume = () => log.push("resume");
  stop.toggle = () => log.push("toggle");
  return stop;
}

test("supported caches a WebGL2 probe and releases it", async () => {
  const { GAMES3D, calls } = await loader();
  assert.equal(GAMES3D.supported(), true);
  assert.equal(GAMES3D.supported(), true);
  assert.equal(calls.create, 1);
  assert.equal(calls.lose, 1);
});

test("missing WebGL2 falls back immediately and caches the probe", async () => {
  const { GAMES3D, calls } = await loader({ webgl2: false });
  assert.equal(GAMES3D.supported(), false);
  assert.equal(GAMES3D.supported(), false);
  assert.equal(calls.create, 1);
  const root = { innerHTML: "old" }, log = [], active = [];
  let fallbacks = 0;
  const stop = GAMES3D.start("race", root, { onActive: v => active.push(v) }, () => { fallbacks++; return fakeStop(log); });
  assert.equal(fallbacks, 1);
  assert.equal(root.innerHTML, "");
  assert.deepEqual(active, []);
  stop.pause();
  stop();
  assert.deepEqual(log, ["pause", "stop"]);
});

test("a failed import cleans the loading panel and runs the fallback once", async () => {
  const { GAMES3D } = await loader();
  GAMES3D._load = async () => { throw new Error("404"); };
  const root = { innerHTML: "" }, log = [], active = [];
  let fallbacks = 0;
  const stop = GAMES3D.start("race", root, { onActive: v => active.push(v) }, () => { fallbacks++; return fakeStop(log); });
  assert.match(root.innerHTML, /Loading/);
  await flush();
  assert.equal(fallbacks, 1);
  assert.equal(root.innerHTML, "");
  assert.deepEqual(active, []);
  stop();
  assert.deepEqual(log, ["stop"]);
});

test("stopping while loading starts nothing and leaves no timer", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { GAMES3D } = await loader();
  let resolveImport, started = 0, stopped = 0, fallbacks = 0;
  GAMES3D._load = () => new Promise(r => { resolveImport = r; });
  const root = { innerHTML: "" }, active = [];
  const stop = GAMES3D.start("rescue", root, { onActive: v => active.push(v) }, () => { fallbacks++; return fakeStop([]); });
  assert.match(root.innerHTML, /Loading/);
  await flush();
  stop();
  assert.equal(root.innerHTML, "");
  t.mock.timers.tick(25000);
  resolveImport({ start: async () => { started++; return () => { stopped++; }; } });
  await flush();
  assert.equal(started, 0);
  assert.equal(stopped, 0);
  assert.equal(fallbacks, 0);
  assert.deepEqual(active, []);
});

test("pause during loading is applied when the module starts", async () => {
  const { GAMES3D } = await loader();
  let resolveImport;
  const log = [];
  GAMES3D._load = () => new Promise(r => { resolveImport = r; });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, {}, () => fakeStop(log));
  await flush();
  stop.pause();
  resolveImport({ start: async () => fakeStop(log) });
  await flush();
  assert.deepEqual(log, ["pause"]);
  stop.resume();
  stop();
  assert.deepEqual(log, ["pause", "resume", "stop"]);
});

test("pause during loading is applied when the fallback starts", async () => {
  const { GAMES3D } = await loader();
  GAMES3D._load = async () => { throw new Error("404"); };
  const root = { innerHTML: "" }, log = [];
  const stop = GAMES3D.start("race", root, {}, () => fakeStop(log));
  stop.pause();
  await flush();
  assert.deepEqual(log, ["pause"]);
  stop();
  assert.deepEqual(log, ["pause", "stop"]);
});

test("onActive stays false while loading and onFail after start runs the fallback once", async () => {
  const { GAMES3D } = await loader();
  let moduleArgs, release, fallbacks = 0;
  const log = [], active = [];
  GAMES3D._load = async () => ({
    start: async (root, args) => {
      moduleArgs = args;
      args.onActive(true);
      await new Promise(r => { release = r; });
      return fakeStop(log);
    }
  });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, { onActive: v => active.push(v) }, () => { fallbacks++; return fakeStop(log); });
  await flush();
  assert.deepEqual(active, []);
  release();
  await flush();
  assert.deepEqual(active, [true]);
  moduleArgs.onFail("webglcontextlost");
  assert.deepEqual(active, [true, false]);
  assert.equal(fallbacks, 1);
  assert.equal(root.innerHTML, "");
  assert.deepEqual(log, ["stop"]);
  moduleArgs.onFail("again");
  moduleArgs.onActive(true);
  assert.equal(fallbacks, 1);
  assert.deepEqual(active, [true, false]);
  stop();
  assert.deepEqual(log, ["stop", "stop"]);
});

test("fallback runs at most once", async () => {
  const { GAMES3D } = await loader();
  let moduleArgs, fallbacks = 0;
  GAMES3D._load = async () => ({ start: async (root, args) => { moduleArgs = args; return fakeStop([]); } });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("rescue", root, {}, () => { fallbacks++; return fakeStop([]); });
  await flush();
  moduleArgs.onFail("a");
  moduleArgs.onFail("b");
  stop();
  assert.equal(fallbacks, 1);
});

test("loading times out after 25 seconds and falls back once", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { GAMES3D } = await loader();
  GAMES3D._load = () => new Promise(() => {});
  let fallbacks = 0;
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, {}, () => { fallbacks++; return fakeStop([]); });
  assert.match(root.innerHTML, /Loading/);
  t.mock.timers.tick(24999);
  assert.equal(fallbacks, 0);
  t.mock.timers.tick(1);
  assert.equal(fallbacks, 1);
  assert.equal(root.innerHTML, "");
  stop();
});

test("a fallback is remembered for that game for the rest of the page session", async () => {
  const { GAMES3D } = await loader();
  let loads = 0, fallbacks = 0;
  GAMES3D._load = async () => { loads++; throw new Error("404"); };
  const root = { innerHTML: "" };
  assert.equal(GAMES3D.available("race"), true);
  assert.equal(GAMES3D.available("rescue"), true);
  const stop = GAMES3D.start("race", root, {}, () => { fallbacks++; return fakeStop([]); });
  await flush();
  assert.equal(loads, 1);
  assert.equal(fallbacks, 1);
  assert.equal(GAMES3D.available("race"), false, "the race menu now knows 3D failed");
  assert.equal(GAMES3D.available("rescue"), true, "the other 3D game is still available");
  stop();
  const again = GAMES3D.start("race", root, {}, () => { fallbacks++; return fakeStop([]); });
  await flush();
  assert.equal(loads, 1, "the failed race module is not requested again this session");
  assert.equal(fallbacks, 2, "the next race goes straight to the 2D fallback");
  again();
  const rescue = GAMES3D.start("rescue", root, {}, () => { fallbacks++; return fakeStop([]); });
  await flush();
  assert.equal(loads, 2, "rescue still tries its own 3D module");
  rescue();
});

test("a lost WebGL context after start also marks that game as 2D for the menu", async () => {
  const { GAMES3D } = await loader();
  let moduleArgs, fallbacks = 0;
  GAMES3D._load = async () => ({ start: async (root, args) => { moduleArgs = args; return fakeStop([]); } });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, {}, () => { fallbacks++; return fakeStop([]); });
  await flush();
  assert.equal(GAMES3D.available("race"), true);
  moduleArgs.onFail("webglcontextlost");
  assert.equal(fallbacks, 1);
  assert.equal(GAMES3D.available("race"), false, "after a lost context the menu switches to the 2D mode");
  stop();
});

test("stop.loading is true while a game is loading and false once it runs or falls back", async () => {
  const { GAMES3D } = await loader();
  let resolveImport;
  GAMES3D._load = () => new Promise(r => { resolveImport = r; });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, {}, () => fakeStop([]));
  assert.equal(stop.loading, true, "loading while the module is requested");
  await flush();
  resolveImport({ start: async () => fakeStop([]) });
  await flush();
  assert.equal(stop.loading, false, "not loading once the module started");
  stop();
  GAMES3D._load = async () => { throw new Error("404"); };
  const failed = GAMES3D.start("race", root, {}, () => fakeStop([]));
  assert.equal(failed.loading, true);
  await flush();
  assert.equal(failed.loading, false, "not loading once the fallback took over");
  failed();
});

test("toggling pause while loading pauses the module once it starts and never pauses twice", async () => {
  const { GAMES3D } = await loader();
  let resolveImport;
  const log = [];
  GAMES3D._load = () => new Promise(r => { resolveImport = r; });
  const root = { innerHTML: "" };
  const stop = GAMES3D.start("race", root, {}, () => fakeStop(log));
  await flush();
  stop.toggle();
  assert.equal(stop.loading, true);
  resolveImport({ start: async () => fakeStop(log) });
  await flush();
  assert.deepEqual(log, ["pause"], "the module starts paused once");
  assert.equal(stop.loading, false);
  stop.resume();
  stop();
  assert.deepEqual(log, ["pause", "resume", "stop"]);
});

test("the README matches how the loader is loaded: page start for the loader, on demand for games", async () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<script src="games3d\/loader\.js"><\/script>/, "the loader is loaded with the page");
  const readme = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.match(readme, /The loader itself is loaded at the start; the game modules and their assets are requested only when a game opens\./, "the README describes the real loader timing");
  assert.equal(/Nothing under `games3d\/` is requested until a game opens\./.test(readme), false, "the old inaccurate README line is gone");
  const { GAMES3D } = await loader();
  let requested = 0;
  GAMES3D._load = async () => { requested++; return { start: async () => () => {} }; };
  assert.equal(GAMES3D.supported(), true);
  assert.equal(GAMES3D.available("race"), true);
  await flush();
  assert.equal(requested, 0, "checking whether a game is available requests no game module");
  const stop = GAMES3D.start("race", { innerHTML: "" }, {}, () => () => {});
  await flush();
  assert.equal(requested, 1, "opening a game requests its module");
  stop();
});
