(() => {
"use strict";
// Reeve's Hideout: a persistent island and a buddy. Local only, no network, no eval.
const SIZE = 10, CELLS = SIZE * SIZE;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const INK = "#1b2a4a";

const BASE = [
  { id: "grass", name: "Grass" }, { id: "sand", name: "Sand" },
  { id: "water", name: "Water" }, { id: "wood", name: "Wood" },
  { id: "stone", name: "Stone" }, { id: "flower", name: "Flower" }
];
const BRICKS = [
  { id: "star", name: "Star brick", color: "#b69bff", req: p => p.stories >= 1, hint: "Finish 1 story" },
  { id: "book", name: "Book brick", color: "#73c8ff", req: p => p.stories >= 3, hint: "Finish 3 stories" },
  { id: "gem", name: "Gem brick", color: "#5ee0b0", req: p => p.stories >= 5, hint: "Finish 5 stories" },
  { id: "gold", name: "Gold brick", color: "#ffd84d", req: p => p.stories >= 8, hint: "Finish 8 stories" }
];
const TILES = [...BASE, ...BRICKS];
const tileById = id => TILES.find(t => t.id === id);
const walkable = id => id !== "water";
const SURPRISES = { shell: "🐚", flower: "🌸", star: "⭐" };

const SPECIES = [
  { id: "fox", name: "Fox", req: () => true, hint: "Starter buddy" },
  { id: "owl", name: "Owl", req: () => true, hint: "Starter buddy" },
  { id: "dragon", name: "Dragon", req: p => p.stories >= 3, hint: "Finish 3 stories" },
  { id: "robot", name: "Robot", req: p => p.mathLevel >= 4, hint: "Reach Math Quest level 4" }
];
const COLORS = [
  { id: "amber", name: "Amber", main: "#ff9a3d", dark: "#e06c1f", light: "#ffe0b8", req: () => true },
  { id: "mint", name: "Mint", main: "#5ee0b0", dark: "#27a67d", light: "#d5fff0", req: () => true },
  { id: "violet", name: "Violet", main: "#b69bff", dark: "#7c4dff", light: "#efe7ff", req: () => true },
  { id: "sky", name: "Sky", main: "#73c8ff", dark: "#3488d9", light: "#dff3ff", req: () => true },
  { id: "rose", name: "Rose", main: "#ff8fc2", dark: "#d94b91", light: "#ffe1f0", req: () => true },
  { id: "lime", name: "Lime", main: "#c6ff4a", dark: "#7dbd12", light: "#f0ffd1", req: () => true },
  { id: "coral", name: "Coral", main: "#ff7c7c", dark: "#d94a5a", light: "#ffe0e0", req: p => p.stories >= 5, hint: "Finish 5 stories" },
  { id: "starry", name: "Starry", main: "#6c6cdd", dark: "#3d3d96", light: "#d5d5ff", req: p => p.mathStars >= 25, hint: "Collect 25 ⭐ in Math Quest" }
];
const HATS = [
  { id: "none", name: "No hat", req: () => true },
  { id: "cap", name: "Cap", req: () => true },
  { id: "party", name: "Party hat", req: p => p.mathStars >= 10, hint: "Collect 10 ⭐ in Math Quest" },
  { id: "crown", name: "Crown", req: p => p.stories >= 5, hint: "Finish 5 stories" },
  { id: "wizard", name: "Wizard hat", req: p => p.bibleStickers >= 2, hint: "Win 2 Bible stickers" },
  { id: "helmet", name: "Space helmet", req: p => p.mathLevel >= 6, hint: "Reach Math Quest level 6" },
  { id: "flowers", name: "Flower crown", req: p => p.geoStickers >= 2, hint: "Win 2 passport stickers" }
];
const GEAR = [
  { id: "none", name: "None", req: () => true },
  { id: "scarf", name: "Scarf", req: () => true },
  { id: "backpack", name: "Backpack", req: p => p.stories >= 2, hint: "Finish 2 stories" },
  { id: "bowtie", name: "Bow tie", req: p => p.mathLevel >= 3, hint: "Reach Math Quest level 3" },
  { id: "cape", name: "Cape", req: p => p.bibleStickers >= 1, hint: "Win 1 Bible sticker" },
  { id: "jetpack", name: "Jetpack", req: p => p.mathBadges >= 3, hint: "Win 3 Math Quest stickers" }
];
const CHARMS = [
  { id: "none", name: "None", req: () => true },
  { id: "starPin", name: "Star pin", req: p => p.stories >= 1, hint: "Finish 1 story" },
  { id: "flower", name: "Flower", req: p => p.geoStickers >= 1, hint: "Win 1 passport sticker" },
  { id: "medal", name: "Medal", req: p => p.mathStars >= 25, hint: "Collect 25 ⭐ in Math Quest" },
  { id: "lantern", name: "Lantern", req: p => p.stories >= 6, hint: "Finish 6 stories" },
  { id: "compass", name: "Compass", req: p => p.mathLevel >= 8, hint: "Reach Math Quest level 8" }
];
const NAME_IDEAS = ["Pip", "Mochi", "Sunny", "Nibbles", "Comet", "Waffles", "Bloop", "Pebble", "Jelly", "Ziggy"];

/* ---------- progress already stored in reeves-world ---------- */
function progress(db) {
  const seen = new Set(Array.isArray(db?.hist)
    ? db.hist.filter(h => h && typeof h.id === "string").map(h => h.id) : []);
  const all = Array.isArray(window.STORIES) ? window.STORIES : [];
  const stickers = topic => all.filter(s => seen.has(s.id) && s.topic === topic).length;
  const m = db?.math && typeof db.math === "object" ? db.math : {};
  return {
    stories: seen.size,
    bibleStickers: stickers("bible"),
    geoStickers: stickers("geo"),
    mathLevel: Number.isSafeInteger(m.best) ? m.best + 1 : 1,
    mathStars: Number.isSafeInteger(m.stars) ? Math.max(0, m.stars) : 0,
    mathBadges: Array.isArray(m.badges) ? m.badges.length : 0
  };
}

/* ---------- saved state ---------- */
function defaultGrid() {
  const g = Array(CELLS).fill("water");
  for (let y = 1; y <= 8; y++) for (let x = 1; x <= 8; x++) {
    if ((x === 1 || x === 8) && (y === 1 || y === 8)) continue;
    g[y * SIZE + x] = (x === 1 || x === 8 || y === 1 || y === 8) ? "sand" : "grass";
  }
  [[4, 9], [5, 9]].forEach(([x, y]) => { g[y * SIZE + x] = "wood"; });
  [[3, 3], [6, 6]].forEach(([x, y]) => { g[y * SIZE + x] = "flower"; });
  [[6, 2], [3, 7]].forEach(([x, y]) => { g[y * SIZE + x] = "stone"; });
  return g;
}
const fresh = () => ({
  name: "", species: "fox", color: "amber", hat: "none", gear: "none", charm: "none",
  grid: defaultGrid(), bx: 5, by: 5, lastVisit: null, visits: 0, surprise: null,
  found: { shell: 0, flower: 0, star: 0 }
});
const cleanName = v => {
  if (typeof v !== "string") return "";
  let s = v.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().replace(/\s+/g, " ").slice(0, 18);
  try { if (!/^[\p{L}\p{N} .,'!?-]*$/u.test(s)) return ""; }
  catch { if (!/^[a-zA-Z0-9 .,'!?-]*$/.test(s)) return ""; }
  return s;
};
const num = (v, max) => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, max) : 0;
// Careful merge, like Math Quest: damaged or old data can never break the hideout.
function clean(raw, db) {
  const s = fresh(), p = progress(db || raw);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
  s.name = cleanName(raw.name);
  const one = (v, list, req) => list.some(x => x.id === v && (!req || req(p))) ? v : list[0].id;
  s.species = one(raw.species, SPECIES);
  s.color = one(raw.color, COLORS);
  s.hat = one(raw.hat, HATS);
  s.gear = one(raw.gear, GEAR);
  s.charm = one(raw.charm, CHARMS);
  if (Array.isArray(raw.grid) && raw.grid.length === CELLS) {
    s.grid = raw.grid.map(v => tileById(v) ? v : "water");
  }
  const coord = v => Number.isInteger(v) && v >= 0 && v < SIZE ? v : null;
  const x = coord(raw.bx), y = coord(raw.by);
  if (x !== null && y !== null && walkable(s.grid[y * SIZE + x])) { s.bx = x; s.by = y; }
  else {
    const i = s.grid.findIndex(walkable);
    if (i >= 0) { s.bx = i % SIZE; s.by = Math.floor(i / SIZE); }
  }
  const soon = Number.isSafeInteger(raw.lastVisit) && raw.lastVisit > 0 && raw.lastVisit <= Date.now() + 86400000;
  s.lastVisit = soon ? raw.lastVisit : null;
  s.visits = num(raw.visits, 100000);
  if (raw.surprise && typeof raw.surprise === "object" && SURPRISES[raw.surprise.kind]) {
    const sx = coord(raw.surprise.x), sy = coord(raw.surprise.y);
    if (sx !== null && sy !== null) s.surprise = { kind: raw.surprise.kind, x: sx, y: sy };
  }
  const f = raw.found && typeof raw.found === "object" ? raw.found : {};
  for (const k of Object.keys(SURPRISES)) s.found[k] = num(f[k], 100000);
  return s;
}
function summary(state, db) {
  const p = progress(db), s = state || fresh();
  if (!s.name) return "Hideout: no buddy named yet.";
  const blocks = s.grid.filter(t => t !== "water").length;
  const bricks = BRICKS.filter(b => b.req(p)).length;
  const found = Object.values(s.found).reduce((a, b) => a + b, 0);
  return `Hideout: ${s.name} the ${s.species} · ${blocks} blocks placed · ${bricks} of ${BRICKS.length} story bricks · ${found} surprise${found === 1 ? "" : "s"} found`;
}

/* ---------- original SVG art, in the site's bold-outline style ---------- */
function tileSvg(id) {
  const o = `<svg viewBox="0 0 40 40" aria-hidden="true">`;
  if (id === "water") return `${o}<rect width="40" height="40" fill="#3cb8e6"/>
    <path d="M-2 11 Q5 6 12 11 T26 11 T42 11 M-2 29 Q5 24 12 29 T26 29 T42 29" fill="none" stroke="#a9efff" stroke-width="3" opacity=".85"/></svg>`;
  if (id === "grass") return `${o}<rect width="40" height="40" fill="#7cd957"/>
    <path d="M8 30 L10 22 L12 30 M25 15 L27 8 L29 15 M30 34 L32 27 L34 34" fill="none" stroke="#4fa637" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  if (id === "sand") return `${o}<rect width="40" height="40" fill="#f6d98b"/>
    <g fill="#d9ae58"><circle cx="9" cy="11" r="2"/><circle cx="29" cy="9" r="1.6"/><circle cx="19" cy="22" r="2"/><circle cx="33" cy="30" r="2"/><circle cx="11" cy="33" r="1.6"/></g></svg>`;
  if (id === "wood") return `${o}<rect width="40" height="40" fill="#c88b4b"/>
    <path d="M0 13 H40 M0 27 H40" stroke="#8b5728" stroke-width="3"/>
    <path d="M6 6 H14 M22 20 H32 M10 34 H20" stroke="#e5b57b" stroke-width="2" stroke-linecap="round"/>
    <g fill="#6b4021"><circle cx="34" cy="7" r="1.7"/><circle cx="6" cy="20" r="1.7"/><circle cx="34" cy="34" r="1.7"/></g></svg>`;
  if (id === "stone") return `${o}<rect width="40" height="40" fill="#9faabd"/>
    <g fill="#c6cfdc" stroke="#6f7c90" stroke-width="1.6">
      <rect x="3" y="3" width="16" height="12" rx="4"/><rect x="21" y="3" width="16" height="12" rx="4"/>
      <rect x="3" y="17" width="11" height="12" rx="4"/><rect x="16" y="17" width="21" height="12" rx="4"/>
      <rect x="3" y="31" width="19" height="8" rx="3"/><rect x="24" y="31" width="13" height="8" rx="3"/>
    </g></svg>`;
  if (id === "flower") return `${o}<rect width="40" height="40" fill="#7cd957"/>
    <g stroke="#4fa637" stroke-width="2" stroke-linecap="round"><path d="M12 32 V20 M29 30 V17 M21 15 V7"/></g>
    <g stroke="${INK}" stroke-width="1"><circle cx="12" cy="18" r="5" fill="#ff7cc4"/><circle cx="12" cy="18" r="2" fill="#ffd84d"/>
      <circle cx="29" cy="15" r="5" fill="#fff"/><circle cx="29" cy="15" r="2" fill="#ffd84d"/>
      <circle cx="21" cy="6" r="4" fill="#ffd84d"/><circle cx="21" cy="6" r="1.6" fill="#ff9a3d"/></g></svg>`;
  const b = tileById(id);
  if (!b) return tileSvg("water");
  const motif = {
    star: `<path d="M20 8 L23 16 L31 16 L25 21 L27 29 L20 24 L13 29 L15 21 L9 16 L17 16 Z" fill="#ffd84d" stroke="${INK}" stroke-width="1.6"/>`,
    book: `<path d="M8 13 Q14 10 20 14 Q26 10 32 13 V28 Q26 25 20 29 Q14 25 8 28 Z" fill="#fff8ee" stroke="${INK}" stroke-width="1.8"/><path d="M20 14 V29" stroke="${INK}" stroke-width="1.6"/>`,
    gem: `<path d="M12 11 H28 L33 18 L20 31 L7 18 Z" fill="#23e6d5" stroke="${INK}" stroke-width="1.8"/><path d="M7 18 H33 M14 11 L20 31 L26 11" fill="none" stroke="#fff" stroke-width="1.4" opacity=".8"/>`,
    gold: `<path d="M9 27 L7 12 L14 18 L20 9 L26 18 L33 12 L31 27 Z" fill="#ffd84d" stroke="${INK}" stroke-width="1.8"/><circle cx="20" cy="21" r="2.2" fill="#ff3ea5"/>`
  }[id] || "";
  return `${o}<rect x="1" y="1" width="38" height="38" rx="6" fill="${b.color}" stroke="${INK}" stroke-width="2"/>
    <path d="M5 6 H35" stroke="#fff" stroke-width="2.5" opacity=".55" stroke-linecap="round"/>${motif}</svg>`;
}
function buddySvg(st, mini) {
  const c = COLORS.find(x => x.id === st.color) || COLORS[0], { main, dark, light } = c;
  const g = (part, inner) => `<g stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round">${part}${inner || ""}</g>`;
  const eyes = (lx, rx, y, r = 4.5) =>
    `<circle cx="${lx}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${rx}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>
     <circle cx="${lx - 1.4}" cy="${y - 1.6}" r="1.4" fill="#fff" stroke="none"/><circle cx="${rx - 1.4}" cy="${y - 1.6}" r="1.4" fill="#fff" stroke="none"/>`;
  let back = "", body = "", face = "", front = "", hat = "";

  if (st.species === "fox") {
    back = `<path d="M90 92 C110 84 112 64 98 52 C101 70 92 78 82 80 Z" fill="${dark}"/>
      <path d="M98 52 C104 58 103 64 99 68 C95 63 95 57 98 52 Z" fill="${light}" stroke="none"/>`;
    body = `<path d="M30 56 L22 22 L52 42 Z" fill="${main}"/><path d="M90 56 L98 22 L68 42 Z" fill="${main}"/>
      <path d="M32 48 L28 30 L45 42 Z M88 48 L92 30 L75 42 Z" fill="${light}" stroke="none"/>
      <path d="M24 62 C24 42 40 34 60 34 C80 34 96 42 96 62 C96 82 80 96 60 96 C40 96 24 82 24 62 Z" fill="${main}"/>
      <path d="M32 70 C37 66 44 67 48 72 L60 82 L72 72 C76 67 83 66 88 70 C85 85 74 96 60 96 C46 96 35 85 32 70 Z" fill="${light}" stroke="none"/>`;
    face = `${eyes(45, 75, 58)}<path d="M55 78 L60 83 L65 78 Z" fill="${INK}" stroke="none"/>
      <path d="M52 87 Q60 92 68 87" fill="none" stroke-width="3"/>`;
  } else if (st.species === "owl") {
    body = `<path d="M28 46 L24 26 L46 38 Z" fill="${dark}"/><path d="M92 46 L96 26 L74 38 Z" fill="${dark}"/>
      <ellipse cx="60" cy="66" rx="37" ry="36" fill="${main}"/>
      <ellipse cx="60" cy="83" rx="23" ry="16" fill="${light}" stroke="none"/>
      <path d="M25 66 C16 76 19 92 30 96 M95 66 C104 76 101 92 90 96" fill="none" stroke="${dark}" stroke-width="8"/>`;
    face = `<circle cx="45" cy="57" r="14" fill="${light}"/><circle cx="75" cy="57" r="14" fill="${light}"/>
      <circle cx="46" cy="57" r="6" fill="${INK}" stroke="none"/><circle cx="74" cy="57" r="6" fill="${INK}" stroke="none"/>
      <circle cx="44" cy="55" r="2" fill="#fff" stroke="none"/><circle cx="72" cy="55" r="2" fill="#fff" stroke="none"/>
      <path d="M54 69 L60 80 L66 69 Z" fill="#ffc23d"/>`;
  } else if (st.species === "dragon") {
    back = `<path d="M28 66 L8 42 L17 70 L10 84 L30 82 Z" fill="${dark}"/>
      <path d="M92 66 L112 42 L103 70 L110 84 L90 82 Z" fill="${dark}"/>
      <path d="M38 38 C36 25 42 19 48 21 L50 38 Z M82 38 C84 25 78 19 72 21 L70 38 Z" fill="${light}"/>`;
    body = `<path d="M26 60 C26 41 40 34 60 34 C80 34 94 41 94 60 L94 80 C94 94 78 100 60 100 C42 100 26 94 26 80 Z" fill="${main}"/>
      <ellipse cx="60" cy="83" rx="26" ry="15" fill="${light}"/>`;
    face = `${eyes(44, 76, 56)}<circle cx="52" cy="80" r="2" fill="${INK}" stroke="none"/><circle cx="68" cy="80" r="2" fill="${INK}" stroke="none"/>
      <path d="M51 89 Q60 94 69 89" fill="none" stroke-width="3"/>`;
  } else {
    back = `<rect x="14" y="52" width="12" height="22" rx="4" fill="${dark}"/><rect x="94" y="52" width="12" height="22" rx="4" fill="${dark}"/>
      <path d="M60 34 V20" fill="none" stroke-width="4"/><circle cx="60" cy="16" r="6" fill="#ff3ea5"/>`;
    body = `<rect x="22" y="34" width="76" height="64" rx="18" fill="${main}"/>
      <rect x="32" y="45" width="56" height="28" rx="12" fill="${INK}" stroke="none"/>`;
    face = `<circle cx="47" cy="59" r="6" fill="#23e6d5" stroke="none"/><circle cx="73" cy="59" r="6" fill="#23e6d5" stroke="none"/>
      <circle cx="45" cy="57" r="2" fill="#fff" stroke="none"/><circle cx="71" cy="57" r="2" fill="#fff" stroke="none"/>
      <rect x="44" y="80" width="32" height="10" rx="5" fill="${light}"/><path d="M52 80 V90 M60 80 V90 M68 80 V90" stroke="${dark}" stroke-width="2"/>`;
  }

  if (!mini) {
    if (st.gear === "cape") back += `<path d="M28 62 Q8 80 16 114 H104 Q112 80 92 62 Z" fill="#7c4dff"/>`;
    if (st.gear === "jetpack") back += `<rect x="6" y="64" width="19" height="34" rx="7" fill="#a8b3c4"/><rect x="95" y="64" width="19" height="34" rx="7" fill="#a8b3c4"/>
      <path d="M10 98 L15 114 L21 98 Z M99 98 L105 114 L110 98 Z" fill="#ff9a3d" stroke="none"/>`;
    if (st.gear === "scarf") front += `<path d="M35 89 Q60 100 85 89 L85 101 Q60 112 35 101 Z" fill="#ff3ea5"/>
      <path d="M76 99 L90 114 L79 117 L69 102 Z" fill="#c2185b"/>`;
    if (st.gear === "backpack") front += `<path d="M38 76 L36 104 M82 76 L84 104" fill="none" stroke="#5a2fd6" stroke-width="7"/>
      <rect x="52" y="92" width="16" height="10" rx="3" fill="#ffd84d"/>`;
    if (st.gear === "bowtie") front += `<path d="M60 96 L42 88 L42 104 Z M60 96 L78 88 L78 104 Z" fill="#ff3ea5"/>
      <circle cx="60" cy="96" r="5" fill="#ffd84d"/>`;

    if (st.charm === "starPin") front += `<path d="M60 82 L63 89 L71 89 L65 94 L67 102 L60 97 L53 102 L55 94 L49 89 L57 89 Z" fill="#ffd84d"/>`;
    if (st.charm === "flower") front += `<g transform="translate(92,76)"><circle cx="0" cy="-6" r="4" fill="#ff7cc4"/><circle cx="6" cy="0" r="4" fill="#ff7cc4"/><circle cx="0" cy="6" r="4" fill="#ff7cc4"/><circle cx="-6" cy="0" r="4" fill="#ff7cc4"/><circle cx="0" cy="0" r="3.5" fill="#ffd84d"/></g>`;
    if (st.charm === "lantern") front += `<path d="M98 72 V82" fill="none"/><rect x="91" y="82" width="14" height="18" rx="4" fill="#ffd84d"/><path d="M94 91 H102" stroke="#ff9a3d" stroke-width="3"/>`;
    if (st.charm === "medal") front += `<circle cx="60" cy="104" r="10" fill="#ffd84d"/><path d="M60 99 L61.5 103 L66 103 L62.5 106 L64 110 L60 108 L56 110 L57.5 106 L54 103 L58.5 103 Z" fill="#fff8ee" stroke="none"/>`;
    if (st.charm === "compass") front += `<circle cx="90" cy="96" r="9" fill="#23e6d5"/><path d="M86 100 L94 92 M90 92 L92 96 L94 92" fill="none" stroke="#fff" stroke-width="2"/>`;

    if (st.hat === "cap") hat = `<path d="M30 40 C30 20 44 12 60 12 C76 12 90 20 90 40 Z" fill="#ff3ea5"/>
      <path d="M24 41 Q60 32 100 42 Q78 50 24 45 Z" fill="#c2185b"/><circle cx="60" cy="11" r="4" fill="#ffd84d"/>`;
    if (st.hat === "crown") hat = `<path d="M32 40 L28 14 L44 26 L60 10 L76 26 L92 14 L88 40 Z" fill="#ffd84d"/>
      <circle cx="60" cy="29" r="4" fill="#ff3ea5" stroke="none"/>`;
    if (st.hat === "wizard") hat = `<path d="M34 40 L60 4 L86 40 Z" fill="#7c4dff"/>
      <ellipse cx="60" cy="40" rx="38" ry="7" fill="#5a2fd6"/>
      <path d="M60 19 L61.5 23 L66 23 L62.5 26 L64 30 L60 27.5 L56 30 L57.5 26 L54 23 L58.5 23 Z" fill="#ffd84d" stroke="none"/>`;
    if (st.hat === "helmet") hat = `<circle cx="60" cy="52" r="47" fill="#dff6ff" fill-opacity=".35"/>
      <path d="M28 32 Q40 14 62 12" fill="none" stroke="#fff" stroke-width="7"/>`;
    if (st.hat === "party") hat = `<path d="M42 40 L60 6 L78 40 Z" fill="#23e6d5"/>
      <path d="M49 25 L71 25 M54 14 L66 14" stroke="#ff3ea5" stroke-width="4"/><circle cx="60" cy="6" r="6" fill="#ff3ea5"/>`;
    if (st.hat === "flowers") hat = `<path d="M28 41 Q60 30 92 41" fill="none" stroke="#4fa637" stroke-width="6"/>
      <g stroke-width="2"><circle cx="36" cy="37" r="5" fill="#ff7cc4"/><circle cx="36" cy="37" r="2" fill="#ffd84d"/>
      <circle cx="60" cy="32" r="5" fill="#fff"/><circle cx="60" cy="32" r="2" fill="#ffd84d"/>
      <circle cx="84" cy="37" r="5" fill="#ffd84d"/><circle cx="84" cy="37" r="2" fill="#ff9a3d"/></g>`;
  }
  return `<svg class="h-art${mini ? " mini" : ""}" viewBox="0 0 120 120" aria-hidden="true">
    ${g(back)}${g(body)}${g(face)}${g(front)}${g(hat)}</svg>`;
}

/* ---------- view ---------- */
let root = null, state = null, dbRef = null, saveFn = null, tool = "grass", focus = { x: 5, y: 5 };
let onClick = null, onKey = null, active = false, walkTimer = null, saved = null;

function stopWalk() {
  if (walkTimer) { clearTimeout(walkTimer); walkTimer = null; save(); }
}
function stop() {
  active = false;
  stopWalk();
  if (onClick && root) root.removeEventListener("click", onClick);
  if (onKey && root) root.removeEventListener("keydown", onKey);
  onClick = onKey = null; root = null; saved = null;
}
const cellAt = (x, y) => state.grid[y * SIZE + x];
function bridgeGoal() {
  const blocks = new Set(state.grid.flatMap((t,i) => t === "wood" || t === "stone" ? [i] : []));
  const count = blocks.size;
  let best = 0;
  for (const start of blocks) {
    const queue = [start], shores = new Set();
    blocks.delete(start);
    for (const cell of queue) {
      const col = cell % SIZE;
      if (col === 0) shores.add("west");
      if (col === SIZE-1) shores.add("east");
      if (cell < SIZE) shores.add("north");
      if (cell >= CELLS-SIZE) shores.add("south");
      const near = [cell-SIZE, cell+SIZE];
      if (col > 0) near.push(cell-1);
      if (col < SIZE-1) near.push(cell+1);
      for (const n of near) if (blocks.delete(n)) queue.push(n);
    }
    best = Math.max(best,shores.size);
  }
  const goal = best < 4 ? "Connect all four edges with one trail of wood or stone. No diagonal jumps." :
    count > 19 ? "Connected! Can you keep the trail working with only 19 blocks?" : "Perfect crossing! You connected all four edges with 19 blocks.";
  return `<b>Bridge challenge · ${best}/4 edges</b><br>${goal} <strong>${count} blocks used.</strong>`;
}
const dayNum = t => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 86400000);
function save() {
  saved = clean(state, dbRef);
  dbRef.hideout = clean(saved, dbRef);
  saveFn();
}
function status(t) { const e = root.querySelector("#h-status"); if (e) e.textContent = t; }
function toastLike(t) { status(t); }

function checkReturn() {
  const now = Date.now(), today = dayNum(now);
  const last = state.lastVisit ? dayNum(state.lastVisit) : null;
  const away = last !== null && today - last >= 2; // skipped yesterday or longer; never wipes progress
  state.lastVisit = now; state.visits++;
  if (away && !state.surprise) {
    const spots = [];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (walkable(cellAt(x, y)) && !(x === state.bx && y === state.by)) spots.push([x, y]);
    }
    if (spots.length) {
      const [x, y] = pick(spots);
      state.surprise = { kind: pick(Object.keys(SURPRISES)), x, y };
    }
  }
  return away;
}

function paletteHtml(p) {
  const swatch = (id, name, locked, hint, art) => `<button class="h-swatch${locked ? " locked" : ""}" data-h="tool" data-id="${id}"
    ${locked ? "disabled" : ""} aria-pressed="${tool === id}" title="${esc(hint || name)}">
    <span class="h-swatch-art">${art}</span><b>${esc(name)}</b>${locked ? `<small>🔒 ${esc(hint)}</small>` : ""}</button>`;
  return `<div class="h-palette">
    ${TILES.map(t => swatch(t.id, t.name, t.req && !t.req(p), t.req && !t.req(p) ? t.hint : "", tileSvg(t.id))).join("")}
    ${swatch("erase", "Erase", false, "Back to water", `<span class="h-tool-e" aria-hidden="true">🧽</span>`)}
    ${swatch("buddy", "Move buddy", false, "Tap the island to move your buddy", `<span class="h-tool-e" aria-hidden="true">🐾</span>`)}
  </div>`;
}
function chipsHtml(list, field, title) {
  const p = progress(dbRef);
  return `<h3>${title}</h3><div class="h-chips">${list.map(o => {
    const locked = !o.req(p), on = state[field] === o.id;
    return `<button class="chip h-chip${locked ? " locked" : ""}" data-h="dress" data-field="${field}" data-id="${o.id}"
      ${locked ? "disabled" : ""} aria-pressed="${on}" title="${esc(locked ? o.hint : o.name)}">${esc(o.name)}${locked ? ` 🔒 ${esc(o.hint)}` : ""}</button>`;
  }).join("")}</div>`;
}
const nameForm = (val = "") => `<label for="h-name-input">What should we call your buddy?</label>
  <div class="row"><input id="h-name-input" maxlength="18" autocomplete="off" placeholder="Pip" value="${esc(val)}" aria-label="Buddy's name"><button class="btn small" data-h="name">${val ? "Save name" : "Name my buddy"}</button></div>
  <button class="btn ghost small" data-h="idea">🎲 Give me a name idea</button>`;
function render(keepWalk) {
  if (!keepWalk) stopWalk();
  const p = progress(dbRef), name = state.name || "your buddy";
  const fx = focus.x, fy = focus.y;
  const cells = state.grid.map((t, i) => {
    const x = i % SIZE, y = Math.floor(i / SIZE), s = state.surprise;
    const hasSurprise = s && s.x === x && s.y === y;
    return `<button class="h-cell${t === "water" ? " wet" : ""}" data-h="cell" data-x="${x}" data-y="${y}"
      tabindex="${x === fx && y === fy ? "0" : "-1"}"
      aria-label="Row ${y + 1}, column ${x + 1}: ${esc(tileById(t).name)}${hasSurprise ? `, ${esc(SURPRISES[s.kind])} surprise` : ""}">${tileSvg(t)}${hasSurprise ? `<span class="h-gift" aria-hidden="true">${SURPRISES[s.kind]}</span>` : ""}</button>`;
  }).join("");
  const banner = state.surprise ? `<div class="h-return" role="status">🎁 <b>A surprise!</b> ${esc(name)} found a ${esc(SURPRISES[state.surprise.kind])} on the island while you were away. Tap it to pick it up.</div>` : "";
  const naming = state.name
    ? `<p class="h-who">Meet <b>${esc(state.name)}</b> the ${esc(state.species)}! <button class="btn ghost small" data-h="rename">✏️ Change name</button></p>`
    : "";
  const picker = !state.name ? "" : `<h3>What kind of buddy?</h3><div class="h-species">${SPECIES.map(sp => {
    const locked = !sp.req(p), on = state.species === sp.id;
    return `<button class="h-pet${locked ? " locked" : ""}" data-h="dress" data-field="species" data-id="${sp.id}"
      ${locked ? "disabled" : ""} aria-pressed="${on}" title="${esc(locked ? sp.hint : sp.name)}">
      ${buddySvg({ ...state, species: sp.id, hat: "none", gear: "none", charm: "none" }, true)}
      <b>${esc(sp.name)}</b>${locked ? `<small>🔒 ${esc(sp.hint)}</small>` : ""}</button>`;
  }).join("")}</div>
    <h3>Color</h3><div class="h-colors">${COLORS.map(c => {
      const locked = !c.req(p), on = state.color === c.id;
      return `<button class="h-color${locked ? " locked" : ""}" data-h="dress" data-field="color" data-id="${c.id}"
        ${locked ? "disabled" : ""} aria-pressed="${on}" aria-label="${esc(c.name)}${locked ? `, locked: ${esc(c.hint)}` : ""}" title="${esc(locked ? c.hint : c.name)}"
        style="--sw:${c.main}">${locked ? "🔒" : ""}</button>`;
    }).join("")}</div>`;

  root.innerHTML = `
    <div class="h-layout">
      <div class="h-main"><section class="h-stage" style="margin-top:0">
        <div class="h-frame"><div class="h-plot" role="group" aria-label="Your 10 by 10 island">${cells}
          <div class="h-buddy" role="img" aria-label="${esc(name)} the ${esc(state.species)}" style="--bx:${state.bx};--by:${state.by}">${buddySvg(state, false)}</div>
        </div></div>
        <p class="h-status" id="h-status" aria-live="polite">${esc(name)} is on the island. ${tool === "buddy" ? "Tap a square to move your buddy." : "Pick a block, then tap a square."}</p>
        <div class="row"><button class="btn small" data-h="walk">Take a walk</button><button class="btn ghost small" data-h="fresh">New island</button></div>
      </section>
      <section class="h-pal" style="margin-top:0">
        <p class="h-goal" aria-live="polite">${bridgeGoal()}</p>
        ${paletteHtml(p)}
        <p class="h-hint">Select a block, then a square. Repeat to erase. Use arrows and Enter on the grid.</p>
      </section></div>
      <div class="h-side">${banner}<section class="h-card h-name-ask" style="margin-top:0"><h2>Island crew</h2>${state.name ? naming : nameForm()}${picker}
        ${state.name ? `${chipsHtml(HATS, "hat", "🎩 Hat")}${chipsHtml(GEAR, "gear", "🎒 Gear")}${chipsHtml(CHARMS, "charm", "✨ Charm")}` : ""}
      </section></div>
    </div>`;
}

function selectTool(id) {
  tool = id;
  root.querySelectorAll("[data-h=tool]").forEach(b => b.setAttribute("aria-pressed", b.dataset.id === id));
  status(id === "buddy" ? "Tap a square on the island to move your buddy."
    : id === "erase" ? "Tap a square to clear it back to water."
    : `Tap a square to place ${tileById(id).name}. Tap the same block again to erase.`);
}
function paintCell(x, y) {
  const b = root.querySelector(`[data-h=cell][data-x="${x}"][data-y="${y}"]`);
  if (!b) return;
  const t = cellAt(x, y), s = state.surprise, gift = s && s.x === x && s.y === y;
  b.classList.toggle("wet", t === "water");
  b.innerHTML = `${tileSvg(t)}${gift ? `<span class="h-gift" aria-hidden="true">${SURPRISES[s.kind]}</span>` : ""}`;
  b.setAttribute("aria-label", `Row ${y + 1}, column ${x + 1}: ${tileById(t).name}${gift ? `, ${SURPRISES[s.kind]} surprise` : ""}`);
}
function moveBuddy(x, y, step) {
  state.bx = x; state.by = y;
  const el = root.querySelector(".h-buddy");
  if (el) { el.style.setProperty("--bx", x); el.style.setProperty("--by", y); }
  if (!step) save();
}
function tapCell(x, y) {
  stopWalk();
  const s = state.surprise;
  if (s && s.x === x && s.y === y) {
    state.found[s.kind]++;
    state.surprise = null;
    root.querySelector(".h-return")?.remove();
    paintCell(x, y);
    save();
    status(`🎉 ${state.name || "Your buddy"} found a ${SURPRISES[s.kind]} ${s.kind === "star" ? "star" : s.kind}!`);
    return;
  }
  if (tool === "buddy") {
    if (!walkable(cellAt(x, y))) { status("Buddy can't stand in the water. Pick a land square!"); return; }
    moveBuddy(x, y, false);
    status(`${state.name || "Your buddy"} moved to row ${y + 1}, column ${x + 1}.`);
    return;
  }
  const cur = cellAt(x, y), next = tool === "erase" || cur === tool ? "water" : tool;
  state.grid[y * SIZE + x] = next;
  root.querySelector(".h-goal").innerHTML = bridgeGoal();
  paintCell(x, y);
  save();
  status(next === "water" ? "Cleared that square back to water." : `Placed ${tileById(next).name}.`);
}
function walk() {
  if (walkTimer) { clearTimeout(walkTimer); walkTimer = null; }
  const steps = ri(3, 5), path = [];
  let x = state.bx, y = state.by;
  for (let i = 0; i < steps; i++) {
    const opts = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([nx, ny]) =>
      nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE && walkable(cellAt(nx, ny))
      && !(state.surprise && state.surprise.x === nx && state.surprise.y === ny));
    if (!opts.length) break;
    [x, y] = pick(opts); path.push([x, y]);
  }
  if (!path.length) { status("There is nowhere to walk yet. Build some land first!"); return; }
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    const [lx, ly] = path.at(-1); moveBuddy(lx, ly, false);
    status(`${state.name || "Your buddy"} wandered over to row ${ly + 1}, column ${lx + 1}.`);
    return;
  }
  let i = 0;
  const step = () => {
    if (document.hidden || document.querySelector("dialog[open]")) { stopWalk(); return; }
    const [nx, ny] = path[i++];
    moveBuddy(nx, ny, true);
    if (i < path.length) walkTimer = setTimeout(step, 360);
    else { walkTimer = null; save(); status(`${state.name || "Your buddy"} had a little walk!`); }
  };
  step();
}
function setName(v) {
  const n = cleanName(v);
  if (!n) { status("Please type a short name for your buddy."); root.querySelector("#h-name-input")?.focus(); return; }
  state.name = n; save(); render();
  root.querySelector("[data-h=rename]")?.focus();
}
function dress(field, id) {
  state[field] = id; save();
  render();
  root.querySelector(`[data-h=dress][data-field="${field}"][data-id="${id}"]`)?.focus();
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function focusSelector(el) {
  if (!el || !root.contains(el)) return null;
  if (el.id) return `#${el.id}`;
  const h = el.dataset?.h;
  if (!h) return null;
  if (h === "cell") return `[data-h="cell"][data-x="${el.dataset.x}"][data-y="${el.dataset.y}"]`;
  if (h === "tool") return `[data-h="tool"][data-id="${el.dataset.id}"]`;
  if (h === "dress") return `[data-h="dress"][data-field="${el.dataset.field}"][data-id="${el.dataset.id}"]`;
  return `[data-h="${h}"]`;
}
function refresh() {
  if (!active || !root || !dbRef) return;
  const remote = clean(dbRef.hideout, dbRef), base = saved || clean(state, dbRef);
  const pick = k => same(state[k], base[k]) ? remote[k] : state[k];
  const grid = remote.grid.map((v, i) => same(state.grid[i], base.grid[i]) ? v : state.grid[i]);
  const found = {};
  for (const k of Object.keys(SURPRISES)) found[k] = same(state.found[k], base.found[k]) ? remote.found[k] : state.found[k];
  let bx = pick("bx"), by = pick("by"), endedWalk = false;
  if (!same(grid, state.grid) && walkTimer) {
    clearTimeout(walkTimer); walkTimer = null;
    if (!walkable(grid[by * SIZE + bx])) {
      if (walkable(grid[base.by * SIZE + base.bx])) { bx = base.bx; by = base.by; }
      else {
        const i = grid.findIndex(walkable);
        if (i >= 0) { bx = i % SIZE; by = Math.floor(i / SIZE); }
      }
    }
    endedWalk = true;
  }
  state = clean({
    name: pick("name"), species: pick("species"), color: pick("color"), hat: pick("hat"), gear: pick("gear"), charm: pick("charm"),
    grid, bx, by, lastVisit: pick("lastVisit"), visits: pick("visits"), surprise: pick("surprise"), found
  }, dbRef);
  saved = clean(remote, dbRef);
  const activeEl = document.activeElement, key = focusSelector(activeEl);
  const input = root.querySelector("#h-name-input"), typed = input ? input.value : null;
  const range = input && activeEl === input ? [input.selectionStart, input.selectionEnd] : null;
  const renaming = !!(root.querySelector(".h-who #h-name-input"));
  render(true);
  if (renaming && state.name) {
    const who = root.querySelector(".h-who");
    if (who) who.innerHTML = nameForm(state.name);
  }
  if (typed != null) {
    const next = root.querySelector("#h-name-input");
    if (next) { next.value = typed; if (range) { try { next.setSelectionRange(range[0], range[1]); } catch {} } }
  }
  if (key) root.querySelector(key)?.focus({ preventScroll: true });
  if (endedWalk) save();
}

function start(r, db, store, opts) {
  stop();
  root = r; dbRef = db; saveFn = store; active = true;
  state = clean(db.hideout, db);
  const away = checkReturn();
  focus = { x: state.bx, y: state.by };
  tool = "grass";
  save();
  render();
  if (away) status(`Welcome back! ${state.name || "Your buddy"} found something while you were away. Tap the surprise on the island!`);

  const suggestName = () => {
    const input = root.querySelector("#h-name-input");
    if (input) { input.value = pick(NAME_IDEAS.filter(n => n !== state.name)); input.focus(); }
  };
  onClick = e => {
    const b = e.target.closest("[data-h]");
    if (!b || b.disabled || !active) return;
    const a = b.dataset.h;
    if (a === "cell") {
      const x = Number(b.dataset.x), y = Number(b.dataset.y);
      tapCell(x, y); focus = { x, y };
      root.querySelectorAll("[data-h=cell]").forEach(c => c.tabIndex = Number(c.dataset.x) === x && Number(c.dataset.y) === y ? 0 : -1);
    }
    else if (a === "tool") selectTool(b.dataset.id);
    else if (a === "dress") dress(b.dataset.field, b.dataset.id);
    else if (a === "walk") walk();
    else if (a === "name") setName(root.querySelector("#h-name-input")?.value);
    else if (a === "idea") suggestName();
    else if (a === "rename") {
      const who = root.querySelector(".h-who");
      if (who) { who.innerHTML = nameForm(state.name); who.querySelector("#h-name-input").select(); }
    }
    else if (a === "fresh") {
      if (confirm("Start a new island? Your buddy and unlocks stay.")) {
        state.grid = defaultGrid(); state.bx = 5; state.by = 5; state.surprise = null;
        focus = { x: 5, y: 5 }; save(); render(); status("A fresh island is ready to build!");
      }
    }
  };
  onKey = e => {
    if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (e.target.id === "h-name-input" && e.key === "Enter") { e.preventDefault(); setName(e.target.value); return; }
    if (!e.target.classList?.contains("h-cell")) return;
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d) return;
    e.preventDefault();
    const x = Math.min(SIZE - 1, Math.max(0, focus.x + d[0])), y = Math.min(SIZE - 1, Math.max(0, focus.y + d[1]));
    focus = { x, y };
    root.querySelectorAll("[data-h=cell]").forEach(c => c.tabIndex = Number(c.dataset.x) === x && Number(c.dataset.y) === y ? 0 : -1);
    root.querySelector(`[data-h=cell][data-x="${x}"][data-y="${y}"]`)?.focus();
  };
  root.addEventListener("click", onClick);
  root.addEventListener("keydown", onKey);
}
window.HIDEOUT_GAME = { SIZE, TILES, BRICKS, SPECIES, COLORS, HATS, GEAR, CHARMS, progress, clean, summary, start, stop, refresh };
})();
