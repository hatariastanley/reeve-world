import { createSim, PHYS } from "./sim.js";
import { createRenderer } from "./render.js";
import { createAudio } from "./audio.js";
import { createHud } from "./hud.js";

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
const ordinal = n => ORD[n - 1] || `${n}th`;
const PAR = [85, 92, 100];
const GOALS = [
  { id: "finish", label: "Finish the race", test: r => r.place >= 1 },
  { id: "podium", label: "Finish in the top 3", test: r => r.place <= 3 },
  { id: "win", label: "Win the race", test: r => r.place === 1 },
  { id: "time", label: `Beat ${PAR[0]}s`, test: r => r.time <= PAR[0] },
  { id: "stars", label: "Collect 12 stars in a race", test: r => r.stars >= 12 },
  { id: "clean", label: "Finish with no cone hits", test: r => r.conesHit === 0 },
  { id: "turbo", label: "Use turbo twice in a race", test: r => r.turboUses >= 2 }
];
const MEDALS = { gold: 3, silver: 2, bronze: 1 };
const medalFor = place => place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
const betterMedal = (a, b) => (MEDALS[b] || 0) > (MEDALS[a] || 0) ? b : a || null;
function recordOf(records, track) {
  const raw = records && records[track];
  if (typeof raw === "number") return { best: raw, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
  if (raw && typeof raw === "object") return {
    best: typeof raw.best === "number" ? raw.best : (typeof raw.time === "number" ? raw.time : null),
    bestPlace: raw.bestPlace || 0, wins: raw.wins || 0, races: raw.races || 0, stars: raw.stars || 0, turboUses: raw.turboUses || 0,
    cleanRaces: raw.cleanRaces || 0, medal: raw.medal || null, goals: raw.goals && typeof raw.goals === "object" ? raw.goals : {}
  };
  return { best: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
}
function goalsFor(records, live) {
  const rec = recordOf(records, "city");
  return GOALS.map(g => ({ id: g.id, label: g.label, done: !!(rec.goals && rec.goals[g.id]) || !!(live && g.test(live)) }));
}
function mergeRecord(prev, r) {
  const goals = { ...prev.goals };
  for (const g of r.goals || []) if (g.done) goals[g.id] = true;
  return {
    best: prev.best == null || r.time < prev.best ? r.time : prev.best,
    bestPlace: prev.bestPlace ? Math.min(prev.bestPlace, r.place) : r.place,
    wins: prev.wins + (r.place === 1 ? 1 : 0),
    races: prev.races + 1,
    stars: Math.max(prev.stars, r.stars),
    turboUses: Math.max(prev.turboUses, r.turboUses),
    cleanRaces: prev.cleanRaces + (r.conesHit === 0 ? 1 : 0),
    medal: betterMedal(prev.medal, r.medal),
    goals
  };
}

export async function start(root, args = {}) {
  const track = "city";
  const sound = args.sound !== false;
  const done = typeof args.done === "function" ? args.done : null;
  const onActive = typeof args.onActive === "function" ? args.onActive : null;
  const onFail = typeof args.onFail === "function" ? args.onFail : null;
  const records = args.records && typeof args.records === "object" ? args.records : {};
  const wins = recordOf(records, track).wins;
  const seed = args.seed != null ? args.seed : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sim = createSim({ track, wins, seed });
  const p = sim.player;
  const audio = createAudio(sound);
  if (root) root.innerHTML = "";
  const hud = createHud(root, sim, { paint: args.paint });
  const canvas = hud.canvas;
  let renderer;
  try {
    renderer = createRenderer(canvas, sim, { paint: args.paint, reduced });
  } catch (err) {
    hud.dispose();
    if (onFail) onFail("webgl-failed");
    return () => {};
  }
  const statsObj = {};
  for (const k of ["fps", "calls", "triangles", "quality", "level", "renderer"]) Object.defineProperty(statsObj, k, { get: () => renderer.state[k], enumerable: true });
  Object.freeze(statsObj);
  Object.defineProperty(window, "__racerStats", { get: () => statsObj, configurable: true });

  let paused = false, stopped = false, finished = false, active = false, raf = 0, last = performance.now();
  let finishElapsed = 0, doneCalled = false, finishResult = null, flashT = 0, goClearT = 0, eventTip = null, tipKey = "", countShown = "", lastTipT = 0;
  const keys = { l: false, r: false, brake: false, turbo: false };
  const drag = { id: null, sx: 0, sy: 0, steer: 0, brake: false, active: false };
  const cleanups = [];
  const on = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); cleanups.push(() => t.removeEventListener(ev, fn, opt)); };

  const setActive = on => { if (active === on) return; active = on; try { if (onActive) onActive(on); } catch {} };
  const nextGoal = goalsFor(records).find(g => !g.done);
  const goalLabel = `GOAL: ${nextGoal ? nextGoal.label : "Win the race!"}`;

  function resize() {
    if (stopped) return;
    const w = canvas.clientWidth || hud.wrap.clientWidth, h = canvas.clientHeight || hud.wrap.clientHeight;
    if (w > 1 && h > 1) renderer.resize(w, h);
  }
  function endDrag(e) {
    if (!drag.active || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    drag.active = false; drag.id = null; drag.steer = 0; drag.brake = false;
  }
  function clearInputs() {
    keys.l = keys.r = keys.brake = keys.turbo = false;
    endDrag();
    hud.wrap.querySelectorAll(".r3-pad").forEach(pad => pad.classList.remove("down"));
  }
  function pause(onPause) {
    if (stopped || finished || paused === onPause) return;
    paused = onPause;
    clearInputs();
    hud.setPaused(onPause);
    if (onPause) {
      cancelAnimationFrame(raf); raf = 0;
      setActive(false);
      audio.setPaused(true);
      hud.renderGoals(goalsFor(records, { place: p.place, time: Math.round(p.time * 10) / 10, stars: p.stars, turboUses: p.turboUses, conesHit: p.conesHit }));
      try { hud.el.resume.focus({ preventScroll: true }); } catch {}
    } else {
      last = performance.now();
      audio.setPaused(false);
      if (p.wait <= 0 && !p.over) setActive(true);
      raf = requestAnimationFrame(loop);
    }
  }
  function finish(place, time) {
    if (finished) return;
    finished = true;
    setActive(false);
    audio.sfx("finish");
    const timeR = Math.round(p.time * 10) / 10;
    const live = { place, time: timeR, stars: p.stars, turboUses: p.turboUses, conesHit: p.conesHit };
    const prev = recordOf(records, track);
    const goals = goalsFor(records, live);
    const newGoals = goals.filter(g => g.done && !(prev.goals && prev.goals[g.id])).map(g => g.id);
    const result = {
      track, place, time: timeR, stars: p.stars, totalStars: p.stars, turboUses: p.turboUses, conesHit: p.conesHit,
      offroadTime: Math.round(p.offroadTime * 10) / 10, topSpeed: Math.round(p.topSpeed / PHYS.TOP * 280), passes: p.passes,
      clean: p.conesHit === 0, medal: medalFor(place), goals, newGoals, bestTime: prev.best, newBest: prev.best == null || timeR < prev.best
    };
    result.record = mergeRecord(prev, result);
    finishResult = result;
    finishElapsed = 0;
    hud.showFinish(`<b>${ordinal(place)} place${result.medal ? ` · ${result.medal} medal` : ""}</b><span>${timeR.toFixed(1)} seconds · ${p.stars} stars · ${p.turboUses} boosts</span>`);
    hud.setCountdown("", false);
  }
  function handleEvent(ev) {
    if (ev.type === "go") {
      setActive(true); audio.sfx("go"); hud.setCountdown("GO!", true); countShown = "GO!"; goClearT = 0.9;
      eventTip = { text: "Go! Follow the glowing line.", t: 1.4 };
    } else if (ev.type === "star") { audio.sfx("star"); }
    else if (ev.type === "turboReady") { audio.sfx("ready"); eventTip = { text: "Turbo ready! Press Space on a straight.", t: 1.6 }; }
    else if (ev.type === "turbo") { audio.sfx("turbo"); flashT = 0.5; eventTip = { text: "TURBO! Hold your line.", t: 1.2 }; }
    else if (ev.type === "cone") { audio.sfx("cone"); eventTip = { text: "Watch out for cones!", t: 1.0 }; }
    else if (ev.type === "bump") { audio.sfx("bump"); eventTip = { text: "Rival close! Steer around them.", t: 1.0 }; }
    else if (ev.type === "wall") { audio.sfx("wall"); eventTip = { text: "Easy! Keep off the barriers.", t: 1.0 }; }
    else if (ev.type === "pass") { audio.sfx("pass"); eventTip = { text: `Nice pass! You're in ${ordinal(ev.place)}.`, t: 1.3 }; }
    else if (ev.type === "recover") { audio.sfx("recover"); eventTip = { text: "Back on track — go go go!", t: 1.1 }; }
    else if (ev.type === "finish") finish(ev.place, ev.time);
  }
  function coachTip() {
    if (p.wait > 0) return "Get ready! Arrows or drag to steer.";
    if (p.over) return "";
    if (eventTip && eventTip.t > 0) return eventTip.text;
    if (p.offroad) return "Off the road! Steer back onto the track.";
    if (p.slide) return "Too fast! Ease off and steer into the bend.";
    let needBrake = false;
    for (let k = 0; k <= 60; k += 4) {
      const kk = Math.abs(sim.course.racingCurvature(p.s + k));
      const vl = Math.sqrt(PHYS.GRIP * 0.93 / Math.max(kk, 0.0009));
      if (p.speed > vl * 1.06 && k * 1.0 < Math.max(0, (p.speed * p.speed - vl * vl) / (2 * PHYS.BRAKE * 0.8)) + 26) { needBrake = true; break; }
    }
    if (needBrake) return "Bend ahead — hold ↓ or BRAKE to slow down!";
    if (p.boost > 0) return "Turbo! Hold your line.";
    if (p.fuel >= PHYS.STARS_PER_TURBO) return "Turbo ready — press Space on a straight!";
    if (p.draft > 0.5) return "Slipstream! Stay tucked in for extra speed.";
    if (sim.laps * sim.length - p.progress < 55) return "Finish line ahead — full speed!";
    if (p.lap === sim.laps && p.progress > (sim.laps - 1) * sim.length + sim.length * 0.5) return "Last lap — you've got this!";
    return "Follow the glowing line through the bends.";
  }

  on(window, "keydown", e => {
    if (e.target && e.target.closest && e.target.closest("input,textarea,select")) return;
    const k = e.key;
    if (k === "p" || k === "P" || k === "Escape") { if (e.repeat) return; e.preventDefault(); pause(!paused); return; }
    if (paused) { if (k === "Enter" || k === " ") { e.preventDefault(); pause(false); } return; }
    audio.unlock();
    if (k === "ArrowLeft" || k === "a" || k === "A") { keys.l = true; e.preventDefault(); return; }
    if (k === "ArrowRight" || k === "d" || k === "D") { keys.r = true; e.preventDefault(); return; }
    if (k === "ArrowDown" || k === "s" || k === "S") { keys.brake = true; e.preventDefault(); return; }
    if (k === " " || k === "ArrowUp" || k === "w" || k === "W") { keys.turbo = true; e.preventDefault(); }
  });
  on(window, "keyup", e => {
    const k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") keys.l = false;
    else if (k === "ArrowRight" || k === "d" || k === "D") keys.r = false;
    else if (k === "ArrowDown" || k === "s" || k === "S") keys.brake = false;
    else if (k === " " || k === "ArrowUp" || k === "w" || k === "W") keys.turbo = false;
  });
  on(canvas, "pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    audio.unlock();
    drag.id = e.pointerId; drag.sx = e.clientX; drag.sy = e.clientY; drag.steer = 0; drag.brake = false; drag.active = true;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });
  on(canvas, "pointermove", e => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const range = Math.max(48, canvas.clientWidth * 0.16);
    drag.steer = clamp((e.clientX - drag.sx) / range, -1, 1);
    drag.brake = (e.clientY - drag.sy) > Math.max(26, canvas.clientHeight * 0.12);
    e.preventDefault();
  });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(canvas, t, endDrag);
  on(canvas, "contextmenu", e => e.preventDefault());
  hud.wrap.querySelectorAll(".r3-pad").forEach(pad => {
    const kind = pad.dataset.pad;
    const set = v => {
      if (kind === "turbo") keys.turbo = v;
      else if (kind === "brake") keys.brake = v;
      else keys[kind] = v;
      pad.classList.toggle("down", v);
    };
    on(pad, "contextmenu", e => e.preventDefault());
    on(pad, "pointerdown", e => { e.preventDefault(); audio.unlock(); try { pad.setPointerCapture(e.pointerId); } catch {} set(true); });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) on(pad, t, () => set(false));
    on(pad, "click", e => { if (e.detail === 0) { set(true); setTimeout(() => { if (!stopped) set(false); }, 240); } });
  });
  on(hud.el.pauseBtn, "click", () => pause(!paused));
  on(hud.el.resume, "click", () => pause(false));
  const blur = () => { clearInputs(); if (!finished && !paused) pause(true); };
  const vis = () => { if (document.hidden && !finished && !paused) pause(true); };
  on(window, "blur", blur);
  on(document, "visibilitychange", vis);
  on(window, "resize", resize);
  on(canvas, "webglcontextlost", e => {
    e.preventDefault();
    if (onFail) { try { onFail("webglcontextlost"); } catch {} } else stop();
  });
  let ro = null;
  if (typeof ResizeObserver === "function") { ro = new ResizeObserver(resize); ro.observe(hud.wrap); }

  function updateHud(dt) {
    if (eventTip) { eventTip.t -= dt; if (eventTip.t <= 0) eventTip = null; }
    if (flashT > 0) flashT = Math.max(0, flashT - dt);
    if (goClearT > 0) { goClearT -= dt; if (goClearT <= 0 && countShown === "GO!") { hud.setCountdown("", false); countShown = ""; } }
    if (p.wait > 0) {
      const n = Math.ceil(p.wait), txt = String(n);
      if (txt !== countShown) { countShown = txt; hud.setCountdown(txt, true); audio.sfx("tick"); }
    }
    const tip = coachTip();
    hud.update(dt, { tip, goal: goalLabel, flash: flashT > 0 });
  }
  function loop(now) {
    if (stopped || paused) return;
    const raw = Math.max(0, (now - last) / 1000); last = now;
    const dt = Math.min(0.05, raw);
    let events = [];
    if (!finished) {
      const steer = clamp((keys.r ? 1 : 0) - (keys.l ? 1 : 0) + drag.steer, -1, 1);
      const brake = keys.brake || drag.brake;
      const turbo = keys.turbo && p.fuel >= PHYS.STARS_PER_TURBO && p.boost <= 0;
      events = sim.step(dt, { steer, brake, turbo });
      for (const ev of events) { handleEvent(ev); if (finished) break; }
    } else {
      finishElapsed += dt;
      if (!doneCalled && finishElapsed > 1.45) {
        doneCalled = true;
        if (done) { try { done(finishResult); } catch (err) { console.error(err); } }
      }
    }
    if (stopped) return;
    renderer.render(dt, events, false);
    updateHud(dt);
    audio.update({ speed: p.speed, top: PHYS.TOP, boost: p.boost > 0, slide: p.slide, offroad: p.offroad, running: p.wait <= 0 && !p.over && !paused });
    if (!stopped) raf = requestAnimationFrame(loop);
  }
  function stop() {
    if (stopped) return;
    stopped = true;
    setActive(false);
    try { if (window.__racerStats === statsObj) delete window.__racerStats; } catch {}
    cancelAnimationFrame(raf); raf = 0;
    for (const f of cleanups) { try { f(); } catch {} }
    cleanups.length = 0;
    if (ro) { try { ro.disconnect(); } catch {} ro = null; }
    audio.close();
    try { renderer.dispose(); } catch {}
    try { hud.dispose(); } catch {}
  }
  stop.pause = () => pause(true);
  stop.resume = () => pause(false);
  stop.toggle = () => pause(!paused);

  resize();
  requestAnimationFrame(() => { if (!stopped) resize(); });
  raf = requestAnimationFrame(loop);
  return stop;
}
