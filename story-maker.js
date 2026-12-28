/* Parallel-story matching + offline "Make me a new story" composer.
   Loaded before app.js. app.js calls STORY_MAKER.bind(...) and STORY_MAKER.clean(...) for integration. */
(() => {
"use strict";

const SPACES = { bible: 1, geo: 1 };
const TOPIC_NAME = { cars:"Cars", beasts:"Dinosaurs & wild animals", space:"Space & robots", games:"Video games", movies:"Movies", mystery:"Mysteries", history:"History", science:"Science", fun:"Fun stories" };
const API = {
  getDb: () => ({ likes: null, hist: [], ratings: {}, myStories: [] }),
  save: () => {}, show: () => {}, card: () => "", esc: String,
  toast: () => {}, openStory: () => {}, goHome: () => {}, enter: () => {}
};
const esc = t => API.esc(t);
const norm = t => String(t || "").toLowerCase().trim();
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickOne = a => a[Math.floor(Math.random() * a.length)];

/* ---------- curated parallel themes ---------- */
// Bridges let a car story lead to trains, planes, bikes, rockets, construction machines, boats and racing games.
const THEMES = [
  { id:"fast", name:"Cars & fast machines", emoji:"🏎️", topic:"cars",
    tags:["cars","racing","speed","speed records","tires","rally","electric","batteries","monster trucks","trains","maglev","airplanes","flying","bicycles","bikes","boats","hydroplanes","water","construction","machines","trucks","engineering","roads","bridges","safety","rocket","roller coasters","records"],
    reason:"Another fast-machine story!", parallel:"A parallel story about fast machines" },
  { id:"beasts", name:"Dinosaurs & wild animals", emoji:"🦖", topic:"beasts",
    tags:["dinosaurs","animals","fossils","science","speed","geckos","sticky feet","pizza"],
    reason:"More dinosaur and animal adventures!", parallel:"A parallel story about dinosaurs and animals" },
  { id:"space", name:"Space & robots", emoji:"🚀", topic:"space",
    tags:["space","robots","moon","mars","planets","space robots","machines","science","weather"],
    reason:"More space and robot stories!", parallel:"A parallel story about space and robots" },
  { id:"mystery", name:"Mysteries & funny puzzles", emoji:"🔎", topic:"mystery",
    tags:["mystery","funny","codes","pizza","mysteries","aliens","dragons","sports","teamwork"],
    reason:"Another fun mystery!", parallel:"A parallel puzzle with a twist" },
  { id:"games", name:"Video games", emoji:"🎮", topic:"games",
    tags:["computers","games","racing games","mario","music","cars"],
    reason:"More game stories!", parallel:"A parallel story from the world of games" }
];
const TAG_PARALLELS = {
  cars:      [["cars","racing","speed","tires","rally","monster trucks","electric","safety","roads","bridges","construction"],"More cars and racing"],
  racing:    [["cars","racing","speed","speed records","roller coasters","rally","bicycles","boats"],"Another fast-machine story!"],
  tires:     [["cars","racing","bicycles","monster trucks","roads","speed"],"Another fast-machine story!"],
  "monster trucks": [["cars","construction","machines","trucks","racing","digger"],"More giant machines!"],
  trains:    [["trains","maglev","cars","speed","engineering"],"A parallel story about trains"],
  maglev:    [["trains","cars","speed","science"],"A parallel story about trains"],
  airplanes: [["airplanes","flying","bicycles","space","speed","records"],"A parallel story about planes"],
  flying:    [["airplanes","flying","space","robots","speed"],"A parallel story about planes"],
  bicycles:  [["bicycles","bikes","racing","speed","airplanes","cars"],"Another fast-machine story!"],
  boats:     [["boats","hydroplanes","water","speed","speed records","cars"],"A parallel story about speedboats"],
  construction: [["construction","machines","trucks","engineering","cars","bridges"],"More mighty machines!"],
  engineering: [["engineering","bridges","roads","construction","machines","space"],"A parallel story about how things are built"],
  moon:      [["moon","space","cars","robots","mars"],"A parallel story about moon cars and rovers"],
  robots:    [["robots","space","machines","computers","engineering","cars"],"More space and robot stories!"],
  space:     [["space","robots","moon","mars","science","airplanes"],"More space and robots"],
  dinosaurs: [["dinosaurs","animals","science","speed","fossils","mystery"],"More dinosaur adventures!"],
  animals:   [["animals","dinosaurs","science","mystery","funny"],"More wild animal stories!"],
  mystery:   [["mystery","funny","codes","cars","pizza"],"Another fun mystery!"],
  funny:     [["funny","mystery","pizza","dragons","cars"],"Another silly story!"],
  cars_games:[["cars","racing","computers","games"],"More racing and game stories"]
};
const TAG_REASON = {
  cars:"More cars and racing", racing:"More cars and racing", "speed records":"Another speed-record story!", speed:"Another fast-machine story!",
  tires:"More about race tires", rally:"A parallel story about rally racing", "monster trucks":"More giant monster trucks", electric:"A parallel story about electric cars",
  trains:"A parallel story about trains", maglev:"A parallel story about trains", airplanes:"A parallel story about planes", flying:"A parallel story about planes",
  bicycles:"A parallel story about bicycles", bikes:"A parallel story about bicycles", boats:"A parallel story about speedboats", hydroplanes:"A parallel story about speedboats",
  construction:"More giant construction machines", machines:"More mighty machines", trucks:"More big trucks", roads:"A parallel story about roads",
  bridges:"A parallel story about bridges", safety:"A parallel story about safety heroes", moon:"A parallel story about the Moon", mars:"A parallel story about Mars",
  robots:"More space and robot stories", space:"More space and robots", dinosaurs:"More dinosaur adventures", animals:"More animal adventures",
  mystery:"Another fun mystery", funny:"Another silly story", codes:"Another secret-code mystery", computers:"More computer and game stories",
  games:"More game stories", music:"More music stories", movies:"More movie stories", sports:"More sports stories", teamwork:"A story about working together"
};
const themeOf = s => {
  const tags = (s.tags || []).map(norm);
  let best = null, n = 0;
  for (const th of THEMES) {
    const hit = tags.filter(t => th.tags.includes(t)).length + (s.topic === th.topic ? 1 : 0);
    if (hit > n) { n = hit; best = th; }
  }
  return best || THEMES[0];
};

function storyWeight(db, id) {
  const r = db.ratings && db.ratings[id];
  if (r === "love") return 8;
  if (r === "meh") return -4;
  const hist = (db.hist || []).filter(h => h && h.id === id);
  if (!hist.length) return r === "ok" ? 2 : 0;
  const h = hist.at(-1);
  const score = Number(h.score) || 0, total = Number(h.total) || 3;
  return (r === "ok" ? 2 : 3.5) + (total ? (score / total) * 1.5 : 0);
}

// Score each story against a kid's reading history, ratings and likes.
function rankStories(db, anchor) {
  const byId = id => (window.STORIES || []).find(s => s.id === id);
  const read = new Set((db.hist || []).map(h => h && h.id).filter(Boolean));
  const likes = Array.isArray(db.likes) ? db.likes.map(norm) : [];
  const seeds = [];
  const seen = new Set();
  for (const h of [...(db.hist || []).reverse()]) {
    if (!h || !h.id || seen.has(h.id)) continue;
    seen.add(h.id);
    const w = storyWeight(db, h.id), s = byId(h.id);
    if (s && w > 0) seeds.push({ s, w: w * (anchor && anchor.id === h.id ? 1.6 : 1) });
  }
  if (anchor && !seen.has(anchor.id)) seeds.push({ s: anchor, w: 8 });

  const scored = [];
  for (const s of (window.STORIES || [])) {
    if (!s || SPACES[s.topic]) continue;
    const st = (s.tags || []).map(norm);
    let score = 0; const reasons = {};
    const reason = (why, w) => { if (why) reasons[why] = (reasons[why] || 0) + w; };
    for (const t of likes) {
      if (norm(s.topic) === t || themeOf(s).id === t) score += 2.5;
    }
    for (const seed of seeds) {
      const a = seed.s, at = (a.tags || []).map(norm), w = seed.w;
      const exact = st.filter(t => at.includes(t));
      if (exact.length) {
        score += w * (1.2 + Math.min(exact.length, 3) * 0.55);
        exact.forEach(t => reason(TAG_REASON[t], w * 2.2));
      }
      if (a.topic === s.topic) score += w * 0.45;
      for (const t of at) {
        const bridge = TAG_PARALLELS[t];
        if (!bridge) continue;
        const [related, why] = bridge;
        const hits = st.filter(x => related.includes(x));
        if (hits.length) {
          score += w * 0.7;
          const own = hits.map(x => TAG_REASON[x]).find(Boolean);
          reason(own || why, w * 1.15);
          if (own && own !== why) reason(why, w * 0.45);
        }
      }
      if (themeOf(a).id === themeOf(s).id) {
        score += w * 0.5;
        reason(themeOf(s).reason, w * 0.45);
      }
    }
    if (score > 0 && !Object.keys(reasons).length) reason(themeOf(s).reason, 1);
    const bestReason = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0]?.[0] || themeOf(s).reason;
    scored.push({ s, score, why: bestReason, read: read.has(s.id) });
  }
  scored.sort((a, b) => b.score - a.score);
  const unread = scored.filter(x => !x.read && x.score > 0);
  const pool = unread.length ? unread : scored.filter(x => !x.read);
  return (pool.length ? pool : scored).map(x => ({
    s: x.s, score: x.score,
    why: x.read ? "Read it again!" : x.why
  }));
}

function matchesFor(db, anchor, n) {
  let ranked = rankStories(db, anchor);
  if (anchor) {
    // Anchor the shelf tightly to the story just read, then fall back to overall taste.
    const close = rankStories(db, null).filter(x => x.s.id !== anchor.id && x.score > 0);
    ranked = ranked.filter(x => x.s.id !== anchor.id);
    const seen = new Set();
    const out = [];
    for (const x of [...ranked.slice(0, 6), ...close]) {
      if (seen.has(x.s.id)) continue;
      seen.add(x.s.id);
      out.push(x);
      if (out.length >= n) break;
    }
    return out;
  }
  const out = [], seen = new Set();
  for (const x of ranked) {
    if (seen.has(x.s.id)) continue;
    seen.add(x.s.id);
    out.push(x);
    if (out.length >= n) break;
  }
  return out;
}

/* ---------- shelves + integration helpers ---------- */
function homeShelves() {
  const db = API.getDb(), mine = Array.isArray(db.myStories) ? db.myStories : [];
  const likes = likesLabel(db);
  const recs = matchesFor(db, null, 4);
  const recHtml = recs.length
    ? `<div class="grid">${recs.map(p => API.card(p.s, p.why)).join("")}</div>`
    : `<p class="sub">Read a story and I will learn what you like!</p>`;
  const mineHtml = mine.length
    ? `<div class="grid">${mine.map(s => API.card(s, "✨ Made just for you")).join("")}</div>`
    : `<p class="sub">No homemade stories yet. Make your very first one!</p>`;
  return `<section class="ms-shelf"><h2>✨ Make me a new story</h2>
      <p class="sub">Pick a theme (${esc(likes)}) and I will mix a brand-new story just for you. All on this device!</p>
      <button class="btn" data-sm="make">✨ Make me a new story</button></section>
    <section class="ms-shelf"><h2>Stories like what you read</h2>${recHtml}</section>
    <section class="ms-shelf"><h2>My new stories</h2>${mineHtml}
      <div class="row"><button class="btn plain small" data-sm="make">✨ Make another story</button></div></section>`;
}
function likesLabel(db) {
  const th = topTheme(db);
  return th ? `${th.emoji} ${th.name}` : "Cars & fast machines";
}
function endShelf(story) {
  const db = API.getDb();
  const hist = (db.hist || []).filter(h => h && h.id === story.id).at(-1);
  const loved = (db.ratings && db.ratings[story.id] === "love") || (hist && hist.total && hist.score === hist.total);
  const title = loved ? `Because you loved ${story.title}` : "More like this";
  const recs = matchesFor(db, story, 3);
  const cards = recs.length
    ? `<div class="grid">${recs.map(p => API.card(p.s, p.why)).join("")}</div>`
    : `<p class="sub">You have read them all! Make a brand-new one below.</p>`;
  return `<h2>✨ ${esc(title)}</h2>${cards}
    <div class="row ms-make-row"><button class="btn" data-sm="make-like" data-seed="${esc(story.id)}">✨ Make another story like this</button></div>`;
}

/* ---------- strict validation of saved generated stories ---------- */
const SAFE_TOPICS = new Set(["cars","beasts","space","games","movies","mystery","history","science","fun"]);
const badText = s => typeof s !== "string" || s.length > 2500 || /<\s*script|javascript:|on\w+\s*=/i.test(s);
function clean(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    if (typeof item.id !== "string" || !/^my_[a-z0-9]{6,40}$/.test(item.id)) continue;
    if (typeof item.title !== "string" || !item.title.trim() || item.title.length > 120) continue;
    if (typeof item.emoji !== "string" || item.emoji.length > 12 || !item.emoji.trim()) continue;
    if (typeof item.hook !== "string" || item.hook.length > 240 || badText(item.hook)) continue;
    if (typeof item.alt !== "string" || item.alt.length > 240 || badText(item.alt)) continue;
    if (typeof item.wow !== "string" || item.wow.length > 400 || badText(item.wow)) continue;
    if (!SAFE_TOPICS.has(item.topic)) continue;
    if (!Array.isArray(item.tags) || item.tags.length > 8 || item.tags.some(t => typeof t !== "string" || t.length > 30 || badText(t))) continue;
    if (typeof item.img !== "string" || !item.img.startsWith("data:image/svg+xml,") || item.img.length > 30000 || badText(item.img)) continue;
    if (!Array.isArray(item.pages) || item.pages.length !== 4) continue;
    const pages = [];
    let ok = true;
    for (const p of item.pages) {
      if (!Array.isArray(p) || p.length !== 2 || badText(p[0]) || badText(p[1]) || !p[0].trim() || !p[1].trim()) { ok = false; break; }
      pages.push([p[0].slice(0, 120), p[1].slice(0, 1600)]);
    }
    if (!ok || !Array.isArray(item.quiz) || item.quiz.length !== 3) continue;
    const quiz = [];
    for (const q of item.quiz) {
      if (!q || typeof q !== "object" || badText(q.q) || !Array.isArray(q.a) || q.a.length !== 3 || q.a.some(a => badText(a))) { ok = false; break; }
      if (!Number.isInteger(q.page) || q.page < 0 || q.page > 3) { ok = false; break; }
      quiz.push({ q: q.q.slice(0, 240), a: q.a.map(a => a.slice(0, 160)), page: q.page });
    }
    if (!ok) continue;
    out.push({
      id: item.id, topic: item.topic, emoji: item.emoji, title: item.title.trim(),
      hook: item.hook.trim(), tags: item.tags.map(norm), alt: item.alt.trim(),
      pages, wow: item.wow.trim(), quiz, img: item.img, made: true,
      at: Number.isFinite(item.at) ? item.at : 0
    });
  }
  out.sort((a, b) => b.at - a.at);
  return out.slice(0, 20);
}

/* ---------- original local SVG art for generated stories ---------- */
function svgFor(kind, emoji) {
  const a = "#14102b", sky = "<linearGradient id='s' x2='0' y2='1'><stop stop-color='#5b2bd1'/><stop offset='1' stop-color='#23e6d5'/></linearGradient>";
  let body = "";
  const w = (x, y, r, c = "#c6ff4a") => `<circle cx='${x}' cy='${y}' r='${r}' fill='${a}'/><circle cx='${x}' cy='${y}' r='${r * .6}' fill='${c}'/>`;
  if (kind === "monster") {
    body = `<path d='M235 315 L290 235 H520 L590 315 Z' fill='#23e6d5' stroke='${a}' stroke-width='8'/><path d='M340 235 L375 190 H485 L520 235 Z' fill='#fff8ee' stroke='${a}' stroke-width='6'/>${w(300, 365, 68)}${w(530, 365, 68)}`;
  } else if (kind === "electric") {
    body = `<path d='M240 345 L300 275 H510 L595 345 Z' fill='#6db8ff' stroke='${a}' stroke-width='8'/><path d='M320 275 L360 225 H480 L530 275 Z' fill='#dff6ff' stroke='${a}' stroke-width='6'/><path d='M430 115 l-18 32 h16 l-10 30 34-38 h-18 l12-24Z' fill='#c6ff4a' stroke='${a}' stroke-width='4'/>${w(330, 365, 46)}${w(545, 365, 46)}`;
  } else if (kind === "bike") {
    body = `<g fill='none' stroke='${a}' stroke-width='10'><circle cx='270' cy='355' r='82' stroke='#ff9a3d' stroke-width='14'/><circle cx='535' cy='355' r='82' stroke='#ff9a3d' stroke-width='14'/><path d='M270 355 L375 235 L465 355 L535 355 M375 235 L350 185 L300 185'/></g><rect x='335' y='225' width='85' height='16' rx='7' fill='#c6ff4a' stroke='${a}' stroke-width='5'/>`;
  } else if (kind === "train") {
    body = `<path d='M145 375 L215 375 L305 295 L690 295 Q730 295 730 338 V375 Z' fill='#fff8ee' stroke='${a}' stroke-width='8'/><path d='M305 330 H710' stroke='#23e6d5' stroke-width='18'/>${w(280, 390, 20, "#fff8ee")}${w(430, 390, 20, "#fff8ee")}${w(590, 390, 20, "#fff8ee")}`;
  } else if (kind === "dino") {
    body = `<path d='M280 240 Q355 205 430 235 Q475 240 505 210' fill='none' stroke='#7dff9b' stroke-width='24' stroke-linecap='round'/><ellipse cx='420' cy='270' rx='120' ry='58' fill='#7dff9b' stroke='${a}' stroke-width='8'/><path d='M495 245 Q535 175 580 145 Q610 130 625 155 L575 205 L545 260 Z' fill='#7dff9b' stroke='${a}' stroke-width='8'/><circle cx='610' cy='150' r='7' fill='${a}'/><path d='M330 300 L290 375 L250 390 M355 305 L340 380 L305 400' fill='none' stroke='#7dff9b' stroke-width='22' stroke-linecap='round'/>`;
  } else if (kind === "rover" || kind === "arm" || kind === "buggy") {
    body = `<rect x='260' y='255' width='275' height='105' rx='16' fill='#fff8ee' stroke='${a}' stroke-width='8'/><rect x='295' y='275' width='85' height='40' rx='8' fill='#6db8ff' stroke='${a}' stroke-width='5'/><path d='M435 255 V190 H485' fill='none' stroke='${a}' stroke-width='8'/><circle cx='495' cy='190' r='13' fill='#c6ff4a' stroke='${a}' stroke-width='5'/>${w(255, 390, 32)}${w(400, 390, 32)}${w(550, 390, 32)}`;
  } else if (kind === "detective") {
    body = `<circle cx='340' cy='225' r='48' fill='#ffd23f' stroke='${a}' stroke-width='8'/><path d='M285 275 Q340 250 395 275 L415 390 H265 Z' fill='#ff3ea5' stroke='${a}' stroke-width='8'/><circle cx='525' cy='330' r='44' fill='#fff8ee' stroke='${a}' stroke-width='8'/><circle cx='510' cy='320' r='6' fill='${a}'/><circle cx='540' cy='320' r='6' fill='${a}'/><circle cx='525' cy='340' r='9' fill='${a}'/><circle cx='240' cy='180' r='34' fill='none' stroke='#c6ff4a' stroke-width='10'/><path d='M265 205 L310 250' stroke='#c6ff4a' stroke-width='10' stroke-linecap='round'/>`;
  } else {
    body = `<path d='M235 340 L295 265 H510 L590 340 Z' fill='#ff4b4b' stroke='${a}' stroke-width='8' stroke-linejoin='round'/><path d='M325 265 L365 215 H470 L515 265 Z' fill='#dff6ff' stroke='${a}' stroke-width='7' stroke-linejoin='round'/><rect x='380' y='282' width='70' height='26' rx='8' fill='#c6ff4a'/>${w(325, 360, 50, "#fff8ee")}${w(535, 360, 50, "#fff8ee")}`;
  }
  return "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 500'><defs>${sky}</defs><rect width='800' height='500' fill='url(#s)'/><circle cx='670' cy='100' r='50' fill='#fff2a8' opacity='.9'/><path d='M0 350 Q200 315 400 345 T800 340 V500 H0Z' fill='#2b2450'/><path d='M0 410 H800' stroke='#ffe47a' stroke-width='8' stroke-dasharray='50 40' opacity='.8'/><g stroke='#fff' stroke-width='6' opacity='.45' stroke-linecap='round'><path d='M40 185 H165'/><path d='M640 205 H765'/></g>${body}<text x='40' y='70' font-size='42'>${emoji}</text></svg>`
  );
}

/* ---------- curated, fact-checked story modules ---------- */
const MODULES = {
  fast: {
    id:"fast", name:"Cars & fast machines", emoji:"🏎️", topic:"cars", tags:["cars","racing","speed"],
    heroes:[
      { id:"zip", name:"Zippy the Race Car", emoji:"🏎️", kind:"racer",
        intro:"Zippy is a low, bright red race car with wide, smooth tires. He zooms around a sunny track, leaning into every turn.",
        setup:"His {tires|the rubber rings that touch the road} are soft and sticky, just right for gripping the corners.",
        gloss:"{tires|the rubber rings that touch the road}",
        q:"What helps Zippy grip the track?", a:["Wide, sticky tires","Tiny square wheels","A parachute on the roof"], page:0 },
      { id:"bouncy", name:"Bouncy the Monster Truck", emoji:"🛻", kind:"monster",
        intro:"Bouncy is a monster truck with tires taller than a grown-up. Long springs under the truck let him bounce over logs and jumps.",
        setup:"That long {suspension|the springs and shocks that connect a truck to its wheels} lets his wheels reach far down to the ground.",
        gloss:"{suspension|the springs and shocks that connect a truck to its wheels}",
        q:"What helps Bouncy land softly after a jump?", a:["Long suspension with shock absorbers","A bed of pillows","A very soft horn"], page:0 },
      { id:"volt", name:"Volt the Electric Car", emoji:"⚡", kind:"electric",
        intro:"Volt is a quiet blue electric car. He has no gas tank. A big battery feeds an electric motor that spins his wheels with magnets.",
        setup:"His {battery|a box that stores electricity for later} was charged overnight at home, ready for a big day of driving.",
        gloss:"{battery|a box that stores electricity for later}",
        q:"What makes Volt's wheels spin?", a:["An electric motor using magnets","Loud little explosions","A windmill on the roof"], page:0 },
      { id:"pip", name:"Pip the Racing Bicycle", emoji:"🚲", kind:"bike",
        intro:"Pip is a shiny bicycle with skinny wheels and two pedals. There is no engine at all. Strong legs and clever balance make Pip fly!",
        setup:"With every push on the {pedals|the small foot levers that turn a bicycle's wheels}, Pip's wheels spin faster and faster.",
        gloss:"{pedals|the small foot levers that turn a bicycle's wheels}",
        q:"What gives Pip all that speed?", a:["Strong legs pushing the pedals","A hidden rocket engine","A giant sail"], page:0 },
      { id:"sonic", name:"Sonic the Bullet Train", emoji:"🚄", kind:"train",
        intro:"Sonic is a long white bullet train with a pointy nose. He carries hundreds of people smoothly between cities at amazing speed.",
        setup:"Engineers shaped him with {aerodynamics|the way air flows around something that moves fast} in mind, so the air slides right past.",
        gloss:"{aerodynamics|the way air flows around something that moves fast}",
        q:"Why does Sonic have a long pointy nose?", a:["So air slides around him smoothly","So he can carry extra luggage","So he looks like a rocket ship"], page:0 }
    ],
    missions:[
      { title:"The Slippery Corner", place:"a winding road with one sharp turn",
        p1:"One day {hero} rolled onto {place}. Around the bend, the road was dusty and slick. {hero} went in a little too fast and began to slide sideways! \"Whoa!\" yelled the rider. Going fast is fun, but turning takes a special trick.",
        p2:"The trick is {gloss}. The wheels push against the ground, and the ground pushes back. That push keeps the wheels from sliding. {hero} slowed down just before the corner and steered smoothly. Whoosh! Around the bend and back on course.",
        q:"What keeps {hero} from sliding on the turn?", a:["Friction between the wheels and the ground","Painting the road bright purple","Closing the rider's eyes"], page:2 },
      { title:"The Pushy Wind", place:"a long, straight road on a windy day",
        p1:"Next, {hero} set off on {place}. Straight roads are great for speed, but the air was pushing back hard. The faster {hero} went, the harder the air shoved. It felt like trying to run in a swimming pool!",
        p2:"That push is called {gloss}. Smooth, tidy shapes let air slide by instead of crashing into a flat wall. {hero} stayed low and smooth and tucked in. Less drag means more of the power goes into moving forward. Zoom!",
        q:"What slows a fast machine down in the air?", a:["Air drag","The color of its paint","A sunny sky"], page:2 },
      { title:"The Giant Hill", place:"a road with one very big hill",
        p1:"Then {hero} found {place}. Climbing up took every bit of power. Halfway up, it felt as if the hill went on forever! But at the top, the ground tipped down, and suddenly {hero} started picking up speed all by itself.",
        p2:"Here is the secret: going up stores {gloss} because of height, and rolling down turns it into speed. Gravity pulls everything downhill. That is why a fast machine needs good brakes before the bottom, not just at the start.",
        q:"What happens when {hero} rolls down the hill?", a:["Stored height energy turns into speed","The hill gets taller","Gravity switches off"], page:2 }
    ],
    surprises:[
      { title:"The Stopping Hero",
        text:"At the end of the run, {hero} had to stop fast. Brakes squeeze pads onto a spinning part of the wheel. Rubber and metal rubbing together make {gloss}, which turns motion into heat and slows everything down. Brakes may not look flashy, but they are true safety heroes!",
        gloss:"{friction|the rubbing force that slows things down}",
        q:"How do brakes slow a fast machine?", a:["Friction turns its motion into heat","They make the road disappear","They blow bubbles under the wheels"],
        wow:"Brake pads on a long downhill race can get so hot that they glow red!" },
      { title:"The Hidden Helpers",
        text:"Behind every fast machine is a whole team of {gloss}. Mechanics check bolts, tires and brakes before the run. Engineers test shapes to make them safer and smoother. Even a champion needs helpers who look closely at the little things.",
        gloss:"{mechanics|people who fix and check machines}",
        q:"Who helps keep a fast machine safe and quick?", a:["Mechanics and engineers who check it carefully","A flock of hungry seagulls","Nobody at all"],
        wow:"A Formula 1 pit crew can change all four tires in about two seconds!" }
    ],
    svgScene:"racer"
  },

  beasts: {
    id:"beasts", name:"Dinosaurs & wild animals", emoji:"🦖", topic:"beasts", tags:["dinosaurs","animals"],
    heroes:[
      { id:"rexie", name:"Rexie the Big Biter", emoji:"🦖", kind:"dino",
        intro:"Rexie was a Tyrannosaurus rex with a giant head and thick, banana-shaped teeth. Those teeth were strong enough to crunch right through bone.",
        setup:"Millions of years later, her bones became a {fossil|something left from a living thing that turned to rock over a very long time} for scientists to study.",
        gloss:"{fossil|something left from a living thing that turned to rock over a very long time}",
        diet:"meat", defense:"her huge jaws and strong legs",
        q:"What were T. rex's teeth like?", a:["Thick and strong enough to crunch bone","Tiny and flat like a coin","Sharp like a drinking straw"], page:0 },
      { id:"gally", name:"Gally the Speedy Dino", emoji:"🦤", kind:"dino",
        intro:"Gally was a Gallimimus, a slim dinosaur with long legs and hollow bones. Scientists think it could sprint about 30 miles an hour!",
        setup:"Her {hollow|having air spaces inside instead of being solid} bones kept her light on her feet, like a bird's bones today.",
        gloss:"{hollow|having air spaces inside instead of being solid}",
        diet:"plants and small creatures", defense:"her long legs and quick turns",
        q:"What helped Gally run so fast?", a:["Long legs and light, hollow bones","A very heavy stone shell","A pair of roller skates"], page:0 },
      { id:"tori", name:"Tori the Three-Horned Dino", emoji:"🦕", kind:"dino",
        intro:"Tori was a Triceratops with three horns and a wide, bony frill behind her head. That big frill helped protect her neck and made her look gigantic.",
        setup:"Her {frill|a wide, bony collar around the neck} was made of solid bone, a built-in shield against big predators.",
        gloss:"{frill|a wide, bony collar around the neck}",
        diet:"tough plants", defense:"her three horns and wide frill",
        q:"What did Tori have on her head?", a:["Three horns and a wide frill","A long trunk","A pair of wings"], page:0 }
    ],
    missions:[
      { title:"The Hungry Morning", place:"a sunny prehistoric valley",
        p1:"One morning {hero} woke up in {place} with a very big appetite. Finding {diet} was not always easy. The plants were tall, the weather was hot, and other dinosaurs were looking too.",
        p2:"Every dinosaur had tools for the job. {hero} used {gloss} and kept moving until dinner was found. Scientists learn what dinosaurs ate by studying their teeth, their {gloss2} and even old poop turned to stone!",
        gloss:"{teeth|the hard parts in the mouth that bite and chew}", gloss2:"{jaws|the bones that hold a mouth open and shut}",
        q:"How do scientists learn what a dinosaur ate?", a:["By studying teeth, jaws and fossils","By asking the dinosaur","By counting its footprints"], page:2 },
      { title:"The Big Shadow", place:"a dusty riverbank",
        p1:"While crossing {place}, {hero} spotted a huge shadow on the ground. A bigger dinosaur was nearby! In the wild, staying safe matters more than being the biggest.",
        p2:"{hero} did not panic. She relied on {defense} and moved with a plan. Some dinosaurs ran, some stood their ground in a herd, and some hid behind cover. Smart moves kept {hero} safe.",
        q:"What helped {hero} stay safe?", a:["{defense} and a smart plan","Wearing a bright yellow hat","Flying up into a tree"], page:2 },
      { title:"The Big Nest", place:"a quiet sandy hollow",
        p1:"Later, {hero} made a nest in {place}. Many dinosaurs laid hard-shelled eggs and carefully chose a safe spot for them. Some stayed close to guard the nest.",
        p2:"A nest had to be warm and protected. {hero} arranged the eggs with care, using {gloss}. Baby dinosaurs were small when they hatched, and many needed a grown-up nearby for a while.",
        gloss:"{nest|a cozy place made to hold eggs and keep them safe}",
        q:"Why did dinosaurs choose a careful spot for a nest?", a:["To keep the eggs warm and safe","To be closer to a road","To make the eggs bounce"], page:2 }
    ],
    surprises:[
      { title:"Turned to Stone",
        text:"Long after {hero} was gone, mud covered her bones. Over millions of years, minerals seeped in and turned them into a {gloss}. That is how people today can hold a piece of a dinosaur in a museum.",
        gloss:"{fossil|rock that keeps the shape of something that lived long ago}",
        q:"How do dinosaur bones become fossils?", a:["Minerals turn buried bones into rock over a very long time","Someone paints a rock brown","Freezing cold turns them into ice"],
        wow:"T. rex lived closer in time to you than to Stegosaurus!" },
      { title:"Dinosaur Cousins Today",
        text:"Here is a wild thought: some dinosaurs had feathers, and birds are living dinosaurs from one branch of the family tree! So when you see a sparrow hopping outside, you are looking at a tiny cousin of {hero}.",
        gloss:"{feathers|light, soft coverings that help birds stay warm and fly}",
        q:"Which animals today are living dinosaur cousins?", a:["Birds","Goldfish","Butterflies"],
        wow:"Many scientists now think quite a few dinosaurs had feathers, not just scales!" }
    ],
    svgScene:"dino"
  },

  space: {
    id:"space", name:"Space & robots", emoji:"🚀", topic:"space", tags:["space","robots"],
    heroes:[
      { id:"rover", name:"Rover the Six-Wheeled Explorer", emoji:"🛞", kind:"rover",
        intro:"Rover is a robot car on Mars with six metal wheels and cameras for eyes. Curved ribs on each wheel help it grip the red, dusty ground.",
        setup:"As a {rover|a robot vehicle that explores another world}, his whole job is to roll carefully and send pictures home to Earth.",
        gloss:"{rover|a robot vehicle that explores another world}",
        q:"How many wheels does a Mars rover have?", a:["Six","Two","Twenty"], page:0 },
      { id:"arm", name:"Canadarm the Space Robot", emoji:"🦾", kind:"arm",
        intro:"Canadarm is a 57-foot robot arm floating outside the International Space Station. It bends like an elbow and grabs visiting cargo ships with a giant metal hand.",
        setup:"At the tip is a {grappling fixture|a metal ring that lets a robot arm lock onto a target} that clicks onto a matching ring on a ship.",
        gloss:"{grappling fixture|a metal ring that lets a robot arm lock onto a target}",
        q:"What does Canadarm use to catch a cargo ship?", a:["A grappling fixture","A giant net made of string","Sticky glue"], page:0 },
      { id:"buggy", name:"Moon Buggy the Lunar Rover", emoji:"🌕", kind:"buggy",
        intro:"Moon Buggy was a folding electric car that astronauts drove on the Moon. It had two seats, mesh wheels and a camera, and it let them explore far from the lander.",
        setup:"That {lunar|having to do with the Moon} car folded up small to fit in the spacecraft, then unfolded on the dusty ground.",
        gloss:"{lunar|having to do with the Moon}",
        q:"Where did Moon Buggy drive?", a:["On the Moon","In a desert on Earth","Under the sea"], page:0 }
    ],
    missions:[
      { title:"The Tricky Landing", place:"a faraway world",
        p1:"Getting to {place} is the hardest part. There is no runway and no gas station. Space machines travel millions of miles before they even begin to slow down.",
        p2:"Engineers use clever tricks to bleed off speed: parachutes, rockets, airbags or {gloss}. Everything must work in the right order, at the right second. When it does, the robot is ready to explore!",
        gloss:"{sky crane|a flying platform that lowers a rover on ropes}",
        q:"Why is landing a space robot tricky?", a:["It must slow down from huge speed with no runway","There are too many traffic lights","The planet has a giant trampoline"], page:2 },
      { title:"Power Far From Home", place:"the cold, quiet dark of space",
        p1:"Out in {place}, {hero} cannot plug into a wall. Solar panels make power from sunlight when the sun is out, but some places are dusty or far away, and nights can be very cold.",
        p2:"So engineers give space machines their own {gloss}. Some carry special batteries or a generator that makes electricity from heat. That power runs the wheels, cameras and radios day after day.",
        gloss:"{generator|a machine that makes electricity from another kind of energy}",
        q:"How can a space robot keep working far from Earth?", a:["With its own power source like a battery or generator","By plugging into a tall tower","By drinking gasoline"], page:2 },
      { title:"Talking Across Space", place:"millions of miles from Earth",
        p1:"Radio messages travel at the speed of light, but even light takes minutes to cross space. When {hero} is {place}, a quick \"Turn left!\" from Earth arrives much too late.",
        p2:"That is why space robots use {gloss}. Engineers send careful plans ahead of time, and the machine's onboard computers help it decide what to do next. Every command is tested again and again first.",
        gloss:"{onboard computer|a small computer built right into a machine}",
        q:"Why do space robots need onboard computers?", a:["Messages from Earth take too long for instant control","They want to play video games","Earth has no radios"], page:2 }
    ],
    surprises:[
      { title:"The Dusty Tracks",
        text:"Without air or rain to wash things away, wheel tracks on the Moon and Mars can last for years. {hero} leaves a pattern in the dust that scientists can trace, like a giant signed autograph.",
        gloss:"{vacuum|a place with almost no air at all}",
        q:"Why do rover tracks last a long time on the Moon?", a:["There is no wind or rain to wash them away","The Moon is covered in sticky glue","A robot repaints them every night"],
        wow:"Apollo 15's lunar rover drove about 17 miles across the Moon!" },
      { title:"Built to Survive",
        text:"Before {hero} ever left Earth, engineers practiced in giant cold chambers and fake space dirt. They shook it, froze it and tested every joint. That careful practice is why a robot millions of miles away can still send pictures home.",
        gloss:"{chamber|a sealed room built to test machines in space-like conditions}",
        q:"Why do engineers test space robots before launch?", a:["To make sure they survive the cold, dust and bumps","To teach them to tell jokes","To make them heavier"],
        wow:"Perseverance's metal wheels leave a zigzag pattern in Martian dust so scientists can track its path!" }
    ],
    svgScene:"rover"
  },

  mystery: {
    id:"mystery", name:"Funny mysteries", emoji:"🔎", topic:"fun", tags:["mystery","funny"],
    heroes:[
      { id:"max", name:"Max and Biscuit the Dog Detectives", emoji:"🕵️", kind:"detective",
        intro:"Max was a kid detective with a notebook and a magnifying glass. His helper Biscuit was a very hungry dog with a very wiggly nose.",
        setup:"Max peered through his {magnifying glass|a round glass that makes little clues look bigger}, while Biscuit sniffed every corner.",
        gloss:"{magnifying glass|a round glass that makes little clues look bigger}",
        place:"the front porch", q:"Who was Max's detective helper?", a:["A hungry dog named Biscuit","A giant robot dragon","A racing car"], page:0 },
      { id:"mia", name:"Mia the Inventor Detective", emoji:"🧑‍🔬", kind:"detective",
        intro:"Mia solved mysteries from her workshop. She had a notebook, a bright flashlight and a small kitchen robot called Beep that beeped at every clue.",
        setup:"Beep beeped whenever Mia spotted a {clue|a small sign that helps solve a mystery}, which was almost every time!",
        gloss:"{clue|a small sign that helps solve a mystery}",
        place:"the workshop", q:"What was Mia's little helper called?", a:["Beep the robot","Rusty the race car","Pepper the cat"], page:0 },
      { id:"zib", name:"Zib the Space-Kid Detective", emoji:"👽", kind:"detective",
        intro:"Zib came from a planet with flying cars and no recess. On Earth, he loved two things: kickball and solving very silly mysteries with his friend Sam.",
        setup:"Being a {detective|someone who follows clues to figure out what happened} on Earth was much more fun than doing math all day.",
        gloss:"{detective|someone who follows clues to figure out what happened}",
        place:"the school playground", q:"Why did Zib come to Earth?", a:["To study recess and solve silly mysteries","To sell rocket fuel","To build a giant bridge"], page:0 }
    ],
    missions:[
      { title:"The Case of the Vanishing Snack", place:"the front porch",
        p1:"One sunny afternoon, {hero} left a delicious snack on {place}. Turn around once, and it was gone! Not a crumb in sight. Only a strange {gloss} near the doorstep.",
        p2:"\"A mystery!\" said the detective. {hero} followed the tiny trail past the steps and around the corner. There were crumbs on the grass, a wobbling paper bag and a very guilty-looking wagging tail.",
        gloss:"{crumb|a tiny bit of food that falls off a snack}",
        q:"What did {hero} follow to solve the snack mystery?", a:["Tiny crumbs and a trail","A map of the Moon","A phone call from space"], page:2 },
      { title:"The Mystery Footprints", place:"the muddy garden",
        p1:"After the rain, {hero} found a line of odd footprints in {place}. They were round, bumpy and went right up to the shed door. Then they stopped. Nobody was there!",
        p2:"{hero} studied the {gloss} with a flashlight. Two wheels? A little cart? A costume? The tracks turned behind the shed, where a brand-new bicycle with a basket full of flowers was hiding.",
        gloss:"{footprint|a mark left by a foot or a wheel in soft ground}",
        q:"What were the odd marks in the mud?", a:["Wheel and foot tracks from a hidden bicycle","A giant dinosaur's tail","Raindrops from a cloud"], page:2 },
      { title:"The Midnight Clunk", place:"the garage at night",
        p1:"At bedtime, a loud CLUNK came from {place}. Then another clunk. {hero} grabbed a flashlight and tiptoed out. The lights blinked, something rattled, and a tiny bell went jingle!",
        p2:"Inside, {hero} found the clue: a shiny new {gloss} and a roll of ribbon. The noise was not a monster at all. Someone was quietly fixing up a surprise for the next morning!",
        gloss:"{ribbon|a bright strip of cloth used for wrapping and decorating}",
        q:"What made the midnight clunk?", a:["Someone fixing a surprise","A ghost driving a truck","A falling star"], page:2 }
    ],
    surprises:[
      { title:"The Silly Culprit",
        text:"The mystery was solved! The culprit was not a ghost or a space alien. It was a friend preparing a birthday {gloss}, with a little help from a very excited snack-loving helper. Everyone laughed and shared the treats.",
        gloss:"{surprise|something unexpected that makes people happy}",
        q:"Who turned out to be behind the mystery?", a:["A friend planning a birthday surprise","A spooky midnight ghost","A runaway monster truck"],
        wow:"Real detectives look for tiny clues like hair, fibers and tire tracks, just like in this made-up story!" },
      { title:"The Unlikely Helper",
        text:"The best part was the {gloss}. The one who left all those clues was actually trying to help, not cause trouble. Good detectives check the facts before they guess, and they always leave room for a funny twist.",
        gloss:"{twist|a surprising turn in a story}",
        q:"What is a good rule for a detective?", a:["Check the clues before guessing","Guess the scariest answer first","Run away from every noise"],
        wow:"Real police teams sometimes work with dogs whose noses can sniff out hidden clues!" }
    ],
    svgScene:"detective"
  }
};

/* ---------- composer state and views ---------- */
let state = { theme: null, hero: null, loadToken: 0 };

function topTheme(db) {
  let best = null, score = -1;
  const counts = {};
  const add = (id, w) => {
    const s = (window.STORIES || []).find(x => x.id === id) || (db.myStories || []).find(x => x.id === id);
    if (!s) return;
    const th = themeOf(s);
    counts[th.id] = (counts[th.id] || 0) + w;
  };
  (db.hist || []).forEach(h => { if (h && h.id) add(h.id, storyWeight(db, h.id) || 1); });
  (db.likes || []).forEach(t => {
    const th = THEMES.find(x => x.id === t || x.topic === t);
    if (th) counts[th.id] = (counts[th.id] || 0) + 4;
  });
  for (const th of THEMES.filter(t => MODULES[t.id])) if ((counts[th.id] || 0) > score) { score = counts[th.id] || 0; best = th; }
  return best;
}
function fill(template, map) {
  return String(template).replace(/\{(\w+)\}/g, (_, k) => map[k] !== undefined ? map[k] : `{${k}}`);
}
function buildStory(themeId, heroId, avoidTitles) {
  const mod = MODULES[themeId] || MODULES.fast;
  const hero = mod.heroes.find(h => h.id === heroId) || pickOne(mod.heroes);
  const mission = pickOne(mod.missions);
  const surprise = pickOne(mod.surprises);
  const map = {
    hero: hero.name, diet: hero.diet || "", defense: hero.defense || "",
    place: hero.place || mission.place, gloss: hero.gloss,
    gloss2: mission.gloss2 || ""
  };
  const title = hero.name + " and " + mission.title;
  const pages = [
    [hero.name, hero.intro + " " + hero.setup],
    [mission.title, fill(mission.p1, map)],
    ["The clever fix", fill(mission.p2, { ...map, gloss: mission.gloss || hero.gloss })],
    [surprise.title, fill(surprise.text, { ...map, gloss: surprise.gloss }) + " " + surprise.wow]
  ];
  // Clean any leftover glossary token that belongs to an unused slot.
  for (const p of pages) p[1] = p[1].replace(/\{(gloss\w*|diet|defense)\}/g, "");
  const quiz = [
    { q: fill(hero.q, map), a: hero.a.map(x => fill(x, map)), page: 0 },
    { q: fill(mission.q, map), a: mission.a.map(x => fill(x, map)), page: 2 },
    { q: fill(surprise.q, map), a: surprise.a.map(x => fill(x, map)), page: 3 }
  ];
  return {
    id: "my_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    topic: mod.topic, emoji: hero.emoji, title,
    hook: "A brand-new " + mod.name.toLowerCase() + " story made just for you!",
    tags: [...new Set([...mod.tags, ...(avoidTitles && avoidTitles.includes(title) ? ["speed"] : [])])].slice(0, 6),
    alt: "Original illustration of " + hero.name,
    pages, wow: surprise.wow, quiz,
    img: svgFor(hero.kind, hero.emoji), made: true, at: Date.now()
  };
}

function composerView() {
  const db = API.getDb(), top = topTheme(db);
  const theme = state.theme || (top ? top.id : "fast");
  state.theme = theme;
  const mod = MODULES[theme];
  if (!mod.heroes.some(h => h.id === state.hero)) state.hero = mod.heroes[0].id;
  const themeChips = Object.values(MODULES).map(m => `<button class="chip ${m.topic}" data-sm="theme" data-id="${m.id}" aria-pressed="${m.id === theme}">${m.emoji} ${esc(m.name)}${top && top.id === m.id ? " ⭐" : ""}</button>`).join("");
  const heroCards = mod.heroes.map(h => `<button class="ms-hero ${h.id === state.hero ? "on" : ""}" data-sm="hero" data-id="${h.id}" aria-pressed="${h.id === state.hero}"><span class="ms-hero-e">${h.emoji}</span><b>${esc(h.name)}</b></button>`).join("");
  API.show(`<div class="ms">
    <div class="top"><button class="btn ghost small" data-sm="home">◀ Home</button></div>
    <h1 class="logo space-logo">✨ Make me a new story</h1><div class="checker"></div>
    <p class="sub">Choose a theme and a hero. I will mix a real 4-page story with a quiz, right here with no internet!</p>
    <section class="ms-box"><h2>1. Pick a theme ${top ? `<small class="ms-tag">⭐ ${esc(top.name)} is your top theme</small>` : ""}</h2>
      <div class="chips">${themeChips}</div></section>
    <section class="ms-box"><h2>2. Pick your hero</h2><div class="ms-heroes">${heroCards}</div></section>
    <section class="ms-box"><h2>3. Make your story!</h2><p class="sub">Every tap mixes a fresh problem, a surprising fact and 3 quiz questions.</p>
      <div class="row"><button class="btn" data-sm="generate">✨ Make my story</button><button class="btn ghost" data-sm="shuffle">🎲 Surprise me</button></div></section>
  </div>`);
}
function loadingView() {
  API.show(`<div class="ms ms-load"><div class="big" aria-hidden="true">🚀</div><h1>Mixing your story...</h1>
    <p class="sub">Picking a hero, adding a wow fact, writing the quiz! ✨</p>
    <div class="ms-spark" aria-hidden="true">🏎️ 💨 ⚡ 🛞 🌟</div></div>`, false);
}
function resultView(story) {
  API.show(`<div class="ms"><div class="top"><button class="btn ghost small" data-sm="home">◀ Home</button></div>
    <div class="big" aria-hidden="true">🎉</div><h1>Your new story is ready!</h1><div class="checker"></div>
    <div class="ms-result"><img src="${esc(story.img)}" alt="${esc(story.alt)}">
      <h2>${story.emoji} ${esc(story.title)}</h2><p class="sub">${esc(story.hook)}</p>
      <div class="row"><button class="btn" data-do="open" data-id="${story.id}">📖 Read it now</button>
      <button class="btn plain" data-sm="make-again">✨ Make another</button>
      <button class="btn ghost" data-sm="home">🏠 Home</button></div></div></div>`);
}
function start(seedId) {
  const db = API.getDb(), seed = seedId && ((window.STORIES || []).find(s => s.id === seedId) || (db.myStories || []).find(s => s.id === seedId));
  state.theme = seed ? themeOf(seed).id : (topTheme(db) || THEMES[0]).id;
  state.hero = null;
  composerView();
}
function doMake(randomHero) {
  const token = ++state.loadToken;
  loadingView();
  setTimeout(() => {
    if (token !== state.loadToken) return;
    const db = API.getDb();
    const mod = MODULES[state.theme] || MODULES.fast;
    const heroId = randomHero ? pickOne(mod.heroes).id : state.hero;
    const existing = Array.isArray(db.myStories) ? db.myStories : [];
    const story = buildStory(state.theme, heroId, existing.map(s => s.title));
    db.myStories = clean([story, ...existing]);
    API.save();
    resultView(db.myStories.find(s => s.id === story.id) || story);
  }, 520);
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-sm]");
  if (!b) return;
  const act = b.dataset.sm;
  if (act === "make") start();
  else if (act === "generate") doMake(false);
  else if (act === "make-like") {
    const db = API.getDb(), seed = (window.STORIES || []).find(s => s.id === b.dataset.seed) || (db.myStories || []).find(s => s.id === b.dataset.seed);
    state.theme = seed ? themeOf(seed).id : (topTheme(db) || THEMES[0]).id;
    state.hero = null;
    doMake(false);
  }
  else if (act === "theme") { state.theme = b.dataset.id; state.hero = null; composerView(); }
  else if (act === "hero") { state.hero = b.dataset.id; composerView(); }
  else if (act === "shuffle") doMake(true);
  else if (act === "make-again") composerView();
  else if (act === "home") { state.loadToken++; API.goHome(); }
});

window.STORY_MAKER = {
  bind(api) { Object.assign(API, api); },
  clean, homeShelves, endShelf, start,
  rank: rankStories,
  topTheme
};
})();
