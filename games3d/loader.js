(() => {
"use strict";
const TIMEOUT = 25000;
const LOADING = '<div class="g3d-loading" role="status" aria-live="polite" style="display:grid;place-items:center;min-height:200px;padding:24px;font:800 1rem/1.4 Nunito,system-ui,sans-serif;color:#3d3566">Loading…</div>';
let webgl2;
const failedKinds = new Set();
function supported() {
  if (webgl2 !== undefined) return webgl2;
  try {
    const c = document.createElement("canvas"), gl = c.getContext("webgl2");
    webgl2 = !!gl;
    const ext = gl && gl.getExtension && gl.getExtension("WEBGL_lose_context");
    if (ext && ext.loseContext) ext.loseContext();
  } catch { webgl2 = false; }
  return webgl2;
}
function available(kind) {
  return supported() && !failedKinds.has(kind);
}
const call = (fn, name) => { try { if (fn && typeof fn[name] === "function") fn[name](); } catch {} };
const invoke = fn => { try { if (typeof fn === "function") fn(); } catch {} };
function start(kind, root, args, fallback) {
  const spec = kind === "race" ? "./racer/main.js" : kind === "rescue" ? "./rescue/main.js" : null;
  const onActive = args && typeof args.onActive === "function" ? args.onActive : null;
  let stopped = false, failed = false, loading = true, paused = false, active = false, requestedActive = false;
  let timer = 0, moduleStop = null, fallbackStop = null, fallbackRan = false;
  const notify = on => {
    if (stopped || failed) return;
    on = !!on;
    if (loading) { requestedActive = on; return; }
    if (active === on) return;
    active = on;
    try { if (onActive) onActive(on); } catch {}
  };
  const quiet = () => {
    requestedActive = false;
    if (!active) return;
    active = false;
    try { if (onActive) onActive(false); } catch {}
  };
  function fail() {
    if (stopped || failed) return;
    failed = true;
    loading = false;
    if (spec) failedKinds.add(kind);
    clearTimeout(timer); timer = 0;
    quiet();
    if (moduleStop) { invoke(moduleStop); moduleStop = null; }
    if (root) root.innerHTML = "";
    if (fallbackRan) return;
    fallbackRan = true;
    try { fallbackStop = fallback ? fallback() : null; } catch {}
    if (paused) call(fallbackStop, "pause");
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer); timer = 0;
    quiet();
    if (moduleStop) { invoke(moduleStop); moduleStop = null; }
    if (fallbackStop) { invoke(fallbackStop); fallbackStop = null; }
    if (loading && root) root.innerHTML = "";
    loading = false;
  }
  stop.pause = () => { if (stopped) return; paused = true; call(fallbackStop || moduleStop, "pause"); quiet(); };
  stop.resume = () => { if (stopped) return; paused = false; call(fallbackStop || moduleStop, "resume"); };
  stop.toggle = () => {
    if (stopped) return;
    paused = !paused;
    const target = fallbackStop || moduleStop;
    if (target && typeof target.toggle === "function") call(target, "toggle");
    else call(target, paused ? "pause" : "resume");
    if (paused) quiet();
  };
  Object.defineProperty(stop, "loading", { get: () => loading });
  if (!spec || !available(kind)) { fail(); return stop; }
  if (root) root.innerHTML = LOADING;
  timer = setTimeout(fail, TIMEOUT);
  const moduleArgs = Object.assign({}, args, { onActive: notify, onFail: fail });
  const load = window.GAMES3D._load || (s => import(s));
  Promise.resolve().then(() => load(spec)).then(mod => {
    if (stopped || failed) return;
    if (!mod || typeof mod.start !== "function") throw new Error("missing start");
    return Promise.resolve(mod.start(root, moduleArgs)).then(next => {
      if (stopped || failed) { invoke(next); return; }
      loading = false;
      clearTimeout(timer); timer = 0;
      moduleStop = typeof next === "function" ? next : null;
      if (paused) { requestedActive = false; call(moduleStop, "pause"); quiet(); }
      else if (requestedActive) { requestedActive = false; notify(true); }
    });
  }).catch(fail);
  return stop;
}
window.GAMES3D = { supported, available, start, _load: null };
})();
