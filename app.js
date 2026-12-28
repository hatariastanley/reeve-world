(() => {
"use strict";
const ALL = window.STORIES, G = window.GEO, C = window.CREDITS, KEY = "reeves-world";
const PLAYS_PER_STORY = 3, MAX_PLAYS = 12;
const TOPICS = { kpop:["🎤","K-pop & Demon Hunters"], beasts:["🦖","Dinosaurs & wild animals"], space:["🚀","Space & robots"], games:["🎮","Video games"], movies:["🏰","Disney & movies"], cars:["🏎️","Cars"], mystery:["🔎","Mysteries"], history:["🏛️","History"], science:["🧪","Science"], fun:["🎉","Fun stories"] };
// Spaces have their own page and sticker book, and stay out of the main list and "Picked for you".
const SPACES = { bible:["📖","Bible Stories","Brave heroes, giant fish and big promises."], geo:["🌍","Around the World","Pick a country. See its capital and a famous place."] };
const S = ALL.filter(s => !SPACES[s.topic]);
const label = t => TOPICS[t] || SPACES[t];
const app = document.getElementById("app"), sheet = document.getElementById("sheet"), toastEl = document.getElementById("toast");
const byId = id => ALL.find(s => s.id === id) || (db.myStories || []).find(s => s.id === id); /* PARALLEL STORIES INTEGRATION */
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = t => t.replace(/\{([^|]+)\|[^}]+\}/g, "$1");
const wordCount = t => plain(t).split(/\s+/).length;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mins = s => s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`;

/* ---------- saved on this device only ---------- */
const fresh = () => ({ likes: null, hist: [], ratings: {}, lock: true, plays: 0, races: {}, escaped: [], math: null, hideout: null, myStories: [] }); /* PARALLEL STORIES INTEGRATION */
let db = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    const hadPlays = "plays" in saved;
    db = Object.assign(fresh(), saved);
    if (!Array.isArray(db.likes)) db.likes = null;
    if (!Array.isArray(db.hist)) db.hist = [];
    db.hist = db.hist.filter(h => h && typeof h === "object").map(h => ({ ...h, missed: Array.isArray(h.missed) ? h.missed : [] }));
    const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
    db.ratings = obj(db.ratings); db.races = obj(db.races);
    if (!Array.isArray(db.escaped)) db.escaped = [];
    if (typeof db.lock !== "boolean") db.lock = true;
    db.plays = typeof db.plays === "number" && Number.isFinite(db.plays)
      ? Math.max(0, Math.min(MAX_PLAYS, Math.floor(db.plays))) : 0;
    // Old saves had a day-long unlock instead of plays: grant today's earned plays once.
    if (!hadPlays && readToday()) db.plays = PLAYS_PER_STORY;
    save();
  }
} catch { /* private mode or damaged data: start fresh */ }
delete db.code; delete db.outbox;
db.math = window.MATH_GAME.clean(db.math);
db.hideout = window.HIDEOUT_GAME.clean(db.hideout, db);
db.races = window.RACE.clean(db.races, db);
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage blocked */ } }
/* PARALLEL STORIES INTEGRATION: clean and persist generated stories on load */
db.myStories = window.STORY_MAKER ? window.STORY_MAKER.clean(db.myStories) : [];
save();
/* PARALLEL STORIES INTEGRATION: support local SVG art and inline generated story art */
const artSrc = s => esc(s.img || `img/${s.id}.${C[s.id]?.svg ? "svg" : "jpg"}`);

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
  const score = s => (topic[s.topic] || 0) + s.tags.reduce((a, t) => a + (tag[t] || 0), 0) - (s.topic === lastTopic ? 1 : 0) - (finished(s.id) ? 100 : 0);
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
let filter = "all", run = null, room = null;
function show(html, focus = true) {
  stopVoice(); window.MATH_GAME.stop(); window.HIDEOUT_GAME.stop(); window.RACE.stop(); room = null; app.innerHTML = html; window.scrollTo(0, 0);
  if (focus) { const h = app.querySelector("h1,h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
let toastT;
function toast(t) { toastEl.textContent = t; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 4500); }
const flag = id => `<img class="flag" src="flags/${G[id].iso}.svg" alt="">`;
const card = (s, why = "") => `<button class="card ${s.topic}" data-do="open" data-id="${s.id}">
  <span class="pic"><img src="${artSrc(s)}" alt="" loading="lazy"><span class="tag">${G[s.id] ? `📍 ${esc(G[s.id].place)}` : `${label(s.topic)[0]} ${esc(label(s.topic)[1])}`}</span>${finished(s.id) ? `<span class="done">✓ Read</span>` : ""}</span>
  <span class="info">${G[s.id] ? `<b class="flagged">${flag(s.id)}${esc(G[s.id].country)}</b>Capital: <strong>${esc(G[s.id].capital)}</strong>` : `<b>${s.emoji} ${esc(s.title)}</b>${esc(s.hook)}`}${why ? `<span class="why">${esc(why)}</span>` : ""}</span></button>`;
const topicChips = (on, act) => Object.entries(TOPICS).map(([k, [e, n]]) => `<button class="chip ${k}" data-do="${act}" data-id="${k}" aria-pressed="${on(k)}">${e} ${esc(n)}</button>`).join("");

function likesView() {
  run = null;
  if (db.likes) enter("likes");
  const chosen = new Set(db.likes || []);
  const draw = () => show(`<h1 class="logo">Reeve's World</h1><div class="checker"></div><h2>What do you like?</h2><p class="sub">Tap as many as you want. You can change this later.</p>
    ${db.likes ? "" : `<div class="kinder-section shelf">${kindergartenRow()}</div>`}
    <div class="chips">${topicChips(k => chosen.has(k), "like")}</div><button class="btn" data-do="likesDone">Show me stories!</button>${db.likes ? `<button class="btn ghost" data-do="exit">Cancel</button>` : ""}`, false);
  likesView.toggle = k => { chosen.has(k) ? chosen.delete(k) : chosen.add(k); draw(); app.querySelector(`[data-id="${k}"]`).focus(); };
  likesView.done = () => { db.likes = [...chosen]; save(); goHome(); };
  draw();
}
// Rushing through a story does not count, so the games stay a reward for reading.
function readToday() { return db.hist.some(h => h.level !== "no" && new Date(h.at).toDateString() === new Date().toDateString()); }
const locked = () => db.lock && db.plays <= 0;
let ticketNo = 0;
function stampTicket() {
  const t = ++ticketNo;
  history.replaceState({ ...(history.state && typeof history.state === "object" ? history.state : {}), ticket: t }, "");
  return t;
}
const openLockedSheet = () => openSheet(`<h2>🔒 Read first, then play!</h2><p>Read a story and finish its quiz to earn ${PLAYS_PER_STORY} plays. Each game session uses 1 play.</p><p>Take your time. Zooming through the pages doesn't count!</p><div class="row"><button class="btn" data-do="goRead">📚 Pick a story</button></div>`, "Not now");
function spendPlay() {
  if (!db.lock) return true;
  if (db.plays <= 0) { openLockedSheet(); return false; }
  db.plays = Math.max(0, db.plays - 1);
  stampTicket();
  save();
  if (locked()) toast(`🎟️ Last play used! Read a story for ${PLAYS_PER_STORY} more.`);
  return true;
}
function startHideout() {
  // A ticket on this history entry means this visit already paid for its play.
  if (db.lock && history.state?.ticket) return window.HIDEOUT_GAME.start(app, db, save);
  if (!spendPlay()) return;
  window.HIDEOUT_GAME.start(app, db, save);
}
const APPS = {
  stories: ["📚", "Stories", "Dinos, cars, space and more"], bible: ["📖", "Bible Stories", "Brave heroes and big promises"], geo: ["🌍", "Around the World", "26 countries to explore"],
  race: ["🏎️", "Apex Kid Grand Prix", "Low chase-cam racing through 5 worlds"], escape: ["🗝️", "Escape Rooms", "Solve puzzles. Get out!"], math: ["🧮", "Math Quest", "Climb the number trail"], hideout: ["🏝️", "Reeve's Hideout", "Your buddy and your island"], capitals: ["🏆", "Capital City Game", "Guess five capital cities"], stickers: ["🌟", "Sticker Book", "See what you have won"]
};
const APP_ICONS = {
  stories: "icons/stories.svg", bible: "icons/bible.svg", geo: "icons/geo.svg",
  race: "icons/race.svg", escape: "icons/escape.svg", math: "icons/math.svg", hideout: "icons/hideout.svg", capitals: "icons/capitals.svg", stickers: "icons/stickers.svg"
};

const GATED = ["race", "escape", "math", "hideout"];
const appRow = k => {
  const [, n, d] = APPS[k], gated = GATED.includes(k), shut = gated && locked(), ticket = gated && db.lock && !shut;
  return `<button class="app" data-do="app" data-id="${k}">
    <span class="icon i-${k}"><img src="${APP_ICONS[k]}" alt=""></span>
    <span class="app-text"><b>${n}</b><span>${d}</span></span>
    <span class="get${shut ? " shut" : ticket ? " tickets" : ""}">${shut ? "Locked" : ticket ? `🎟️ ${db.plays}` : "Open"}</span>
  </button>`;
};
const kindergartenRow = () => `<div class="kinder-cards">
  <a class="app app-coach" href="explore/#/coach">
    <span class="icon"><img src="icons/coach.svg" alt=""></span>
    <span class="app-text"><b>Reading Coach · Sound to Word</b><span>Pure sounds, smooth blending, letters to little books</span></span>
    <span class="get">Open</span>
  </a>
  <a class="app app-kinder" href="explore/">
    <span class="icon"><img src="icons/fox.svg" alt=""></span>
    <span class="app-text"><b>Little Explorers</b><span>Fox &amp; Whale: Word Rocket, Sound Safari, Bubble Count, Shape Builder</span></span>
    <span class="get">Open</span>
  </a>
</div>`;
const shelf = (title, keys) => `<section><h2>${title}</h2><div class="shelf">${keys.map(appRow).join("")}</div></section>`;
function home() {
  run = null;
  if (db.likes === null) return likesView();
  const { s, why } = picks(2)[0];
  show(`<div class="top"><h1 class="logo">Reeve's World</h1></div><div class="checker"></div>
    ${db.lock ? `<p class="goal${db.plays > 0 ? " won" : ""}">${db.plays > 0 ? `🎟️ <b>${db.plays} play${db.plays === 1 ? "" : "s"} left</b> · ${db.plays >= MAX_PLAYS ? "Plays are full!" : `Read a story for ${PLAYS_PER_STORY} more`}` : `🎟️ <b>0 plays</b> · Read a story to play`}</p>` : ""}
    <button class="feature ${s.topic}" data-do="open" data-id="${s.id}"><img src="${artSrc(s)}" alt=""><span class="feature-text"><small>TODAY'S STORY</small><b>${s.emoji} ${esc(s.title)}</b><span>${esc(why)}</span></span><span class="get">READ</span></button>
    <div class="kinder-section shelf">${kindergartenRow()}</div>
    <div class="shelves">${shelf("Read and explore", ["stories", "bible", "geo"])}${shelf("Games", ["race", "escape", "math", "hideout", "capitals"])}</div>${shelf("My stuff", ["stickers"])}
    ${window.STORY_MAKER.homeShelves()} <!-- PARALLEL STORIES INTEGRATION -->
    <footer><button class="btn ghost small" data-do="likes">💜 Change what I like</button><button class="btn ghost small" data-do="grown">🔒 Grown-ups</button></footer>`);
}
function openApp(k) {
  if (GATED.includes(k) && locked()) { openLockedSheet(); return; }
  if (k === "capitals") return startGame();
  if (k === "math") { enter("space", "math"); return mathMenu(); }
  if (k === "hideout") { enter("space", "hideout"); return startHideout(); }
  if (k === "race") { enter("space", "race"); return window.RACE.start(app, db, save); }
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

/* ---------- games ---------- */
const mathMenu = () => window.MATH_GAME.start(app, db.math, save);
/* ---------- escape rooms ---------- */
function escapeMenu() {
  show(`${backBar}<h1 class="logo space-logo">🗝️ Escape Rooms</h1><div class="checker"></div><p class="sub">Search the room, solve the puzzles and get out!</p><div class="doors">${Object.entries(ESCAPE.ROOMS).map(([k, r]) => `<button class="door" style="--c:${r.color}" data-do="room" data-id="${k}"><span class="big-e" aria-hidden="true">${r.emoji}</span><span><b>${esc(r.name)}</b>${db.escaped.includes(k) ? "✓ You escaped! Play again?" : "Can you get out?"}</span></button>`).join("")}</div>`);
}
function startRoom(id) {
  if (!spendPlay()) return;
  const r = ESCAPE.ROOMS[id];
  enter("play", "escape"); show(`<div class="top"><button class="btn ghost small" data-do="exit" aria-label="Leave the room">✕</button><h1 class="mini">${esc(r.name)}</h1><button class="btn ghost small" data-do="hint">💡 Hint</button></div><div id="stage"></div>`, false);
  room = ESCAPE.start(document.getElementById("stage"), id, ({ hints }) => {
    if (!db.escaped.includes(id)) { db.escaped.push(id); save(); }
    show(`<article class="page end"><div class="big" aria-hidden="true">🎉</div><h1>You escaped!</h1><p>${esc(r.win)}</p><p><b>${hints ? `Hints used: ${hints}` : "You used no hints. Super detective!"}</b></p></article><footer><button class="btn" data-do="exit">🗝️ More rooms</button></footer>`);
  });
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
  const own = { stories: storiesView, stickers: stickersView, race: () => window.RACE.start(app, db, save), escape: escapeMenu, math: mathMenu, hideout: startHideout }[t]; if (own) return own();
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
  const { list, n, right } = game;
  if (n === list.length) return show(`<div class="geo"><article class="page end"><div class="big" aria-hidden="true">${right > 3 ? "🏆" : "🌍"}</div><h1>Capital city game</h1><p class="score">${right} / ${n}</p><p>${right === n ? "Perfect! You are a world champion!" : right > 2 ? "Great job, explorer!" : "Good try! Visit some countries and play again."}</p></article>
    <footer><button class="btn" data-do="game">Play again</button><button class="btn plain" data-do="exit">${history.state?.space === "geo" ? "🌍 All countries" : "🏠 Home"}</button></footer></div>`);
  const s = list[n], g = G[s.id], wrong = shuffle(inSpace("geo").filter(x => x !== s)).slice(0, 2).map(x => G[x.id].capital);
  show(`<div class="geo">${topBar(n, list.length, `Question ${n + 1} of ${list.length}`)}<article class="page" style="margin-top:16px"><p class="name">Question ${n + 1} of ${list.length}</p><img class="flag huge" src="flags/${g.iso}.svg" alt="Flag of ${esc(g.country)}"><h1>What is the capital of ${esc(g.country)}?</h1>
    <div class="opts">${shuffle([g.capital, ...wrong]).map(a => `<button class="opt" data-do="guess" data-a="${esc(a)}">${esc(a)}</button>`).join("")}</div><div id="note" aria-live="polite"></div></article></div>`);
}
function guess(b) {
  const g = G[game.list[game.n].id], ok = b.dataset.a === g.capital, note = document.getElementById("note");
  if (ok) game.right++; else b.classList.add("no");
  app.querySelectorAll(".opt").forEach(o => { o.disabled = true; if (o.dataset.a === g.capital) o.classList.add("right"); });
  note.innerHTML = `<div class="note"><p><b>${ok ? "Yes! You got it! 🎉" : `Good try! It is ${esc(g.capital)}.`}</b></p><button class="btn" data-do="nextGuess">${game.n === game.list.length - 1 ? "See my score ▶" : "Next question ▶"}</button></div>`;
  note.scrollIntoView({ block: "nearest" });
}

/* ---------- reading ---------- */
function enter(view, space) {
  const at = history.state?.inside;
  if (!at || (at === "space" && view !== "space")) history.pushState({ inside: view, space: space || history.state?.space }, "");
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
const photo = s => `<figure class="photo${C[s.id]?.art ? " drawn" : ""}"><button data-do="zoom" aria-label="Make the picture bigger"><img src="${artSrc(s)}" alt="${esc(s.alt)}"></button><figcaption>${s.img ? "Original art made just for you" : C[s.id].art ? "Drawn for this site" : `Picture: ${esc(C[s.id].by)}, ${esc(C[s.id].lic)}`}. Tap to make it bigger.</figcaption></figure>`; /* PARALLEL STORIES INTEGRATION */
const topBar = (n, total, label) => `<div class="top"><button class="btn ghost small" data-do="exit" aria-label="Back to all stories">✕</button><div class="bar" role="img" aria-label="${label}">${Array.from({ length: total }, (_, i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div></div>`;

const factBar = s => { const g = G[s.id]; return g ? `<dl class="facts"><div>${flag(s.id)}<dd>${esc(g.country)}</dd></div><div><dt>Capital</dt><dd>${esc(g.capital)}</dd></div><div><dt>Famous place</dt><dd>${esc(g.place)}</dd></div><div><dt>Where</dt><dd>${esc(g.continent)}</dd></div></dl>` : ""; };
function pageView() {
  const { s, page } = run, [h, t] = s.pages[page], last = page === s.pages.length - 1;
  show(`<div class="${s.topic}">${topBar(page, s.pages.length, `Page ${page + 1} of ${s.pages.length}`)}${factBar(s)}<div class="reader">${photo(s)}
    <div><article class="page"><p class="name">${s.emoji} ${esc(s.title)}</p><h1>${esc(h)}</h1><p class="text">${richText(t)}</p>
    ${"speechSynthesis" in window ? `<button class="btn plain small" data-do="voice">🔊 Read to me</button>` : ""}</article>
    <div class="nav">${page ? `<button class="btn ghost" data-do="prev">◀ Back</button>` : ""}<button class="btn" data-do="next">${last ? "Quiz time! 🏁" : "Next ▶"}</button></div></div></div></div>`);
}
let voiceOn = false, voiceNo = 0;
function stopVoice() { voiceNo++; voiceOn = false; if ("speechSynthesis" in window) speechSynthesis.cancel(); }
function voice(btn) {
  if (voiceOn) { stopVoice(); btn.textContent = "🔊 Read to me"; return; }
  stopVoice();
  const no = voiceNo, r = run, page = r.page, u = new SpeechSynthesisUtterance(plain(r.s.pages[page].join(". ")));
  u.lang = "en-US"; u.rate = .92;
  u.onend = () => { if (no !== voiceNo) return; r.heard.add(page); voiceOn = false; btn.textContent = "🔊 Read it again"; };
  u.onerror = () => { if (no !== voiceNo) return; voiceOn = false; btn.textContent = "🔊 Read to me"; toast("Reading aloud isn't working on this device."); };
  voiceOn = true; btn.textContent = "⏹ Stop"; speechSynthesis.speak(u);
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
  if (r.sent) return 0; r.sent = true;
  const score = r.first.filter(Boolean).length, total = r.s.quiz.length, [level, text] = readCheck(r), secs = Math.round(r.secs.reduce((a, b) => a + b, 0));
  const h = { id: r.s.id, at: Date.now(), score, total, level, text, secs, heard: r.heard.size, words: r.words, missed: r.missed };
  db.hist.push(h); db.hist = db.hist.slice(-300);
  const earned = h.level !== "no" ? Math.min(PLAYS_PER_STORY, MAX_PLAYS - db.plays) : 0;
  db.plays += earned;
  r.earned = earned;
  save();
  return earned;
}
const summary = h => [`Story: ${byId(h.id)?.title || h.id}`, `Reading check: ${h.text} (${mins(h.secs)})`,
  h.heard ? `Listened to ${h.heard} page${h.heard > 1 ? "s" : ""} read aloud` : "", Array.isArray(h.missed) && h.missed.length ? `Missed at first: ${h.missed.join(" / ")}` : ""].filter(Boolean).join("\n");
function endView() {
  const again = finished(run.s.id), rated = db.ratings[run.s.id], was = locked(), from = history.state?.space;
  const earned = report(run);
  const { s } = run, score = run.first.filter(Boolean).length;
  const cheer = ["Good try! Want to read it again and beat your score?", "Nice start! You learned something new.", "Great job! So close to perfect.", "Perfect score! You are a champion!"][score];
  const playBtns = `<div class="row"><button class="btn" data-do="play" data-id="race">🏎️ Race</button><button class="btn" data-do="play" data-id="escape">🗝️ Escape</button><button class="btn" data-do="play" data-id="math">🧮 Math Quest</button><button class="btn" data-do="play" data-id="hideout">🏝️ Hideout</button></div>`;
  const reward = earned > 0
    ? `<div class="goal won"><b>🎟️ +${earned} plays!</b> You have ${db.plays} play${db.plays === 1 ? "" : "s"} left. Each game session uses 1 play.${playBtns}</div>`
    : was ? `<p class="goal">🔒 That was super fast! Read a story slowly, or press <b>Read to me</b>, to earn ${PLAYS_PER_STORY} plays.</p>`
      : db.lock && db.plays >= MAX_PLAYS ? `<p class="goal won">🎟️ You already have ${MAX_PLAYS} plays saved — the max!</p>` : "";
  show(`<div class="${s.topic}"><article class="page end"><div class="big" aria-hidden="true">${s.emoji}</div><h1>${again ? "You read it again!" : "You won a sticker!"}</h1><p class="score">${score} / ${s.quiz.length}</p><p>${cheer}</p>
    <p class="wow"><b>🤯 Wow fact:</b> ${esc(s.wow)}</p><p><b>How was this story?</b></p>
    <div class="rate">${[["love", "😍 Loved it"], ["ok", "🙂 It was OK"], ["meh", "😴 Not for me"]].map(([k, l]) => `<button class="btn plain small" data-do="rate" data-id="${k}" aria-pressed="${k === rated}"${k === rated ? ` style="background:var(--lime)"` : ""}>${l}</button>`).join("")}</div></article>
    ${reward}
    <section id="more"></section><footer><button class="btn" data-do="exit">${APPS[from] ? `${APPS[from][0]} ${APPS[from][1]}` : "🏠 Home"}</button></footer></div>`);
  drawMore();
}
function nextUp() {
  const t = run.s.topic; if (!SPACES[t]) return picks(2, run.s.id);
  const l = inSpace(t), i = l.indexOf(run.s), after = [...l.slice(i + 1), ...l.slice(0, i)];
  return after.sort((a, b) => finished(a.id) - finished(b.id)).slice(0, 2).map(s => ({ s, why: "" }));
}
/* PARALLEL STORIES INTEGRATION: "More like this" / "Because you loved ..." shelf */
function drawMore() {
  const el = document.getElementById("more");
  if (window.STORY_MAKER) { el.innerHTML = window.STORY_MAKER.endShelf(run.s); return; }
  el.innerHTML = `<h2>What's next?</h2><div class="grid">${nextUp().map(p => card(p.s, p.why)).join("")}</div>`;
}

/* ---------- grown-ups ---------- */
function twinsSummary() {
  const num = (v, max) => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, max) : 0;
  return ["fox", "whale"].map((key) => {
    let raw = null;
    try { raw = localStorage.getItem("twins-" + key); } catch (err) { /* ignore */ }
    let s = {};
    try { s = JSON.parse(raw) || {}; } catch (err) { s = {}; }
    const c = s.coach && typeof s.coach === "object" ? s.coach : {};
    const name = key === "fox" ? "Fox" : "Whale";
    return `<p><b>${name}</b>: ⭐ ${num(s.stars, 1e6)} stars, ${num(s.stickers, 1e5)} stickers; Reading Coach level ${num(c.level, 9) + 1}, ${num(c.done, 1e6)} smooth-blending rounds, ${num(c.sessions, 1e5)} daily sessions, ${num(c.reviews, 1e6)} gentle reviews; arcade plays ${["rocket", "safari", "bubbles", "builder"].reduce((n, k) => n + num(s.games && s.games[k] && s.games[k].plays, 1e5), 0)}.</p>`;
  }).join("") + `<p>Saved only in this browser under <code>twins-fox</code> and <code>twins-whale</code>. Microphone audio is never recorded or sent anywhere.</p>`;
}
function gate() {
  const a = 12 + Math.floor(Math.random() * 7), b = 6 + Math.floor(Math.random() * 4);
  openSheet(`<h2>Grown-ups only</h2><p>What is ${a} × ${b}?</p><input id="gate" inputmode="numeric" autocomplete="off" aria-label="Answer" data-ans="${a * b}">`);
  const ok = sheet.querySelector(".btn"); ok.dataset.do = "gateOk"; ok.setAttribute("aria-label", "Check answer"); document.getElementById("gate").focus();
}
function grown() {
  enter("grown"); run = null;
  show(`<div class="top"><h1 style="font-size:1.5rem">For grown-ups</h1><button class="btn ghost small" data-do="exit" aria-label="Close grown-ups">✕ Close</button></div>
    <div class="panel"><h2>Reading log</h2>${db.hist.length ? `<ul class="log">${db.hist.slice(-40).reverse().map(h => `<li><b>${h.score}/${h.total} · ${esc(byId(h.id)?.title || h.id)}</b><small>${new Date(h.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</small><small style="white-space:pre-line">${esc(summary(h).split("\n").slice(1).join("\n"))}</small></li>`).join("")}</ul>` : "<p>No stories finished yet.</p>"}
      <p>The reading check uses time spent on each page. It is a good hint, not proof. Asking him to tell you the story is the best test.</p></div>
    <div class="panel"><h2>Reading lock</h2><p>${db.lock ? `<b>On.</b> Each story that passes the reading check earns ${PLAYS_PER_STORY} game plays (up to ${MAX_PLAYS} saved). Each game session uses 1 play. <b>${db.plays} play${db.plays === 1 ? "" : "s"} left.</b> A rushed story earns nothing.` : "<b>Off.</b> The games are always open."}</p><button class="btn plain small" data-do="lock">${db.lock ? "Turn the lock off" : "Turn the lock on"}</button></div>
    <div class="panel"><h2>Math Quest</h2><p>Level <b>${db.math.level + 1}</b> of ${window.MATH_GAME.LEVELS.length} (best: ${db.math.best + 1}) · ⭐ ${db.math.stars} stars · ${db.math.rounds} rounds · ${db.math.correct}/${db.math.answered} right. The level climbs after 3 right in a row and drops back after a miss.</p></div>
    <div class="panel"><h2>Apex Kid Grand Prix</h2><p>${esc(window.RACE.summary(db))}</p></div>
    <div class="panel"><h2>Little Explorers &amp; Reading Coach</h2>${twinsSummary()}</div>
    <div class="panel"><h2>About</h2><p>${esc(window.HIDEOUT_GAME.summary(db.hideout, db))}</p><p>Reading history, Math Quest progress, the garage racer and the hideout stay on this device. <a href="credits.html">Picture credits and sources</a></p><button class="btn plain small" data-do="wipe">Erase reading history</button></div>`);
}

/* ---------- events ---------- */
let leaving = false;
const goHome = () => { if (history.state?.inside) { leaving = true; history.back(); } else home(); };
const actions = {
  app: b => openApp(b.dataset.id), goRead: () => { sheet.close(); openApp("stories"); },
  play: b => { history.replaceState({ inside: "space", space: b.dataset.id }, ""); spaceView(b.dataset.id); },
  room: b => startRoom(b.dataset.id), hint: () => room?.hint(),
  lock: () => { db.lock = !db.lock; save(); grown(); }, game: startGame, guess, nextGuess: () => { game.n++; gameView(); },
  open: b => openStory(b.dataset.id), exit: goHome,
  next: () => { if (run.page < run.s.pages.length - 1) { run.page++; pageView(); } else quizView(); },
  prev: () => { run.page--; pageView(); },
  voice, word: b => { run.words++; openSheet(`<h2>${esc(b.dataset.w)}</h2><p>${esc(b.dataset.m)}</p>`); },
  zoom: () => openSheet(`<img src="${artSrc(run.s)}" alt="${esc(run.s.alt)}"><p>${esc(run.s.alt)}</p>`), close: () => sheet.close(),
  answer, nextQ: () => { if (run.q < run.s.quiz.length - 1) { run.q++; quizView(); } else endView(); },
  rate: b => { db.ratings[run.s.id] = b.dataset.id; save(); b.parentNode.querySelectorAll("button").forEach(x => { x.setAttribute("aria-pressed", x === b); x.style.background = x === b ? "var(--lime)" : ""; }); drawMore(); toast("Thanks! I'll use that to pick your next stories."); },
  filter: b => { filter = b.dataset.id; drawAll(); document.querySelector(`#filters [data-id="${filter}"]`).focus(); },
  likes: likesView, like: b => likesView.toggle(b.dataset.id), likesDone: () => likesView.done(),
  grown: gate,
  gateOk: () => { const g = document.getElementById("gate"), ok = g.value.trim() === g.dataset.ans; sheet.close(); ok ? grown() : toast("That's not it."); },
  wipe: () => { if (confirm("Erase all reading history and stickers on this device?")) { db = { ...fresh(), likes: db.likes, lock: db.lock }; db.math = window.MATH_GAME.clean(db.math); db.races = window.RACE.clean(db.races, db); save(); grown(); } }
};
// Charge 1 play when a gated game session actually starts, not when browsing its menu.
document.addEventListener("click", e => {
  const b = e.target.closest("[data-g],[data-m]");
  if (!b) return;
  const a = b.dataset.g, m = b.dataset.m;
  if (a !== "start" && a !== "endless" && a !== "again" && m !== "play") return;
  if (!spendPlay()) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
window.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.target !== document.body || document.querySelector("dialog[open]") || history.state?.space !== "race") return;
  if (!spendPlay()) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
document.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) actions[b.dataset.do]?.(b); });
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
  const state = history.state;
  state?.inside === "space" ? spaceView(state.space) : home();
});
window.addEventListener("pagehide", stopVoice);
if (history.state?.inside) history.replaceState(null, "");
/* PARALLEL STORIES INTEGRATION: give the matching engine and composer access to app state */
window.STORY_MAKER.bind({ getDb: () => db, save, show, card, esc, toast, openStory, goHome, enter });
home();
})();
