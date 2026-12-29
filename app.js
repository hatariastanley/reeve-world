(() => {
"use strict";
const ALL = window.STORIES, G = window.GEO, C = window.CREDITS, KEY = "reeves-world";
const TOPICS = { kpop:["🎤","K-pop & Demon Hunters"], beasts:["🦖","Dinosaurs & wild animals"], space:["🚀","Space & robots"], games:["🎮","Video games"], movies:["🏰","Disney & movies"], cars:["🏎️","Cars"], mystery:["🔎","Mysteries"], history:["🏛️","History"], science:["🧪","Science"], fun:["🎉","Fun stories"] };
// Spaces have their own page and sticker book, and stay out of the main list and "Picked for you".
const SPACES = { bible:["📖","Bible Stories","Brave heroes, giant fish and big promises."], geo:["🌍","Around the World","Pick a country. See its capital and a famous place."] };
const S = ALL.filter(s => !SPACES[s.topic]);
const label = t => TOPICS[t] || SPACES[t];
const app = document.getElementById("app"), sheet = document.getElementById("sheet"), toastEl = document.getElementById("toast");
const byId = id => ALL.find(s => s.id === id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = t => t.replace(/\{([^|]+)\|[^}]+\}/g, "$1");
const wordCount = t => plain(t).split(/\s+/).length;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mins = s => s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`;

/* ---------- saved on this device only ---------- */
const fresh = () => ({ likes: null, hist: [], ratings: {}, lock: true, races: {}, escaped: [], math: null, hideout: null });
let db = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    db = Object.assign(fresh(), saved);
    if (!Array.isArray(db.likes)) db.likes = null;
    if (!Array.isArray(db.hist)) db.hist = [];
    db.hist = db.hist.filter(h => h && typeof h === "object").map(h => ({ ...h, missed: Array.isArray(h.missed) ? h.missed : [] }));
    const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
    db.ratings = obj(db.ratings); db.races = obj(db.races);
    if (!Array.isArray(db.escaped)) db.escaped = [];
    if (typeof db.lock !== "boolean") db.lock = true;
  }
} catch { /* private mode or damaged data: start fresh */ }
delete db.code; delete db.outbox;
if (!db.rooms || typeof db.rooms !== "object" || Array.isArray(db.rooms)) db.rooms = {};
db.math = window.MATH_GAME.clean(db.math);
db.lab = SCIENCE_LAB.clean(db.lab);
db.hideout = window.HIDEOUT_GAME.clean(db.hideout, db);
// Another tab may have saved since this one loaded: keep its sections unless this tab changed them too.
const texts = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, JSON.stringify(v)]));
const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let seen = texts(stored()), mine = texts(db);
function replace(k, v) {
  const old = db[k], both = old && v && typeof old === "object" && typeof v === "object";
  if (both && Array.isArray(old) && Array.isArray(v)) old.splice(0, old.length, ...v);
  else if (both && !Array.isArray(old) && !Array.isArray(v)) { Object.keys(old).forEach(x => delete old[x]); Object.assign(old, v); }
  else db[k] = v;
}
function sync() {
  const latest = stored(), theirs = texts(latest);
  for (const k of Object.keys(theirs)) {
    if (theirs[k] === seen[k]) continue;
    if (JSON.stringify(db[k]) === mine[k]) { replace(k, latest[k]); mine[k] = theirs[k]; }
    else {
      const base = typeof seen[k] === "string" ? JSON.parse(seen[k]) : undefined;
      const merged = PROGRESS.merge(k, base, db[k], latest[k]);
      if (merged !== db[k]) db[k] = merged;
    }
  }
  seen = theirs;
}
const save = () => {
  sync();
  try { localStorage.setItem(KEY, JSON.stringify(db)); seen = mine = texts(db); } catch { /* storage blocked */ }
};
let store;
try { store = window.localStorage; } catch {}
const playTime = PLAY_TIME.create(db, store);

/* ---------- picking stories ---------- */
const finished = id => db.hist.some(h => h.id === id);
function tastes() {
  const topic = {}, tag = {};
  const add = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  (db.likes || []).forEach(t => add(topic, t, 3));
  new Set(db.hist.map(h => h.id)).forEach(id => {
    const s = byId(id); if (!s) return;
    const n = 1 + ({ love: 2, ok: 0, meh: -2.5 }[db.ratings[id]] || 0);
    add(topic, s.topic, n); s.tags.forEach(t => add(tag, t, n / 2));
  });
  return { topic, tag };
}
function picks(n, skip) {
  const { topic, tag } = tastes(), last = db.hist.at(-1), lastTopic = last && byId(last.id)?.topic;
  let pool = S.filter(s => s.id !== skip && !finished(s.id));
  if (pool.length < n) pool = pool.concat(shuffle(S.filter(s => s.id !== skip && finished(s.id))));
  const score = s => (topic[s.topic] || 0) + s.tags.reduce((a, t) => a + (tag[t] || 0), 0) - (s.topic === lastTopic ? 1 : 0) - (finished(s.id) ? 100 : 0) - (playTime.eligible(s.id) ? 0 : 200);
  const ranked = shuffle(pool).map(s => [score(s), s]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const out = [];
  for (const s of ranked) if (out.length < n - 1 && (topic[s.topic] || 0) > 0 && !finished(s.id) && !out.some(o => o.topic === s.topic)) out.push(s);
  for (const s of ranked) if (out.length < n - 1 && !out.includes(s) && out.filter(o => o.topic === s.topic).length < 2) out.push(s);
  const rest = ranked.filter(s => !out.includes(s));
  const surprise = rest.find(s => !finished(s.id) && (topic[s.topic] || 0) <= 0) || rest.find(s => !finished(s.id) && !out.some(o => o.topic === s.topic)) || rest[0];
  if (surprise) out.push(surprise);
  return out.map(s => ({ s, why: finished(s.id) ? "Read it again!" : (topic[s.topic] || 0) > 0 ? `💜 Because you like ${TOPICS[s.topic][1]}` : "🎲 Try something new" }));
}

/* ---------- views ---------- */
let filter = "all", run = null, stopRace = null, room = null, roomId = null;
function show(html, focus = true) {
  leaveGame();
  SCIENCE_LAB.stop();
  stopVoice(); window.MATH_GAME.stop(); window.HIDEOUT_GAME.stop(); stopRace?.(); stopRace = room = roomId = null; app.innerHTML = html; window.scrollTo(0, 0);
  if (focus) { const h = app.querySelector("h1,h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
let toastT;
function toast(t) { toastEl.textContent = t; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 4500); }
const flag = id => `<img class="flag" src="flags/${G[id].iso}.svg" alt="">`;
const card = (s, why = "") => `<button class="card ${s.topic}" data-do="open" data-id="${s.id}">
  <span class="pic"><img src="img/${s.id}.jpg" alt="" loading="lazy"><span class="tag">${G[s.id] ? `📍 ${esc(G[s.id].place)}` : `${label(s.topic)[0]} ${esc(label(s.topic)[1])}`}</span>${finished(s.id) ? `<span class="done">✓ Read</span>` : ""}</span>
  <span class="info">${G[s.id] ? `<b class="flagged">${flag(s.id)}${esc(G[s.id].country)}</b>Capital: <strong>${esc(G[s.id].capital)}</strong>` : `<b>${s.emoji} ${esc(s.title)}</b>${esc(s.hook)}`}${why ? `<span class="why">${esc(why)}</span>` : ""}</span></button>`;
const topicChips = (on, act) => Object.entries(TOPICS).map(([k, [e, n]]) => `<button class="chip ${k}" data-do="${act}" data-id="${k}" aria-pressed="${on(k)}">${e} ${esc(n)}</button>`).join("");

function likesView() {
  run = null;
  enter("likes");
  const chosen = new Set(db.likes || []);
  const covers = { beasts:"trex", space:"rover", science:"volcano", cars:"truck", history:"pyramid", mystery:"stones", games:"gamer", kpop:"sticks", movies:"toy", fun:"pizza" };
  const draw = () => show(`<h1 class="logo">Reeve's World</h1><div class="checker"></div>
    <h2>What do you like?</h2><p class="sub">Pick your favorite topics, or jump right in.</p>
    <div class="interests">${Object.entries(covers).map(([k,id]) => `<button data-do="like" data-id="${k}" aria-pressed="${chosen.has(k)}"><img alt="" src="img/${id}.jpg"><span>${esc(TOPICS[k][1])}</span></button>`).join("")}</div>
    <div class="interest-action"><button class="btn" data-do="likesDone">Save my topics</button><button class="btn ghost" data-do="exit">Cancel</button></div>`, false);
  likesView.toggle = k => { chosen.has(k) ? chosen.delete(k) : chosen.add(k); draw(); app.querySelector(`[data-id="${k}"]`).focus(); };
  likesView.done = () => { db.likes = [...chosen]; save(); goHome(); };
  draw();
}
const locked = () => playTime.locked;
let playing = null;
function updateClock() {
  const clock = app.querySelector("[data-clock]");
  if (!clock) return;
  clock.textContent = playTime.label;
  clock.classList.toggle("low", db.lock && playTime.ms <= 60000);
}
function charge() {
  if (playing?.since == null) return;
  const now = performance.now(), previous = playTime.ms;
  playTime.spend(now - playing.since);
  playing.since = now;
  if (!db.lock) return;
  if (previous > 60000 && playTime.ms <= 60000) toast("One minute left. Finish your move or head home.");
  if (previous > 15000 && playTime.ms <= 15000) toast("15 seconds left. Read another story for more time.");
  updateClock();
}
function leaveGame() {
  charge();
  if (playing) clearInterval(playing.timer);
  playing = null;
}
function timeUp() {
  if (!playing) return;
  if (sheet.open) sheet.close();
  show(`<article class="page end timeout"><h1>Time for another story</h1><p>You’ve used your game time. Finish a different story and its quiz for ${playTime.minutes} more minutes.</p><div class="row"><button class="btn" data-do="goRead">Choose a story</button><button class="btn plain" data-do="exit">Back</button></div></article>`);
}
function pauseGame() {
  if (!playing || sheet.open) return;
  if (playing.kind === "race") { stopRace?.pause?.(); return; }
  charge();
  if (locked()) return timeUp();
  const session = playing;
  session.since = null;
  openSheet(`<h2>Game paused</h2><p>${db.lock ? `${playTime.label} of game time left.` : "Free play is on."}</p>`, "Resume");
  sheet.addEventListener("close", () => {
    if (playing === session) { session.lastInput = performance.now(); syncGame(); }
  }, { once:true });
}
function syncGame() {
  if (!playing) return;
  charge();
  if (locked()) return timeUp();
  const active = playing.active && !document.hidden && document.hasFocus() && !sheet.open;
  playing.since = active && db.lock ? performance.now() : null;
  updateClock();
}
function beginGame(kind, active = true) {
  const header = app.querySelector(".top");
  header?.insertAdjacentHTML("beforeend", `<div class="game-time"><span data-clock aria-label="Remaining game time"></span>${kind === "race" ? "" : `<button class="btn ghost small" data-do="pauseGame">Pause</button>`}</div>`);
  const session = playing = {kind, active, since:null, lastInput:performance.now()};
  session.timer = setInterval(() => {
    if (playing !== session) return;
    if (kind !== "race" && session.since != null && performance.now() - session.lastInput >= 90000) return pauseGame();
    syncGame();
  }, 500);
  syncGame();
  return active => {
    if (playing !== session) return;
    session.active = active;
    session.lastInput = performance.now();
    syncGame();
  };
}
for (const type of ["pointerdown","keydown","wheel"]) document.addEventListener(type, () => {
  if (playing) playing.lastInput = performance.now();
}, {capture:true,passive:true});
document.addEventListener("visibilitychange", syncGame);
window.addEventListener("focus", syncGame);
window.addEventListener("blur", syncGame);
window.addEventListener("pagehide", () => {
  charge();
  if (playing) playing.since = null;
});
window.addEventListener("pageshow", syncGame);
window.addEventListener("storage", e => {
  if (e.key !== PLAY_TIME.KEY && e.key !== KEY) return;
  const before = [db.lock, locked(), playTime.minutes].join();
  if (e.key === KEY) {
    sync();
    if (room && roomId) room.adopt(db.rooms[roomId]);
    window.HIDEOUT_GAME.refresh();
  }
  playTime.load();
  if (playing) syncGame();
  else if (app.querySelector(".launch")) {
    if (before !== [db.lock, locked(), playTime.minutes].join()) home();
    else updateClock();
  }
});
const APPS = {
  rescue: ["🛟", "Coast Rescue", "Plot a route. Bring everyone home."],
  lab: ["🔬", "Science Lab", "Predict, test and explain"],
  stories: ["📚", "Stories", "Dinos, cars, space and more"], bible: ["📖", "Bible Stories", "Brave heroes and big promises"], geo: ["🌍", "Around the World", "26 countries to explore"],
  race: ["🏎️", "Turbo Racer", "Brake, corner and boost"], escape: ["🗝️", "Escape Rooms", "Collect clues and crack the locks"], math: ["🧮", "Math Quest", "Solve real-world missions"], hideout: ["🏝️", "Island Workshop", "Connect four shores in 19 blocks"], capitals: ["🏆", "World Tour", "Match capitals to countries"], stickers: ["🌟", "Sticker Book", "See what you have won"]
};
const APP_ICONS = {
  rescue: "icons/rescue.svg", lab: "icons/lab.svg",
  stories: "icons/stories.svg", bible: "icons/bible.svg", geo: "icons/geo.svg",
  race: "icons/race.svg", escape: "icons/escape.svg", math: "icons/math.svg", hideout: "icons/hideout.svg", capitals: "icons/capitals.svg", stickers: "icons/stickers.svg"
};

const GATED = ["rescue", "race", "escape", "hideout", "capitals"];
const appRow = k => {
  const [, n, d] = APPS[k], shut = GATED.includes(k) && locked();
  return `<button class="app" data-do="app" data-id="${k}">
    <span class="icon i-${k}"><img src="${APP_ICONS[k]}" alt=""></span>
    <span class="app-text"><b>${n}</b><span>${d}</span></span>
    <span class="get${shut ? " shut" : ""}">${shut ? "Locked" : "Open"}</span>
  </button>`;
};
const kindergartenRow = () => `<a class="app app-kinder" href="explore/">
  <span class="icon"><img src="icons/fox.svg" alt=""></span>
  <span class="app-text"><b>Little Explorers</b><span>Kindergarten games</span></span>
  <span class="get">Open</span>
</a>`;
const spotlight = (id,title,goal) => `<button class="app spotlight ${id}-cover" data-do="app" data-id="${id}">
  <img src="icons/${id}-cover.webp" alt=""><span><b>${title}</b>${goal}</span><strong>${locked() ? "Locked" : "Play"}</strong></button>`;
function home() {
  run = null;
  const { s } = picks(2)[0];
  show(`<div class="launch"><header><h1>Reeve’s World</h1><button class="topics-link" data-do="likes">My topics</button>
    <button class="topics-link" data-do="grown">Grown-ups</button>${kindergartenRow()}</header>
    <div class="launch-grid"><div class="library">
    <button class="feature ${s.topic}" data-do="open" data-id="${s.id}"><img src="img/${s.id}.jpg" alt=""><span class="feature-text"><small>${s.pages.length} pages · ${esc(label(s.topic)[1])}</small><b>${esc(s.title)}</b><span>${esc(s.hook)}</span></span><span class="get">Read</span></button>
    <div class="shelf learning">${["stories","math","lab","geo","bible","stickers"].map(appRow).join("")}</div></div>
    <div class="arcade"><div class="bank"><h2>Games</h2><b>${db.lock ? `Play time <span data-clock>${playTime.label}</span>` : "Free play"}</b></div>
    <p>${db.lock ? `Finish a story and its quiz for ${playTime.minutes} minutes. Each title counts once a day.` : "Reading limit off. Choose your next challenge."}</p>
    <div class="covers">${spotlight("race","Turbo Racer","Three 3D circuits. Five rivals.")}${spotlight("rescue","Coast Rescue","Plan a route. Save the crew.")}</div>
    <div class="shelf other-games">${["escape","capitals","hideout"].map(appRow).join("")}</div></div></div></div>`);
}
function askToRead() {
  openSheet(`<h2>Read first, then play</h2><p>Finish a story and its quiz for ${playTime.minutes} minutes of game time. Each title earns time once a day. Read at your own pace or use Read to me.</p><p>Math, science and reading are always open.</p><div class="row"><button class="btn" data-do="goRead">Pick a story</button></div>`, "Not now");
}
function openApp(k) {
  if (GATED.includes(k) && locked()) return askToRead();
  if (k === "capitals") return startGame();
  enter("space", k); spaceView(k);
}
const backBar = `<div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button></div>`;
function storiesView() {
  show(`${backBar}<h1 class="logo space-logo">📚 Stories</h1><div class="checker"></div>
    <section style="margin-top:0"><h2>⚡ Picked for you</h2><div class="grid">${picks(3).map(p => card(p.s, p.why)).join("")}</div></section>
    <section><h2>All stories</h2><div class="chips" id="filters"></div><div class="grid" id="all"></div></section>`);
  drawAll();
}
const stickersView = () => show(`${backBar}<h1 class="logo space-logo">🌟 Sticker Book</h1><div class="checker"></div>${stickers(S, "Stories")}${stickers(inSpace("bible"), "Bible stories")}${stickers(inSpace("geo"), "Countries")}`);

/* ---------- racing ---------- */
let paint = "red", sound = true;
function raceMenu() {
  const threeD = GAMES3D.available("race");
  show(`${backBar}<h1 class="logo space-logo">🏎️ Turbo Racer</h1><div class="checker"></div><p class="sub">Grab 8 stars to fill your turbo. Watch out for cones!</p>
    ${threeD ? `<p class="sub">Three real 3D circuits: neon city streets, a dinosaur canyon and a banked road through space. Rivals get faster each time you win.</p>` : ""}
    <h2>Pick your car color</h2><div class="chips paints">${Object.entries(RACE.PAINT).map(([k, c]) => `<button class="chip" style="--c:${c}" data-do="paint" data-id="${k}" aria-pressed="${k === paint}">${k}</button>`).join("")}<button class="chip" data-do="sound" aria-pressed="${sound}">${sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
    <h2>Pick a track</h2><div class="doors">${Object.entries(RACE.TRACKS).map(([k, t], i) => {
      const rec = RACE.recordOf(db.races,k), goals = RACE.goalsFor(k, db.races, null, threeD);
      const best = threeD ? rec.best3d : rec.best, target = threeD ? t.par3d : t.par[0];
      const shown = best != null ? `Best ${best}s` : `Target ${target}s`;
      return `<button class="door circuit" style="--stripe:${t.edge[0]};--sky:${t.sky[1]}" data-do="race" data-id="${k}">
        <small>0${i+1} / ${goals.filter(g=>g.done).length} of ${goals.length} goals</small><b>${t.name}</b>
        <span>${threeD ? "3D · " : ""}${shown} · Rivals ${Math.min(rec.wins,3)+1} of 4</span>
        <span>${goals.find(g=>!g.done)?.label || "All goals complete!"} →</span></button>`;
    }).join("")}</div>`);
}
function startRace(track) {
  if (locked()) return askToRead();
  enter("play", "race"); show(`<div class="top"><button class="btn ghost small" data-do="exit" aria-label="Quit race">✕</button><h1 class="mini">${RACE.TRACKS[track].name}</h1></div><div id="stage"></div>`, false);
  const root = document.getElementById("stage");
  const finishRace = (threeD, r) => {
    db.races[r.track] = typeof r.commit === "function" ? r.commit(db.races[r.track]) : r.record;
    r.record = db.races[r.track];
    save();
    if (locked()) return;
    const place = ["1st", "2nd", "3rd", "4th", "5th", "6th"][r.place - 1];
    const best = threeD ? r.record.best3d : r.record.best;
    const label = threeD ? "best 3D time" : "best time";
    const goals = RACE.goalsFor(r.track, db.races, null, threeD);
    const doneGoals = r.goals ? r.goals.filter(g => r.newGoals.includes(g.id)) : goals.filter(g => r.newGoals.includes(g.id));
    const summary = r.unfinished ? "Nice effort! You kept going to the end. Try again to set a best time." : r.newBest ? `<b>New ${label}!</b>` : `Your ${label} is ${best} seconds.`;
    show(`<article class="page end"><h1>${place} place${r.medal ? ` · ${r.medal} medal` : ""}</h1><p class="score">${r.time} seconds</p><p>${threeD ? "3D race · " : ""}${r.stars} stars · ${r.turboUses} boosts · ${r.conesHit === 1 ? "1 cone hit" : `${r.conesHit} cones hit`}</p><p>${summary}</p><p>${r.newGoals.length ? `New goals: ${doneGoals.map(g=>g.label).join(" · ")}` : "Tip: save your turbo for a straight road."}</p></article>
      <footer><button class="btn" data-do="race" data-id="${r.track}">Race again</button><button class="btn plain" data-do="exit">Pick a track</button></footer>`);
  };
  const opts = { track, paint, sound, records:db.races, onActive:beginGame("race",false), done: r => finishRace(true, r) };
  stopRace = GAMES3D.start("race", root, opts, () => { toast("Playing the simple version on this computer."); return RACE.start(root, { ...opts, done: r => finishRace(false, r) }); });
}
function mathMenu() {
  show("",false);
  window.MATH_GAME.start(app, db.math, save);
}
/* ---------- escape rooms ---------- */
function escapeMenu() {
  show(`${backBar}<h1 class="logo space-logo">🗝️ Escape Rooms</h1><div class="checker"></div><p class="sub">Search the room, solve the puzzles and get out!</p><div class="doors">${Object.entries(ESCAPE.ROOMS).map(([k, r]) => {
    const found = db.rooms[k]?.solved?.length;
    const status = found ? `Resume · ${found} of ${r.spots.filter(s=>s.find).length} clues` : db.escaped.includes(k) ? "Escaped · Play again" : "Start searching";
    return `<button class="door" style="--c:${r.color}" data-do="room" data-id="${k}"><span class="big-e" aria-hidden="true">${r.emoji}</span><span><b>${esc(r.name)}</b>${status}</span></button>`;
  }).join("")}</div>`);
}
function startRoom(id) {
  if (locked()) return askToRead();
  const r = ESCAPE.ROOMS[id];
  enter("play", "escape"); show(`<div class="top"><button class="btn ghost small" data-do="exit" aria-label="Leave the room">✕</button><h1 class="mini">${esc(r.name)}</h1><button class="btn ghost small" data-do="hint">💡 Hint</button></div><div id="stage"></div>`, false);
  roomId = id;
  room = ESCAPE.start(document.getElementById("stage"), id, ({ hints }) => {
    delete db.rooms[id];
    if (!db.escaped.includes(id)) db.escaped.push(id);
    save();
    show(`<article class="page end"><div class="big" aria-hidden="true">🎉</div><h1>You escaped!</h1><p>${esc(r.win)}</p><p><b>${hints ? `Hints used: ${hints}` : "You used no hints. Super detective!"}</b></p></article><footer><button class="btn" data-do="exit">🗝️ More rooms</button></footer>`);
  }, db.rooms[id], data => {
    const remote = stored().rooms?.[id];
    const solved = [...new Set([...(Array.isArray(data.solved) ? data.solved : []), ...(Array.isArray(remote?.solved) ? remote.solved : [])])];
    const hints = Math.max(Number.isSafeInteger(data.hints) ? data.hints : 0, Number.isSafeInteger(remote?.hints) ? remote.hints : 0);
    db.rooms[id] = { hints, solved };
    save();
  });
  beginGame("escape");
}
function stickers(list, title) {
  return `<section><h2>${title}: ${list.filter(s => finished(s.id)).length} of ${list.length}</h2><p class="sub">Finish a story to win its sticker.</p><ul class="stickers">${list.map(s => finished(s.id) ? `<li class="${s.topic}" title="${esc(s.title)}"><span role="img" aria-label="${esc(s.title)}">${s.emoji}</span></li>` : `<li class="no" aria-label="Sticker not won yet">?</li>`).join("")}</ul></section>`;
}
function drawAll() {
  document.getElementById("filters").innerHTML = `<button class="chip" data-do="filter" data-id="all" aria-pressed="${filter === "all"}">🌟 All</button>` + topicChips(k => filter === k, "filter");
  document.getElementById("all").innerHTML = S.filter(s => filter === "all" || s.topic === filter).sort((a, b) => finished(a.id) - finished(b.id)).map(s => card(s)).join("");
}

/* ---------- special places ---------- */
const inSpace = t => ALL.filter(s => s.topic === t);
function spaceView(t) {
  run = null;
  if (GATED.includes(t) && locked()) return fromHome(home);
  if (t === "lab") {
    show("",false);
    return SCIENCE_LAB.start(app, db.lab, save);
  }
  if (t === "rescue") {
    show(`<div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button><h1 class="mini">Coast Rescue</h1></div><div id="coast"></div>`);
    const root = document.getElementById("coast"), onActive = beginGame("rescue",false);
    stopRace = GAMES3D.start("rescue", root, { db, save, onActive }, () => { toast("Playing the simple version on this computer."); return RESCUE.start(root, db, save, onActive); });
    return;
  }
  if (t === "hideout") {
    show(`<div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button><h1 class="mini">Island workshop</h1></div><div id="island"></div>`);
    window.HIDEOUT_GAME.start(document.getElementById("island"), db, save);
    beginGame("hideout");
    return;
  }
  const own = { stories: storiesView, stickers: stickersView, race: raceMenu, escape: escapeMenu, math: mathMenu }[t]; if (own) return own();
  if (!SPACES[t]) return home();
  const [e, n, d] = SPACES[t], list = inSpace(t);
  const groups = t === "geo" ? [...new Set(list.map(s => G[s.id].continent))].map(c => [c, list.filter(s => G[s.id].continent === c)]) : [["", list]];
  show(`<div class="${t}"><div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button></div><h1 class="logo space-logo">${e} ${n}</h1><div class="checker"></div><p class="sub">${d}</p>
    ${t === "geo" ? `<button class="btn" data-do="game">🏆 Play the capital city game</button>` : ""}
    ${groups.map(([c, l]) => `<section>${c ? `<h2>${esc(c)}</h2>` : ""}<div class="grid">${l.map(s => card(s)).join("")}</div></section>`).join("")}
    ${stickers(list, t === "geo" ? "Passport stickers" : "Bible stickers")}
    <footer><button class="btn" data-do="exit">🏠 Home</button></footer></div>`);
}
let game = null;
function startGame() { enter("game"); run = null; game = { list: shuffle(inSpace("geo")).slice(0, 5), n: 0, right: 0 }; gameView(); }
function gameView() {
  if (locked()) { home(); return askToRead(); }
  const { list, n, right } = game;
  if (n === list.length) return show(`<div class="geo"><article class="page end"><div class="big" aria-hidden="true">${right > 3 ? "🏆" : "🌍"}</div><h1>Capital city game</h1><p class="score">${right} / ${n}</p><p>${right === n ? "Perfect! You are a world champion!" : right > 2 ? "Great job, explorer!" : "Good try! Visit some countries and play again."}</p></article>
    <footer><button class="btn" data-do="game">Play again</button><button class="btn plain" data-do="exit">${history.state?.space === "geo" ? "🌍 All countries" : "🏠 Home"}</button></footer></div>`);
  const s = list[n], g = G[s.id], wrong = shuffle(inSpace("geo").filter(x => x !== s)).slice(0, 2).map(x => G[x.id].capital);
  show(`<div class="geo">${topBar(n, list.length, `Question ${n + 1} of ${list.length}`)}<article class="page" style="margin-top:16px"><p class="name">Question ${n + 1} of ${list.length}</p><img class="flag huge" src="flags/${g.iso}.svg" alt="Flag of ${esc(g.country)}"><h1>What is the capital of ${esc(g.country)}?</h1>
    <div class="opts">${shuffle([g.capital, ...wrong]).map(a => `<button class="opt" data-do="guess" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div><div id="note" aria-live="polite"></div></article></div>`);
  beginGame("capitals");
}
function guess(b) {
  const g = G[game.list[game.n].id], ok = b.dataset.a === g.capital, note = document.getElementById("note");
  if (ok) game.right++; else b.classList.add("no");
  app.querySelectorAll(".opt").forEach(o => { o.disabled = true; if (o.dataset.a === g.capital) o.classList.add("right"); });
  note.innerHTML = `<div class="note"><p><b>${ok ? "Correct!" : `The capital is ${esc(g.capital)}.`}</b> Landmark: ${esc(g.place)} · ${esc(g.continent)}</p><button class="btn" data-do="nextGuess">${game.n === game.list.length - 1 ? "See my score ▶" : "Next question ▶"}</button></div>`;
  note.scrollIntoView({ block: "nearest" });
}

/* ---------- reading ---------- */
function enter(view, space) {
  const at = history.state?.inside;
  if (!at || (at === "space" && view !== "space")) history.pushState({ inside: view, space: space || history.state?.space, depth: (history.state?.depth || 0) + 1 }, "");
}
function openStory(id) {
  const s = byId(id); if (!s) return;
  enter("story");
  run = { s, page: 0, secs: s.pages.map(() => 0), heard: new Set(), words: 0, q: 0, first: [], missed: [], reading: true, sent: false };
  pageView();
}
// Counts only while the story page is on screen; one page stops counting after 2 minutes.
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now(), d = Math.min(2, (now - lastTick) / 1000); lastTick = now;
  if (run?.reading && !document.hidden) run.secs[run.page] = Math.min(120, run.secs[run.page] + d);
}, 500);

const richText = t => t.split(/(\{[^}]+\})/).map(p => { const m = /^\{([^|]+)\|(.+)\}$/.exec(p); return m ? `<button class="word" data-do="word" data-w="${esc(m[1])}" data-m="${esc(m[2])}">${esc(m[1])}</button>` : esc(p); }).join("");
const photo = s => `<figure class="photo${C[s.id].art ? " drawn" : ""}"><button data-do="zoom" aria-label="Make the picture bigger"><img src="img/${s.id}.jpg" alt="${esc(s.alt)}"></button><figcaption>${C[s.id].art ? "Drawn for this site" : `Picture: ${esc(C[s.id].by)}, ${esc(C[s.id].lic)}`}. Tap to make it bigger.</figcaption></figure>`;
const topBar = (n, total, label) => `<div class="top"><button class="btn ghost small" data-do="exit" aria-label="Back to all stories">✕</button><div class="bar" role="img" aria-label="${label}">${Array.from({ length: total }, (_, i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div></div>`;

const factBar = s => { const g = G[s.id]; return g ? `<dl class="facts"><div>${flag(s.id)}<dd>${esc(g.country)}</dd></div><div><dt>Capital</dt><dd>${esc(g.capital)}</dd></div><div><dt>Famous place</dt><dd>${esc(g.place)}</dd></div><div><dt>Where</dt><dd>${esc(g.continent)}</dd></div></dl>` : ""; };
function pageView() {
  const { s, page } = run, [h, t] = s.pages[page], last = page === s.pages.length - 1;
  show(`<div class="${s.topic}">${topBar(page, s.pages.length, `Page ${page + 1} of ${s.pages.length}`)}${factBar(s)}<div class="reader">${photo(s)}
    <div><article class="page"><p class="name">${s.emoji} ${esc(s.title)}</p><h1>${esc(h)}</h1><p class="text">${richText(t)}</p>
    <div class="row"><button class="btn plain small" data-do="voice">🔊 Read to me</button><button class="btn plain small" data-do="voices">Voice & speed</button></div></article>
    <div class="nav">${page ? `<button class="btn ghost" data-do="prev">◀ Back</button>` : ""}<button class="btn" data-do="next">${last ? "Quiz time! 🏁" : "Next ▶"}</button></div></div></div></div>`);
}
function stopVoice() { READER.stop(); }
function voice(btn) {
  const r = run, page = r.page;
  READER.play(btn, plain(r.s.pages[page].join(". ")), `${r.s.id}-${page}`, () => {
    r.heard.add(page); btn.textContent = "🔊 Read it again";
  }, () => toast("Couldn’t play audio. Try the built-in storyteller."));
}
function openSheet(html, ok = "OK") {
  const btn = `<button class="btn small" data-do="close" aria-label="Close">${ok}</button>`;
  sheet.innerHTML = html;
  (sheet.querySelector(".row") || sheet).insertAdjacentHTML("beforeend", btn);
  sheet.showModal();
}

/* ---------- quiz ---------- */
function quizView() {
  run.reading = false; run.tries = 0;
  const { s, q } = run, item = s.quiz[q];
  show(`<div class="${s.topic}">${topBar(q, s.quiz.length, `Question ${q + 1} of ${s.quiz.length}`)}<article class="page" style="margin-top:16px"><p class="name">Question ${q + 1} of ${s.quiz.length}</p><h1>${esc(item.q)}</h1>
    <div class="opts">${shuffle(item.a).map(a => `<button class="opt" data-do="answer" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div><div id="note" aria-live="polite"></div></article></div>`);
}
function answer(btn) {
  const { s, q } = run, item = s.quiz[q], ok = btn.dataset.a === item.a[0], note = document.getElementById("note");
  if (!run.tries) { run.first[q] = ok; if (!ok) run.missed.push(item.q); }
  run.tries++;
  const nextBtn = `<button class="btn" data-do="nextQ">${q === s.quiz.length - 1 ? "See my score ▶" : "Next question ▶"}</button>`;
  const finish = () => app.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (b.dataset.a === item.a[0]) b.classList.add("right"); });
  if (ok) { finish(); note.innerHTML = `<div class="note"><p><b>${run.tries === 1 ? "Yes! You got it! 🎉" : "That's it! Nice detective work. 🔎"}</b></p>${nextBtn}</div>`; }
  else {
    btn.disabled = true; btn.classList.add("no");
    if (run.tries === 1) note.innerHTML = `<div class="note"><p><b>Not quite. Here is a clue from the story:</b></p><p>${esc(plain(s.pages[item.page][1]))}</p><p><b>Now try again!</b></p></div>`;
    else { finish(); note.innerHTML = `<div class="note"><p><b>Good try! The answer is: ${esc(item.a[0])}.</b></p>${nextBtn}</div>`; }
  }
  note.scrollIntoView({ block: "nearest" });
}

/* ---------- finish + report ---------- */
function readCheck(r) {
  // Under 200 words a minute is a normal top speed for this age; faster than that is a skim.
  const okPages = r.s.pages.filter(([, t], i) => r.heard.has(i) || r.secs[i] >= wordCount(t) / 200 * 60).length;
  const n = r.s.pages.length;
  return okPages === n ? ["yes", "Looks like he really read it"] : okPages >= n / 2 ? ["some", `Skimmed ${n - okPages} of ${n} pages`] : ["no", `Rushed: too fast to read ${n - okPages} of ${n} pages`];
}
function report(r) {
  if (r.sent) return; r.sent = true;
  const score = r.first.filter(Boolean).length, total = r.s.quiz.length, [level, text] = readCheck(r), secs = Math.round(r.secs.reduce((a, b) => a + b, 0));
  r.earned = playTime.credit(r.s.id,level);
  r.rushed = level === "no";
  const h = { id: r.s.id, at: Date.now(), score, total, level, text, secs, heard: r.heard.size, words: r.words, missed: r.missed, earned:r.earned };
  db.hist.push(h); db.hist = db.hist.slice(-300); save();
}
const summary = h => [`Story: ${byId(h.id)?.title || h.id}`, `Reading check: ${h.text} (${mins(h.secs)})`,
  h.heard ? `Listened to ${h.heard} page${h.heard > 1 ? "s" : ""} read aloud` : "", Array.isArray(h.missed) && h.missed.length ? `Missed at first: ${h.missed.join(" / ")}` : ""].filter(Boolean).join("\n");
function endView() {
  const again = finished(run.s.id), rated = db.ratings[run.s.id], from = history.state?.space;
  report(run);
  const reward = run.earned ? (db.lock ? `You earned ${run.earned} minutes! You have ${playTime.label} to play.` : `You earned ${run.earned} minutes! They are saved for later.`) :
    run.rushed ? "That was quick! Take time to read the pages or use Read to me to earn play time." :
    "You earned time for this story already today. Pick a different story for more.";
  const { s } = run, score = run.first.filter(Boolean).length;
  const cheer = ["Good try! Want to read it again and beat your score?", "Nice start! You learned something new.", "Great job! So close to perfect.", "Perfect score! You are a champion!"][score];
  show(`<div class="${s.topic}"><article class="page end"><div class="big" aria-hidden="true">${s.emoji}</div><h1>${again ? "You read it again!" : "You won a sticker!"}</h1><p class="score">${score} / ${s.quiz.length}</p><p>${cheer}</p>
    <p class="wow"><b>🤯 Wow fact:</b> ${esc(s.wow)}</p><p><b>How was this story?</b></p>
    <div class="rate">${[["love", "😍 Loved it"], ["ok", "🙂 It was OK"], ["meh", "😴 Not for me"]].map(([k, l]) => `<button class="btn plain small" data-do="rate" data-id="${k}" aria-pressed="${k === rated}"${k === rated ? ` style="background:var(--lime)"` : ""}>${l}</button>`).join("")}</div></article>
    <div class="goal post-story${run.earned ? " won" : ""}">${db.lock || run.earned ? `<b>${reward}</b>` : ""}<div class="row">${locked() ? "" : `<button class="btn small" data-do="play" data-id="rescue">Coast Rescue</button><button class="btn small" data-do="play" data-id="race">Turbo Racer</button>`}<button class="btn plain small" data-do="goRead">More stories</button><button class="btn ghost small" data-do="exit">Back</button></div></div>
    <section id="more"></section><footer><button class="btn" data-do="exit">${APPS[from] ? `${APPS[from][0]} ${APPS[from][1]}` : "🏠 Home"}</button></footer></div>`);
  drawMore();
}
function nextUp() {
  const t = run.s.topic; if (!SPACES[t]) return picks(2, run.s.id);
  const l = inSpace(t), i = l.indexOf(run.s), after = [...l.slice(i + 1), ...l.slice(0, i)];
  return after.sort((a, b) => finished(a.id) - finished(b.id)).slice(0, 2).map(s => ({ s, why: "" }));
}
function drawMore() { document.getElementById("more").innerHTML = `<h2>What's next?</h2><div class="grid">${nextUp().map(p => card(p.s, p.why)).join("")}</div>`; }

/* ---------- grown-ups ---------- */
function gate() {
  const a = 12 + Math.floor(Math.random() * 7), b = 6 + Math.floor(Math.random() * 4);
  openSheet(`<h2>Grown-ups only</h2><p>What is ${a} × ${b}?</p><input id="gate" inputmode="numeric" autocomplete="off" aria-label="Answer" data-ans="${a * b}">`);
  const ok = sheet.querySelector(".btn"); ok.dataset.do = "gateOk"; ok.setAttribute("aria-label", "Check answer"); document.getElementById("gate").focus();
}
function grown() {
  enter("grown"); run = null;
  show(`<div class="top"><h1 style="font-size:1.5rem">For grown-ups</h1><button class="btn ghost small" data-do="exit" aria-label="Close grown-ups">✕ Close</button></div>
    <div class="panel"><h2>Reading lock</h2><p><b>${db.lock ? `On · ${playTime.label} remaining` : "Off · unlimited play"}</b></p>
    <p>Each story and quiz earns time once per day, including listening. Rushing through doesn’t count. Unused minutes carry over. Reading, math, science and Little Explorers are always open.</p>
    <div class="row"><label>Minutes per story <select id="allowance">${PLAY_TIME.OPTIONS.map(n => `<option${playTime.minutes===n ? " selected" : ""}>${n}</option>`).join("")}</select></label>
    <button class="btn plain small" data-do="lock">${db.lock ? "Turn the lock off" : "Turn the lock on"}</button></div><small>Changes apply to future stories. Turning the lock off keeps the current balance.</small></div>
    <div class="panel"><h2>Reading log</h2>${db.hist.length ? `<ul class="log">${db.hist.slice(-40).reverse().map(h => `<li><b>${h.score}/${h.total} · ${esc(byId(h.id)?.title || h.id)}</b><small>${new Date(h.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</small><small style="white-space:pre-line">${esc(summary(h).split("\n").slice(1).join("\n"))}</small></li>`).join("")}</ul>` : "<p>No stories finished yet.</p>"}
      <p>The reading check uses time spent on each page. It is a good hint, not proof. Asking him to tell you the story is the best test.</p></div>
    <div class="panel"><h2>Math Quest</h2><p>Level <b>${db.math.level + 1}</b> of ${window.MATH_GAME.LEVELS.length} (best: ${db.math.best + 1}) · ⭐ ${db.math.stars} stars · ${db.math.rounds} rounds · ${db.math.correct}/${db.math.answered} right. Three first-try answers in a row advance a mission. Practice keeps his place.</p></div>
    <div class="panel"><h2>Science Lab</h2><p>${esc(SCIENCE_LAB.summary(db.lab))}</p></div>
    <div class="panel"><h2>About</h2><p>${esc(window.HIDEOUT_GAME.summary(db.hideout, db))}</p><p>Reading history, Math Quest progress and the hideout stay on this device. <a href="credits.html">Picture credits and sources</a></p><button class="btn plain small" data-do="wipe">Erase reading history</button></div>`);
}

/* ---------- events ---------- */
let leaving = false;
const explorer = new URLSearchParams(location.search).get("lab");
const littleLab = ["fox", "whale"].includes(explorer);
const goHome = () => {
  if (littleLab) { location.replace(`explore/#/home/${explorer}`); return; }
  if (history.state?.inside) { leaving = true; history.back(); } else home();
};
// Return to the home entry first, so Home and the browser's Back stay one step apart.
let afterHome = null;
function fromHome(open) {
  const depth = history.state?.depth;
  if (!depth) return open();
  leaving = true; afterHome = open; history.go(-depth);
}
const actions = {
  voices: () => {
    stopVoice();
    openSheet(`<div id="reading-settings"></div>`, "Done");
    sheet.addEventListener("close", READER.controls(sheet.querySelector("#reading-settings")), {once:true});
  },
  pauseGame, app: b => openApp(b.dataset.id),
  goRead: () => {
    sheet.close();
    fromHome(() => openApp("stories"));
  },
  play: b => fromHome(() => openApp(b.dataset.id)),
  paint: b => { paint = b.dataset.id; raceMenu(); app.querySelector(`[data-id="${paint}"]`).focus(); }, sound: () => { sound = !sound; raceMenu(); app.querySelector("[data-do=sound]").focus(); },
  race: b => startRace(b.dataset.id), room: b => startRoom(b.dataset.id), hint: () => room?.hint(),
  lock: () => { db.lock = !db.lock; save(); grown(); }, game: () => openApp("capitals"), guess, nextGuess: () => { game.n++; gameView(); },
  open: b => openStory(b.dataset.id), exit: goHome,
  next: () => { if (run.page < run.s.pages.length - 1) { run.page++; pageView(); } else quizView(); },
  prev: () => { run.page--; pageView(); },
  voice, word: b => { run.words++; openSheet(`<h2>${esc(b.dataset.w)}</h2><p>${esc(b.dataset.m)}</p>`); },
  zoom: () => openSheet(`<img src="img/${run.s.id}.jpg" alt="${esc(run.s.alt)}"><p>${esc(run.s.alt)}</p>`), close: () => sheet.close(),
  answer, nextQ: () => { if (run.q < run.s.quiz.length - 1) { run.q++; quizView(); } else endView(); },
  rate: b => { db.ratings[run.s.id] = b.dataset.id; save(); b.parentNode.querySelectorAll("button").forEach(x => { x.setAttribute("aria-pressed", x === b); x.style.background = x === b ? "var(--lime)" : ""; }); drawMore(); toast("Thanks! I'll use that to pick your next stories."); },
  filter: b => { filter = b.dataset.id; drawAll(); document.querySelector(`#filters [data-id="${filter}"]`).focus(); },
  likes: likesView, like: b => likesView.toggle(b.dataset.id), likesDone: () => likesView.done(),
  grown: gate,
  gateOk: () => { const g = document.getElementById("gate"), ok = g.value.trim() === g.dataset.ans; sheet.close(); ok ? grown() : toast("That's not it."); },
  wipe: () => { if (confirm("Erase all reading history and stickers on this device?")) { db.hist = []; db.ratings = {}; save(); grown(); } }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) actions[b.dataset.do]?.(b); });
app.addEventListener("change", e => {
  if (e.target.id === "allowance") {
    playTime.setMinutes(Number(e.target.value));
    toast(`Future stories earn ${playTime.minutes} minutes each.`);
  }
});
window.addEventListener("keydown", e => {
  if (sheet.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target.matches("input,select,textarea")) return;
  if (playing && (e.key === "Escape" || e.key.toLowerCase() === "p")) {
    if (playing.kind !== "race") { e.preventDefault(); pauseGame(); return; }
    if (stopRace?.loading) { e.preventDefault(); stopRace.toggle(); return; }
  }
  if (!run) return;
  let target;
  if (run.reading) {
    if (e.key === "ArrowRight") target = app.querySelector("[data-do=next]");
    if (e.key === "ArrowLeft") target = app.querySelector("[data-do=prev]");
  } else {
    if (/^[1-4]$/.test(e.key)) target = app.querySelectorAll("[data-do=answer]")[Number(e.key)-1];
    if (e.key === "ArrowRight") target = app.querySelector("[data-do=nextQ]");
  }
  if (target) { e.preventDefault(); target.click(); }
});
sheet.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "gate") { e.preventDefault(); actions.gateOk(); } });
window.addEventListener("popstate", () => {
  const wasOpen = sheet.open; if (wasOpen) sheet.close();
  if (!leaving && run && (wasOpen || !run.reading || run.page)) {
    enter("story");
    if (!wasOpen) {
      if (run.reading) run.page--; else { run.reading = true; run.q = 0; }
      pageView();
    }
    return;
  }
  leaving = false;
  if (afterHome) { const open = afterHome; afterHome = null; run = null; return open(); }
  const state = history.state;
  state?.inside === "space" ? spaceView(state.space) : home();
});
window.addEventListener("pagehide", stopVoice);
if (history.state?.inside) history.replaceState(null, "");
if (littleLab) {
  const key = `twins-${explorer}-lab`;
  let lab;
  try { lab = JSON.parse(localStorage.getItem(key)); } catch {}
  lab = SCIENCE_LAB.clean(lab);
  lab.age = "little";
  SCIENCE_LAB.start(app, lab, () => {
    try { localStorage.setItem(key, JSON.stringify(lab)); } catch {}
  });
} else home();
})();
