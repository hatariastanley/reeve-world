(() => {
"use strict";
// Grade 2 math missions for Reeve. No network, no eval, no build step.
const globalObj = typeof window !== "undefined" ? window : globalThis;
const ROUND = 8, UP = 3, MAX = 20;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ri = (a, b, rng = Math.random) => a + Math.floor(rng() * (b - a + 1));
const pick = (arr, rng = Math.random) => arr[Math.floor(rng() * arr.length)];
const shuffle = (arr, rng = Math.random) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const article = (word, capital = false) => `${capital ? "A" : "a"}${/^[aeiou]/i.test(word) ? "n" : ""} ${word}`;
const singular = word => ({ inches: "inch", vertices: "vertex", pennies: "penny", boxes: "box", tomatoes: "tomato", berries: "berry", shelves: "shelf" }[word] || word.replace(/s$/, ""));
const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || (one === "penny" ? "pennies" : one + "s"))}`;
const fmtTime = (h, m) => {
  const hh = (((h % 24) - 1 + 12) % 12) + 1;
  return `${hh}:${String(m).padStart(2, "0")}`;
};
const addMin = (h, m, d) => {
  const total = ((h % 24) * 60 + m + d + 1440 * 4) % 1440;
  return { h: Math.floor(total / 60), m: total % 60 };
};
const fmtMoney = c => c >= 100 ? (c % 100 === 0 ? `$${c / 100}` : `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`) : `${c}¢`;

const SKILL_NAMES = {
  "place-value": "Place value",
  "add-sub-100": "Addition & subtraction",
  "word-problems": "Story problems",
  "mental-math": "Mental math",
  "measurement": "Measurement",
  "time": "Time",
  "money": "Money",
  "data": "Graphs & data",
  "geometry": "Shapes & arrays",
  "fractions": "Fractions",
  "multiplication": "Multiplication",
  "patterns-algebra": "Patterns & algebra",
  "challenge": "Mixed challenge"
};

const UNITS = [
  { name: "Number workshop", blurb: "Place value, two-digit operations, story problems and mental strategies." },
  { name: "Real-world tools", blurb: "Two-step problems, money, measurement and time." },
  { name: "Data & shapes", blurb: "Graphs, tally charts, line plots, shapes and arrays." },
  { name: "Groups & fractions", blurb: "Equal groups, multiplication and equal shares." },
  { name: "Grade 2 challenge", blurb: "Mixed multi-step problems that bring every skill together." }
];

const LEVELS = [
  { name: "Place value to 1,000", emoji: "🧱", unit: 0, tier: 1, skills: ["place-value", "mental-math"], blurb: "Build and compare numbers with hundreds, tens and ones." },
  { name: "Add & subtract to 100", emoji: "➕", unit: 0, tier: 1, skills: ["add-sub-100", "place-value"], blurb: "Use regrouping in real two-digit problems." },
  { name: "Story problems", emoji: "📖", unit: 0, tier: 1, skills: ["word-problems", "add-sub-100"], blurb: "Find the missing part, total or difference in a story." },
  { name: "Patterns & mental math", emoji: "⚙️", unit: 0, tier: 1, skills: ["mental-math", "patterns-algebra"], blurb: "Make ten, use doubles and spot number patterns." },
  { name: "Two-step problems", emoji: "🧭", unit: 1, tier: 2, skills: ["word-problems", "add-sub-100"], blurb: "Solve problems with two changes or extra information." },
  { name: "Money & change", emoji: "🪙", unit: 1, tier: 1, skills: ["money", "add-sub-100"], blurb: "Count coins, compare prices and make change." },
  { name: "Measure it", emoji: "📏", unit: 1, tier: 1, skills: ["measurement", "word-problems"], blurb: "Read rulers, compare lengths and choose sensible units." },
  { name: "Time & schedules", emoji: "⏱️", unit: 1, tier: 1, skills: ["time", "word-problems"], blurb: "Tell time to 5 minutes and find how long something takes." },
  { name: "Bar & picture graphs", emoji: "📊", unit: 2, tier: 1, skills: ["data", "add-sub-100"], blurb: "Read graphs, find totals and compare amounts." },
  { name: "Tally charts & line plots", emoji: "📋", unit: 2, tier: 2, skills: ["data", "measurement"], blurb: "Count data in tally charts and line plots." },
  { name: "Shapes & attributes", emoji: "🔷", unit: 2, tier: 1, skills: ["geometry", "patterns-algebra"], blurb: "Name shapes by sides, corners and equal parts." },
  { name: "Arrays & equal shares", emoji: "🧱", unit: 2, tier: 2, skills: ["geometry", "multiplication"], blurb: "Use rows and columns to count equal groups." },
  { name: "Equal groups", emoji: "🧺", unit: 3, tier: 1, skills: ["multiplication", "add-sub-100"], blurb: "Connect repeated addition, arrays and multiplication." },
  { name: "Multiplication challenge", emoji: "✖️", unit: 3, tier: 2, skills: ["multiplication", "patterns-algebra"], blurb: "Build fluency with 2s, 5s and 10s in context." },
  { name: "Halves, thirds, fourths", emoji: "🍕", unit: 3, tier: 1, skills: ["fractions", "geometry"], blurb: "Name equal parts of shapes and collections." },
  { name: "Fraction challenge", emoji: "🥪", unit: 3, tier: 2, skills: ["fractions", "word-problems"], blurb: "Compare shares and find fractions of a group." },
  { name: "Money & measurement mix", emoji: "🧾", unit: 4, tier: 2, skills: ["money", "measurement", "challenge"], blurb: "Combine prices, change and lengths in multi-step problems." },
  { name: "Data & time mix", emoji: "🗓️", unit: 4, tier: 2, skills: ["data", "time", "challenge"], blurb: "Read data and solve schedule problems with more than one step." },
  { name: "Numbers to 1,000", emoji: "🏔️", unit: 4, tier: 2, skills: ["place-value", "add-sub-100", "challenge"], blurb: "Work with hundreds, tens and ones, including regrouping." },
  { name: "Grade 2 champion", emoji: "🏆", unit: 4, tier: 3, skills: ["challenge", "place-value", "add-sub-100", "word-problems", "mental-math", "measurement", "time", "money", "data", "geometry", "fractions", "multiplication", "patterns-algebra"], blurb: "A mix of second-grade skills and stretch problems." }
];

const BADGES = [
  { id: "first", emoji: "🐣", name: "First star", test: s => s.correct >= 1 },
  { id: "stars10", emoji: "⭐", name: "10 stars", test: s => s.stars >= 10 },
  { id: "stars50", emoji: "🌟", name: "50 stars", test: s => s.stars >= 50 },
  { id: "stars100", emoji: "💫", name: "100 stars", test: s => s.stars >= 100 },
  { id: "stars250", emoji: "🌠", name: "250 stars", test: s => s.stars >= 250 },
  { id: "streak5", emoji: "🔥", name: "5 in a row", test: s => s.bestStreak >= 5 },
  { id: "streak10", emoji: "🚀", name: "10 in a row", test: s => s.bestStreak >= 10 },
  { id: "level5", emoji: "🏝️", name: "Mission 5", test: s => s.best >= 4 },
  { id: "level10", emoji: "🏔️", name: "Mission 10", test: s => s.best >= 9 },
  { id: "level20", emoji: "👑", name: "Mission 20", test: s => s.best >= 19 },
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

/* ---------- question builders ---------- */
function fmtAnswer(q) {
  if (q.answerType === "choice") {
    const o = q.options.find(o => String(o.value) === String(q.answer));
    return o ? o.label : String(q.answer);
  }
  if (q.unit === "$") return `$${q.answer}`;
  if (q.unit === "¢") return `${q.answer}¢`;
  return q.unit ? `${q.answer} ${q.answer === 1 ? singular(q.unit) : q.unit}` : String(q.answer);
}
function numQ(o) {
  const misconceptions = {};
  for (const [k, v] of Object.entries(o.misconceptions || {})) {
    if (k !== String(o.answer)) misconceptions[k] = v;
  }
  const q = { ...o, answerType: "number", misconceptions };
  q.prompt = `${q.story} ${q.ask}`;
  q.explanation = q.explanation || `The answer is ${fmtAnswer(q)}.`;
  return q;
}
function choiceQ(o, rng) {
  const raw = o.options.map(opt => typeof opt === "string" ? { value: opt, label: opt } : { ...opt });
  const correct = raw.find(opt => String(opt.value) === String(o.answer));
  if (!correct) throw new Error(`choiceQ: answer not in options for ${o.skill}`);
  const q = { ...o, answerType: "choice", options: shuffle(raw, rng), misconceptions: {} };
  q.prompt = `${q.story} ${q.ask}`;
  q.explanation = q.explanation || `The correct answer is ${correct.label}.`;
  return q;
}
function fillWrongs(correct, wrongs, extra = []) {
  const out = [];
  for (const w of [...wrongs, ...extra]) {
    if (w !== correct && !out.includes(w)) out.push(w);
    if (out.length >= 3) break;
  }
  return out;
}

/* ---------- visual renderer ---------- */
function renderVisual(v) {
  if (!v) return "";
  const fig = (cls, label, body) => `<figure class="mq-visual ${cls}" role="img" aria-label="${esc(label)}">${body}</figure>`;
  if (v.type === "bar") {
    const max = v.max || Math.max(...v.values, 1);
    const label = `${v.title}: ${v.labels.map((l, i) => `${l} ${v.values[i]} ${v.unit || ""}`.trim()).join(", ")}`;
    const bars = v.labels.map((l, i) => {
      const pct = Math.max(4, Math.round(v.values[i] / max * 100));
      return `<div class="mq-bar-col"><span class="mq-bar-val">${v.values[i]}</span><div class="mq-bar-track"><i style="height:${pct}%"></i></div><span class="mq-bar-label">${esc(l)}</span></div>`;
    }).join("");
    return fig("mq-visual-bar", label, `<figcaption>${esc(v.title)}${v.unit ? ` (${esc(v.unit)})` : ""}</figcaption><div class="mq-bars">${bars}</div>`);
  }
  if (v.type === "picture") {
    const label = `${v.title}. ${v.key} ${v.rows.map(r => `${r.label}: ${r.count} pictures`).join(", ")}`;
    const rows = v.rows.map(r => `<div class="mq-pic-row"><span class="mq-pic-label">${esc(r.label)}</span><span class="mq-pic-icons">${Array.from({ length: r.count }, () => `<span class="mq-pic-icon" aria-hidden="true">${r.icon}</span>`).join("")}</span></div>`).join("");
    return fig("mq-visual-picture", label, `<figcaption>${esc(v.title)}</figcaption>${rows}<p class="mq-visual-key">${esc(v.key)}</p>`);
  }
  if (v.type === "tally") {
    const label = `${v.title}: ${v.rows.map(r => `${r.label} ${r.count}`).join(", ")}`;
    const rows = v.rows.map(r => {
      const groups = [];
      let left = r.count;
      while (left >= 5) { groups.push(`<span class="mq-tally-group"><i></i><i></i><i></i><i></i><i class="diag"></i></span>`); left -= 5; }
      if (left) groups.push(`<span class="mq-tally-group">${Array.from({ length: left }, () => "<i></i>").join("")}</span>`);
      return `<div class="mq-tally-row"><span class="mq-tally-label">${esc(r.label)}</span><span class="mq-tally-marks">${groups.join("")}</span></div>`;
    }).join("");
    return fig("mq-visual-tally", label, `<figcaption>${esc(v.title)}</figcaption>${rows}`);
  }
  if (v.type === "lineplot") {
    const min = v.min ?? Math.min(...v.values), max = v.max ?? Math.max(...v.values);
    const ticks = [];
    for (let n = min; n <= max; n++) ticks.push(n);
    const maxCount = Math.max(...ticks.map(n => v.values.filter(x => x === n).length), 1);
    const label = `${v.title} in ${v.unit}: ${ticks.map(n => `${n} ${v.unit}: ${v.values.filter(x => x === n).length}`).join(", ")}`;
    const cols = ticks.map(n => {
      const count = v.values.filter(x => x === n).length;
      const dots = Array.from({ length: count }, () => `<span class="mq-dot"></span>`).join("");
      return `<div class="mq-lp-col"><div class="mq-lp-dots" style="min-height:${maxCount * 18}px">${dots}</div><span class="mq-lp-tick">${n}</span></div>`;
    }).join("");
    return fig("mq-visual-lineplot", label, `<figcaption>${esc(v.title)} (${esc(v.unit)})</figcaption><div class="mq-lp">${cols}</div>`);
  }
  if (v.type === "array") {
    const label = `${v.label}: ${v.rows} rows and ${v.cols} columns`;
    const cells = Array.from({ length: v.rows * v.cols }, () => `<span class="mq-array-cell" aria-hidden="true">${v.icon}</span>`).join("");
    return fig("mq-visual-array", label, `<div class="mq-array" style="grid-template-columns:repeat(${v.cols},1fr)">${cells}</div>`);
  }
  if (v.type === "groups") {
    const label = `${v.label}: ${v.groups} groups of ${v.size}`;
    const groups = Array.from({ length: v.groups }, () => `<span class="mq-group">${Array.from({ length: v.size }, () => `<span aria-hidden="true">${v.icon}</span>`).join("")}</span>`).join("");
    return fig("mq-visual-groups", label, `<div class="mq-groups">${groups}</div>`);
  }
  if (v.type === "clock") {
    const label = `Analog clock showing ${fmtTime(v.hour, v.minute)}`;
    const cx = 90, cy = 90, r = 78;
    const hourAngle = ((v.hour % 12) * 30 + v.minute * 0.5) * Math.PI / 180;
    const minAngle = (v.minute * 6) * Math.PI / 180;
    const hand = (angle, len, width, cls) => `<line class="${cls}" x1="${cx}" y1="${cy}" x2="${(cx + Math.sin(angle) * len).toFixed(1)}" y2="${(cy - Math.cos(angle) * len).toFixed(1)}" stroke-width="${width}" stroke-linecap="round"/>`;
    const nums = Array.from({ length: 12 }, (_, i) => {
      const n = i + 1, a = (n * 30 - 90) * Math.PI / 180;
      const x = cx + Math.cos(a) * 60, y = cy + Math.sin(a) * 60;
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${n}</text>`;
    }).join("");
    const ticks = Array.from({ length: 60 }, (_, i) => {
      if (i % 5 === 0) return "";
      const a = (i * 6 - 90) * Math.PI / 180;
      return `<line x1="${(cx + Math.cos(a) * 70).toFixed(1)}" y1="${(cy + Math.sin(a) * 70).toFixed(1)}" x2="${(cx + Math.cos(a) * 75).toFixed(1)}" y2="${(cy + Math.sin(a) * 75).toFixed(1)}" stroke-width="1"/>`;
    }).join("");
    const svg = `<svg class="mq-clock" viewBox="0 0 180 180" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${r}" class="mq-clock-face"/><circle cx="${cx}" cy="${cy}" r="${r - 5}" class="mq-clock-ring"/>${ticks}${nums}${hand(hourAngle, 42, 6, "mq-clock-hour")}${hand(minAngle, 62, 4, "mq-clock-min")}<circle cx="${cx}" cy="${cy}" r="5" class="mq-clock-pin"/></svg>`;
    return fig("mq-visual-clock", label, svg);
  }
  if (v.type === "coins") {
    const label = `Coins: ${v.coins.map(c => `${plural(c.count,c.name)}`).join(", ")}`;
    const coins = v.coins.flatMap(c => Array.from({ length: c.count }, () => `<span class="mq-coin mq-coin-${c.name}"><b>${c.value}¢</b><small>${esc(c.name)}</small></span>`)).join("");
    return fig("mq-visual-coins", label, `<div class="mq-coins">${coins}</div>`);
  }
  if (v.type === "ruler") {
    const label = `Ruler from 0 to ${v.max} ${v.unit}. ${v.label} starts at ${v.start} and ends at ${v.start + v.length} ${v.unit}.`;
    const x0 = 24, x1 = 336, y = 52, width = x1 - x0;
    const px = n => x0 + (n / v.max) * width;
    const step = v.max <= 20 ? 1 : 5;
    const ticks = [];
    for (let n = 0; n <= v.max; n += step) {
      const x = px(n), major = n % (v.max <= 20 ? 5 : 10) === 0;
      ticks.push(`<line x1="${x.toFixed(1)}" y1="${y}" x2="${x.toFixed(1)}" y2="${y + (major ? 14 : 8)}" stroke-width="${major ? 2 : 1}"/>`);
      if (major) ticks.push(`<text x="${x.toFixed(1)}" y="${y + 28}" text-anchor="middle">${n}</text>`);
    }
    const sx = px(v.start), ex = px(v.start + v.length);
    const svg = `<svg class="mq-ruler" viewBox="0 0 360 92" aria-hidden="true"><rect x="${x0}" y="${y}" width="${width}" height="20" rx="3" class="mq-ruler-body"/>${ticks}<rect x="${sx.toFixed(1)}" y="${y - 20}" width="${Math.max(4, ex - sx).toFixed(1)}" height="14" rx="4" class="mq-ruler-object"/><line x1="${sx.toFixed(1)}" y1="${y - 24}" x2="${sx.toFixed(1)}" y2="${y + 16}" class="mq-ruler-mark"/><line x1="${ex.toFixed(1)}" y1="${y - 24}" x2="${ex.toFixed(1)}" y2="${y + 16}" class="mq-ruler-mark"/><text x="${((sx + ex) / 2).toFixed(1)}" y="${y - 28}" text-anchor="middle">${esc(v.label)}</text></svg>`;
    return fig("mq-visual-ruler", label, svg);
  }
  if (v.type === "numberline") {
    const label = `Number line from ${v.min} to ${v.max} with a marker at ${v.point}`;
    const x0 = 24, x1 = 336, y = 48, width = x1 - x0;
    const px = n => x0 + ((n - v.min) / (v.max - v.min)) * width;
    const ticks = [];
    for (let n = v.min; n <= v.max; n += v.step) {
      const x = px(n), major = n % 5 === 0;
      ticks.push(`<line x1="${x.toFixed(1)}" y1="${y}" x2="${x.toFixed(1)}" y2="${y + (major ? 12 : 6)}" stroke-width="${major ? 2 : 1}"/>`);
      if (major) ticks.push(`<text x="${x.toFixed(1)}" y="${y + 26}" text-anchor="middle">${n}</text>`);
    }
    const mx = px(v.point);
    const svg = `<svg class="mq-numberline" viewBox="0 0 360 84" aria-hidden="true"><line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke-width="3"/>${ticks}<circle cx="${mx.toFixed(1)}" cy="${y}" r="7" class="mq-nl-point"/><text x="${mx.toFixed(1)}" y="${y - 16}" text-anchor="middle">${v.point}</text></svg>`;
    return fig("mq-visual-numberline", label, svg);
  }
  if (v.type === "shape") {
    const kind = v.kind;
    if (v.parts) {
      const parts = v.parts, shaded = v.shaded || 0;
      if (kind === "circle") {
        const cx = 90, cy = 90, r = 74;
        const slices = Array.from({ length: parts }, (_, i) => {
          const a0 = (i / parts) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((i + 1) / parts) * Math.PI * 2 - Math.PI / 2;
          const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
          const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = parts === 1 ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z` : `M ${cx} ${cy} L ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`;
          return `<path d="${d}" class="${i < shaded ? "mq-shape-shaded" : "mq-shape-part"}"/>`;
        }).join("");
        const svg = `<svg class="mq-shape" viewBox="0 0 180 180" aria-hidden="true">${slices}<circle cx="${cx}" cy="${cy}" r="${r}" class="mq-shape-outline"/></svg>`;
        return fig("mq-visual-shape", v.label || `${kind} split into ${parts} equal parts, ${shaded} shaded`, svg);
      }
      const rows = v.rows || 1, cols = v.cols || parts;
      const cells = Array.from({ length: rows * cols }, (_, i) => `<rect x="${20 + (i % cols) * (200 / cols)}" y="${20 + Math.floor(i / cols) * (100 / rows)}" width="${200 / cols}" height="${100 / rows}" class="${i < shaded ? "mq-shape-shaded" : "mq-shape-part"}"/>`).join("");
      const svg = `<svg class="mq-shape mq-shape-rect" viewBox="0 0 240 140" aria-hidden="true">${cells}<rect x="20" y="20" width="200" height="100" class="mq-shape-outline"/></svg>`;
      return fig("mq-visual-shape", v.label || `${kind} split into ${parts} equal parts, ${shaded} shaded`, svg);
    }
    const polygons = {
      triangle: "90,18 164,150 16,150",
      square: "28,28 152,28 152,152 28,152",
      rectangle: "16,42 164,42 164,138 16,138",
      quadrilateral: "24,36 160,52 148,148 32,132",
      pentagon: "90,16 162,68 134,152 46,152 18,68",
      hexagon: "48,28 132,28 168,90 132,152 48,152 12,90",
      octagon: "58,18 122,18 162,58 162,122 122,162 58,162 18,122 18,58"
    };
    const pts = polygons[kind] || polygons.quadrilateral;
    const svg = `<svg class="mq-shape" viewBox="0 0 180 180" aria-hidden="true"><polygon points="${pts}" class="mq-shape-part mq-shape-outline"/></svg>`;
    return fig("mq-visual-shape", v.label || kind, svg);
  }
  if (v.type === "partition") {
    const label = `${v.label}: ${v.rows} rows and ${v.cols} columns`;
    const cells = Array.from({ length: v.rows * v.cols }, () => `<span class="mq-part-cell"></span>`).join("");
    return fig("mq-visual-partition", label, `<div class="mq-partition" style="grid-template-columns:repeat(${v.cols},1fr)">${cells}</div>`);
  }
  if (v.type === "table") {
    const label = `${v.caption || "Table"}: ${v.headers.join(", ")}. ${v.rows.map(r => r.join(", ")).join("; ")}`;
    const head = v.headers.map(h => `<th scope="col">${esc(h)}</th>`).join("");
    const rows = v.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
    return fig("mq-visual-table", label, `${v.caption ? `<figcaption>${esc(v.caption)}</figcaption>` : ""}<table class="mq-table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`);
  }
  return "";
}

/* ---------- template registry ---------- */
const TEMPLATES = [];
function template(skill, id, fn, opts = {}) {
  TEMPLATES.push({ skill, id, fn, minTier: opts.minTier || 1, maxTier: opts.maxTier || 3 });
}

/* ---------- place value ---------- */
template("place-value", "pv-base-ten", (tier, rng) => {
  const sets = [
    { context: "School store", icon: "🏫", item: "pencils", hundreds: "boxes of 100 pencils", tens: "packs of 10 pencils", ones: "loose pencils" },
    { context: "Craft table", icon: "🎨", item: "beads", hundreds: "bags of 100 beads", tens: "packs of 10 beads", ones: "loose beads" },
    { context: "Library", icon: "📚", item: "books", hundreds: "boxes of 100 books", tens: "packs of 10 books", ones: "loose books" }
  ];
  const s = pick(sets, rng);
  const h = tier === 1 ? 0 : ri(1, 5, rng);
  const t = ri(1, 9, rng);
  const o = ri(1, 9, rng);
  const ans = h * 100 + t * 10 + o;
  const parts = [];
  if (h) parts.push(`${h} ${h===1 ? s.hundreds.replace("boxes","box").replace("bags","bag") : s.hundreds}`);
  parts.push(`${t} ${t===1 ? s.tens.replace("packs","pack") : s.tens}`);
  parts.push(`${o} ${o===1 ? singular(s.ones) : s.ones}`);
  const story = `${article(s.context.toLowerCase(), true)} has ${parts.join(", ")}.`;
  const ask = `How many ${s.item} are there in all?`;
  const visual = { type: "table", caption: "Base-ten pieces", headers: ["Piece", "How many"], rows: [...(h ? [["Hundreds", h]] : []), ["Tens", t], ["Ones", o]] };
  return numQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item, visual,
    hint: h ? `Each group of 100 is 100. Add ${h * 100} + ${t * 10} + ${o}.` : `Each group of 10 is 10. Add ${t * 10} + ${o}.`,
    steps: [...(h ? [`${plural(h,"hundred")} = ${h * 100}`] : []), `${plural(t,"ten")} = ${t * 10}`, `${plural(o,"one")} = ${o}`, `Add: ${[...(h ? [h * 100] : []), t * 10, o].join(" + ")} = ${ans}.`],
    misconceptions: {
      [String(t * 10 + o)]: "You counted the tens and ones, but missed the hundreds. Each group of 100 is worth 100.",
      [String(h * 100 + t + o)]: "Check the tens: each pack of 10 is worth 10, not 1.",
      [String(h * 100 + o * 10 + t)]: "It looks like the tens and ones got swapped."
    },
    meta: { op: "place", h, t, o }
  });
});

template("place-value", "pv-expanded", (tier, rng) => {
  const h = ri(1, 9, rng), t = ri(0, 9, rng), o = ri(0, 9, rng);
  const ans = h * 100 + t * 10 + o;
  const places = [{ context: "Library", icon: "📚", item: "books" }, { context: "Toy shop", icon: "🧸", item: "tickets" }, { context: "Food bank", icon: "🥫", item: "cans" }];
  const s = pick(places, rng);
  const story = `A shipment of ${s.item} has this label: ${plural(h,"hundred")}, ${plural(t,"ten")}, and ${plural(o,"one")}.`;
  const ask = `Which number shows how many ${s.item}?`;
  const wrongs = fillWrongs(String(ans), [String(h * 100 + o * 10 + t), String(t * 100 + h * 10 + o), String(h * 100 + t + o)], [String(ans + 100), String(ans - 100)]);
  return choiceQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: String(ans),
    options: [String(ans), ...wrongs].map(v => ({ value: v, label: v, why: v === String(ans) ? "" : v === String(h * 100 + o * 10 + t) ? "The tens and ones are swapped." : v === String(t * 100 + h * 10 + o) ? "The hundreds and tens are swapped." : "Check the value of each place." })),
    hint: "Hundreds are worth 100, tens are worth 10, and ones are worth 1.",
    steps: [`${plural(h,"hundred")} = ${h * 100}`, `${plural(t,"ten")} = ${t * 10}`, `${plural(o,"one")} = ${o}`, `${h * 100} + ${t * 10} + ${o} = ${ans}.`],
    meta: { op: "place", h, t, o }
  }, rng);
});

template("place-value", "pv-compare", (tier, rng) => {
  const a = ri(100, 899, rng);
  let b = clamp(a + (rng() < 0.5 ? -1 : 1) * ri(10, 90, rng), 100, 999);
  if (b === a) b = a + 10;
  const [hi, lo] = a > b ? [a, b] : [b, a];
  const diff = hi - lo;
  const places = [{ context: "Food drive", icon: "🥫", item: "cans", teamA: "Room 2A", teamB: "Room 2B" }, { context: "Read-a-thon", icon: "📖", item: "pages", teamA: "Team Fox", teamB: "Team Owl" }];
  const s = pick(places, rng);
  const story = `${s.teamA} collected ${a} ${s.item}. ${s.teamB} collected ${b} ${s.item}.`;
  if (tier === 1) {
    return choiceQ({
      skill: "place-value", tier, context: s.context, icon: s.icon, story,
      ask: `Which symbol makes ${a} ___ ${b} true?`,
      answer: a > b ? ">" : "<",
      options: [">", "<", "="].map(v => ({ value: v, label: v, why: v === ">" ? "The larger number goes on the open side of >." : v === "<" ? "The smaller number goes on the pointy side of <." : "The numbers are not equal." })),
      hint: "Compare the hundreds first, then the tens, then the ones.",
      steps: ["Compare the hundreds digits.", "Compare the tens digits if needed.", `${a} is ${a > b ? "greater than" : "less than"} ${b}, so the symbol is ${a > b ? ">" : "<"}.`],
      meta: { op: "compare", a, b }
    }, rng);
  }
  const ask = `How many more ${s.item} did ${hi === a ? s.teamA : s.teamB} collect than ${hi === a ? s.teamB : s.teamA}?`;
  return numQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: diff, unit: s.item,
    hint: `Subtract the smaller number from the larger number: ${hi} − ${lo}.`,
    steps: [`Compare: ${hi} is greater than ${lo}.`, `Subtract: ${hi} − ${lo} = ${diff}.`],
    misconceptions: { [String(hi + lo)]: "You added the two amounts. To find how many more, subtract the smaller from the larger." },
    meta: { op: "sub", a: hi, b: lo }
  });
});

template("place-value", "pv-skip-count", (tier, rng) => {
  const step = pick(tier === 1 ? [5, 10] : [5, 10, 100], rng);
  const start = step === 100 ? ri(1, 5, rng) * 100 : ri(2, 9, rng) * step;
  const seq = [start, start + step, start + 2 * step, start + 3 * step, start + 4 * step];
  const idx = tier === 1 ? 3 : pick([2, 3], rng);
  const ans = seq[idx];
  const shown = seq.map((n, i) => i === idx ? "___" : String(n)).join(", ");
  const contexts = [{ context: "Ticket counter", icon: "🎟️", item: "tickets" }, { context: "Coin jar", icon: "🪙", item: "cents" }];
  const s = pick(contexts, rng);
  const story = `${article(s.context.toLowerCase(), true)} counts ${s.item} in a pattern: ${shown}.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Find how much the pattern goes up each time. It goes up by ${step}.`,
    steps: [`The pattern increases by ${step} each time.`, `${seq[idx - 1]} + ${step} = ${ans}.`],
    misconceptions: { [String(ans + step)]: `You went one step too far. The missing number is between ${seq[idx - 1]} and ${seq[idx + 1]}.` },
    meta: { op: "pattern", start, step, index: idx }
  });
});

template("place-value", "pv-more-less", (tier, rng) => {
  const base = ri(120, 780, rng);
  const delta = pick([10, 100], rng);
  const more = rng() < 0.5;
  const ans = more ? base + delta : base - delta;
  const contexts = [{ context: "Aquarium", icon: "🐠", item: "visitors" }, { context: "Book fair", icon: "📚", item: "books" }, { context: "Food bank", icon: "🥫", item: "cans" }];
  const s = pick(contexts, rng);
  const story = `The ${s.context.toLowerCase()} had ${base} ${s.item} on Saturday. On Sunday, there were ${delta} ${more ? "more" : "fewer"}.`;
  const ask = `How many ${s.item} were there on Sunday?`;
  return numQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: more ? `Add ${delta} to ${base}.` : `Subtract ${delta} from ${base}.`,
    steps: [more ? `${base} + ${delta} = ${ans}.` : `${base} − ${delta} = ${ans}.`],
    misconceptions: { [String(more ? base - delta : base + delta)]: `You ${more ? "subtracted" : "added"} instead of ${more ? "adding" : "subtracting"}. The problem says ${delta} ${more ? "more" : "fewer"}.` },
    meta: { op: more ? "add" : "sub", a: base, b: delta }
  });
});

template("place-value", "pv-word-form", (tier, rng) => {
  const h = ri(1, 9, rng), t = ri(0, 9, rng);
  const o = t === 0 ? ri(1, 9, rng) : ri(0, 9, rng);
  const ans = h * 100 + t * 10 + o;
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const tensWords = ["", "ten", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  const word = `${words[h]} hundred ${t ? tensWords[t] : ""}${t && o ? "-" : " "}${o ? words[o] : ""}`.replace(/\s+/g, " ").trim();
  const story = `A sign at the town pool says the new slide is ${word} centimeters long.`;
  const ask = "What is the length as a number?";
  return numQ({
    skill: "place-value", tier, context: "Town pool", icon: "🏊", story, ask, answer: ans, unit: "cm",
    hint: "Write the hundreds digit, then the tens digit, then the ones digit.",
    steps: [`${words[h]} hundred = ${h * 100}`, `${t ? `${tensWords[t]} = ${t * 10}` : "0 tens = 0"}`, `${o ? `${words[o]} = ${o}` : "0 ones = 0"}`, `${h * 100} + ${t * 10} + ${o} = ${ans}.`],
    misconceptions: { [String(h * 100 + o * 10 + t)]: "The tens and ones are swapped. Read the tens word before the ones word." },
    meta: { op: "place", h, t, o }
  });
});

template("place-value", "pv-riddle", (tier, rng) => {
  const h = ri(1, 9, rng), t = ri(0, 9, rng), o = ri(0, 9, rng);
  const ans = h * 100 + t * 10 + o;
  const story = `A number riddle: I have ${plural(h,"hundred")}, ${plural(t,"ten")}, and ${plural(o,"one")}.`;
  const ask = "What number am I?";
  return numQ({
    skill: "place-value", tier, context: "Number riddle", icon: "🧩", story, ask, answer: ans,
    hint: "Put the hundreds digit first, then the tens digit, then the ones digit.",
    steps: [`${plural(h,"hundred")} = ${h * 100}`, `${plural(t,"ten")} = ${t * 10}`, `${plural(o,"one")} = ${o}`, `${h * 100} + ${t * 10} + ${o} = ${ans}.`],
    misconceptions: { [String(h * 100 + o * 10 + t)]: "The tens and ones are swapped." },
    meta: { op: "place", h, t, o }
  });
});

template("place-value", "pv-greatest", (tier, rng) => {
  const nums = [];
  while (nums.length < 4) { const n = ri(100, 999, rng); if (!nums.includes(n)) nums.push(n); }
  const wantGreatest = rng() < 0.5;
  const target = wantGreatest ? Math.max(...nums) : Math.min(...nums);
  const story = `Four classes read different numbers of pages: ${nums.join(", ")}.`;
  const ask = `Which number is the ${wantGreatest ? "greatest" : "least"}?`;
  return choiceQ({
    skill: "place-value", tier, context: "Read-a-thon", icon: "📖", story, ask, answer: String(target),
    options: nums.map(n => ({ value: String(n), label: String(n), why: n === target ? "" : `Compare the hundreds first, then the tens, then the ones. ${n} is not the ${wantGreatest ? "greatest" : "least"}.` })),
    hint: "Compare the hundreds digit first. If they match, compare the tens, then the ones.",
    steps: ["Compare the hundreds digits.", "If two numbers have the same hundreds digit, compare the tens digits.", `${target} is the ${wantGreatest ? "greatest" : "least"} number.`],
    meta: { op: "choice", correct: String(target) }
  }, rng);
});

template("place-value", "pv-3digit-add-sub", (tier, rng) => {
  const add = rng() < 0.5;
  const contexts = [{ context: "Food bank", icon: "🥫", item: "cans" }, { context: "Book drive", icon: "📚", item: "books" }, { context: "Toy drive", icon: "🧸", item: "toys" }];
  const s = pick(contexts, rng);
  if (add) {
    const a = ri(120, 480, rng), b = ri(120, 480, rng), ans = a + b;
    const story = `${article(s.context.toLowerCase(), true)} packed ${a} ${s.item} on Friday and ${b} ${s.item} on Saturday.`;
    const ask = `How many ${s.item} did they pack in all?`;
    return numQ({
      skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
      hint: "Add the hundreds, then the tens, then the ones. Regroup when a place has 10 or more.",
      steps: [`Add the ones: ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}.`, "Add the tens, regrouping if needed.", "Add the hundreds.", `${a} + ${b} = ${ans}.`],
      misconceptions: { [String(Math.abs(a - b))]: "You subtracted instead of adding. The question asks for the total.", [String(a + b - 100)]: "Check the hundreds place. It looks like one hundred was left out." },
      meta: { op: "add", a, b }
    });
  }
  const a = ri(320, 780, rng), b = ri(120, a - 100, rng), ans = a - b;
  const story = `${article(s.context.toLowerCase(), true)} had ${a} ${s.item}. They gave away ${b} ${s.item}.`;
  const ask = `How many ${s.item} are left?`;
  return numQ({
    skill: "place-value", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: "Subtract the hundreds, then the tens, then the ones. Regroup when you need to borrow.",
    steps: ["Subtract the ones, regrouping if needed.", "Subtract the tens, regrouping if needed.", "Subtract the hundreds.", `${a} − ${b} = ${ans}.`],
    misconceptions: { [String(a + b)]: "You added instead of subtracting. Start with the whole amount and take away.", [String(a - b + 100)]: "Check the hundreds place. It looks like one hundred was added." },
    meta: { op: "sub", a, b }
  });
}, { minTier: 2 });

/* ---------- addition & subtraction to 100 ---------- */
template("add-sub-100", "as-add", (tier, rng) => {
  const contexts = [
    { context: "Bakery", icon: "🥐", item: "rolls", verb: "made" },
    { context: "Garden", icon: "🌱", item: "tomatoes", verb: "picked" },
    { context: "Craft fair", icon: "🎨", item: "bracelets", verb: "sold" }
  ];
  const s = pick(contexts, rng);
  const a = tier === 1 ? ri(21, 58, rng) : ri(34, 76, rng);
  const b = tier === 1 ? ri(12, 39, rng) : ri(24, Math.min(68, 100-a), rng);
  const ans = a + b;
  const story = `The team at the ${s.context.toLowerCase()} ${s.verb} ${a} ${s.item} in the morning and ${b} ${s.item} in the afternoon.`;
  const ask = `How many ${s.item} did they ${{made:"make",picked:"pick",sold:"sell"}[s.verb]} in all?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: "Add the ones first, then the tens. If the ones make 10 or more, regroup.",
    steps: [`Add the ones: ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}.`, "Add the tens, including any regrouped ten.", `${a} + ${b} = ${ans}.`],
    misconceptions: { [String(Math.abs(a - b))]: "You subtracted instead of adding. The question asks for the total.", [String(a + b - 10)]: "Check the ones place. It looks like a regrouped ten was missed." },
    meta: { op: "add", a, b }
  });
});

template("add-sub-100", "as-sub", (tier, rng) => {
  const contexts = [
    { context: "School bus", icon: "🚌", item: "seats" },
    { context: "Library shelf", icon: "📚", item: "books" },
    { context: "Pizza shop", icon: "🍕", item: "slices" }
  ];
  const s = pick(contexts, rng);
  const a = tier === 1 ? ri(45, 89, rng) : ri(62, 98, rng);
  const b = tier === 1 ? ri(12, a - 20, rng) : ri(24, a - 20, rng);
  const ans = a - b;
  const story = s.context === "School bus" ? `A school bus has ${a} seats. ${b} seats are taken.` : `${article(s.context.toLowerCase(), true)} has ${a} ${s.item}. ${b} ${s.item} are taken away.`;
  const ask = s.context === "School bus" ? "How many seats are empty?" : `How many ${s.item} are left?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: "Subtract the ones first. If you cannot subtract the ones, regroup a ten.",
    steps: ["Subtract the ones, regrouping if needed.", "Subtract the tens.", `${a} − ${b} = ${ans}.`],
    misconceptions: { [String(a + b)]: "You added instead of subtracting. Start with the whole amount and take away.", [String(a - b + 10)]: "Check the ones place. It looks like a regrouped ten was added back." },
    meta: { op: "sub", a, b }
  });
});

template("add-sub-100", "as-missing-addend", (tier, rng) => {
  const contexts = [
    { context: "Marble jar", icon: "🔵", item: "marbles", verb: "added" },
    { context: "Sticker book", icon: "🌟", item: "stickers", verb: "added" },
    { context: "Crayon box", icon: "🖍️", item: "crayons", verb: "put in" }
  ];
  const s = pick(contexts, rng);
  const start = ri(18, 48, rng), add = ri(17, 39, rng), total = start + add;
  const story = `${article(s.context.toLowerCase(), true)} had some ${s.item}. ${add} more were ${s.verb}, and now there are ${total} ${s.item}.`;
  const ask = `How many ${s.item} were there at first?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: start, unit: s.item,
    hint: `The total is ${total}. One part is ${add}. Subtract to find the missing part: ${total} − ${add}.`,
    steps: [`The whole is ${total}. One part is ${add}.`, `Subtract: ${total} − ${add} = ${start}.`, `Check: ${start} + ${add} = ${total}.`],
    misconceptions: { [String(total + add)]: "You added the two numbers. To find the missing part, subtract the part you know from the total.", [String(add)]: "That is the part that was added, not the starting amount." },
    meta: { op: "sub", a: total, b: add }
  });
});

template("add-sub-100", "as-missing-change", (tier, rng) => {
  const contexts = [
    { context: "Bookshelf", icon: "📚", item: "books" },
    { context: "Cookie tray", icon: "🍪", item: "cookies" },
    { context: "Seed tray", icon: "🌱", item: "seeds" }
  ];
  const s = pick(contexts, rng);
  const total = ri(60, 98, rng), have = ri(22, total - 25, rng), ans = total - have;
  const story = `${article(s.context.toLowerCase(), true)} holds ${total} ${s.item}. Right now it has ${have} ${s.item}.`;
  const ask = `How many more ${s.item} can fit?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Find the missing part: ${total} − ${have}.`,
    steps: [`The whole is ${total}. One part is ${have}.`, `Subtract: ${total} − ${have} = ${ans}.`, `Check: ${have} + ${ans} = ${total}.`],
    misconceptions: { [String(total + have)]: "You added. To find how many more fit, subtract what is already there from the total.", [String(have)]: "That is how many are already there, not how many more fit." },
    meta: { op: "sub", a: total, b: have }
  });
});

template("add-sub-100", "as-compare", (tier, rng) => {
  const contexts = [
    { context: "Reading challenge", icon: "📖", item: "pages", aName: "Maya", bName: "Leo" },
    { context: "Basketball practice", icon: "🏀", item: "baskets", aName: "Team Blue", bName: "Team Gold" },
    { context: "Recycling contest", icon: "♻️", item: "bottles", aName: "Room 2A", bName: "Room 2B" }
  ];
  const s = pick(contexts, rng);
  const a = ri(45, 89, rng), b = ri(18, a - 12, rng), ans = a - b;
  const more = rng() < 0.5;
  const story = `${s.aName} collected ${a} ${s.item}. ${s.bName} collected ${b} ${s.item}.`;
  const ask = more ? `How many more ${s.item} did ${s.aName} collect than ${s.bName}?` : `How many fewer ${s.item} did ${s.bName} collect than ${s.aName}?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `To compare two amounts, subtract the smaller number from the larger number: ${a} − ${b}.`,
    steps: [`Compare: ${a} is greater than ${b}.`, `Subtract: ${a} − ${b} = ${ans}.`],
    misconceptions: { [String(a + b)]: "You added the two amounts. To find how many more or fewer, subtract.", [String(b)]: "That is the smaller amount, not the difference." },
    meta: { op: "sub", a, b }
  });
});

template("add-sub-100", "as-sub-100", (tier, rng) => {
  const contexts = [
    { context: "Sticker shop", icon: "🌟", item: "stickers", verb: "sold" },
    { context: "Lemonade stand", icon: "🍋", item: "cups", verb: "sold" },
    { context: "Art room", icon: "🎨", item: "sheets of paper", verb: "used" }
  ];
  const s = pick(contexts, rng);
  const a = 100, b = ri(23, 78, rng), ans = a - b;
  const story = `${article(s.context.toLowerCase(), true)} started with ${a} ${s.item}. They ${s.verb} ${b} ${s.item}.`;
  const ask = `How many ${s.item} are left?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Subtract ${b} from 100. You can count up from ${b} to 100.`,
    steps: [`Count up from ${b} to 100: ${b} + ${ans} = 100.`, `So 100 − ${b} = ${ans}.`],
    misconceptions: { [String(100 + b)]: "You added instead of subtracting. Start with 100 and take away.", [String(b)]: "That is how many were sold or used, not how many are left." },
    meta: { op: "sub", a, b }
  });
});

template("add-sub-100", "as-odd-even", (tier, rng) => {
  const n = ri(21, 89, rng);
  const isOdd = n % 2 === 1;
  const story = `A baker packs cookies in bags of 2. There are ${n} cookies.`;
  const ask = `Is ${n} odd or even?`;
  return choiceQ({
    skill: "add-sub-100", tier, context: "Bakery", icon: "🍪", story, ask, answer: isOdd ? "odd" : "even",
    options: [
      { value: "odd", label: "Odd", why: "Odd numbers have 1 left over when you make pairs." },
      { value: "even", label: "Even", why: "Even numbers make pairs with none left over." }
    ],
    hint: "Try making pairs. If one is left over, the number is odd.",
    steps: [`${n} ÷ 2 has a remainder of ${n % 2}.`, n % 2 === 1 ? `${n} is odd because 1 cookie is left over.` : `${n} is even because all cookies make pairs.`],
    meta: { op: "parity", n }
  }, rng);
});

template("add-sub-100", "as-add-three", (tier, rng) => {
  const contexts = [
    { context: "Food drive", icon: "🥫", item: "cans", names: ["Room 2A", "Room 2B", "Room 2C"] },
    { context: "Book club", icon: "📚", item: "books", names: ["Group A", "Group B", "Group C"] }
  ];
  const s = pick(contexts, rng);
  const a = ri(18, 36, rng), b = ri(14, 32, rng), c = ri(12, 28, rng), ans = a + b + c;
  const story = `${s.names[0]} collected ${a} ${s.item}, ${s.names[1]} collected ${b} ${s.item}, and ${s.names[2]} collected ${c} ${s.item}.`;
  const ask = `How many ${s.item} did they collect in all?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: "Add two numbers first, then add the third. Look for a pair that makes 10 or 20.",
    steps: [`Add ${a} + ${b} = ${a + b}.`, `Add ${a + b} + ${c} = ${ans}.`, "Check by adding in a different order."],
    misconceptions: { [String(a + b)]: "You added only the first two groups. Add the third group too.", [String(a + b + c - 10)]: "Check the ones place. It looks like a regrouped ten was missed." },
    meta: { op: "add3", a, b, c }
  });
}, { minTier: 2 });

template("add-sub-100", "as-multi-step", (tier, rng) => {
  const contexts = [
    { context: "Classroom", icon: "✏️", item: "pencils", change: "gave away", then: "bought" },
    { context: "Snack table", icon: "🍎", item: "apples", change: "sold", then: "got" },
    { context: "Game shelf", icon: "🎲", item: "games", change: "lent out", then: "got back" }
  ];
  const s = pick(contexts, rng);
  const start = ri(48, 86, rng), away = ri(14, 32, rng), back = ri(12, 28, rng), ans = start - away + back;
  const story = `${article(s.context.toLowerCase(), true)} had ${start} ${s.item}. They ${s.change} ${away} ${s.item}, then ${s.then} ${back} more.`;
  const ask = `How many ${s.item} are there now?`;
  return numQ({
    skill: "add-sub-100", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Do it in two steps: first subtract ${away}, then add ${back}.`,
    steps: [`After they ${s.change} ${away}: ${start} − ${away} = ${start - away}.`, `After they ${s.then} ${back}: ${start - away} + ${back} = ${ans}.`],
    misconceptions: { [String(start - away - back)]: "You subtracted the second amount too. The problem says they got more back, so add.", [String(start + away - back)]: "Check the first step. They gave away or sold items, so subtract first." },
    meta: { op: "addsub", a: start, b: away, c: back }
  });
}, { minTier: 2 });

template("add-sub-100", "as-estimate", (tier, rng) => {
  const a = ri(38, 68, rng), b = ri(24, Math.min(49, 100-a), rng), ans = a + b;
  const story = `A class is adding ${a} + ${b} to find the total number of tickets sold.`;
  const ask = "What is the exact number of tickets sold?";
  const wrongs = fillWrongs(String(ans), [String(ans - 10), String(ans + 100)], [String(ans + 10)]);
  const ra = Math.round(a / 10) * 10, rb = Math.round(b / 10) * 10;
  return choiceQ({
    skill: "add-sub-100", tier, context: "Ticket sales", icon: "🎟️", story, ask, answer: String(ans),
    options: [String(ans), ...wrongs].map(v => ({ value: v, label: v, why: v === String(ans) ? "" : `Estimate first: ${ra} + ${rb} = ${ra+rb}. Now add the original numbers.` })),
    hint: `Round each number to the nearest ten to estimate. ${a} is about ${ra}, and ${b} is about ${rb}.`,
    steps: [`${a} is close to ${ra}.`, `${b} is close to ${rb}.`, `Estimate: ${ra} + ${rb} = ${ra + rb}. Exact total: ${a} + ${b} = ${ans}.`],
    meta: { op: "add", a, b }
  }, rng);
}, { minTier: 2 });

/* ---------- mental math ---------- */
template("mental-math", "mm-add-20", (tier, rng) => {
  const a = ri(6, 9, rng), b = ri(4, 9, rng), ans = a + b;
  const contexts = [
    { context: "Soccer game", icon: "⚽", item: "goals", story: `A team scored ${a} goals in the first half and ${b} goals in the second half.`, ask: "How many goals did the team score in all?" },
    { context: "Sticker trade", icon: "🌟", item: "stickers", story: `Maya has ${a} stickers. Leo gives her ${b} more.`, ask: "How many stickers does Maya have now?" }
  ];
  const s = pick(contexts, rng);
  const rest = b - (10 - a);
  return numQ({
    skill: "mental-math", tier, context: s.context, icon: s.icon, story: s.story, ask: s.ask, answer: ans, unit: s.item,
    hint: `Make 10 first: ${a} + ${10 - a} = 10, then add the rest.`,
    steps: [`${a} + ${10 - a} = 10.`, `${b} − ${10 - a} = ${rest}.`, `10 + ${rest} = ${ans}.`],
    misconceptions: { [String(Math.abs(a - b))]: "You subtracted. The problem asks for the total, so add." },
    meta: { op: "add", a, b }
  });
});

template("mental-math", "mm-doubles", (tier, rng) => {
  const a = ri(6, 9, rng), ans = a * 2;
  const contexts = [
    { context: "Bike shop", icon: "🚲", item: "wheels", story: `Each bike has 2 wheels. There are ${a} bikes.`, ask: "How many wheels are there in all?" },
    { context: "Recipe", icon: "🥣", item: "cups", story: `A recipe uses ${a} cups of flour. Making a double batch uses twice as much.`, ask: "How many cups of flour are needed?" },
    { context: "Teams", icon: "🏀", item: "players", story: `There are 2 teams with ${a} players on each team.`, ask: "How many players are there in all?" }
  ];
  const s = pick(contexts, rng);
  return numQ({
    skill: "mental-math", tier, context: s.context, icon: s.icon, story: s.story, ask: s.ask, answer: ans, unit: s.item,
    hint: `Double ${a} means ${a} + ${a}.`,
    steps: [`${a} + ${a} = ${ans}.`, `So double ${a} is ${ans}.`],
    misconceptions: { [String(a + 2)]: "Double means two equal groups, not adding 2." },
    meta: { op: "add", a, b: a }
  });
});

template("mental-math", "mm-near-doubles", (tier, rng) => {
  const a = ri(6, 9, rng), b = a + 1, ans = a + b;
  const contexts = [
    { context: "Bird feeder", icon: "🐦", item: "birds", story: `There are ${a} birds on a wire. ${b} more birds join them.`, ask: "How many birds are on the wire now?" },
    { context: "Bookmark club", icon: "🔖", item: "bookmarks", story: `Mia makes ${a} bookmarks. Her friend makes ${b} bookmarks.`, ask: "How many bookmarks did they make in all?" }
  ];
  const s = pick(contexts, rng);
  return numQ({
    skill: "mental-math", tier, context: s.context, icon: s.icon, story: s.story, ask: s.ask, answer: ans, unit: s.item,
    hint: `Use a double you know: ${a} + ${a} = ${a * 2}, then add 1 more.`,
    steps: [`${a} + ${a} = ${a * 2}.`, `${a * 2} + 1 = ${ans}.`],
    misconceptions: { [String(a * 2)]: `That is ${a} + ${a}. You still need to add 1 more.` },
    meta: { op: "add", a, b }
  });
});

template("mental-math", "mm-add-10-100", (tier, rng) => {
  const base = ri(120, 680, rng);
  const delta = tier === 1 ? 10 : pick([10, 100], rng);
  const more = rng() < 0.5;
  const ans = more ? base + delta : base - delta;
  const story = `A number machine starts with ${base}. It ${more ? "adds" : "subtracts"} ${delta}.`;
  const ask = "What number comes out?";
  return numQ({
    skill: "mental-math", tier, context: "Number machine", icon: "⚙️", story, ask, answer: ans,
    hint: more ? `Add ${delta} to ${base}.` : `Subtract ${delta} from ${base}.`,
    steps: [`${base} ${more ? "+" : "−"} ${delta} = ${ans}.`],
    misconceptions: { [String(more ? base - delta : base + delta)]: `You ${more ? "subtracted" : "added"} instead of ${more ? "adding" : "subtracting"}.` },
    meta: { op: more ? "add" : "sub", a: base, b: delta }
  });
});

template("mental-math", "mm-missing-20", (tier, rng) => {
  const total = ri(12, 18, rng), have = ri(4, total - 4, rng), ans = total - have;
  const contexts = [
    { context: "Crayon box", icon: "🖍️", item: "crayons", story: `A box holds ${total} crayons. ${have} crayons are inside.`, ask: "How many more crayons fit?" },
    { context: "Cookie plate", icon: "🍪", item: "cookies", story: `A plate holds ${total} cookies. ${have} cookies are on it.`, ask: "How many more cookies fit?" }
  ];
  const s = pick(contexts, rng);
  return numQ({
    skill: "mental-math", tier, context: s.context, icon: s.icon, story: s.story, ask: s.ask, answer: ans, unit: s.item,
    hint: `Count up from ${have} to ${total}.`,
    steps: [`${have} + ${ans} = ${total}.`, `So ${total} − ${have} = ${ans}.`],
    misconceptions: { [String(total + have)]: "You added. To find how many more fit, subtract what is already there." },
    meta: { op: "sub", a: total, b: have }
  });
});

template("mental-math", "mm-even-odd", (tier, rng) => {
  const wantEven = rng() < 0.5;
  const parity = Number(!wantEven);
  const target = 2 * ri(5, 49, rng) + parity;
  const base = ri(5, 47, rng) * 2 + 1 - parity;
  const nums = shuffle([target, base, base + 2, base + 4], rng);
  const story = `A class is sorting numbers for a game: ${nums.join(", ")}.`;
  const ask = `Which number is ${wantEven ? "even" : "odd"}?`;
  return choiceQ({
    skill: "mental-math", tier, context: "Class game", icon: "🏫", story, ask, answer: String(target),
    options: nums.map(n => ({ value: String(n), label: String(n), why: (n % 2 === 0) === wantEven ? "" : `${n} is ${n % 2 === 0 ? "even" : "odd"}, not ${wantEven ? "even" : "odd"}.` })),
    hint: "Even numbers make pairs with none left over. Odd numbers have 1 left over.",
    steps: ["Check the ones digit.", "Even numbers end in 0, 2, 4, 6, or 8. Odd numbers end in 1, 3, 5, 7, or 9.", `${target} is ${wantEven ? "even" : "odd"}.`],
    meta: { op: "choice", correct: String(target) }
  }, rng);
});

template("mental-math", "mm-add-three-20", (tier, rng) => {
  const a = ri(3, 7, rng), b = ri(4, 8, rng), c = 10 - a, ans = a + b + c;
  const story = `Mia read ${a} pages on Friday, ${b} pages on Saturday, and ${c} pages on Sunday.`;
  const ask = "How many pages did Mia read in all?";
  return numQ({
    skill: "mental-math", tier, context: "Reading log", icon: "📖", story, ask, answer: ans, unit: "pages",
    hint: `Look for a pair that makes 10: ${a} + ${c} = 10. Then add ${b}.`,
    steps: [`${a} + ${c} = 10.`, `10 + ${b} = ${ans}.`],
    misconceptions: { [String(a + b)]: "You added only two days. Add the third day too." },
    meta: { op: "add3", a, b, c }
  });
}, { minTier: 2 });

/* ---------- story problems ---------- */
template("word-problems", "wp-result-unknown", (tier, rng) => {
  const contexts = [
    { context: "Apple orchard", icon: "🍎", item: "apples", other: "pears", unit: "fruits", verb: "picked" },
    { context: "Bake sale", icon: "🧁", item: "muffins", other: "cookies", unit: "baked goods", verb: "sold" }
  ];
  const s = pick(contexts, rng);
  const a = ri(24, 58, rng), b = ri(16, 39, rng), ans = a + b;
  const story = `The team at the ${s.context.toLowerCase()} ${s.verb} ${a} ${s.item} and ${b} ${s.other}.`;
  const ask = `How many ${s.item} and ${s.other} did they ${{made:"make",picked:"pick",sold:"sell"}[s.verb]} in all?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.unit,
    hint: `Add the two amounts: ${a} + ${b}.`,
    steps: [`${a} + ${b} = ${ans}.`],
    misconceptions: { [String(Math.abs(a - b))]: "You subtracted. The question asks for the total, so add." },
    meta: { op: "add", a, b }
  });
});

template("word-problems", "wp-change-unknown", (tier, rng) => {
  const contexts = [
    { context: "Pet store", icon: "🐠", item: "goldfish", verb: "sold" },
    { context: "Bike rack", icon: "🚲", item: "bikes", verb: "taken" },
    { context: "Cookie jar", icon: "🍪", item: "cookies", verb: "eaten" }
  ];
  const s = pick(contexts, rng);
  const start = ri(42, 86, rng), left = ri(14, start - 18, rng), ans = start - left;
  const story = `${article(s.context.toLowerCase(), true)} had ${start} ${s.item}. Some were ${s.verb}. Now ${left} ${s.item} are left.`;
  const ask = `How many ${s.item} were ${s.verb}?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `The starting amount is ${start}. The amount left is ${left}. Subtract to find the missing part.`,
    steps: [`${start} − ${ans} = ${left}.`, `So ${start} − ${left} = ${ans}.`],
    misconceptions: { [String(start + left)]: "You added. To find the missing part, subtract the amount left from the starting amount.", [String(left)]: "That is how many are left, not how many were taken or sold." },
    meta: { op: "sub", a: start, b: left }
  });
});

template("word-problems", "wp-start-unknown", (tier, rng) => {
  const contexts = [
    { context: "Bird feeder", icon: "🐦", item: "birds", verb: "flew away" },
    { context: "Parking lot", icon: "🚗", item: "cars", verb: "left" },
    { context: "Ball bin", icon: "⚽", item: "balls", verb: "were taken" }
  ];
  const s = pick(contexts, rng);
  const left = ri(8, 24, rng), away = ri(12, 28, rng), ans = left + away;
  const story = `Some ${s.item} were at the ${s.context.toLowerCase()}. ${away} ${s.item} ${s.verb}. Now ${left} ${s.item} are left.`;
  const ask = `How many ${s.item} were there at first?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Add the amount that left to the amount that is left: ${away} + ${left}.`,
    steps: [`${away} ${s.verb}, and ${left} are left.`, `${away} + ${left} = ${ans}.`, `Check: ${ans} − ${away} = ${left}.`],
    misconceptions: { [String(Math.abs(away - left))]: "You subtracted. To find the starting amount, add the part that left and the part that stayed." },
    meta: { op: "add", a: away, b: left }
  });
});

template("word-problems", "wp-extra-info", (tier, rng) => {
  const contexts = [
    { context: "Classroom", icon: "🏫", item: "students", groupA: "on the red team", groupB: "on the blue team", extra: "bring lunch" },
    { context: "Pet club", icon: "🐾", item: "pets", groupA: "dogs", groupB: "cats", extra: "are black" }
  ];
  const s = pick(contexts, rng);
  const total = ri(24, 36, rng), a = ri(10, total - 10, rng), b = total - a, extra = ri(5, 12, rng);
  const story = `${article(s.context.toLowerCase(), true)} has ${total} ${s.item}. ${a} are ${s.groupA} and the rest are ${s.groupB}. ${extra} ${s.item} ${s.extra}.`;
  const ask = `How many ${s.item} are ${s.groupB}?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: b, unit: s.item,
    hint: `The number who ${s.extra} is extra information you do not need. Subtract ${a} from ${total}.`,
    steps: [`The whole group is ${total}. One part is ${a}.`, `Subtract: ${total} − ${a} = ${b}.`, `The fact that ${extra} ${s.item} ${s.extra} is not needed.`],
    misconceptions: { [String(total - a - extra)]: `You used the extra fact that ${extra} ${s.item} ${s.extra}. It is not needed to find ${s.groupB}.`, [String(total + a)]: "You added. Subtract the known part from the whole." },
    meta: { op: "sub", a: total, b: a }
  });
}, { minTier: 2 });

template("word-problems", "wp-two-step", (tier, rng) => {
  const contexts = [
    { context: "City bus", icon: "🚌", item: "riders", first: "got off", second: "got on" },
    { context: "Library", icon: "📚", item: "books", first: "were checked out", second: "were returned" },
    { context: "Snack stand", icon: "🍿", item: "snacks", first: "were sold", second: "were restocked" }
  ];
  const s = pick(contexts, rng);
  const start = ri(42, 78, rng), off = ri(12, 28, rng), on = ri(10, 26, rng), ans = start - off + on;
  const story = `${article(s.context.toLowerCase(), true)} had ${start} ${s.item}. ${off} ${s.item} ${s.first}, and then ${on} ${s.item} ${s.second}.`;
  const ask = `How many ${s.item} are there now?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Do it in two steps: ${start} − ${off}, then add ${on}.`,
    steps: [`After the first change: ${start} − ${off} = ${start - off}.`, `After the second change: ${start - off} + ${on} = ${ans}.`],
    misconceptions: { [String(start - off - on)]: "You subtracted both changes. The second change added items, so add.", [String(start + off + on)]: "Check the first change. Items left or were sold, so subtract first." },
    meta: { op: "addsub", a: start, b: off, c: on }
  });
}, { minTier: 2 });

template("word-problems", "wp-money-two-step", (tier, rng) => {
  const items = [
    { name: "pencil", cost: ri(15, 35, rng) },
    { name: "eraser", cost: ri(10, 25, rng) },
    { name: "sticker", cost: ri(12, 30, rng) }
  ];
  const [a, b] = shuffle(items, rng);
  const start = ri(70, 100, rng), spent = a.cost + b.cost, ans = start - spent;
  const story = `Maya has ${start}¢. She buys ${article(a.name)} for ${a.cost}¢ and ${article(b.name)} for ${b.cost}¢.`;
  const ask = "How many cents does Maya have left?";
  return numQ({
    skill: "word-problems", tier, context: "School store", icon: "🛍️", story, ask, answer: ans, unit: "¢",
    hint: `First add the two costs: ${a.cost} + ${b.cost}. Then subtract from ${start}¢.`,
    steps: [`Cost of both items: ${a.cost} + ${b.cost} = ${spent}¢.`, `${start}¢ − ${spent}¢ = ${ans}¢.`],
    misconceptions: { [String(start - a.cost)]: "You subtracted only one item. Subtract the cost of both items.", [String(spent)]: "That is how much she spent, not how much is left." },
    meta: { op: "sub2", a: start, b: a.cost, c: b.cost }
  });
}, { minTier: 2 });

template("word-problems", "wp-measurement-two-step", (tier, rng) => {
  const start = ri(60, 95, rng), cut = ri(18, 35, rng), add = ri(10, 24, rng), ans = start - cut + add;
  const story = `A ribbon is ${start} cm long. ${cut} cm is cut off, and then ${add} cm is tied on.`;
  const ask = "How long is the ribbon now?";
  return numQ({
    skill: "word-problems", tier, context: "Craft table", icon: "🎀", story, ask, answer: ans, unit: "cm",
    hint: `First subtract ${cut} cm, then add ${add} cm.`,
    steps: [`${start} − ${cut} = ${start - cut} cm.`, `${start - cut} + ${add} = ${ans} cm.`],
    misconceptions: { [String(start - cut - add)]: "You subtracted both lengths. The second length was tied on, so add it.", [String(start + cut + add)]: "Check the first step. A piece was cut off, so subtract." },
    meta: { op: "addsub", a: start, b: cut, c: add }
  });
}, { minTier: 2 });

template("word-problems", "wp-time-two-step", (tier, rng) => {
  const startH = ri(1, 5, rng), startM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
  const dur = pick([25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90], rng);
  const end = addMin(startH, startM, dur);
  const ans = fmtTime(end.h, end.m);
  const w1 = addMin(startH, startM, dur + 10), w2 = addMin(startH, startM, dur - 10);
  const wrongs = fillWrongs(ans, [fmtTime(w1.h, w1.m), fmtTime(w2.h, w2.m)], [fmtTime(addMin(startH, startM, dur + 5).h, addMin(startH, startM, dur + 5).m)]);
  const story = `A movie starts at ${fmtTime(startH, startM)} and lasts ${dur} minutes.`;
  const ask = "What time does the movie end?";
  return choiceQ({
    skill: "word-problems", tier, context: "Movie theater", icon: "🎬", story, ask, answer: ans,
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Add the minutes carefully. If the minutes pass 60, move to the next hour." })),
    hint: `Add ${dur} minutes to ${fmtTime(startH, startM)}. ${dur} minutes is ${Math.floor(dur / 60)} hour${Math.floor(dur / 60) === 1 ? "" : "s"} and ${dur % 60} minutes.`,
    steps: [`Start at ${fmtTime(startH, startM)}.`, `Add ${dur} minutes.`, `The movie ends at ${ans}.`],
    meta: { op: "time", mode: "end", startH, startM, dur }
  }, rng);
}, { minTier: 2 });

template("word-problems", "wp-two-step-mult", (tier, rng) => {
  const contexts = [
    { context: "Pencil packs", icon: "✏️", item: "pencils", pack: "boxes", each: "pencils", verb: "used" },
    { context: "Juice boxes", icon: "🧃", item: "juice boxes", pack: "cases", each: "juice boxes", verb: "taken out" }
  ];
  const s = pick(contexts, rng);
  const groups = ri(3, 5, rng), size = ri(4, 6, rng), used = ri(3, 9, rng);
  const total = groups * size, ans = total - used;
  const story = `There are ${groups} ${s.pack} with ${size} ${s.each} in each. ${used} ${s.item} are ${s.verb}.`;
  const ask = `How many ${s.item} are left?`;
  return numQ({
    skill: "word-problems", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `First find the total: ${groups} × ${size}. Then subtract ${used}.`,
    steps: [`${groups} × ${size} = ${total}.`, `${total} − ${used} = ${ans}.`],
    misconceptions: { [String(total + used)]: "You added the used items. They were taken away, so subtract.", [String(groups + size)]: "You added the groups and the size. Multiply to find the total." },
    meta: { op: "mulsub", a: groups, b: size, c: used }
  });
}, { minTier: 3 });

template("word-problems", "wp-multi-step-mixed", (tier, rng) => {
  const groups = ri(3, 5, rng), size = ri(4, 6, rng), sold = ri(4, 10, rng);
  const total = groups * size, ans = total - sold;
  const story = `A bakery packs muffins in boxes of ${size}. They have ${groups} boxes. They sell ${sold} muffins.`;
  const ask = "How many muffins are left?";
  return numQ({
    skill: "word-problems", tier, context: "Bakery", icon: "🧁", story, ask, answer: ans, unit: "muffins",
    hint: `First find how many muffins are in ${groups} boxes: ${groups} × ${size}. Then subtract ${sold}.`,
    steps: [`${groups} × ${size} = ${total} muffins.`, `${total} − ${sold} = ${ans} muffins.`],
    misconceptions: { [String(total + sold)]: "You added the sold muffins. They are gone, so subtract.", [String(groups + size)]: "You added the number of boxes and the size. Multiply to find the total." },
    meta: { op: "mulsub", a: groups, b: size, c: sold }
  });
}, { minTier: 3 });

/* ---------- measurement ---------- */
template("measurement", "ms-ruler-read", (tier, rng) => {
  const unit = pick(["cm", "inches"], rng);
  const max = unit === "cm" ? 20 : 12;
  const length = ri(6, max - 2, rng);
  const objects = [{ name: "pencil", icon: "✏️" }, { name: "crayon", icon: "🖍️" }, { name: "ribbon", icon: "🎀" }];
  const obj = pick(objects, rng);
  const story = `${article(obj.name, true)} is lined up at 0 on ${unit === "cm" ? "a centimeter" : "an inch"} ruler. It ends at ${length} ${unit}.`;
  const ask = `How long is the ${obj.name}?`;
  return numQ({
    skill: "measurement", tier, context: "Craft table", icon: obj.icon, story, ask, answer: length, unit,
    visual: { type: "ruler", start: 0, length, max, unit, label: obj.name },
    hint: `Start at 0 and read the number where the ${obj.name} ends.`,
    steps: [`The ${obj.name} starts at 0 ${unit}.`, `It ends at ${length} ${unit}.`, `Length = ${length} ${unit}.`],
    misconceptions: { [String(length + 1)]: "Read the line at the end of the object, not the next mark." },
    meta: { op: "length", start: 0, length }
  });
});

template("measurement", "ms-ruler-difference", (tier, rng) => {
  const unit = pick(["cm", "inches"], rng);
  const max = unit === "cm" ? 20 : 12;
  const start = ri(1, 4, rng), length = ri(5, max - start - 1, rng), end = start + length;
  const story = `A ribbon starts at ${start} ${unit} on a ruler and ends at ${end} ${unit}.`;
  const ask = "How long is the ribbon?";
  return numQ({
    skill: "measurement", tier, context: "Craft table", icon: "🎀", story, ask, answer: length, unit,
    visual: { type: "ruler", start, length, max, unit, label: "ribbon" },
    hint: `Subtract the starting mark from the ending mark: ${end} − ${start}.`,
    steps: [`End mark: ${end} ${unit}.`, `Start mark: ${start} ${unit}.`, `${end} − ${start} = ${length} ${unit}.`],
    misconceptions: { [String(end)]: "That is the ending mark. Subtract the starting mark to find the length.", [String(end + start)]: "You added the marks. Subtract the starting mark from the ending mark." },
    meta: { op: "sub", a: end, b: start }
  });
}, { minTier: 2 });

template("measurement", "ms-compare", (tier, rng) => {
  const unit = pick(["cm", "inches"], rng);
  const a = ri(45, 92, rng), b = ri(18, a - 12, rng), ans = a - b;
  const animals = [{ name: "snake", icon: "🐍" }, { name: "lizard", icon: "🦎" }, { name: "otter", icon: "🦦" }];
  const [x, y] = shuffle(animals, rng);
  const story = `${article(x.name, true)} is ${a} ${unit} long. ${article(y.name, true)} is ${b} ${unit} long.`;
  const ask = `How much longer is the ${x.name} than the ${y.name}?`;
  return numQ({
    skill: "measurement", tier, context: "Nature center", icon: x.icon, story, ask, answer: ans, unit,
    hint: `Subtract the shorter length from the longer length: ${a} − ${b}.`,
    steps: [`${a} − ${b} = ${ans} ${unit}.`],
    misconceptions: { [String(a + b)]: "You added the lengths. To find how much longer, subtract." },
    meta: { op: "sub", a, b }
  });
});

template("measurement", "ms-total", (tier, rng) => {
  const unit = pick(["cm", "inches"], rng);
  const a = ri(24, 48, rng), b = ri(18, 39, rng), ans = a + b;
  const story = `Two ropes are ${a} ${unit} and ${b} ${unit} long. They are tied together end to end.`;
  const ask = "How long are the ropes together?";
  return numQ({
    skill: "measurement", tier, context: "Camping trip", icon: "🪢", story, ask, answer: ans, unit,
    hint: `Add the two lengths: ${a} + ${b}.`,
    steps: [`${a} + ${b} = ${ans} ${unit}.`],
    misconceptions: { [String(Math.abs(a - b))]: "You subtracted. Tied together, the lengths add." },
    meta: { op: "add", a, b }
  });
});

template("measurement", "ms-unit-choice", (tier, rng) => {
  const items = [
    { thing: "school bus", best: "meters" },
    { thing: "pencil", best: "centimeters" },
    { thing: "soccer field", best: "meters" },
    { thing: "book", best: "centimeters" }
  ];
  const s = pick(items, rng);
  const story = `A student wants to measure the length of ${article(s.thing)}.`;
  const ask = "Which unit is the best choice?";
  return choiceQ({
    skill: "measurement", tier, context: "Measurement lab", icon: "📏", story, ask, answer: s.best,
    options: ["centimeters", "meters", "kilometers"].map(v => ({ value: v, label: v, why: v === s.best ? "" : s.best === "meters" ? `${article(s.thing, true)} is longer than a few centimeters, but shorter than a kilometer.` : `${article(s.thing, true)} is short, so centimeters are a better fit.` })),
    hint: "Think about how long the object is in real life.",
    steps: [`${article(s.thing, true)} is ${s.best === "meters" ? "several meters long" : "a few tens of centimeters long"}.`, `${s.best} is the best unit.`],
    meta: { op: "choice", correct: s.best }
  }, rng);
});

template("measurement", "ms-estimate", (tier, rng) => {
  const items = [
    { thing: "new pencil", best: "15 cm", options: ["15 cm", "15 m", "15 km"], why: "A pencil is about 15 centimeters long." },
    { thing: "classroom door", best: "2 m", options: ["2 cm", "2 m", "2 km"], why: "A door is about 2 meters tall." },
    { thing: "school hallway", best: "20 m", options: ["20 cm", "20 m", "20 km"], why: "A hallway is about 20 meters long." }
  ];
  const s = pick(items, rng);
  const story = `A student estimates the length of ${article(s.thing)}.`;
  const ask = "Which estimate is most reasonable?";
  return choiceQ({
    skill: "measurement", tier, context: "Measurement lab", icon: "📐", story, ask, answer: s.best,
    options: s.options.map(v => ({ value: v, label: v, why: v === s.best ? "" : s.why })),
    hint: "Picture the object in real life. Would it be centimeters, meters, or kilometers?",
    steps: [s.why, `So ${s.best} is the best estimate.`],
    meta: { op: "choice", correct: s.best }
  }, rng);
});

template("measurement", "ms-two-step", (tier, rng) => {
  const start = ri(80, 98, rng), cut1 = ri(18, 30, rng), cut2 = ri(12, 24, rng), ans = start - cut1 - cut2;
  const story = `A board is ${start} cm long. ${cut1} cm is cut off, then ${cut2} cm more is cut off.`;
  const ask = "How long is the board now?";
  return numQ({
    skill: "measurement", tier, context: "Workshop", icon: "🪚", story, ask, answer: ans, unit: "cm",
    hint: `Subtract both pieces: ${start} − ${cut1} − ${cut2}.`,
    steps: [`${start} − ${cut1} = ${start - cut1} cm.`, `${start - cut1} − ${cut2} = ${ans} cm.`],
    misconceptions: { [String(start - cut1)]: "You subtracted only the first piece. Subtract the second piece too.", [String(start - cut1 + cut2)]: "You added the second piece. It was cut off, so subtract." },
    meta: { op: "sub2", a: start, b: cut1, c: cut2 }
  });
}, { minTier: 2 });

template("measurement", "ms-number-line", (tier, rng) => {
  const min = 0, max = 20, point = ri(6, 15, rng), ans = max - point;
  const story = `A number line runs from 0 to 20. A marker is at ${point}.`;
  const ask = "How many more to reach 20?";
  return numQ({
    skill: "measurement", tier, context: "Number line", icon: "📏", story, ask, answer: ans,
    visual: { type: "numberline", min, max, step: 1, point, label: `marker at ${point}` },
    hint: `Count up from ${point} to 20, or subtract ${point} from 20.`,
    steps: [`${point} + ${ans} = 20.`, `So 20 − ${point} = ${ans}.`],
    misconceptions: { [String(point)]: "That is where the marker is. Find how many more to reach 20." },
    meta: { op: "sub", a: max, b: point }
  });
});

template("measurement", "ms-compare-units", (tier, rng) => {
  const story = "A table is 2 meters long. A bench is 150 centimeters long.";
  const ask = "Which is longer?";
  return choiceQ({
    skill: "measurement", tier, context: "Measurement lab", icon: "📏", story, ask, answer: "table",
    options: [
      { value: "table", label: "The table", why: "" },
      { value: "bench", label: "The bench", why: "2 meters is 200 centimeters, and 200 cm is longer than 150 cm." }
    ],
    hint: "1 meter is 100 centimeters. Change 2 meters to centimeters, then compare.",
    steps: ["2 meters = 200 centimeters.", "200 cm is longer than 150 cm.", "The table is longer."],
    meta: { op: "choice", correct: "table" }
  }, rng);
}, { minTier: 3 });

/* ---------- time ---------- */
template("time", "tm-read-clock", (tier, rng) => {
  const hour = ri(1, 12, rng), minute = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
  const ans = fmtTime(hour, minute);
  const wrongs = fillWrongs(ans, [fmtTime(hour, (minute + 5) % 60), fmtTime((hour % 12) + 1, minute), fmtTime(hour, (minute + 30) % 60)], [fmtTime(hour, (minute + 10) % 60)]);
  const story = "A classroom clock shows this time.";
  const ask = "What time does the clock show?";
  return choiceQ({
    skill: "time", tier, context: "Classroom", icon: "⏰", story, ask, answer: ans,
    visual: { type: "clock", hour, minute, label: ans },
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Check the hour hand and the minute hand. The minute hand counts by 5s." })),
    hint: "The short hand shows the hour. The long hand shows the minutes. Count by 5s around the clock.",
    steps: [minute === 0 ? `The short hand is on ${hour}.` : `The short hand is between ${hour} and ${(hour % 12) + 1}, so the hour is ${hour}.`, `The long hand points to ${minute / 5 || 12}, which means ${minute} minutes.`, `The time is ${ans}.`],
    meta: { op: "clock", hour, minute }
  }, rng);
});

template("time", "tm-am-pm", (tier, rng) => {
  const events = [
    { time: "7:30", activity: "eating breakfast", correct: "AM" },
    { time: "6:30", activity: "eating dinner", correct: "PM" },
    { time: "8:30", activity: "getting ready for bed", correct: "PM" },
    { time: "9:00", activity: "starting school", correct: "AM" }
  ];
  const s = pick(events, rng);
  const story = `A student is ${s.activity} at ${s.time} in the ${s.correct === "AM" ? "morning" : "evening"}.`;
  const ask = `Is ${s.time} AM or PM?`;
  return choiceQ({
    skill: "time", tier, context: "Daily schedule", icon: "🕰️", story, ask, answer: s.correct,
    options: [
      { value: "AM", label: "AM", why: "AM is from midnight to noon." },
      { value: "PM", label: "PM", why: "PM is from noon to midnight." }
    ],
    hint: "AM is morning, from midnight to noon. PM is afternoon and night, from noon to midnight.",
    steps: [`${s.activity} usually happens in the ${s.correct === "AM" ? "morning" : "afternoon or evening"}.`, `So ${s.time} is ${s.correct}.`],
    meta: { op: "choice", correct: s.correct }
  }, rng);
});

template("time", "tm-elapsed-forward", (tier, rng) => {
  const startH = ri(1, 6, rng), startM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
  const dur = pick([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75], rng);
  const end = addMin(startH, startM, dur), ans = fmtTime(end.h, end.m);
  const w1 = addMin(startH, startM, dur + 5), w2 = addMin(startH, startM, dur - 5), w3 = addMin(startH, startM, dur + 15);
  const wrongs = fillWrongs(ans, [fmtTime(w1.h, w1.m), fmtTime(w2.h, w2.m), fmtTime(w3.h, w3.m)]);
  const story = `Soccer practice starts at ${fmtTime(startH, startM)} and lasts ${dur} minutes.`;
  const ask = "What time does practice end?";
  return choiceQ({
    skill: "time", tier, context: "Soccer field", icon: "⚽", story, ask, answer: ans,
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Add the minutes to the starting time. If the minutes pass 60, move to the next hour." })),
    hint: `Start at ${fmtTime(startH, startM)} and add ${dur} minutes.`,
    steps: [`Start at ${fmtTime(startH, startM)}.`, `Add ${dur} minutes.`, `Practice ends at ${ans}.`],
    meta: { op: "time", mode: "end", startH, startM, dur }
  }, rng);
}, { minTier: 2 });

template("time", "tm-elapsed-minutes", (tier, rng) => {
  const startH = ri(1, 5, rng), startM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
  const dur = pick([25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90], rng);
  const end = addMin(startH, startM, dur);
  const story = `A movie starts at ${fmtTime(startH, startM)} and ends at ${fmtTime(end.h, end.m)}.`;
  const ask = "How many minutes long is the movie?";
  return numQ({
    skill: "time", tier, context: "Movie theater", icon: "🎬", story, ask, answer: dur, unit: "minutes",
    hint: `Count from ${fmtTime(startH, startM)} to ${fmtTime(end.h, end.m)}. You can count by 5s or use the hours and minutes.`,
    steps: [`From ${fmtTime(startH, startM)} to ${fmtTime(end.h, end.m)} is ${dur} minutes.`],
    misconceptions: { [String(dur + 60)]: "Check the hour. The movie does not last an extra hour.", [String(Math.max(0, dur - 60))]: "Check the hour. Count the minutes carefully." },
    meta: { op: "time", mode: "duration", startH, startM, dur }
  });
}, { minTier: 2 });

template("time", "tm-elapsed-back", (tier, rng) => {
  const endH = ri(3, 6, rng), endM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55], rng);
  const dur = pick([20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70], rng);
  const start = addMin(endH, endM, -dur), ans = fmtTime(start.h, start.m);
  const w1 = addMin(endH, endM, -dur + 5), w2 = addMin(endH, endM, -dur - 5), w3 = addMin(endH, endM, dur);
  const wrongs = fillWrongs(ans, [fmtTime(w1.h, w1.m), fmtTime(w2.h, w2.m), fmtTime(w3.h, w3.m)]);
  const story = `A cake is done at ${fmtTime(endH, endM)}. It needs to bake for ${dur} minutes.`;
  const ask = "What time should the cake go in the oven?";
  return choiceQ({
    skill: "time", tier, context: "Kitchen", icon: "🎂", story, ask, answer: ans,
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Count back from the finish time. If you pass the hour, move back one hour." })),
    hint: `Start at ${fmtTime(endH, endM)} and count back ${dur} minutes.`,
    steps: [`Finish time: ${fmtTime(endH, endM)}.`, `Count back ${dur} minutes.`, `The cake should go in at ${ans}.`],
    meta: { op: "time", mode: "back", endH, endM, dur }
  }, rng);
}, { minTier: 2 });

template("time", "tm-schedule", (tier, rng) => {
  const openH = ri(8, 10, rng), closeH = openH + ri(4, 8, rng), ans = closeH - openH;
  const places = [{ context: "Library", icon: "📚", name: "library" }, { context: "Pool", icon: "🏊", name: "pool" }, { context: "Museum", icon: "🏛️", name: "museum" }];
  const s = pick(places, rng);
  const closeLabel = `${closeH > 12 ? closeH - 12 : closeH}:00 ${closeH >= 12 ? "PM" : "AM"}`;
  const story = `The ${s.name} opens at ${openH}:00 AM and closes at ${closeLabel}.`;
  const ask = `How many hours is the ${s.name} open?`;
  return numQ({
    skill: "time", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: "hours",
    hint: `Count the hours from ${openH}:00 AM to ${closeLabel}.`,
    steps: [`From ${openH}:00 AM to ${closeLabel} is ${ans} hours.`],
    misconceptions: { [String(ans + 1)]: "Count the hours carefully. Do not count both the opening and closing hour twice." },
    meta: { op: "sub", a: closeH, b: openH }
  });
}, { minTier: 2 });

template("time", "tm-two-step", (tier, rng) => {
  const startH = ri(1, 5, rng), startM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45], rng);
  const ride1 = pick([15, 20, 25, 30], rng), wait = pick([5, 10, 15], rng), ride2 = pick([10, 15, 20, 25], rng);
  const total = ride1 + wait + ride2, end = addMin(startH, startM, total), ans = fmtTime(end.h, end.m);
  const w1 = addMin(startH, startM, ride1 + ride2), w2 = addMin(startH, startM, total + 10), w3 = addMin(startH, startM, total - 10);
  const wrongs = fillWrongs(ans, [fmtTime(w1.h, w1.m), fmtTime(w2.h, w2.m), fmtTime(w3.h, w3.m)]);
  const story = `A bus leaves at ${fmtTime(startH, startM)}. It rides for ${ride1} minutes, waits ${wait} minutes, then rides ${ride2} minutes more.`;
  const ask = "What time does the bus arrive?";
  return choiceQ({
    skill: "time", tier, context: "Bus station", icon: "🚌", story, ask, answer: ans,
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Add all three parts of the trip: ride, wait, and ride." })),
    hint: `Add the times: ${ride1} + ${wait} + ${ride2} = ${total} minutes. Then add ${total} minutes to ${fmtTime(startH, startM)}.`,
    steps: [`Total trip time: ${ride1} + ${wait} + ${ride2} = ${total} minutes.`, `${fmtTime(startH, startM)} + ${total} minutes = ${ans}.`],
    meta: { op: "time", mode: "end", startH, startM, dur: total }
  }, rng);
}, { minTier: 3 });

/* ---------- money ---------- */
template("money", "mn-count-coins", (tier, rng) => {
  const coinDefs = [
    { name: "quarter", value: 25 },
    { name: "dime", value: 10 },
    { name: "nickel", value: 5 },
    { name: "penny", value: 1 }
  ];
  const counts = { quarter: ri(0, tier === 1 ? 1 : 2, rng), dime: ri(1, 3, rng), nickel: ri(0, 2, rng), penny: ri(0, 4, rng) };
  if (counts.quarter + counts.dime + counts.nickel + counts.penny < 2) counts.dime += 1;
  const coins = coinDefs.filter(c => counts[c.name] > 0).map(c => ({ name: c.name, value: c.value, count: counts[c.name] }));
  const ans = coins.reduce((sum, c) => sum + c.value * c.count, 0);
  const parts = coins.map(c => `${plural(c.count,c.name)}`);
  const story = `Maya empties her piggy bank. She has ${parts.join(", ")}.`;
  const ask = "How many cents does Maya have?";
  return numQ({
    skill: "money", tier, context: "Piggy bank", icon: "🐷", story, ask, answer: ans, unit: "¢",
    visual: { type: "coins", coins, label: "Coins in the piggy bank" },
    hint: `Count each kind of coin: ${coins.map(c => `${c.count} × ${c.value}¢`).join(", ")}. Then add.`,
    steps: [...coins.map(c => `${plural(c.count,c.name)} = ${c.count * c.value}¢`), `Total: ${coins.map(c => c.count * c.value).join(" + ")} = ${ans}¢.`],
    misconceptions: { [String(ans - 10)]: "Check the dimes. Each dime is worth 10¢.", [String(ans + 10)]: "Check the dimes. Each dime is worth 10¢, not 20¢." },
    meta: { op: "coins", coins }
  });
});

template("money", "mn-buy-two", (tier, rng) => {
  const items = [
    { name: "pencil", cost: ri(15, 35, rng) },
    { name: "eraser", cost: ri(10, 25, rng) },
    { name: "sticker", cost: ri(12, 30, rng) },
    { name: "notebook", cost: ri(30, 55, rng) }
  ];
  const [a, b] = shuffle(items, rng);
  const ans = a.cost + b.cost;
  const story = `${article(a.name, true)} costs ${a.cost}¢ and ${article(b.name)} costs ${b.cost}¢.`;
  const ask = "How many cents do they cost in all?";
  return numQ({
    skill: "money", tier, context: "School store", icon: "🛍️", story, ask, answer: ans, unit: "¢",
    hint: `Add the two prices: ${a.cost} + ${b.cost}.`,
    steps: [`${a.cost}¢ + ${b.cost}¢ = ${ans}¢.`],
    misconceptions: { [String(Math.abs(a.cost - b.cost))]: "You subtracted. The question asks for the total cost, so add." },
    meta: { op: "add", a: a.cost, b: b.cost }
  });
});

template("money", "mn-change", (tier, rng) => {
  const cost = ri(35, 85, rng), paid = 100, ans = paid - cost;
  const items = [{ name: "snack", icon: "🍎" }, { name: "toy", icon: "🧸" }, { name: "book", icon: "📚" }];
  const s = pick(items, rng);
  const story = `${article(s.name, true)} costs ${cost}¢. You pay with 1 dollar, which is 100¢.`;
  const ask = "How many cents in change do you get?";
  return numQ({
    skill: "money", tier, context: "Corner shop", icon: s.icon, story, ask, answer: ans, unit: "¢",
    hint: `Subtract the cost from 100¢: 100 − ${cost}.`,
    steps: [`100¢ − ${cost}¢ = ${ans}¢.`],
    misconceptions: { [String(cost)]: "That is the cost. Subtract it from 100¢ to find the change.", [String(100 + cost)]: "You added. Change is what is left after paying, so subtract." },
    meta: { op: "sub", a: paid, b: cost }
  });
});

template("money", "mn-compare-amounts", (tier, rng) => {
  const pairs = [
    { a: { label: "3 quarters", value: 75 }, b: { label: "7 dimes", value: 70 } },
    { a: { label: "2 quarters and 2 dimes", value: 70 }, b: { label: "1 quarter and 4 dimes", value: 65 } },
    { a: { label: "4 dimes", value: 40 }, b: { label: "6 nickels", value: 30 } },
    { a: { label: "1 quarter and 3 pennies", value: 28 }, b: { label: "2 dimes and 4 pennies", value: 24 } }
  ];
  const p = pick(pairs, rng);
  const [a, b] = rng() < 0.5 ? [p.a, p.b] : [p.b, p.a];
  const hi = a.value > b.value ? a : b, lo = a.value > b.value ? b : a;
  const story = `Two friends compare their coins. One has ${a.label}. The other has ${b.label}.`;
  const ask = "Which amount is greater?";
  return choiceQ({
    skill: "money", tier, context: "Coin compare", icon: "🪙", story, ask, answer: hi.label,
    options: [
      { value: hi.label, label: hi.label, why: "" },
      { value: lo.label, label: lo.label, why: `${lo.label} is ${lo.value}¢, and ${hi.label} is ${hi.value}¢.` }
    ],
    hint: "Find the value of each group of coins in cents, then compare.",
    steps: [`${a.label} = ${a.value}¢.`, `${b.label} = ${b.value}¢.`, `${hi.value}¢ is greater than ${lo.value}¢, so ${hi.label} is greater.`],
    meta: { op: "choice", correct: hi.label }
  }, rng);
}, { minTier: 2 });

template("money", "mn-make-amount", (tier, rng) => {
  const sets = [
    { target: 40, correct: "1 quarter, 1 dime, 1 nickel", wrongs: ["2 quarters", "3 dimes", "1 quarter, 2 dimes"] },
    { target: 55, correct: "2 quarters, 1 nickel", wrongs: ["2 quarters, 2 dimes", "5 dimes", "1 quarter, 2 dimes"] },
    { target: 36, correct: "1 quarter, 1 dime, 1 penny", wrongs: ["1 quarter, 1 nickel, 1 penny", "3 dimes, 5 pennies", "1 quarter, 2 dimes"] },
    { target: 60, correct: "2 quarters, 1 dime", wrongs: ["2 quarters, 2 dimes", "1 quarter, 3 dimes", "6 nickels"] }
  ];
  const s = pick(sets, rng);
  const story = `A cashier needs exactly ${s.target}¢ in coins.`;
  const ask = `Which group of coins makes ${s.target}¢?`;
  return choiceQ({
    skill: "money", tier, context: "Cash register", icon: "💵", story, ask, answer: s.correct,
    options: [s.correct, ...s.wrongs].map(v => ({ value: v, label: v, why: v === s.correct ? "" : "Add the coin values. Each quarter is 25¢, each dime is 10¢, each nickel is 5¢, and each penny is 1¢." })),
    hint: "Add the value of each group. Quarters are 25¢, dimes 10¢, nickels 5¢, and pennies 1¢.",
    steps: [`Check the correct group: ${s.correct} = ${s.target}¢.`],
    meta: { op: "choice", correct: s.correct }
  }, rng);
}, { minTier: 2 });

template("money", "mn-dollar-bills", (tier, rng) => {
  const cost = ri(3, 8, rng), paid = cost + ri(2, 5, rng), ans = paid - cost;
  const story = `A ticket costs $${cost}. You pay $${paid} in cash.`;
  const ask = "How many dollars in change do you get?";
  return numQ({
    skill: "money", tier, context: "Ticket booth", icon: "🎟️", story, ask, answer: ans, unit: "$",
    hint: `Subtract the cost from the amount paid: ${paid} − ${cost}.`,
    steps: [`$${paid} − $${cost} = $${ans}.`],
    misconceptions: { [String(cost)]: "That is the cost. Subtract it from the amount paid to find the change." },
    meta: { op: "sub", a: paid, b: cost }
  });
}, { minTier: 2 });

template("money", "mn-two-step", (tier, rng) => {
  const quarters = ri(1, 2, rng), dimes = ri(2, 4, rng), paid = quarters * 25 + dimes * 10;
  const cost = ri(35, paid - 5, rng), ans = paid - cost;
  const story = `A book costs ${cost}¢. Mia pays with ${plural(quarters, "quarter")} and ${plural(dimes, "dime")}.`;
  const ask = "How many cents in change does Mia get?";
  return numQ({
    skill: "money", tier, context: "Book fair", icon: "📚", story, ask, answer: ans, unit: "¢",
    hint: `First find how much Mia pays: ${quarters} × 25 + ${dimes} × 10 = ${paid}¢. Then subtract ${cost}¢.`,
    steps: [`Mia pays ${quarters} × 25 + ${dimes} × 10 = ${paid}¢.`, `${paid}¢ − ${cost}¢ = ${ans}¢.`],
    misconceptions: { [String(cost)]: "That is the cost. Subtract it from the amount Mia paid.", [String(paid)]: "That is how much Mia paid, not the change." },
    meta: { op: "sub", a: paid, b: cost }
  });
}, { minTier: 3 });

template("money", "mn-saving", (tier, rng) => {
  const have = ri(25, 65, rng), earn = ri(15, 35, rng), ans = have + earn;
  const story = `Nora has ${have}¢ in her wallet. She earns ${earn}¢ for helping at home.`;
  const ask = "How many cents does Nora have now?";
  return numQ({
    skill: "money", tier, context: "Wallet", icon: "👛", story, ask, answer: ans, unit: "¢",
    hint: `Add what she has and what she earned: ${have} + ${earn}.`,
    steps: [`${have}¢ + ${earn}¢ = ${ans}¢.`],
    misconceptions: { [String(Math.abs(have - earn))]: "You subtracted. Earning more means adding." },
    meta: { op: "add", a: have, b: earn }
  });
});

template("money", "mn-compare-prices", (tier, rng) => {
  const a = ri(35, 65, rng), b = a + ri(10, 25, rng), ans = b - a;
  const items = [{ name: "juice", icon: "🧃" }, { name: "milk", icon: "🥛" }, { name: "apple", icon: "🍎" }];
  const [x, y] = shuffle(items, rng);
  const story = `${article(x.name, true)} costs ${a}¢ and ${article(y.name)} costs ${b}¢.`;
  const ask = `How much more does the ${y.name} cost than the ${x.name}?`;
  return numQ({
    skill: "money", tier, context: "Snack stand", icon: y.icon, story, ask, answer: ans, unit: "¢",
    hint: `Subtract the lower price from the higher price: ${b} − ${a}.`,
    steps: [`${b}¢ − ${a}¢ = ${ans}¢.`],
    misconceptions: { [String(a + b)]: "You added the prices. To find how much more, subtract." },
    meta: { op: "sub", a: b, b: a }
  });
});

/* ---------- data ---------- */
template("data", "dt-bar-total", (tier, rng) => {
  const names = ["Ana", "Ben", "Cara", "Dan"];
  const values = names.map(() => ri(3, 9, rng));
  const ans = values.reduce((a, b) => a + b, 0);
  const story = "A bar graph shows how many books four students read this month.";
  const ask = "How many books did the four students read in all?";
  return numQ({
    skill: "data", tier, context: "Reading graph", icon: "📊", story, ask, answer: ans, unit: "books",
    visual: { type: "bar", title: "Books read", labels: names, values, unit: "books" },
    hint: `Add the height of each bar: ${values.join(" + ")}.`,
    steps: [`Read each bar: ${names.map((n, i) => `${n} = ${values[i]}`).join(", ")}.`, `Add: ${values.join(" + ")} = ${ans}.`],
    misconceptions: { [String(Math.max(...values))]: "That is the tallest bar, not the total of all four bars." },
    meta: { op: "add4", values }
  });
});

template("data", "dt-bar-difference", (tier, rng) => {
  const names = ["Ana", "Ben", "Cara", "Dan"];
  const values = names.map(() => ri(3, 9, rng));
  const i = ri(0, 3, rng), j = (i + 1 + ri(0, 2, rng)) % 4;
  const hi = values[i] >= values[j] ? i : j, lo = values[i] >= values[j] ? j : i;
  const ans = values[hi] - values[lo];
  const story = "A bar graph shows how many books four students read this month.";
  const ask = `How many more books did ${names[hi]} read than ${names[lo]}?`;
  return numQ({
    skill: "data", tier, context: "Reading graph", icon: "📊", story, ask, answer: ans, unit: "books",
    visual: { type: "bar", title: "Books read", labels: names, values, unit: "books" },
    hint: `Find the two bars: ${names[hi]} = ${values[hi]} and ${names[lo]} = ${values[lo]}. Subtract.`,
    steps: [`${names[hi]} read ${values[hi]} books.`, `${names[lo]} read ${values[lo]} books.`, `${values[hi]} − ${values[lo]} = ${ans}.`],
    misconceptions: { [String(values[hi] + values[lo])]: "You added the two bars. To find how many more, subtract." },
    meta: { op: "sub", a: values[hi], b: values[lo] }
  });
});

template("data", "dt-bar-most", (tier, rng) => {
  const names = ["Ana", "Ben", "Cara", "Dan"];
  let values;
  do { values = names.map(() => ri(3, 9, rng)); } while (new Set(values).size < 4);
  const wantMost = rng() < 0.5;
  const targetIdx = wantMost ? values.indexOf(Math.max(...values)) : values.indexOf(Math.min(...values));
  const story = "A bar graph shows how many books four students read this month.";
  const ask = `Which student read the ${wantMost ? "most" : "fewest"} books?`;
  return choiceQ({
    skill: "data", tier, context: "Reading graph", icon: "📊", story, ask, answer: names[targetIdx],
    visual: { type: "bar", title: "Books read", labels: names, values, unit: "books" },
    options: names.map(n => ({ value: n, label: n, why: n === names[targetIdx] ? "" : "Look for the tallest or shortest bar." })),
    hint: "Look for the tallest bar for most, or the shortest bar for fewest.",
    steps: [`The bar for ${names[targetIdx]} is ${values[targetIdx]} books.`, `That is the ${wantMost ? "tallest" : "shortest"} bar.`],
    meta: { op: "choice", correct: names[targetIdx] }
  }, rng);
});

template("data", "dt-picture", (tier, rng) => {
  const key = pick([2, 5], rng);
  const labels = ["Apples", "Bananas", "Grapes"];
  const counts = labels.map(() => ri(2, 6, rng));
  const idx = ri(0, 2, rng), ans = counts[idx] * key;
  const story = `A picture graph shows fruit sold at a stand. Each picture stands for ${key} fruits.`;
  const ask = `How many ${labels[idx].toLowerCase()} were sold?`;
  return numQ({
    skill: "data", tier, context: "Fruit stand", icon: "🍎", story, ask, answer: ans, unit: "fruits",
    visual: { type: "picture", title: "Fruit sold", rows: labels.map((l, i) => ({ label: l, icon: l === "Apples" ? "🍎" : l === "Bananas" ? "🍌" : "🍇", count: counts[i] })), key: `Each picture stands for ${key} fruits.` },
    hint: `Count the pictures for ${labels[idx].toLowerCase()}: ${counts[idx]}. Multiply by ${key}.`,
    steps: [`There are ${counts[idx]} pictures for ${labels[idx].toLowerCase()}.`, `${counts[idx]} × ${key} = ${ans}.`],
    misconceptions: { [String(counts[idx])]: `That is the number of pictures. Each picture stands for ${key} fruits, so multiply.` },
    meta: { op: "mul", a: counts[idx], b: key }
  });
});

template("data", "dt-picture-compare", (tier, rng) => {
  const key = pick([2, 5, 10], rng);
  const labels = ["Room 2A", "Room 2B"];
  const counts = [ri(2, 6, rng), ri(1, 5, rng)];
  if (counts[0] === counts[1]) counts[0] += 1;
  const hi = counts[0] > counts[1] ? 0 : 1, lo = 1 - hi;
  const ans = (counts[hi] - counts[lo]) * key;
  const story = `A picture graph shows tickets sold by two classes. Each picture stands for ${key} tickets.`;
  const ask = `How many more tickets did ${labels[hi]} sell than ${labels[lo]}?`;
  return numQ({
    skill: "data", tier, context: "Ticket graph", icon: "🎟️", story, ask, answer: ans, unit: "tickets",
    visual: { type: "picture", title: "Tickets sold", rows: labels.map((l, i) => ({ label: l, icon: "🎟️", count: counts[i] })), key: `Each picture stands for ${key} tickets.` },
    hint: `First find the difference in pictures: ${counts[hi]} − ${counts[lo]}. Then multiply by ${key}.`,
    steps: [`${labels[hi]} has ${counts[hi]} pictures. ${labels[lo]} has ${counts[lo]} pictures.`, `Difference: ${counts[hi]} − ${counts[lo]} = ${plural(counts[hi]-counts[lo],"picture")}.`, `${counts[hi] - counts[lo]} × ${key} = ${ans} tickets.`],
    misconceptions: { [String(counts[hi] - counts[lo])]: `That is the difference in pictures. Each picture stands for ${key} tickets, so multiply.` },
    meta: { op: "mul", a: counts[hi] - counts[lo], b: key }
  });
}, { minTier: 2 });

template("data", "dt-tally", (tier, rng) => {
  const labels = ["Apples", "Bananas", "Grapes"];
  const counts = labels.map(() => ri(3, 9, rng));
  const idx = ri(0, 2, rng), ans = counts[idx];
  const story = "A tally chart shows favorite fruits in a class.";
  const ask = `How many students chose ${labels[idx].toLowerCase()}?`;
  return numQ({
    skill: "data", tier, context: "Class survey", icon: "📋", story, ask, answer: ans, unit: "students",
    visual: { type: "tally", title: "Favorite fruit", rows: labels.map((l, i) => ({ label: l, count: counts[i] })) },
    hint: `Count the tally marks for ${labels[idx].toLowerCase()}. Each group of 5 has 4 lines and 1 diagonal line.`,
    steps: [`Count the marks for ${labels[idx].toLowerCase()}: ${counts[idx]}.`],
    misconceptions: { [String(counts[idx] - 1)]: "A group of 5 tally marks has 4 lines and 1 diagonal line. Count all 5." },
    meta: { op: "count", values: Array(counts[idx]).fill(1) }
  });
});

template("data", "dt-tally-compare", (tier, rng) => {
  const labels = ["Apples", "Bananas", "Grapes"];
  const counts = labels.map(() => ri(3, 9, rng));
  const i = ri(0, 2, rng), j = (i + 1 + ri(0, 1)) % 3;
  if (counts[i] === counts[j]) counts[j] += 1;
  const hi = counts[i] >= counts[j] ? i : j, lo = counts[i] >= counts[j] ? j : i;
  const ans = counts[hi] - counts[lo];
  const story = "A tally chart shows favorite fruits in a class.";
  const ask = `How many more students chose ${labels[hi].toLowerCase()} than ${labels[lo].toLowerCase()}?`;
  return numQ({
    skill: "data", tier, context: "Class survey", icon: "📋", story, ask, answer: ans, unit: "students",
    visual: { type: "tally", title: "Favorite fruit", rows: labels.map((l, k) => ({ label: l, count: counts[k] })) },
    hint: `Count both rows: ${labels[hi]} = ${counts[hi]}, ${labels[lo]} = ${counts[lo]}. Subtract.`,
    steps: [`${labels[hi]}: ${counts[hi]} students.`, `${labels[lo]}: ${counts[lo]} students.`, `${counts[hi]} − ${counts[lo]} = ${ans}.`],
    misconceptions: { [String(counts[hi] + counts[lo])]: "You added the two rows. To find how many more, subtract." },
    meta: { op: "sub", a: counts[hi], b: counts[lo] }
  });
}, { minTier: 2 });

template("data", "dt-lineplot", (tier, rng) => {
  const values = Array.from({ length: ri(6, 10, rng) }, () => pick([3, 4, 5, 6], rng));
  const target = pick(values, rng), ans = values.filter(v => v === target).length;
  const story = "A line plot shows the lengths of ribbons in inches. Each dot stands for one ribbon.";
  const ask = `How many ribbons are ${target} inches long?`;
  return numQ({
    skill: "data", tier, context: "Craft table", icon: "🎀", story, ask, answer: ans, unit: "ribbons",
    visual: { type: "lineplot", title: "Ribbon lengths", unit: "inches", values, min: 3, max: 6 },
    hint: `Count the dots above ${target} on the number line.`,
    steps: [`Find ${target} on the number line.`, `Count the dots above it: ${ans}.`],
    misconceptions: { [String(values.length)]: `That is the total number of ribbons. Count only the dots above ${target}.` },
    meta: { op: "count", values: values.filter(v => v === target) }
  });
});

template("data", "dt-lineplot-total", (tier, rng) => {
  const values = Array.from({ length: ri(6, 10, rng) }, () => pick([3, 4, 5, 6], rng));
  const ans = values.length;
  const story = "A line plot shows the lengths of ribbons in inches. Each dot stands for one ribbon.";
  const ask = "How many ribbons are shown in all?";
  return numQ({
    skill: "data", tier, context: "Craft table", icon: "🎀", story, ask, answer: ans, unit: "ribbons",
    visual: { type: "lineplot", title: "Ribbon lengths", unit: "inches", values, min: 3, max: 6 },
    hint: "Count all the dots on the line plot.",
    steps: [`Count the dots above each number: ${[3, 4, 5, 6].map(n => `${n} has ${values.filter(v => v === n).length}`).join(", ")}.`, `Total: ${ans} ribbons.`],
    misconceptions: { [String(new Set(values).size)]: "That is the number of different lengths. Count every dot." },
    meta: { op: "count", values }
  });
}, { minTier: 2 });

template("data", "dt-missing-value", (tier, rng) => {
  const labels = ["Mon", "Tue", "Wed", "Thu"];
  const values = labels.map(() => ri(6, 15, rng));
  const total = values.reduce((a, b) => a + b, 0);
  const idx = ri(0, 3, rng), ans = values[idx];
  const known = values.reduce((s, v, i) => i === idx ? s : s + v, 0);
  const story = `A table shows cups of lemonade sold over four days. The total for all four days is ${total} cups.`;
  const ask = `How many cups were sold on ${labels[idx]}?`;
  return numQ({
    skill: "data", tier, context: "Lemonade stand", icon: "🍋", story, ask, answer: ans, unit: "cups",
    visual: { type: "table", caption: "Cups of lemonade sold", headers: ["Day", "Cups"], rows: labels.map((l, i) => [l, i === idx ? "?" : values[i]]) },
    hint: `Add the three days you know, then subtract from the total: ${total} − ${known}.`,
    steps: [`Known days: ${known} cups.`, `${total} − ${known} = ${ans} cups.`],
    misconceptions: { [String(total)]: "That is the total for all four days. Subtract the known days to find the missing day." },
    meta: { op: "sub", a: total, b: known }
  });
}, { minTier: 3 });

/* ---------- geometry ---------- */
template("geometry", "gm-sides", (tier, rng) => {
  const shapes = [
    { name: "triangle", sides: 3, icon: "🔺" },
    { name: "square", sides: 4, icon: "🟦" },
    { name: "pentagon", sides: 5, icon: "⬟" },
    { name: "hexagon", sides: 6, icon: "⬢" },
    { name: "octagon", sides: 8, icon: "🛑" }
  ];
  const s = pick(shapes, rng);
  const story = `A sign at the park is shaped like ${article(s.name)}.`;
  const ask = `How many sides does ${article(s.name)} have?`;
  return numQ({
    skill: "geometry", tier, context: "Park signs", icon: s.icon, story, ask, answer: s.sides, unit: "sides",
    visual: { type: "shape", kind: s.name, label: s.name },
    hint: `Count the straight sides around the ${s.name}.`,
    steps: [`${article(s.name, true)} has ${s.sides} sides.`],
    misconceptions: { [String(s.sides - 1)]: `Count again. ${article(s.name, true)} has ${s.sides} sides.` },
    meta: { op: "count", values: Array(s.sides).fill(1) }
  });
});

template("geometry", "gm-vertices", (tier, rng) => {
  const shapes = [
    { name: "triangle", sides: 3 },
    { name: "square", sides: 4 },
    { name: "pentagon", sides: 5 },
    { name: "hexagon", sides: 6 }
  ];
  const s = pick(shapes, rng);
  const story = `A tile on the floor is shaped like ${article(s.name)}.`;
  const ask = `How many vertices (corners) does ${article(s.name)} have?`;
  return numQ({
    skill: "geometry", tier, context: "Floor tiles", icon: "🔷", story, ask, answer: s.sides, unit: "vertices",
    visual: { type: "shape", kind: s.name, label: s.name },
    hint: "A vertex is a corner. Count the corners.",
    steps: [`${article(s.name, true)} has ${s.sides} corners, so it has ${s.sides} vertices.`],
    misconceptions: { [String(s.sides + 1)]: `Count the corners again. ${article(s.name, true)} has ${s.sides} vertices.` },
    meta: { op: "count", values: Array(s.sides).fill(1) }
  });
});

template("geometry", "gm-identify", (tier, rng) => {
  const shapes = [
    { name: "triangle", sides: 3 },
    { name: "quadrilateral", sides: 4 },
    { name: "pentagon", sides: 5 },
    { name: "hexagon", sides: 6 },
    { name: "octagon", sides: 8 }
  ];
  const s = pick(shapes, rng);
  const story = `A mystery shape has ${s.sides} sides and ${s.sides} vertices.`;
  const ask = "Which shape is it?";
  return choiceQ({
    skill: "geometry", tier, context: "Shape detective", icon: "🔎", story, ask, answer: s.name,
    options: shapes.map(x => ({ value: x.name, label: x.name, why: x.name === s.name ? "" : `${article(x.name, true)} has ${x.sides} sides, not ${s.sides}.` })),
    hint: "Count the sides in the clue and match it to the shape name.",
    steps: [`The clue says ${s.sides} sides and ${s.sides} vertices.`, `${article(s.name, true)} has ${s.sides} sides.`],
    meta: { op: "choice", correct: s.name }
  }, rng);
});

template("geometry", "gm-array", (tier, rng) => {
  const rows = ri(2, 5, rng), cols = ri(2, 5, rng), ans = rows * cols;
  const contexts = [
    { context: "Garden", icon: "🌱", item: "plants", rowWord: "rows", colWord: "plants in each row" },
    { context: "Classroom", icon: "🪑", item: "desks", rowWord: "rows", colWord: "desks in each row" }
  ];
  const s = pick(contexts, rng);
  const story = `${article(s.context.toLowerCase(), true)} has ${rows} ${s.rowWord} with ${cols} ${s.colWord}.`;
  const ask = `How many ${s.item} are there in all?`;
  return numQ({
    skill: "geometry", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    visual: { type: "array", rows, cols, icon: s.context === "Garden" ? "🌱" : "🪑", label: `${rows} rows of ${cols}` },
    hint: `This is an array with ${rows} rows and ${cols} columns. Multiply ${rows} × ${cols}, or add ${Array(rows).fill(cols).join(" + ")}.`,
    steps: [`${rows} rows of ${cols} = ${rows} × ${cols}.`, `${rows} × ${cols} = ${ans}.`],
    misconceptions: { [String(rows + cols)]: "You added the rows and columns. Multiply to find the total in an array." },
    meta: { op: "mul", a: rows, b: cols }
  });
});

template("geometry", "gm-partition", (tier, rng) => {
  const rows = ri(2, 4, rng), cols = ri(2, 5, rng), ans = rows * cols;
  const story = `A rectangle is split into ${rows} rows and ${cols} columns of small rectangles.`;
  const ask = "How many small rectangles are there?";
  return numQ({
    skill: "geometry", tier, context: "Tile design", icon: "🧱", story, ask, answer: ans, unit: "rectangles",
    visual: { type: "partition", rows, cols, label: `${rows} rows and ${cols} columns` },
    hint: `Multiply the number of rows by the number of columns: ${rows} × ${cols}.`,
    steps: [`${rows} rows × ${cols} columns = ${ans} small rectangles.`],
    misconceptions: { [String(rows + cols)]: "You added rows and columns. Multiply to count all the small rectangles." },
    meta: { op: "mul", a: rows, b: cols }
  });
}, { minTier: 2 });

template("geometry", "gm-array-word", (tier, rng) => {
  const rows = ri(2, 5, rng), cols = ri(2, 5, rng), ans = rows * cols;
  const story = `A theater has ${rows} rows of seats with ${cols} seats in each row.`;
  const ask = "How many seats are in the theater?";
  return numQ({
    skill: "geometry", tier, context: "Theater", icon: "🎭", story, ask, answer: ans, unit: "seats",
    visual: { type: "array", rows, cols, icon: "💺", label: `${rows} rows of ${cols} seats` },
    hint: `Multiply rows by seats in each row: ${rows} × ${cols}.`,
    steps: [`${rows} × ${cols} = ${ans} seats.`],
    misconceptions: { [String(rows + cols)]: "You added rows and seats per row. Multiply to find the total." },
    meta: { op: "mul", a: rows, b: cols }
  });
}, { minTier: 2 });

template("geometry", "gm-attributes", (tier, rng) => {
  const shapes = [
    { name: "square", clue: "4 equal sides and 4 right angles" },
    { name: "rectangle", clue: "4 right angles and two long sides and two short sides" },
    { name: "triangle", clue: "3 sides and 3 vertices" },
    { name: "hexagon", clue: "6 sides and 6 vertices" }
  ];
  const s = pick(shapes, rng);
  const story = `A shape has ${s.clue}.`;
  const ask = "Which is the most specific name for this shape?";
  return choiceQ({
    skill: "geometry", tier, context: "Shape detective", icon: "🔎", story, ask, answer: s.name,
    options: shapes.map(x => ({ value: x.name, label: x.name, why: x.name === s.name ? "" : `Check the clue: ${x.clue}.` })),
    hint: "Match each part of the clue to the shape's sides and corners.",
    steps: [s.name === "square" ? "A square is a special rectangle with four equal sides." : `The clue describes ${article(s.name)}.`],
    meta: { op: "choice", correct: s.name }
  }, rng);
}, { minTier: 2 });

/* ---------- fractions ---------- */
template("fractions", "fr-identify", (tier, rng) => {
  const denom = pick([2, 3, 4], rng), shaded = ri(1, denom - 1, rng);
  const kind = pick(["circle", "rectangle"], rng), ans = `${shaded}/${denom}`;
  const options = fillWrongs(ans, [`${denom - shaded}/${denom}`, `${shaded}/${denom + 1}`, `${denom}/${shaded}`], [`${shaded}/${denom + 2}`]);
  const story = `A ${kind === "circle" ? "pizza" : "sandwich"} is cut into ${denom} equal parts. ${shaded} part${shaded > 1 ? "s are" : " is"} shaded.`;
  const ask = "What fraction is shaded?";
  return choiceQ({
    skill: "fractions", tier, context: "Pizza night", icon: "🍕", story, ask, answer: ans,
    visual: { type: "shape", kind, parts: denom, shaded, label: `${kind} split into ${denom} equal parts, ${shaded} shaded` },
    options: [ans, ...options].map(v => ({ value: v, label: v, why: v === ans ? "" : "The bottom number is the total number of equal parts. The top number is how many parts are shaded." })),
    hint: `The bottom number is the total number of equal parts (${denom}). The top number is how many parts are shaded (${shaded}).`,
    steps: [`There are ${denom} equal parts in all.`, `${shaded} part${shaded > 1 ? "s are" : " is"} shaded.`, `The fraction is ${ans}.`],
    meta: { op: "fraction", numerator: shaded, denominator: denom }
  }, rng);
});

template("fractions", "fr-unit", (tier, rng) => {
  const denom = pick([2, 3, 4], rng), ans = `1/${denom}`;
  const names = { 2: "halves", 3: "thirds", 4: "fourths" };
  const story = `A whole sheet of paper is split into ${denom} equal parts.`;
  const ask = "What fraction names one of those parts?";
  const options = fillWrongs(ans, [`${denom}/1`, `1/${denom + 1}`, `2/${denom}`], [`1/${denom + 2}`]);
  return choiceQ({
    skill: "fractions", tier, context: "Paper folding", icon: "📄", story, ask, answer: ans,
    options: [ans, ...options].map(v => ({ value: v, label: v, why: v === ans ? "" : `One part out of ${denom} equal parts is 1/${denom}.` })),
    hint: `One part out of ${denom} equal parts is written 1/${denom}.`,
    steps: [`The whole is split into ${denom} equal parts.`, `One part is 1/${denom}, also called one of the ${names[denom]}.`],
    meta: { op: "fraction", numerator: 1, denominator: denom }
  }, rng);
});

template("fractions", "fr-compare", (tier, rng) => {
  const pairs = [
    { a: "1/2", b: "1/4", bigger: "1/2", why: "1/2 is bigger than 1/4 because halves are larger than fourths." },
    { a: "1/3", b: "1/2", bigger: "1/2", why: "1/2 is bigger than 1/3 because halves are larger than thirds." },
    { a: "1/4", b: "1/3", bigger: "1/3", why: "1/3 is bigger than 1/4 because thirds are larger than fourths." },
    { a: "2/4", b: "1/2", bigger: "equal", why: "2/4 and 1/2 cover the same amount." }
  ];
  const p = pick(pairs, rng);
  const story = `Two friends have the same size pizza. One eats ${p.a} of a pizza. The other eats ${p.b} of a pizza.`;
  const ask = "Which share is larger, or are they equal?";
  return choiceQ({
    skill: "fractions", tier, context: "Pizza night", icon: "🍕", story, ask, answer: p.bigger,
    options: [
      { value: p.a, label: p.a, why: p.bigger === p.a ? "" : p.why },
      { value: p.b, label: p.b, why: p.bigger === p.b ? "" : p.why },
      { value: "equal", label: "They are equal", why: p.bigger === "equal" ? "" : p.why }
    ],
    hint: "When the wholes are the same size, a bigger denominator means smaller pieces.",
    steps: [p.why],
    meta: { op: "choice", correct: p.bigger }
  }, rng);
});

template("fractions", "fr-collection", (tier, rng) => {
  const denom = pick([2, 3, 4], rng), perPart = ri(2, 5, rng), total = denom * perPart, ans = perPart;
  const names = { 2: "half", 3: "one third", 4: "one fourth" };
  const items = [{ item: "cookies", icon: "🍪", context: "Bake sale" }, { item: "stickers", icon: "🌟", context: "Sticker club" }, { item: "grapes", icon: "🍇", context: "Snack table" }];
  const s = pick(items, rng);
  const phrase = names[denom].charAt(0).toUpperCase() + names[denom].slice(1);
  const story = `There are ${total} ${s.item}. ${phrase} of them are a special color.`;
  const ask = `How many ${s.item} are that special color?`;
  return numQ({
    skill: "fractions", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Split ${total} into ${denom} equal groups. ${total} ÷ ${denom} = ?`,
    steps: [`${total} split into ${denom} equal groups: ${total} ÷ ${denom} = ${ans}.`, `So ${names[denom]} of ${total} is ${ans}.`],
    misconceptions: { [String(total - ans)]: `That is the rest of the ${s.item}, not ${names[denom]}.`, [String(total)]: "That is the whole group. Find one equal part." },
    meta: { op: "div", a: total, b: denom }
  });
});

template("fractions", "fr-word", (tier, rng) => {
  const denom = pick([2, 3, 4], rng), eaten = ri(1, denom - 1, rng), left = denom - eaten, ans = `${left}/${denom}`;
  const story = `A pizza is cut into ${denom} equal slices. Sam eats ${eaten} slice${eaten > 1 ? "s" : ""}.`;
  const ask = "What fraction of the pizza is left?";
  const options = fillWrongs(ans, [`${eaten}/${denom}`, `${denom}/${left}`, `${left}/${denom + 1}`], [`${left}/${denom + 2}`]);
  return choiceQ({
    skill: "fractions", tier, context: "Pizza night", icon: "🍕", story, ask, answer: ans,
    visual: { type: "shape", kind: "circle", parts: denom, shaded: left, label: `${denom} equal slices, ${left} left` },
    options: [ans, ...options].map(v => ({ value: v, label: v, why: v === ans ? "" : `${eaten} of ${denom} slices ${eaten===1 ? "was" : "were"} eaten, so ${left} of ${denom} ${left===1 ? "is" : "are"} left.` })),
    hint: `${denom} slices in all. ${eaten} eaten, so ${denom} − ${eaten} = ${plural(left,"slice")} left.`,
    steps: [`${denom} − ${eaten} = ${plural(left,"slice")} left.`, `The fraction left is ${left}/${denom}.`],
    meta: { op: "fraction", numerator: left, denominator: denom }
  }, rng);
});

template("fractions", "fr-equal-parts", (tier, rng) => {
  const story = "A sandwich is cut into 4 pieces, but the pieces are not all the same size.";
  const ask = "Can you call the pieces fourths?";
  return choiceQ({
    skill: "fractions", tier, context: "Lunch table", icon: "🥪", story, ask, answer: "no",
    options: [
      { value: "yes", label: "Yes, because there are 4 pieces", why: "Four pieces only make fourths if they are equal in size." },
      { value: "no", label: "No, because the pieces are not equal", why: "" }
    ],
    hint: "For a fraction, the parts must be equal in size.",
    steps: ["Fourths must be 4 equal parts.", "These pieces are not equal, so they are not fourths."],
    meta: { op: "choice", correct: "no" }
  }, rng);
}, { minTier: 2 });

template("fractions", "fr-share", (tier, rng) => {
  const story = "Two friends share a small pizza cut into 2 equal parts.";
  const ask = "What fraction of the pizza does each friend get?";
  return choiceQ({
    skill: "fractions", tier, context: "Pizza night", icon: "🍕", story, ask, answer: "1/2",
    visual: { type: "shape", kind: "circle", parts: 2, shaded: 1, label: "Pizza cut into 2 equal parts" },
    options: [
      { value: "1/2", label: "1/2", why: "" },
      { value: "1/4", label: "1/4", why: "The pizza is cut into 2 equal parts, not 4." },
      { value: "2/2", label: "2/2", why: "2/2 is the whole pizza. Each friend gets one of the two equal parts." }
    ],
    hint: "One friend gets 1 of the 2 equal parts.",
    steps: ["There are 2 equal parts.", "Each friend gets 1 part, which is 1/2."],
    meta: { op: "fraction", numerator: 1, denominator: 2 }
  }, rng);
});

/* ---------- multiplication ---------- */
template("multiplication", "mu-equal-groups", (tier, rng) => {
  const groups = ri(2, 5, rng), size = ri(2, 6, rng), ans = groups * size;
  const contexts = [
    { context: "Bakery", icon: "🧁", item: "muffins", groupWord: "boxes", eachWord: "muffins in each" },
    { context: "Garden", icon: "🌻", item: "flowers", groupWord: "pots", eachWord: "flowers in each" },
    { context: "Party", icon: "🎈", item: "balloons", groupWord: "bags", eachWord: "balloons in each" }
  ];
  const s = pick(contexts, rng);
  const story = `There are ${groups} ${s.groupWord} with ${size} ${s.eachWord}.`;
  const ask = `How many ${s.item} are there in all?`;
  return numQ({
    skill: "multiplication", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    visual: { type: "groups", groups, size, icon: s.icon, label: `${groups} groups of ${size}` },
    hint: `${groups} groups of ${size} means ${groups} × ${size}. You can also add ${Array(groups).fill(size).join(" + ")}.`,
    steps: [`${groups} groups of ${size} = ${groups} × ${size}.`, `${groups} × ${size} = ${ans}.`],
    misconceptions: { [String(groups + size)]: "You added the number of groups and the size. Multiply to find the total." },
    meta: { op: "mul", a: groups, b: size }
  });
});

template("multiplication", "mu-repeated-add", (tier, rng) => {
  const groups = ri(3, 5, rng), size = ri(2, 6, rng), ans = groups * size;
  const sum = Array.from({ length: groups }, () => size).join(" + ");
  const story = `A student writes the sum ${sum} to find the total number of stickers in ${groups} packs of ${size}.`;
  const ask = "Which multiplication shows the same total?";
  const correct = `${groups} × ${size}`;
  const wrongs = fillWrongs(correct, [`${groups} + ${size}`, `${size} × ${size}`, `${groups} × ${groups}`, `${groups + 1} × ${size}`, `${groups} × ${size + 1}`]);
  return choiceQ({
    skill: "multiplication", tier, context: "Sticker packs", icon: "🌟", story, ask, answer: correct,
    options: [correct, ...wrongs].map(v => ({ value: v, label: v, why: v === correct ? "" : "Repeated addition of the same number is multiplication. Count the groups and the size of each group." })),
    hint: `How many groups? ${groups}. How many in each group? ${size}.`,
    steps: [`There are ${groups} equal groups of ${size}.`, `Repeated addition ${sum} = ${groups} × ${size} = ${ans}.`],
    meta: { op: "mul", a: groups, b: size }
  }, rng);
});

template("multiplication", "mu-array", (tier, rng) => {
  const rows = ri(2, 5, rng), cols = ri(2, 5, rng), ans = rows * cols;
  const story = `An array of dots has ${rows} rows and ${cols} columns.`;
  const ask = "How many dots are in the array?";
  return numQ({
    skill: "multiplication", tier, context: "Dot array", icon: "🔵", story, ask, answer: ans, unit: "dots",
    visual: { type: "array", rows, cols, icon: "🔵", label: `${rows} rows and ${cols} columns` },
    hint: `Multiply rows by columns: ${rows} × ${cols}.`,
    steps: [`${rows} rows × ${cols} columns = ${ans} dots.`],
    misconceptions: { [String(rows + cols)]: "You added rows and columns. Multiply to count all the dots." },
    meta: { op: "mul", a: rows, b: cols }
  });
});

template("multiplication", "mu-times", (tier, rng) => {
  const tables = [
    { factor: 2, context: "Bike shop", icon: "🚲", item: "wheels", each: "bike", eachPlural: "bikes", per: "2 wheels" },
    { factor: 5, context: "Hands", icon: "✋", item: "fingers", each: "hand", eachPlural: "hands", per: "5 fingers" },
    { factor: 10, context: "Crayon boxes", icon: "🖍️", item: "crayons", each: "box", eachPlural: "boxes", per: "10 crayons" }
  ];
  const t = pick(tables, rng), n = ri(3, 9, rng), ans = t.factor * n;
  const story = `Each ${t.each} has ${t.per}. There are ${n} ${t.eachPlural}.`;
  const ask = `How many ${t.item} are there in all?`;
  return numQ({
    skill: "multiplication", tier, context: t.context, icon: t.icon, story, ask, answer: ans, unit: t.item,
    hint: `Multiply ${n} × ${t.factor}. Skip count by ${t.factor}s if it helps.`,
    steps: [`${n} groups of ${t.factor} = ${n} × ${t.factor} = ${ans}.`],
    misconceptions: { [String(n + t.factor)]: "You added the number of groups and the size. Multiply to find the total." },
    meta: { op: "mul", a: n, b: t.factor }
  });
});

template("multiplication", "mu-missing-factor", (tier, rng) => {
  const factor = pick([2, 3, 4, 5], rng), missing = ri(3, 8, rng), total = factor * missing;
  const story = `${factor} teams share ${total} medals equally.`;
  const ask = "How many medals does each team get?";
  return numQ({
    skill: "multiplication", tier, context: "Sports day", icon: "🏅", story, ask, answer: missing, unit: "medals",
    hint: `Find the missing number: ${factor} × ? = ${total}. You can skip count by ${factor}s.`,
    steps: [`${factor} × ${missing} = ${total}.`, `So each team gets ${missing} medals.`],
    misconceptions: { [String(total + factor)]: "You added. To share equally, find the missing factor.", [String(total - factor)]: `You subtracted. Find the number that multiplies by ${factor} to make ${total}.` },
    meta: { op: "missingFactor", factor, missing, total }
  });
}, { minTier: 2 });

template("multiplication", "mu-word", (tier, rng) => {
  const groups = ri(3, 7, rng), size = pick([2, 3, 4, 5, 6], rng), ans = groups * size;
  const contexts = [
    { context: "Bakery", icon: "🧁", item: "muffins", groupWord: "boxes", eachWord: "muffins in each box" },
    { context: "Book fair", icon: "📚", item: "books", groupWord: "boxes", eachWord: "books in each box" }
  ];
  const s = pick(contexts, rng);
  const story = `${article(s.context.toLowerCase(), true)} packs ${size} ${s.eachWord}. They fill ${groups} ${s.groupWord}.`;
  const ask = `How many ${s.item} did they pack?`;
  return numQ({
    skill: "multiplication", tier, context: s.context, icon: s.icon, story, ask, answer: ans, unit: s.item,
    hint: `Multiply ${groups} × ${size}.`,
    steps: [`${groups} × ${size} = ${ans}.`],
    misconceptions: { [String(groups + size)]: "You added the number of boxes and the size. Multiply to find the total." },
    meta: { op: "mul", a: groups, b: size }
  });
});

template("multiplication", "mu-compare", (tier, rng) => {
  const pairs = [
    { a: "3 × 6", av: 18, b: "4 × 5", bv: 20 },
    { a: "2 × 8", av: 16, b: "3 × 5", bv: 15 },
    { a: "5 × 4", av: 20, b: "2 × 9", bv: 18 },
    { a: "4 × 4", av: 16, b: "3 × 6", bv: 18 }
  ];
  const p = pick(pairs, rng);
  const hi = p.av > p.bv ? p.a : p.b;
  const story = `Two students compare two multiplication facts: ${p.a} and ${p.b}.`;
  const ask = "Which product is greater?";
  return choiceQ({
    skill: "multiplication", tier, context: "Math lab", icon: "🧮", story, ask, answer: hi,
    options: [
      { value: p.a, label: p.a, why: p.a === hi ? "" : `${p.a} = ${p.av}, and ${p.b} = ${p.bv}.` },
      { value: p.b, label: p.b, why: p.b === hi ? "" : `${p.a} = ${p.av}, and ${p.b} = ${p.bv}.` }
    ],
    hint: "Find each product first, then compare.",
    steps: [`${p.a} = ${p.av}.`, `${p.b} = ${p.bv}.`, `${hi} is greater.`],
    meta: { op: "choice", correct: hi }
  }, rng);
}, { minTier: 2 });

template("multiplication", "mu-skip-count", (tier, rng) => {
  const step = pick([2, 5, 10], rng), start = step;
  const seq = [start, start + step, start + 2 * step, start + 3 * step, start + 4 * step];
  const idx = 3, ans = seq[idx];
  const shown = seq.map((n, i) => i === idx ? "___" : String(n)).join(", ");
  const story = `A student skip counts by ${step}s: ${shown}.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "multiplication", tier, context: "Skip counting", icon: "🔢", story, ask, answer: ans,
    hint: `Add ${step} to ${seq[idx - 1]}.`,
    steps: [`${seq[idx - 1]} + ${step} = ${ans}.`],
    misconceptions: { [String(ans + step)]: `You went one step too far. The missing number is between ${seq[idx - 1]} and ${seq[idx + 1]}.` },
    meta: { op: "pattern", start, step, index: idx }
  });
});

/* ---------- patterns & algebra ---------- */
template("patterns-algebra", "pa-pattern", (tier, rng) => {
  const step = pick(tier === 1 ? [2, 5, 10] : [3, 4, 5, 10], rng);
  const start = ri(2, 12, rng);
  const seq = [start, start + step, start + 2 * step, start + 3 * step, start + 4 * step];
  const idx = tier === 1 ? 3 : pick([2, 3], rng), ans = seq[idx];
  const shown = seq.map((n, i) => i === idx ? "___" : String(n)).join(", ");
  const story = `A bus arrives every ${step} minutes. The minute marks are ${shown}.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "patterns-algebra", tier, context: "Bus stop", icon: "🚌", story, ask, answer: ans, unit: "minutes",
    hint: `The pattern goes up by ${step} each time.`,
    steps: [`${seq[idx - 1]} + ${step} = ${ans}.`],
    misconceptions: { [String(ans + step)]: `You went one step too far. The missing number is between ${seq[idx - 1]} and ${seq[idx + 1]}.` },
    meta: { op: "pattern", start, step, index: idx }
  });
});

template("patterns-algebra", "pa-missing-equation", (tier, rng) => {
  const total = ri(42, 86, rng), known = ri(18, total - 18, rng), ans = total - known;
  const story = `A box has ${known} crayons. More crayons are added until there are ${total} crayons.`;
  const ask = "How many crayons were added?";
  return numQ({
    skill: "patterns-algebra", tier, context: "Crayon box", icon: "🖍️", story, ask, answer: ans, unit: "crayons",
    hint: `Find the missing number in ${known} + ? = ${total}. Subtract.`,
    steps: [`${known} + ${ans} = ${total}.`, `So ${total} − ${known} = ${ans}.`],
    misconceptions: { [String(total + known)]: "You added. To find the missing part, subtract the known part from the total." },
    meta: { op: "sub", a: total, b: known }
  });
});

template("patterns-algebra", "pa-odd-even", (tier, rng) => {
  const wantOdd = rng() < 0.5;
  const parity = Number(wantOdd);
  const target = 2 * ri(5, 49, rng) + parity;
  const base = ri(5, 47, rng) * 2 + 1 - parity;
  const nums = shuffle([target, base, base + 2, base + 4], rng);
  const story = `A class is sorting numbers for a game: ${nums.join(", ")}.`;
  const ask = `Which number is ${wantOdd ? "odd" : "even"}?`;
  return choiceQ({
    skill: "patterns-algebra", tier, context: "Class game", icon: "🏫", story, ask, answer: String(target),
    options: nums.map(n => ({ value: String(n), label: String(n), why: (n % 2 === 1) === wantOdd ? "" : `${n} is ${n % 2 === 1 ? "odd" : "even"}, not ${wantOdd ? "odd" : "even"}.` })),
    hint: "Even numbers end in 0, 2, 4, 6, or 8. Odd numbers end in 1, 3, 5, 7, or 9.",
    steps: ["Look at the ones digit of each number.", `${target} is ${wantOdd ? "odd" : "even"}.`],
    meta: { op: "choice", correct: String(target) }
  }, rng);
});

template("patterns-algebra", "pa-skip-back", (tier, rng) => {
  const step = pick([5, 10], rng), start = step * ri(8, 12, rng);
  const seq = [start, start - step, start - 2 * step, start - 3 * step, start - 4 * step];
  const idx = 3, ans = seq[idx];
  const shown = seq.map((n, i) => i === idx ? "___" : String(n)).join(", ");
  const story = `A countdown pattern goes: ${shown}.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "patterns-algebra", tier, context: "Countdown", icon: "⏳", story, ask, answer: ans,
    hint: `The pattern goes down by ${step} each time.`,
    steps: [`${seq[idx - 1]} − ${step} = ${ans}.`],
    misconceptions: { [String(ans - step)]: `You went one step too far. The missing number is between ${seq[idx - 1]} and ${seq[idx + 1]}.` },
    meta: { op: "pattern", start, step: -step, index: idx }
  });
});

template("patterns-algebra", "pa-input-output", (tier, rng) => {
  const rule = pick([5, 7, 8, 9, 10], rng);
  const inputs = [ri(4, 9, rng), ri(12, 18, rng), ri(22, 29, rng)];
  const outputs = inputs.map(n => n + rule), ans = outputs[2];
  const story = `A number machine adds ${rule} to every number that goes in.`;
  const ask = `What number comes out when ${inputs[2]} goes in?`;
  return numQ({
    skill: "patterns-algebra", tier, context: "Number machine", icon: "⚙️", story, ask, answer: ans,
    visual: { type: "table", caption: `Rule: add ${rule}`, headers: ["In", "Out"], rows: inputs.map((n, i) => [n, i === 2 ? "?" : outputs[i]]) },
    hint: `Add ${rule} to ${inputs[2]}.`,
    steps: [`${inputs[2]} + ${rule} = ${ans}.`],
    misconceptions: { [String(inputs[2] - rule)]: "You subtracted the rule. The machine adds, so add." },
    meta: { op: "add", a: inputs[2], b: rule }
  });
}, { minTier: 2 });

template("patterns-algebra", "pa-balance", (tier, rng) => {
  const a = ri(4, 9, rng), b = ri(4, 9, rng), sum = a + b, c = ri(3, sum - 3, rng), ans = sum - c;
  const story = `A balance scale has ${a} + ${b} on one side and ${c} + ? on the other side. Both sides are equal.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "patterns-algebra", tier, context: "Balance scale", icon: "⚖️", story, ask, answer: ans,
    hint: `First find ${a} + ${b} = ${sum}. Then find ${sum} − ${c}.`,
    steps: [`${a} + ${b} = ${sum}.`, `${sum} − ${c} = ${ans}.`, `Check: ${c} + ${ans} = ${sum}.`],
    misconceptions: { [String(sum + c)]: "You added. To find the missing part, subtract the known part from the total." },
    meta: { op: "sub", a: sum, b: c }
  });
}, { minTier: 2 });

template("patterns-algebra", "pa-doubling", (tier, rng) => {
  const start = ri(2, 5, rng), seq = [start, start * 2, start * 4, start * 8, start * 16];
  const idx = 3, ans = seq[idx];
  const shown = seq.map((n, i) => i === idx ? "___" : String(n)).join(", ");
  const story = `A pattern doubles each time: ${shown}.`;
  const ask = "What number is missing?";
  return numQ({
    skill: "patterns-algebra", tier, context: "Number pattern", icon: "🔢", story, ask, answer: ans,
    hint: `Each number is double the one before it. Double ${seq[idx - 1]}.`,
    steps: [`${seq[idx - 1]} × 2 = ${ans}.`],
    misconceptions: { [String(seq[idx - 1] + 2)]: "The pattern doubles; it does not add 2." },
    meta: { op: "mul", a: seq[idx - 1], b: 2 }
  });
}, { minTier: 3 });

template("patterns-algebra", "pa-function-table", (tier, rng) => {
  const factor = pick([2, 5, 10], rng);
  const inputs = [ri(2, 4, rng), ri(5, 7, rng), ri(8, 9, rng)];
  const outputs = inputs.map(n => n * factor), ans = outputs[2];
  const story = `A rule says: multiply by ${factor}.`;
  const ask = `What number comes out when ${inputs[2]} goes in?`;
  return numQ({
    skill: "patterns-algebra", tier, context: "Function table", icon: "📋", story, ask, answer: ans,
    visual: { type: "table", caption: `Rule: multiply by ${factor}`, headers: ["In", "Out"], rows: inputs.map((n, i) => [n, i === 2 ? "?" : outputs[i]]) },
    hint: `Multiply ${inputs[2]} × ${factor}.`,
    steps: [`${inputs[2]} × ${factor} = ${ans}.`],
    misconceptions: { [String(inputs[2] + factor)]: "You added. The rule says multiply." },
    meta: { op: "mul", a: inputs[2], b: factor }
  });
}, { minTier: 2 });

/* ---------- mixed challenge ---------- */
template("challenge", "ch-money-change", (tier, rng) => {
  const quarters = 3, dimes = 2, paid = quarters * 25 + dimes * 10, cost = ri(55, 75, rng), ans = paid - cost;
  const story = `Maya has 3 quarters and 2 dimes. She buys a snack for ${cost}¢.`;
  const ask = "How many cents in change does Maya get?";
  return numQ({
    skill: "challenge", tier, context: "Snack stand", icon: "🥨", story, ask, answer: ans, unit: "¢",
    hint: `First find how much Maya has: 3 × 25 + 2 × 10 = ${paid}¢. Then subtract ${cost}¢.`,
    steps: [`Maya has 3 × 25 + 2 × 10 = ${paid}¢.`, `${paid}¢ − ${cost}¢ = ${ans}¢.`],
    misconceptions: { [String(cost)]: "That is the cost. Subtract it from the money Maya has.", [String(paid)]: "That is how much Maya has, not the change." },
    meta: { op: "sub", a: paid, b: cost }
  });
}, { minTier: 3 });

template("challenge", "ch-measurement", (tier, rng) => {
  const start = ri(88, 98, rng), cut1 = ri(18, 30, rng), cut2 = ri(12, 24, rng), ans = start - cut1 - cut2;
  const story = `A ribbon is ${start} cm long. ${cut1} cm is cut off, then ${cut2} cm more is cut off.`;
  const ask = "How long is the ribbon now?";
  return numQ({
    skill: "challenge", tier, context: "Craft table", icon: "🎀", story, ask, answer: ans, unit: "cm",
    hint: `Subtract both pieces: ${start} − ${cut1} − ${cut2}.`,
    steps: [`${start} − ${cut1} = ${start - cut1} cm.`, `${start - cut1} − ${cut2} = ${ans} cm.`],
    misconceptions: { [String(start - cut1)]: "You subtracted only the first piece. Subtract the second piece too." },
    meta: { op: "sub2", a: start, b: cut1, c: cut2 }
  });
}, { minTier: 3 });

template("challenge", "ch-data", (tier, rng) => {
  const labels = ["Mon", "Tue", "Wed", "Thu"];
  const values = labels.map(() => ri(8, 16, rng));
  const total = values.reduce((a, b) => a + b, 0), idx = ri(0, 3, rng), ans = values[idx];
  const known = values.reduce((s, v, i) => i === idx ? s : s + v, 0);
  const story = `A table shows cups of lemonade sold over four days. The total for all four days is ${total} cups.`;
  const ask = `How many cups were sold on ${labels[idx]}?`;
  return numQ({
    skill: "challenge", tier, context: "Lemonade stand", icon: "🍋", story, ask, answer: ans, unit: "cups",
    visual: { type: "table", caption: "Cups of lemonade sold", headers: ["Day", "Cups"], rows: labels.map((l, i) => [l, i === idx ? "?" : values[i]]) },
    hint: `Add the three days you know, then subtract from the total: ${total} − ${known}.`,
    steps: [`Known days: ${known} cups.`, `${total} − ${known} = ${ans} cups.`],
    misconceptions: { [String(total)]: "That is the total for all four days. Subtract the known days." },
    meta: { op: "sub", a: total, b: known }
  });
}, { minTier: 3 });

template("challenge", "ch-time", (tier, rng) => {
  const startH = ri(1, 5, rng), startM = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45], rng);
  const ride1 = pick([20, 25, 30], rng), wait = pick([5, 10, 15], rng), ride2 = pick([10, 15, 20], rng);
  const total = ride1 + wait + ride2, end = addMin(startH, startM, total), ans = fmtTime(end.h, end.m);
  const w1 = addMin(startH, startM, ride1 + ride2), w2 = addMin(startH, startM, total + 10), w3 = addMin(startH, startM, total - 10);
  const wrongs = fillWrongs(ans, [fmtTime(w1.h, w1.m), fmtTime(w2.h, w2.m), fmtTime(w3.h, w3.m)]);
  const story = `A bus leaves at ${fmtTime(startH, startM)}. It rides for ${ride1} minutes, waits ${wait} minutes, then rides ${ride2} minutes more.`;
  const ask = "What time does the bus arrive?";
  return choiceQ({
    skill: "challenge", tier, context: "Bus station", icon: "🚌", story, ask, answer: ans,
    options: [ans, ...wrongs].map(v => ({ value: v, label: v, why: v === ans ? "" : "Add all three parts of the trip: ride, wait, and ride." })),
    hint: `Add the times: ${ride1} + ${wait} + ${ride2} = ${total} minutes. Then add ${total} minutes to ${fmtTime(startH, startM)}.`,
    steps: [`Total trip time: ${ride1} + ${wait} + ${ride2} = ${total} minutes.`, `${fmtTime(startH, startM)} + ${total} minutes = ${ans}.`],
    meta: { op: "time", mode: "end", startH, startM, dur: total }
  }, rng);
}, { minTier: 3 });

template("challenge", "ch-add-sub", (tier, rng) => {
  const start = ri(72, 96, rng), sold1 = ri(18, 32, rng), sold2 = ri(14, 28, rng), ans = start - sold1 - sold2;
  const story = `A store had ${start} toys. They sold ${sold1} toys in the morning and ${sold2} toys in the afternoon.`;
  const ask = "How many toys are left?";
  return numQ({
    skill: "challenge", tier, context: "Toy store", icon: "🧸", story, ask, answer: ans, unit: "toys",
    hint: `Subtract both amounts: ${start} − ${sold1} − ${sold2}.`,
    steps: [`${start} − ${sold1} = ${start - sold1} toys.`, `${start - sold1} − ${sold2} = ${ans} toys.`],
    misconceptions: { [String(start - sold1)]: "You subtracted only the morning sales. Subtract the afternoon sales too." },
    meta: { op: "sub2", a: start, b: sold1, c: sold2 }
  });
}, { minTier: 3 });

template("challenge", "ch-mult-add", (tier, rng) => {
  const groups = ri(4, 6, rng), size = ri(4, 6, rng), taken = ri(4, 9, rng), ans = groups * size - taken;
  const story = `There are ${groups} boxes with ${size} juice boxes in each. ${taken} juice boxes are taken out.`;
  const ask = "How many juice boxes are left?";
  return numQ({
    skill: "challenge", tier, context: "Picnic table", icon: "🧃", story, ask, answer: ans, unit: "juice boxes",
    hint: `First find the total: ${groups} × ${size}. Then subtract ${taken}.`,
    steps: [`${groups} × ${size} = ${groups * size} juice boxes.`, `${groups * size} − ${taken} = ${ans} juice boxes.`],
    misconceptions: { [String(groups * size + taken)]: "You added the juice boxes taken out. They are gone, so subtract." },
    meta: { op: "mulsub", a: groups, b: size, c: taken }
  });
}, { minTier: 3 });

template("challenge", "ch-place-value", (tier, rng) => {
  const h = ri(3, 7, rng), t = ri(1, 8, rng), o = ri(1, 8, rng), base = h * 100 + t * 10 + o, ans = base + 100;
  const story = `A number has ${plural(h,"hundred")}, ${plural(t,"ten")}, and ${plural(o,"one")}. Add 100 to the number.`;
  const ask = "What is the new number?";
  return numQ({
    skill: "challenge", tier, context: "Number workshop", icon: "🧱", story, ask, answer: ans,
    hint: `The number is ${base}. Adding 100 changes the hundreds digit.`,
    steps: [`${plural(h,"hundred")}, ${plural(t,"ten")}, ${plural(o,"one")} = ${base}.`, `${base} + 100 = ${ans}.`],
    misconceptions: { [String(base + 10)]: "You added 10 instead of 100. Adding 100 changes the hundreds place.", [String(base)]: "You did not add 100 yet." },
    meta: { op: "add", a: base, b: 100 }
  });
}, { minTier: 3 });

template("challenge", "ch-two-step-compare", (tier, rng) => {
  const fiction = ri(58, 78, rng), nonfiction = ri(35, 52, rng), out = ri(14, 28, rng), ans = fiction - out;
  const story = `A library has ${fiction} fiction books and ${nonfiction} nonfiction books. ${out} fiction books are checked out.`;
  const ask = "How many fiction books are still in the library?";
  return numQ({
    skill: "challenge", tier, context: "Library", icon: "📚", story, ask, answer: ans, unit: "fiction books",
    hint: `The nonfiction books are extra information. Subtract the checked-out fiction books from ${fiction}.`,
    steps: [`Start with ${fiction} fiction books.`, `${fiction} − ${out} = ${ans} fiction books left.`, `The nonfiction count is not needed.`],
    misconceptions: { [String(fiction + nonfiction - out)]: "You used the nonfiction books too. The question asks only about fiction books." },
    meta: { op: "sub", a: fiction, b: out }
  });
}, { minTier: 3 });

template("challenge", "ch-mixed-multi", (tier, rng) => {
  const groups = ri(3, 5, rng), size = ri(6, 8, rng), eaten = ri(4, 9, rng), ans = groups * size - eaten;
  const story = `A class opens ${groups} boxes of ${size} cookies. They eat ${eaten} cookies.`;
  const ask = "How many cookies are left?";
  return numQ({
    skill: "challenge", tier, context: "Class sale", icon: "🍪", story, ask, answer: ans, unit: "cookies",
    hint: `First find the total: ${groups} × ${size}. Then subtract ${eaten}.`,
    steps: [`${groups} × ${size} = ${groups * size} cookies.`, `${groups * size} − ${eaten} = ${ans} cookies.`],
    misconceptions: { [String(groups * size + eaten)]: "You added the cookies eaten. They are gone, so subtract." },
    meta: { op: "mulsub", a: groups, b: size, c: eaten }
  });
}, { minTier: 3 });

template("challenge", "ch-fraction-money", (tier, rng) => {
  const denom = pick([2, 3, 4], rng), slices = ri(1, denom - 1, rng), price = pick([25, 50], rng), ans = slices * price;
  const story = `A pizza is cut into ${denom} equal slices. Each slice costs ${price}¢.`;
  const ask = `How many cents ${slices===1 ? "does" : "do"} ${slices} slice${slices > 1 ? "s" : ""} cost?`;
  return numQ({
    skill: "challenge", tier, context: "Pizza night", icon: "🍕", story, ask, answer: ans, unit: "¢",
    hint: `Multiply the number of slices by the price of one slice: ${slices} × ${price}¢.`,
    steps: [`${slices} × ${price}¢ = ${ans}¢.`],
    misconceptions: { [String(price)]: "That is the price of one slice. Multiply by the number of slices." },
    meta: { op: "mul", a: slices, b: price }
  });
}, { minTier: 3 });

/* ---------- question selection ---------- */
const missionTopics = [
  /^pv-/, /^as-/, /^wp-(result|change|start|extra)/, /^(mm|pa)-/,
  /^(wp-(two-step$|money|measurement|time)|as-(multi-step|add-three))/, /^mn-/, /^ms-/, /^tm-/,
  /^dt-(bar|picture)/, /^dt-(tally|lineplot)/, /^gm-(sides|vertices|identify|attributes)/, /^(gm-(array|partition)|mu-array)/,
  /^mu-(equal|repeated|word|array)/, /^mu-(times|skip|compare|missing)/,
  /^fr-(identify|unit|share|equal)/, /^fr-(collection|word|compare)/,
  /^(ms-|mn-|ch-(measurement|money))/, /^(dt-|tm-|ch-(time|data))/, /^(pv-|ch-place)/, /./
];
function generateQuestion(skills, tier, rng = Math.random, avoid = [], topic = /./) {
  const wanted = Array.isArray(skills) ? skills : [skills];
  const pool = TEMPLATES.filter(t => wanted.includes(t.skill) && topic.test(t.id) && tier >= t.minTier && tier <= t.maxTier);
  if (!pool.length) throw new Error(`No templates for ${wanted.join(",")} at tier ${tier}`);
  const freshPool = pool.filter(t => !avoid.includes(t.id));
  const chosen = pick(freshPool.length ? freshPool : pool, rng);
  const q = chosen.fn(tier, rng);
  q.templateId = chosen.id;
  q.skill = chosen.skill;
  q.skillName = SKILL_NAMES[chosen.skill];
  q.tier = tier;
  q.prompt = `${q.story} ${q.ask}`;
  return q;
}

function diagnose(q, value) {
  if (q.answerType === "choice") {
    const opt = q.options.find(o => String(o.value) === String(value));
    return opt?.why || `That choice does not fit the problem. ${q.hint}`;
  }
  const key = String(value);
  if (q.misconceptions && q.misconceptions[key]) return q.misconceptions[key];
  const n = Number(value), ans = Number(q.answer);
  if (Number.isFinite(n) && Number.isFinite(ans)) {
    const diff = n - ans;
    if (Math.abs(diff) === 10 || Math.abs(diff) === 100) return `You are ${Math.abs(diff)} ${diff > 0 ? "too high" : "too low"}. Check the place value of each digit.`;
    if (String(n) === String(ans).split("").reverse().join("") && String(n) !== String(ans)) return "It looks like the digits got swapped. Check which digit is in each place.";
    if (q.meta?.op === "add" && n === Math.abs(q.meta.a - q.meta.b)) return "It looks like you subtracted instead of adding. The question asks for the total.";
    if (q.meta?.op === "sub" && n === q.meta.a + q.meta.b) return "It looks like you added instead of subtracting. Start with the whole amount and take away.";
    if (q.meta?.op === "mul" && n === q.meta.a + q.meta.b) return "It looks like you added the two numbers instead of making equal groups.";
  }
  return `Check the steps in the problem and try again. ${q.hint}`;
}

/* ---------- sound ---------- */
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

/* ---------- UI ---------- */
let root = null, state = null, saveFn = null, round = null, active = false, onClick = null, onKey = null, cssLoaded = false;

function ensureCss() {
  if (cssLoaded || typeof document === "undefined") return;
  cssLoaded = true;
  if (document.getElementById("mq-css")) return;
  const link = document.createElement("link");
  link.id = "mq-css"; link.rel = "stylesheet"; link.href = "math.css";
  document.head.appendChild(link);
}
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
const el = id => root.querySelector("#mq-" + id);

function missionMap() {
  return UNITS.map((unit, u) => {
    const stops = LEVELS.map((l, i) => ({ l, i })).filter(x => x.l.unit === u).map(({ l, i }) => {
      const cur = i === state.level, got = i <= state.best;
      return `<li><button data-m="practice" data-level="${i}" class="mq-stop${cur ? " cur" : ""}${got ? " got" : ""}" title="Mission ${i + 1}: ${esc(l.name)}"><span class="mq-stop-num">${i + 1}</span><span class="mq-stop-emoji" aria-hidden="true">${l.emoji}</span><span class="mq-stop-name">${esc(l.name)}</span>${cur ? `<span class="mq-stop-flag">You are here</span>` : got ? `<span class="mq-stop-flag">Reached</span>` : ""}</button></li>`;
    }).join("");
    return `<article class="mq-unit-card"><h3>${esc(unit.name)}</h3><p class="mq-unit-sub">${esc(unit.blurb)}</p><ol class="mq-stops">${stops}</ol></article>`;
  }).join("");
}
function badges() {
  return BADGES.map(b => {
    const won = state.badges.includes(b.id);
    return `<li class="mq-sticker${won ? "" : " mq-sticker-no"}" title="${esc(b.name)}" aria-label="${won ? esc(b.name) : "Sticker not won yet"}"><span class="mq-sticker-emoji" aria-hidden="true">${won ? b.emoji : "?"}</span><span class="mq-sticker-name">${won ? esc(b.name) : "Not yet"}</span></li>`;
  }).join("");
}
function awardBadges() {
  const got = [];
  BADGES.forEach(b => { if (!state.badges.includes(b.id) && b.test(state)) { state.badges.push(b.id); got.push(b); } });
  if (got.length) blip(state.sound, 900, 1600, .25);
  return got;
}

function menu() {
  round = null;
  ensureCss();
  const lvl = LEVELS[state.level];
  const pct = state.answered ? Math.round(state.correct / state.answered * 100) : 0;
  render(`<div class="mq mq-menu">
    <div class="mq-top"><button class="mq-btn mq-btn-ghost mq-btn-small" data-do="exit">◀ Home</button><button class="mq-btn mq-btn-ghost mq-btn-small" data-m="sound" aria-pressed="${state.sound}">${state.sound ? "🔊 Sound on" : "🔇 Sound off"}</button></div>
    <div class="mq-menu-grid">
      <div class="mq-menu-side">
        <header class="mq-hero">
          <div class="mq-stamp" aria-hidden="true"><span class="mq-stamp-kicker">Mission</span><b>${state.level + 1}</b><span class="mq-stamp-emoji">${lvl.emoji}</span></div>
          <div class="mq-hero-body">
            <h1 class="mq-title">Math Quest</h1>
            <p class="mq-sub">Real-world math missions for grade 2. Get 3 right in a row to climb. Miss one? Try again with a clue.</p>
            <div class="mq-current"><p class="mq-current-label">Current mission</p><h2 class="mq-current-name">${esc(lvl.name)}</h2><p class="mq-current-blurb">${esc(lvl.blurb)}</p></div>
            <div class="mq-stats"><span>⭐ <b>${state.stars}</b> stars</span><span>👑 Best: <b>${state.best + 1}</b></span><span>🔥 Best streak: <b>${state.bestStreak}</b></span><span>🎯 <b>${pct}%</b> first try</span></div>
            <div class="mq-actions"><button class="mq-btn mq-btn-big" data-m="play">Play a round (${ROUND} questions)</button></div>
          </div>
        </header>
        <section class="mq-stickers-section"><h2>Stickers: ${state.badges.length} of ${BADGES.length}</h2><p class="mq-sub">Earn stars, streaks and missions to fill your sticker sheet.</p><ul class="mq-stickers">${badges()}</ul></section>
      </div>
      <section class="mq-map-section"><h2>Mission map</h2><p class="mq-sub">Pick any mission to practice without moving your place on the map.</p><div class="mq-units">${missionMap()}</div></section>
    </div>
    <footer class="mq-footer"><button class="mq-btn" data-m="play">Start a round</button><button class="mq-btn mq-btn-ghost" data-do="exit">Home</button></footer>
  </div>`);
}

const keypad = () => ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "go"].map(k => {
  const label = { del: "⌫", go: "Check" }[k] || k;
  const aria = { del: "Erase last digit", go: "Check my answer" }[k] || `Type ${k}`;
  return `<button class="mq-key${k === "go" ? " mq-key-go" : ""}" data-m="key" data-k="${k}" aria-label="${aria}">${label}</button>`;
}).join("");

function unitHTML(q) {
  if (!q.unit) return "";
  if (q.unit === "$") return `<span class="mq-unit mq-unit-pre">$</span>`;
  return `<span class="mq-unit">${esc(q.unit)}</span>`;
}
function questionHTML(q) {
  return `<article class="mq-card" data-skill="${esc(q.skill)}">
    <header class="mq-card-head"><span class="mq-skill-tag">${esc(q.skillName)}</span><span class="mq-context">${q.icon} ${esc(q.context)}</span></header>
    <div class="mq-qbody">
      <p class="mq-story">${esc(q.story)}</p>
      <h1 class="mq-ask" id="mq-q" tabindex="-1">${esc(q.ask)}</h1>
      ${renderVisual(q.visual)}
    </div>
    <div class="mq-tools"><button class="mq-btn mq-btn-ghost mq-btn-small" data-m="hint">💡 Hint</button><button class="mq-btn mq-btn-ghost mq-btn-small" data-do="exit">✕ Quit round</button></div>
  </article>`;
}
function answerHTML(q) {
  if (q.answerType === "number") {
    return `<div class="mq-answer-box" id="mq-ans" tabindex="-1" aria-live="polite" aria-label="Your answer"><span class="mq-blank">?</span></div>
       <p class="mq-answer-hint">Use the keypad or type your answer.</p>
       <div class="mq-keys">${keypad()}</div>`;
  }
  return `<div class="mq-options" role="group" aria-label="Choose your answer">${q.options.map(o => `<button class="mq-option" data-m="choice" data-v="${esc(o.value)}">${esc(o.label)}</button>`).join("")}</div>`;
}
function paintAnswer() {
  const box = el("ans");
  if (!box || !round) return;
  const q = round.q;
  const text = round.typed ? esc(round.typed) : `<span class="mq-blank">?</span>`;
  if (q.unit === "$") box.innerHTML = `<span class="mq-unit mq-unit-pre">$</span><span>${text}</span>`;
  else box.innerHTML = `<span>${text}</span>${unitHTML(q)}`;
}
function paintControls() {
  if (!round) return;
  const q = round.q, done = round.phase === "done";
  root.querySelectorAll('[data-m="key"]').forEach(b => { b.disabled = done; });
  root.querySelectorAll('[data-m="choice"]').forEach(b => {
    const wrong = round.phase === "retry" && String(b.dataset.v) === String(round.lastWrong);
    b.disabled = done || wrong;
    b.classList.toggle("mq-option-wrong", wrong);
  });
  const hintBtn = root.querySelector('[data-m="hint"]');
  if (hintBtn) hintBtn.disabled = done || round.hinted;
}
function paintQuestion() {
  const lvl = LEVELS[round.practice ?? state.level], q = round.q;
  el("level").textContent = `${round.practice == null ? "Mission" : "Practice"} ${(round.practice ?? state.level) + 1} · ${lvl.name}`;
  el("name").textContent = `Question ${round.n + 1} of ${ROUND}`;
  el("streak").textContent = round.streak >= 2 ? `🔥 ${round.streak} in a row` : "";
  el("bar").innerHTML = Array.from({ length: ROUND }, (_, i) => `<i class="${i < round.n ? "on" : i === round.n ? "now" : ""}"></i>`).join("");
  el("card").innerHTML = questionHTML(q);
  el("answer").innerHTML = answerHTML(q);
  el("note").innerHTML = "";
  el("console")?.classList.remove("mq-has-note");
  paintControls();
  paintAnswer();
  const h = el("q");
  if (h) h.focus({ preventScroll: true });
}
function roundStart(practice) {
  round = { practice, n: 0, right: 0, fixed: 0, missed: 0, streak: 0, sinceUp: 0, best: 0, start: state.level, earned: 0, q: null, typed: "", phase: "answer", hinted: false, recentTemplates: [], recentKeys: [], skillsSeen: [], missedSkills: [], lastWrong: null };
  render(`<div class="mq mq-round">
    <div class="mq-top"><button class="mq-btn mq-btn-ghost mq-btn-small" data-m="home" aria-label="Back to Math Quest">◀ Math</button><span id="mq-level" class="mq-pill"></span><span id="mq-streak" class="mq-streak" aria-live="polite"></span></div>
    <div class="mq-progress"><div class="mq-bar" id="mq-bar" role="img" aria-label="Round progress"></div><p class="mq-name" id="mq-name"></p></div>
    <div class="mq-desk">
      <div id="mq-card"></div>
      <aside class="mq-console" id="mq-console" aria-label="Answer and feedback">
        <p class="mq-console-label">Your answer</p>
        <div id="mq-note" aria-live="polite"></div>
        <div id="mq-answer"></div>
      </aside>
    </div>
  </div>`);
  nextQuestion();
}
function makeQuestion() {
  const mission = round.practice ?? state.level, lvl = LEVELS[mission];
  const tier = clamp(lvl.tier + (round.streak >= 2 ? 1 : 0) - (round.lastMissed ? 1 : 0), mission === 4 ? 2 : 1, 3);
  let q = null, key = "";
  for (let i = 0; i < 30; i++) {
    q = generateQuestion(lvl.skills, tier, Math.random, round.recentTemplates, missionTopics[mission]);
    key = `${q.templateId}|${q.story}|${q.ask}|${q.answer}`;
    if (!round.recentKeys.includes(key)) break;
  }
  round.recentTemplates.push(q.templateId); if (round.recentTemplates.length > 4) round.recentTemplates.shift();
  round.recentKeys.push(key); if (round.recentKeys.length > 4) round.recentKeys.shift();
  return q;
}
function nextQuestion() {
  window.scrollTo(0, 0);
  round.q = makeQuestion(); round.typed = ""; round.phase = "answer"; round.hinted = false; round.lastWrong = null; round.lastMissed = false;
  if (!round.skillsSeen.includes(round.q.skill)) round.skillsSeen.push(round.q.skill);
  paintQuestion();
}
function hint() {
  if (!round || round.phase === "done" || round.hinted) return;
  round.hinted = true;
  el("note").innerHTML = `<div class="mq-note mq-note-hint"><p>💡 <b>${esc(round.q.hint)}</b></p></div>`;
  const b = root.querySelector('[data-m="hint"]'); if (b) b.disabled = true;
  focusNote();
}
function key(k) {
  if (!round) return;
  if (round.phase === "done") { if (k === "go") advance(); return; }
  if (round.q.answerType !== "number") return;
  if (k === "del") { round.typed = round.typed.slice(0, -1); paintAnswer(); return; }
  if (k === "go") {
    if (!round.typed) { el("note").innerHTML = `<p class="mq-tap">Tap a number first, or type one on your keyboard.</p>`; return; }
    check(); return;
  }
  if (/^[0-9]$/.test(k) && round.typed.length < 4) { round.typed += k; paintAnswer(); }
}
function choose(value) {
  if (!round || round.q.answerType !== "choice" || round.phase === "done") return;
  if (round.phase === "retry" && String(value) === String(round.lastWrong)) return;
  round.typed = String(value);
  check();
}
function noteHTML(title, body, extra, buttons, cls) {
  return `<div class="mq-note ${cls}"><p class="mq-note-title">${title}</p>${body}${extra || ""}${buttons ? `<div class="mq-note-actions">${buttons}</div>` : ""}</div>`;
}
function stepsHTML(q) {
  return `<ol class="mq-steps">${q.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>`;
}
function focusNote() {
  const note = el("note");
  const b = note.querySelector("button");
  if (b) b.focus({ preventScroll: true });
  note.scrollIntoView({ block: "nearest" });
}
function check() {
  if (!round || round.phase === "done") return;
  const q = round.q;
  const ok = q.answerType === "number" ? Number(round.typed) === q.answer : String(round.typed) === String(q.answer);
  const firstTry = round.phase === "answer";
  let extra = "", note = "", got = [];
  if (firstTry) {
    state.answered++;
    round.lastMissed = false;
    if (ok) {
      round.right++; round.streak++; round.sinceUp++;
      if (round.streak > round.best) round.best = round.streak;
      if (round.streak > state.bestStreak) state.bestStreak = round.streak;
      let gain = 1;
      if (round.streak >= 5) gain++;
      if (round.practice == null && round.sinceUp >= UP && state.level < MAX - 1) {
        state.level++; state.best = Math.max(state.best, state.level); gain += 2;
        extra = `<p class="mq-level-up">⬆️ <b>Mission up! Mission ${state.level + 1}: ${esc(LEVELS[state.level].name)}</b> (+2 ⭐)</p>`;
        round.sinceUp = 0;
      } else if (state.level === MAX - 1) round.sinceUp = UP;
      state.stars += gain; state.correct++; round.earned += gain;
      round.phase = "done";
      blip(state.sound, 700, 1300, .16);
      got = awardBadges();
      const sticker = got.length ? `<p class="mq-sticker-win">🌟 <b>New sticker${got.length > 1 ? "s" : ""}: ${got.map(b => `${b.emoji} ${esc(b.name)}`).join(", ")}</b></p>` : "";
      note = noteHTML("✅ Correct!", `<p>${esc(q.explanation)}</p>${stepsHTML(q)}`, extra + sticker, `<button class="mq-btn" data-m="next">${round.n === ROUND - 1 ? "See my score" : "Next question"}</button>`, "mq-note-good");
    } else {
      round.streak = 0; round.sinceUp = 0; round.lastMissed = true;
      if (!round.missedSkills.includes(q.skill)) round.missedSkills.push(q.skill);
      blip(state.sound, 260, 140, .22);
      round.phase = "retry";
      round.lastWrong = round.typed;
      const feedback = diagnose(q, round.typed);
      note = noteHTML("Not quite — let's check it.", `<p>${esc(feedback)}</p><p class="mq-hint-line">💡 ${esc(q.hint)}</p>`, extra, `<button class="mq-btn" data-m="retry">Try again</button><button class="mq-btn mq-btn-ghost" data-m="show">Show me how</button>`, "mq-note-bad");
      if (q.answerType === "number") round.typed = "";
    }
  } else {
    if (ok) {
      round.fixed++; round.phase = "done";
      state.stars += 1; round.earned += 1;
      blip(state.sound, 760, 1400, .16);
      got = awardBadges();
      const sticker = got.length ? `<p class="mq-sticker-win">🌟 <b>New sticker${got.length > 1 ? "s" : ""}: ${got.map(b => `${b.emoji} ${esc(b.name)}`).join(", ")}</b></p>` : "";
      note = noteHTML("You fixed it!", `<p>${esc(q.explanation)}</p>${stepsHTML(q)}`, sticker, `<button class="mq-btn" data-m="next">${round.n === ROUND - 1 ? "See my score" : "Next question"}</button>`, "mq-note-good");
    } else {
      round.missed++; round.phase = "done";
      blip(state.sound, 260, 140, .22);
      const feedback = diagnose(q, round.typed);
      note = noteHTML("Here is the full solution.", `<p>${esc(feedback)}</p><p><b>Answer: ${esc(fmtAnswer(q))}</b></p>${stepsHTML(q)}`, "", `<button class="mq-btn" data-m="next">${round.n === ROUND - 1 ? "See my score" : "Next question"}</button>`, "mq-note-bad");
    }
  }
  el("level").textContent = `Mission ${state.level + 1} · ${LEVELS[state.level].name}`;
  el("streak").textContent = round.streak >= 2 ? `🔥 ${round.streak} in a row` : "";
  el("bar").innerHTML = Array.from({ length: ROUND }, (_, i) => `<i class="${i <= round.n ? "on" : ""}"></i>`).join("");
  el("note").innerHTML = note;
  el("console")?.classList.add("mq-has-note");
  paintControls();
  paintAnswer();
  saveFn();
  focusNote();
}
function retry() {
  if (!round || round.phase !== "retry") return;
  el("console")?.classList.remove("mq-has-note");
  el("note").innerHTML = `<div class="mq-note mq-note-hint"><p>💡 <b>${esc(round.q.hint)}</b></p></div>`;
  if (round.q.answerType === "number") {
    const box = el("ans"); if (box) box.focus({ preventScroll: true });
  } else {
    const opt = root.querySelector('[data-m="choice"]:not(:disabled)'); if (opt) opt.focus({ preventScroll: true });
  }
}
function showSolution() {
  if (!round || round.phase !== "retry") return;
  const q = round.q;
  round.missed++; round.phase = "done";
  const feedback = diagnose(q, round.typed || round.lastWrong);
  el("note").innerHTML = noteHTML("Here is the full solution.", `<p>${esc(feedback)}</p><p><b>Answer: ${esc(fmtAnswer(q))}</b></p>${stepsHTML(q)}`, "", `<button class="mq-btn" data-m="next">${round.n === ROUND - 1 ? "See my score" : "Next question"}</button>`, "mq-note-bad");
  el("console")?.classList.add("mq-has-note");
  paintControls();
  saveFn();
  focusNote();
}
function advance() {
  if (!round || round.phase !== "done") return;
  if (round.n + 1 >= ROUND) return finish();
  round.n++; nextQuestion();
}
function finish() {
  state.rounds++;
  awardBadges(); saveFn();
  const { right, fixed, missed, start, earned, best, skillsSeen, missedSkills } = round;
  round = null;
  const end = state.level, level = LEVELS[end];
  const move = end > start ? `⬆️ Climbed ${end - start} mission${end - start > 1 ? "s" : ""}!` : end < start ? `⬇️ Slipped ${start - end} mission${start - end > 1 ? "s" : ""}.` : "➡️ Held your mission.";
  const skillNames = skillsSeen.map(s => SKILL_NAMES[s] || s);
  const reviewNames = missedSkills.map(s => SKILL_NAMES[s] || s);
  render(`<div class="mq mq-end">
    <div class="mq-top"><button class="mq-btn mq-btn-ghost mq-btn-small" data-m="home">◀ Math home</button></div>
    <article class="mq-card mq-end-card">
      <div class="mq-end-badge" aria-hidden="true">${right >= 7 ? "🏆" : right >= 5 ? "🌟" : "💪"}</div>
      <h1>${right >= 7 ? "Strong round!" : right >= 5 ? "Solid work!" : "Good effort!"}</h1>
      <p class="mq-score">${right} / ${ROUND}</p>
      <p class="mq-score-sub">first-try correct${fixed ? ` · ${fixed} fixed after coaching` : ""}${missed ? ` · ${missed} to review` : ""}</p>
      <p><b>+${earned} ⭐</b> this round · Best streak: <b>${best}</b></p>
      <p>${move} You are now at <b>Mission ${end + 1}: ${esc(level.name)}</b> ${level.emoji}</p>
      <div class="mq-skills-seen"><h2>Skills practiced</h2><ul>${skillNames.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>
      ${reviewNames.length ? `<p class="mq-review"><b>Keep practicing:</b> ${esc(reviewNames.join(", "))}.</p>` : ""}
    </article>
    <footer class="mq-footer"><button class="mq-btn" data-m="play">Play another round</button><button class="mq-btn mq-btn-ghost" data-m="home">Math home</button></footer>
  </div>`);
}

function start(r, st, save) {
  stop();
  root = r; state = st; saveFn = save; active = true;
  Object.assign(state, clean(state));
  ensureCss();
  onClick = e => {
    const b = e.target.closest("[data-m]"); if (!b || b.disabled) return;
    const m = b.dataset.m;
    if (m === "play") roundStart();
    else if (m === "practice") roundStart(Number(b.dataset.level));
    else if (m === "home") menu();
    else if (m === "sound") { state.sound = !state.sound; saveFn(); menu(); root.querySelector('[data-m="sound"]')?.focus(); }
    else if (m === "hint") hint();
    else if (m === "key") key(b.dataset.k);
    else if (m === "choice") choose(b.dataset.v);
    else if (m === "next") advance();
    else if (m === "retry") retry();
    else if (m === "show") showSolution();
  };
  onKey = e => {
    if (!active || !round || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const onButton = e.target && e.target.closest && e.target.closest("button");
    if (onButton && (e.key === "Enter" || e.key === " ")) return;
    if (round.q.answerType === "number") {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); key(e.key); }
      else if (e.key === "Backspace") { e.preventDefault(); key("del"); }
      else if (e.key === "Enter") { e.preventDefault(); round.phase === "done" ? advance() : key("go"); }
      else if (e.key === " " && round.phase === "done") { e.preventDefault(); advance(); }
    } else if (round.phase === "done" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault(); advance();
    }
  };
  root.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  menu();
}

globalObj.MATH_GAME = {
  LEVELS, ROUND, UP, BADGES, clean, start, stop,
  _test: { SKILL_NAMES, UNITS, TEMPLATES, missionTopics, generateQuestion, renderVisual, diagnose, fmtAnswer, fmtTime, addMin, fmtMoney, plural, fillWrongs }
};
})();
