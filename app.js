(() => {
"use strict";
const S = window.STORIES, C = window.CREDITS, KEY = "reeves-world";
const TOPICS = { kpop:["🎤","K-pop & Demon Hunters"], games:["🎮","Video games"], movies:["🏰","Disney & movies"], cars:["🏎️","Cars"], mystery:["🔎","Mysteries"] };
const app = document.getElementById("app"), sheet = document.getElementById("sheet"), toastEl = document.getElementById("toast");
const byId = id => S.find(s => s.id === id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = t => t.replace(/\{([^|]+)\|[^}]+\}/g, "$1");
const wordCount = t => plain(t).split(/\s+/).length;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mins = s => s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`;

/* ---------- saved on this device only ---------- */
const fresh = () => ({ likes: null, hist: [], ratings: {}, outbox: [], code: "" });
let db = fresh();
try { db = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* private mode or damaged data: start fresh */ }
if (db.code && !/^[0-9a-f-]{36}$/i.test(db.code)) { db.code = ""; db.outbox = []; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage blocked */ } };

/* ---------- notifications to the grown-up ---------- */
const validCode = c => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(c);
let sending = false;
async function flush() {
  if (sending || !db.code) return;
  sending = true;
  try {
    while (db.outbox.length) {
      const m = db.outbox[0];
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
      try {
        const r = await fetch("https://api.web3forms.com/submit", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ access_key: db.code, from_name: "Story quiz", ...m }) });
        if (!r.ok || !(await r.json()).success) throw new Error(r.status);
      } finally { clearTimeout(t); }
      db.outbox.shift(); save();
    }
    return true;
  } catch { return false; }
  finally { sending = false; }
}
function notify(subject, message) {
  if (!db.code) return Promise.resolve(false);
  db.outbox.push({ subject, message });
  db.outbox = db.outbox.slice(-30);
  save();
  return flush();
}
function readSetupLink() {
  const m = /[#&]notify=([^&]+)/.exec(location.hash);
  if (!m || !validCode(m[1]) || m[1] === db.code) return;
  db.code = m[1]; save();
  notify("Reeve's World is connected", "You will get an email each time a story quiz is finished.")
    .then(ok => toast(ok ? "Grown-up messages are on!" : "Saved. The test message will be sent when you are online."));
}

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
let filter = "all", run = null;
function show(html, focus = true) {
  stopVoice(); app.innerHTML = html; window.scrollTo(0, 0);
  if (focus) { const h = app.querySelector("h1,h2"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
}
let toastT;
function toast(t) { toastEl.textContent = t; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 4500); }
const card = (s, why = "") => `<button class="card ${s.topic}" data-do="open" data-id="${s.id}">
  <span class="pic"><img src="img/${s.id}.jpg" alt="" loading="lazy"><span class="tag">${TOPICS[s.topic][0]} ${esc(TOPICS[s.topic][1])}</span>${finished(s.id) ? `<span class="done">✓ Read</span>` : ""}</span>
  <span class="info"><b>${s.emoji} ${esc(s.title)}</b>${esc(s.hook)}${why ? `<span class="why">${esc(why)}</span>` : ""}</span></button>`;
const topicChips = (on, act) => Object.entries(TOPICS).map(([k, [e, n]]) => `<button class="chip ${k}" data-do="${act}" data-id="${k}" aria-pressed="${on(k)}">${e} ${esc(n)}</button>`).join("");

function likesView() {
  run = null;
  if (db.likes) enter("likes");
  const chosen = new Set(db.likes || []);
  const draw = () => show(`<h1 class="logo">Reeve's World</h1><div class="checker"></div><h2>What do you like?</h2><p class="sub">Tap as many as you want. You can change this later.</p>
    <div class="chips">${topicChips(k => chosen.has(k), "like")}</div><button class="btn" data-do="likesDone">Show me stories!</button>${db.likes ? `<button class="btn ghost" data-do="exit">Cancel</button>` : ""}`, false);
  likesView.toggle = k => { chosen.has(k) ? chosen.delete(k) : chosen.add(k); draw(); app.querySelector(`[data-id="${k}"]`).focus(); };
  likesView.done = () => { db.likes = [...chosen]; save(); goHome(); };
  draw();
}
function home() {
  run = null;
  if (db.likes === null) return likesView();
  const got = S.filter(s => finished(s.id)).length;
  show(`<div class="top"><h1 class="logo">Reeve's World</h1></div><div class="checker"></div>
    <section style="margin-top:0"><h2>⚡ Picked for you</h2><div class="grid">${picks(3).map(p => card(p.s, p.why)).join("")}</div></section>
    <section><h2>Sticker book: ${got} of ${S.length}</h2><p class="sub">Finish a story to win its sticker.</p><ul class="stickers">${S.map(s => finished(s.id) ? `<li class="${s.topic}" title="${esc(s.title)}"><span role="img" aria-label="${esc(s.title)}">${s.emoji}</span></li>` : `<li class="no" aria-label="Sticker not won yet">?</li>`).join("")}</ul></section>
    <section><h2>All stories</h2><div class="chips" id="filters"></div><div class="grid" id="all"></div></section>
    <footer><button class="btn ghost small" data-do="likes">💜 Change what I like</button><button class="btn ghost small" data-do="grown">🔒 Grown-ups</button></footer>`);
  drawAll();
}
function drawAll() {
  document.getElementById("filters").innerHTML = `<button class="chip" data-do="filter" data-id="all" aria-pressed="${filter === "all"}">🌟 All</button>` + topicChips(k => filter === k, "filter");
  document.getElementById("all").innerHTML = S.filter(s => filter === "all" || s.topic === filter).sort((a, b) => finished(a.id) - finished(b.id)).map(s => card(s)).join("");
}

/* ---------- reading ---------- */
function enter(view) { if (!history.state?.inside) history.pushState({ inside: view }, ""); }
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

function pageView() {
  const { s, page } = run, [h, t] = s.pages[page], last = page === s.pages.length - 1;
  show(`<div class="${s.topic}">${topBar(page, s.pages.length, `Page ${page + 1} of ${s.pages.length}`)}<div class="reader">${photo(s)}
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
function openSheet(html) { sheet.innerHTML = html + `<button class="btn small" data-do="close">OK</button>`; sheet.showModal(); }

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
  const h = { id: r.s.id, at: Date.now(), score, total, level, text, secs, heard: r.heard.size, words: r.words, missed: r.missed };
  db.hist.push(h); db.hist = db.hist.slice(-300); save();
  notify(`Quiz: ${score} of ${total} right on first try`, summary(h));
}
const summary = h => [`Story: ${byId(h.id)?.title || h.id}`, `Reading check: ${h.text} (${mins(h.secs)})`,
  h.heard ? `Listened to ${h.heard} page${h.heard > 1 ? "s" : ""} read aloud` : "", h.missed.length ? `Missed at first: ${h.missed.join(" / ")}` : ""].filter(Boolean).join("\n");
function endView() {
  const again = finished(run.s.id), rated = db.ratings[run.s.id];
  report(run);
  const { s } = run, score = run.first.filter(Boolean).length;
  const cheer = ["Good try! Want to read it again and beat your score?", "Nice start! You learned something new.", "Great job! So close to perfect.", "Perfect score! You are a champion!"][score];
  show(`<div class="${s.topic}"><article class="page end"><div class="big" aria-hidden="true">${s.emoji}</div><h1>${again ? "You read it again!" : "You won a sticker!"}</h1><p class="score">${score} / ${s.quiz.length}</p><p>${cheer}</p>
    <p class="wow"><b>🤯 Wow fact:</b> ${esc(s.wow)}</p><p><b>How was this story?</b></p>
    <div class="rate">${[["love", "😍 Loved it"], ["ok", "🙂 It was OK"], ["meh", "😴 Not for me"]].map(([k, l]) => `<button class="btn plain small" data-do="rate" data-id="${k}" aria-pressed="${k === rated}"${k === rated ? ` style="background:var(--lime)"` : ""}>${l}</button>`).join("")}</div></article>
    <section id="more"></section><footer><button class="btn" data-do="exit">🏠 All stories</button></footer></div>`);
  drawMore();
}
function drawMore() { document.getElementById("more").innerHTML = `<h2>What's next?</h2><div class="grid">${picks(2, run.s.id).map(p => card(p.s, p.why)).join("")}</div>`; }

/* ---------- grown-ups ---------- */
function gate() {
  const a = 12 + Math.floor(Math.random() * 7), b = 6 + Math.floor(Math.random() * 4);
  openSheet(`<h2>Grown-ups only</h2><p>What is ${a} × ${b}?</p><input id="gate" inputmode="numeric" autocomplete="off" aria-label="Answer" data-ans="${a * b}">`);
  sheet.querySelector(".btn").dataset.do = "gateOk"; document.getElementById("gate").focus();
}
function grown() {
  enter("grown"); run = null;
  show(`<div class="top"><h1 style="font-size:1.5rem">For grown-ups</h1><button class="btn ghost small" data-do="exit">✕ Close</button></div>
    <div class="panel"><h2>Quiz results by email</h2><p><b>${db.code ? "On" : "Off"}.</b> ${db.code ? "An email is sent after each quiz." : "Get a free access key at web3forms.com, then paste it here."}${db.outbox.length ? ` ${db.outbox.length} waiting to send.` : ""}</p>
      <div class="row"><input id="code" placeholder="Access key" value="${esc(db.code)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Access key"><button class="btn small" data-do="saveCode">Save and test</button>${db.code ? `<button class="btn plain small" data-do="codeOff">Turn off</button>` : ""}</div>
      <p>Emails go through Web3Forms. They have the story title, score and reading time, and never a name.</p></div>
    <div class="panel"><h2>Reading log</h2>${db.hist.length ? `<ul class="log">${db.hist.slice(-40).reverse().map(h => `<li><b>${h.score}/${h.total} · ${esc(byId(h.id)?.title || h.id)}</b><small>${new Date(h.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</small><small style="white-space:pre-line">${esc(summary(h).split("\n").slice(1).join("\n"))}</small></li>`).join("")}</ul>` : "<p>No stories finished yet.</p>"}
      <p>The reading check uses time spent on each page. It is a good hint, not proof. Asking him to tell you the story is the best test.</p></div>
    <div class="panel"><h2>About</h2><p>Reading history stays on this device. <a href="credits.html">Photo credits and sources</a></p><button class="btn plain small" data-do="wipe">Erase reading history</button></div>`);
}

/* ---------- events ---------- */
let leaving = false;
const goHome = () => { if (history.state?.inside) { leaving = true; history.back(); } else home(); };
const actions = {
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
  saveCode: async () => {
    const c = document.getElementById("code").value.trim();
    if (!validCode(c)) return toast("That doesn't look right. Paste the whole access key from the Web3Forms email.");
    db.code = c; save();
    const ok = await notify("Test from Reeve's World", "It works! Quiz results will show up here.");
    grown();
    toast(ok ? "Test sent. Check your email." : "Could not send. Check the key. It will try again later.");
  },
  codeOff: () => { db.code = ""; db.outbox = []; save(); history.replaceState(history.state, "", location.pathname); grown(); },
  wipe: () => { if (confirm("Erase all reading history and stickers on this device?")) { db = { ...fresh(), likes: db.likes, code: db.code }; save(); grown(); } }
};
document.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) actions[b.dataset.do]?.(b); });
sheet.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "gate") { e.preventDefault(); actions.gateOk(); } });
window.addEventListener("popstate", () => {
  const wasOpen = sheet.open; if (wasOpen) sheet.close();
  if (!leaving && run && (wasOpen || (run.reading && run.page))) {
    enter("story");
    if (!wasOpen) { run.page--; pageView(); }
    return;
  }
  leaving = false; home();
});
window.addEventListener("hashchange", readSetupLink);
window.addEventListener("online", flush);
document.addEventListener("visibilitychange", () => { if (!document.hidden) flush(); });
window.addEventListener("pagehide", stopVoice);
if (history.state?.inside) history.replaceState(null, "");
readSetupLink(); home(); flush();
})();
