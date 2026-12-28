(() => {
"use strict";
// Adaptive math trail for Reeve. No network, no eval, no build step.
const ROUND = 8, UP = 3, MAX = 20;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const either = (...fns) => () => pick(fns)();

function add(max, lo = 1) {
  const a = ri(lo, max - lo), b = ri(lo, max - a), ans = a + b;
  const count = Array.from({ length: b }, (_, i) => a + i + 1).join(", ");
  return { op: "+", a, b, ans, tip: `Start at ${a} and count on ${b} steps.`, explain: `${a} + ${b} = ${ans}. Count on from ${a}: ${count}.` };
}
function sub(max, lo = 1) {
  const a = ri(lo + 1, max), b = ri(lo, a - lo), ans = a - b;
  const count = Array.from({ length: b }, (_, i) => a - i - 1).join(", ");
  return { op: "−", a, b, ans, tip: `Start at ${a} and count back ${b} steps.`, explain: `${a} − ${b} = ${ans}. Count back from ${a}: ${count}.` };
}
function mul(aMax, bMax) {
  let a = ri(1, aMax), b = ri(1, bMax);
  if (Math.random() < .5) [a, b] = [b, a];
  const ans = a * b, groups = Math.min(a, b), size = Math.max(a, b);
  const sum = Array.from({ length: groups }, () => size).join(" + ");
  return { op: "×", a, b, ans, tip: `${a} × ${b} means ${groups} group${groups > 1 ? "s" : ""} of ${size}.`, explain: `${a} × ${b} = ${ans}. ${groups} group${groups > 1 ? "s" : ""} of ${size}: ${sum} = ${ans}.` };
}

const LEVELS = [
  { name: "Add to 5", emoji: "🐣", gen: () => add(5) },
  { name: "Add to 10", emoji: "🌱", gen: () => add(10) },
  { name: "Take away from 10", emoji: "🍎", gen: () => sub(10) },
  { name: "Add & take away", emoji: "🌼", gen: either(() => add(10), () => sub(10)) },
  { name: "Add to 20", emoji: "🦋", gen: () => add(20, 2) },
  { name: "Take away from 20", emoji: "🐝", gen: () => sub(20, 2) },
  { name: "Mix it up to 20", emoji: "🌈", gen: either(() => add(20, 2), () => sub(20, 2)) },
  { name: "Times 2", emoji: "✨", gen: () => mul(5, 2) },
  { name: "Times 5", emoji: "🌟", gen: () => mul(5, 5) },
  { name: "2s and 5s", emoji: "🎈", gen: either(() => mul(5, 2), () => mul(5, 5)) },
  { name: "Times 3", emoji: "🚀", gen: () => mul(6, 3) },
  { name: "2s, 3s and 5s", emoji: "🪐", gen: either(() => mul(5, 2), () => mul(6, 3), () => mul(5, 5)) },
  { name: "Add to 30", emoji: "🏝️", gen: () => add(30, 3) },
  { name: "Take away from 30", emoji: "⛰️", gen: () => sub(30, 3) },
  { name: "Times 4", emoji: "🔥", gen: () => mul(9, 4) },
  { name: "Times 6", emoji: "⚡", gen: () => mul(9, 6) },
  { name: "Times 7", emoji: "💎", gen: () => mul(9, 7) },
  { name: "Times 8 and 9", emoji: "🏔️", gen: either(() => mul(9, 8), () => mul(9, 9)) },
  { name: "All times tables", emoji: "🌌", gen: () => mul(9, 9) },
  { name: "Math champion", emoji: "👑", gen: either(() => add(50, 5), () => sub(50, 5), () => mul(9, 9)) }
];

const BADGES = [
  { id: "first", emoji: "🐣", name: "First star", test: s => s.correct >= 1 },
  { id: "stars10", emoji: "⭐", name: "10 stars", test: s => s.stars >= 10 },
  { id: "stars50", emoji: "🌟", name: "50 stars", test: s => s.stars >= 50 },
  { id: "stars100", emoji: "💫", name: "100 stars", test: s => s.stars >= 100 },
  { id: "stars250", emoji: "🌠", name: "250 stars", test: s => s.stars >= 250 },
  { id: "streak5", emoji: "🔥", name: "5 in a row", test: s => s.bestStreak >= 5 },
  { id: "streak10", emoji: "🚀", name: "10 in a row", test: s => s.bestStreak >= 10 },
  { id: "level5", emoji: "🏝️", name: "Level 5", test: s => s.best >= 4 },
  { id: "level10", emoji: "🏔️", name: "Level 10", test: s => s.best >= 9 },
  { id: "level20", emoji: "👑", name: "Level 20", test: s => s.best >= 19 },
  { id: "rounds5", emoji: "🎯", name: "5 rounds", test: s => s.rounds >= 5 },
  { id: "rounds20", emoji: "🏆", name: "20 rounds", test: s => s.rounds >= 20 },
  { id: "right100", emoji: "💯", name: "100 right", test: s => s.correct >= 100 }
];

const fresh = () => ({ level: 0, best: 0, stars: 0, correct: 0, answered: 0, rounds: 0, bestStreak: 0, badges: [], sound: true });
// Careful merge: old or damaged saved data can never break the game.
function clean(raw) {
  const s = fresh();
  if (!raw || typeof raw !== "object") return s;
  const num = v => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 1000000000) : 0;
  s.level = Math.min(num(raw.level), MAX - 1);
  s.best = Math.max(Math.min(num(raw.best), MAX - 1), s.level);
  s.stars = num(raw.stars); s.correct = num(raw.correct); s.answered = num(raw.answered);
  s.rounds = num(raw.rounds); s.bestStreak = num(raw.bestStreak);
  s.sound = raw.sound !== false;
  s.badges = Array.isArray(raw.badges) ? [...new Set(raw.badges.filter(id => BADGES.some(b => b.id === id)))] : [];
  BADGES.forEach(b => { if (b.test(s) && !s.badges.includes(b.id)) s.badges.push(b.id); });
  return s;
}

let ac = null;
function blip(on, f, to, len) {
  if (!on) return;
  try {
    ac = ac || new AudioContext();
    const o = ac.createOscillator(), v = ac.createGain();
    o.type = "square"; o.frequency.setValueAtTime(f, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(to, ac.currentTime + len);
    v.gain.setValueAtTime(.04, ac.currentTime);
    v.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len);
    o.connect(v).connect(ac.destination); o.start(); o.stop(ac.currentTime + len);
  } catch { /* no sound on this device */ }
}

const backBar = `<div class="top"><button class="btn ghost small" data-do="exit">◀ Home</button></div>`;
let root = null, state = null, saveFn = null, round = null, active = false, onClick = null, onKey = null;

function stop() {
  active = false; round = null;
  if (onKey) document.removeEventListener("keydown", onKey);
  if (onClick && root) root.removeEventListener("click", onClick);
  onKey = onClick = null; root = null;
}
function render(html, scroll = true) {
  root.innerHTML = html;
  if (scroll) window.scrollTo(0, 0);
}
function trail() {
  return LEVELS.map((l, i) => {
    const cur = i === state.level, got = i <= state.best;
    return `<span class="m-step${cur ? " cur" : ""}${got ? " got" : ""}" title="Level ${i + 1}: ${esc(l.name)}"><span class="m-emoji" aria-hidden="true">${l.emoji}</span><b>${i + 1}</b>${cur ? `<i aria-label="You are here">🚀</i>` : got ? `<i aria-hidden="true">⭐</i>` : ""}</span>`;
  }).join("");
}
function badges() {
  return BADGES.map(b => state.badges.includes(b.id)
    ? `<li title="${esc(b.name)}"><span role="img" aria-label="${esc(b.name)}">${b.emoji}</span></li>`
    : `<li class="no" aria-label="Sticker not won yet">?</li>`).join("");
}
function awardBadges() {
  const got = [];
  BADGES.forEach(b => { if (!state.badges.includes(b.id) && b.test(state)) { state.badges.push(b.id); got.push(b); } });
  if (got.length) blip(state.sound, 900, 1600, .25);
  return got;
}

function menu() {
  round = null;
  const lvl = LEVELS[state.level];
  const pct = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  render(`${backBar}<h1 class="logo space-logo">🧮 Math Quest</h1><div class="checker"></div>
    <p class="sub">Climb the number trail! <b>3 right in a row</b> moves you up a level. <b>A miss</b> takes one step back.</p>
    <div class="page m-hero"><p class="name">Your rocket is at</p>
      <h2 class="m-hero-title">${lvl.emoji} Level ${state.level + 1} of ${MAX} · ${esc(lvl.name)}</h2>
      <div class="m-stats"><span>⭐ <b>${state.stars}</b> stars</span><span>👑 Best: <b>${state.best + 1}</b></span><span>🔥 Best streak: <b>${state.bestStreak}</b></span><span>🎯 <b>${pct}%</b> right</span></div>
      <div class="row"><button class="btn" data-m="play">Play a round (${ROUND} questions) ▶</button><button class="btn ghost" data-m="sound" aria-pressed="${state.sound}">${state.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
    </div>
    <section><h2>🗺️ The number trail</h2><div class="m-trail">${trail()}</div><p class="sub m-key">🚀 You are here · ⭐ Highest level reached</p></section>
    <section><h2>🌟 My math stickers: ${state.badges.length} of ${BADGES.length}</h2><p class="sub">Collect stars, streaks and levels to win them.</p><ul class="stickers">${badges()}</ul></section>
    <footer><button class="btn" data-m="play">Let's play! ▶</button><button class="btn plain" data-do="exit">🏠 Home</button></footer>`);
}

const keypad = () => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "go"].map(k => {
  const label = { del: "⌫", go: "✓" }[k] || k;
  const aria = { del: "Erase last digit", go: "Check my answer" }[k] || `Type ${k}`;
  return `<button class="key${k === "go" ? " key-go" : ""}" data-m="key" data-k="${k}" aria-label="${aria}">${label}</button>`;
}).join("");

function roundStart() {
  state.rounds++; saveFn();
  round = { n: 0, right: 0, wrong: 0, streak: 0, sinceUp: 0, best: 0, start: state.level, earned: 0, q: null, typed: "", done: false, hinted: false, recent: [] };
  render(`<div class="top"><button class="btn ghost small" data-m="home" aria-label="Back to Math Quest">◀ Math</button><span id="m-level" class="m-pill"></span><span id="m-streak" class="m-streak" aria-live="polite"></span></div>
    <div class="bar m-bar" id="m-bar" role="img" aria-label="Round progress"></div>
    <article class="page m-round"><p class="name" id="m-name"></p><h1 class="m-eq" id="m-q"></h1>
      <div class="m-ans" id="m-ans" aria-label="Your answer"><span>?</span></div>
      <div id="m-note" aria-live="polite"></div>
      <div class="m-tools"><button class="btn ghost small" data-m="hint">💡 Hint</button><button class="btn ghost small" data-do="exit">✕ Quit round</button></div>
      <div class="keys m-keys">${keypad()}</div>
    </article>`);
  nextQuestion();
}
function makeQuestion() {
  let q = null, key = "";
  for (let i = 0; i < 12; i++) {
    q = LEVELS[state.level].gen();
    key = `${q.a}${q.op}${q.b}`;
    if (!round.recent.includes(key)) break;
  }
  round.recent.push(key); if (round.recent.length > 4) round.recent.shift();
  return q;
}
function nextQuestion() {
  round.q = makeQuestion(); round.typed = ""; round.done = false; round.hinted = false;
  paintQuestion();
}
const el = id => root.querySelector("#m-" + id);
function paintAnswer() {
  el("ans").innerHTML = `<span${round.typed ? "" : " class=\"m-blank\""}>${esc(round.typed || "?")}</span>`;
}
function paintQuestion() {
  const lvl = LEVELS[state.level], q = round.q;
  el("level").textContent = `🚀 Level ${state.level + 1} · ${lvl.name}`;
  el("name").textContent = `Question ${round.n + 1} of ${ROUND}`;
  el("q").textContent = `${q.a} ${q.op} ${q.b} = ?`;
  el("streak").textContent = round.streak >= 2 ? `🔥 ${round.streak} in a row` : "";
  el("bar").innerHTML = Array.from({ length: ROUND }, (_, i) => `<i class="${i < round.n ? "on" : i === round.n ? "now" : ""}"></i>`).join("");
  el("note").innerHTML = "";
  root.querySelectorAll('[data-m="key"], [data-m="hint"]').forEach(b => { b.disabled = false; });
  paintAnswer();
  const h = el("q"); h.tabIndex = -1; h.focus({ preventScroll: true });
}
function hint() {
  if (!round || round.done || round.hinted) return;
  round.hinted = true;
  el("note").innerHTML = `<div class="note"><p>💡 <b>${esc(round.q.tip)}</b></p></div>`;
  root.querySelector('[data-m="hint"]').disabled = true;
}
function key(k) {
  if (!round) return;
  if (round.done) { if (k === "go") advance(); return; }
  if (k === "del") { round.typed = round.typed.slice(0, -1); paintAnswer(); return; }
  if (k === "go") {
    if (!round.typed) { el("note").innerHTML = `<p class="m-tap">Tap a number first, or type one on your keyboard.</p>`; return; }
    check(); return;
  }
  if (/^[0-9]$/.test(k) && round.typed.length < 3) { round.typed += k; paintAnswer(); }
}
function check() {
  const q = round.q, ok = Number(round.typed) === q.ans;
  round.done = true; state.answered++;
  let extra = "", note;
  if (ok) {
    round.right++; round.streak++; round.sinceUp++;
    if (round.streak > round.best) round.best = round.streak;
    if (round.streak > state.bestStreak) state.bestStreak = round.streak;
    let gain = 1;
    if (round.streak >= 5) gain++;
    if (round.sinceUp >= UP && state.level < MAX - 1) {
      state.level++; state.best = Math.max(state.best, state.level); gain += 2;
      extra = `<p>⬆️ <b>Level up! Level ${state.level + 1}: ${esc(LEVELS[state.level].name)}</b> (+2 ⭐)</p>`;
      round.sinceUp = 0;
    } else if (state.level === MAX - 1) round.sinceUp = UP;
    state.stars += gain; state.correct++; round.earned += gain;
    blip(state.sound, 700, 1300, .16);
    note = `<div class="note m-good"><p><b>✅ Yes! ${q.a} ${q.op} ${q.b} = ${q.ans} 🎉</b> +${gain} ⭐${round.streak ? ` · 🔥 ${round.streak} in a row` : ""}</p>${extra}`;
  } else {
    round.wrong++; round.streak = 0; round.sinceUp = 0;
    const before = state.level;
    if (state.level > 0) state.level--;
    blip(state.sound, 260, 140, .22);
    extra = state.level < before
      ? `<p>⬇️ <b>One step back to Level ${state.level + 1}: ${esc(LEVELS[state.level].name)}.</b> The next one will be a bit easier.</p>`
      : `<p>💪 <b>Keep going!</b> You are at Level 1, the start of the trail.</p>`;
    note = `<div class="note m-bad"><p><b>Not quite — you typed ${esc(round.typed)}. The answer is ${q.ans}.</b></p><p>${esc(q.explain)}</p>${extra}`;
  }
  const got = awardBadges();
  if (got.length) note += `<p>🌟 <b>New sticker${got.length > 1 ? "s" : ""}: ${got.map(b => `${b.emoji} ${esc(b.name)}`).join(", ")}</b></p>`;
  note += `<button class="btn" data-m="next">${round.n === ROUND - 1 ? "See my score ▶" : "Next ▶"}</button></div>`;
  el("level").textContent = `🚀 Level ${state.level + 1} · ${LEVELS[state.level].name}`;
  el("streak").textContent = round.streak >= 2 ? `🔥 ${round.streak} in a row` : "";
  el("bar").innerHTML = Array.from({ length: ROUND }, (_, i) => `<i class="${i <= round.n ? "on" : ""}"></i>`).join("");
  el("note").innerHTML = note;
  root.querySelectorAll('[data-m="key"], [data-m="hint"]').forEach(b => { b.disabled = true; });
  saveFn();
}
function advance() {
  if (!round) return;
  if (round.n + 1 >= ROUND) return finish();
  round.n++; nextQuestion();
}
function finish() {
  const { right, start, earned, best } = round;
  round = null;
  const end = state.level, level = LEVELS[end];
  const move = end > start ? `⬆️ Climbed ${end - start} level${end - start > 1 ? "s" : ""}!` : end < start ? `⬇️ Slipped ${start - end} level${start - end > 1 ? "s" : ""}.` : "➡️ Held your level.";
  render(`${backBar}<h1 class="logo space-logo">🧮 Math Quest</h1><div class="checker"></div>
    <article class="page end"><div class="big" aria-hidden="true">${right >= 7 ? "🏆" : right >= 5 ? "🌟" : "💪"}</div>
      <h1>${right >= 7 ? "Amazing round!" : right >= 5 ? "Great work!" : "Nice try!"}</h1>
      <p class="score">${right} / ${ROUND}</p>
      <p><b>+${earned} ⭐</b> this round · Best streak: <b>${best}</b></p>
      <p>${move} You are now at <b>Level ${end + 1}: ${esc(level.name)}</b> ${level.emoji}</p>
      <p class="sub">${right >= 7 ? "You are flying up the trail! Ready for trickier sums?" : right >= 4 ? "You are getting sharper every round." : "No worries — easier questions help you build speed and confidence."}</p>
    </article>
    <section><h2>🗺️ Your trail</h2><div class="m-trail">${trail()}</div></section>
    <footer><button class="btn" data-m="play">Play another round ▶</button><button class="btn plain" data-m="home">🧮 Math home</button></footer>`);
}

function start(r, st, save) {
  stop();
  root = r; state = st; saveFn = save; active = true;
  Object.assign(state, clean(state));
  onClick = e => {
    const b = e.target.closest("[data-m]"); if (!b || b.disabled) return;
    const m = b.dataset.m;
    if (m === "play") roundStart();
    else if (m === "home") menu();
    else if (m === "sound") { state.sound = !state.sound; saveFn(); menu(); root.querySelector('[data-m="sound"]')?.focus(); }
    else if (m === "hint") hint();
    else if (m === "key") key(b.dataset.k);
    else if (m === "next") advance();
  };
  onKey = e => {
    if (!active || !round || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); key(e.key); }
    else if (e.key === "Backspace") { e.preventDefault(); key("del"); }
    else if (e.key === "Enter") { e.preventDefault(); round.done ? advance() : key("go"); }
    else if (e.key === " " && round.done && e.target.tagName !== "BUTTON") { e.preventDefault(); advance(); }
  };
  root.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  menu();
}
window.MATH_GAME = { LEVELS, ROUND, UP, BADGES, clean, start, stop };
})();
