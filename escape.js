(() => {
"use strict";
const face = (x, y, r = 1) => `<circle cx="${x}" cy="${y}" r="${9 * r}" fill="#fff"/><circle cx="${x + 2 * r}" cy="${y + r}" r="${4.5 * r}" fill="#111"/>`;
// Each spot: `needs` = something found first, `find` = what solving it gives, `once` = text after it is solved.
// Puzzles: code (digits), order (tap buttons in order), pick (choose one), grid (tap a square), take (just grab it), exit.
const ROOMS = {
  pyramid: { name: "Trapped in the Pyramid", emoji: "🔺", color: "#e8b96a", story: "The stone door slams shut behind you. BOOM! It is dark and dusty. Search the room and find the way out!", win: "The giant door slides open and sunshine pours in. You escaped the pyramid!",
    bg: `<rect width="600" height="520" fill="#8a5f34"/><g stroke="#6f4a26" stroke-width="4">${[70, 140, 210, 280, 350].map((y, i) => `<path d="M0 ${y}H600M${60 + i % 2 * 70} ${y - 70}v70M${220 + i % 2 * 70} ${y - 70}v70M${380 + i % 2 * 70} ${y - 70}v70M${520} ${y - 70}v70"/>`).join("")}</g><path d="M0 390H600V520H0z" fill="#c79a5b"/><path d="M0 390H600" stroke="#5b3a1c" stroke-width="6"/>`,
    spots: [
      { id: "torch", name: "Torch", at: [30, 90, 100, 170], art: `<path d="M80 250l-10-90h20z" fill="#5b3a1c"/><rect x="62" y="150" width="36" height="16" rx="5" fill="#ffd75e"/><path d="M80 96q30 34 14 54h-28q-16-20 14-54z" fill="#ff7a1a"/><path d="M80 120q14 18 6 30h-12q-8-12 6-30z" fill="#ffe66b"/>`, gone: `<rect x="62" y="150" width="36" height="16" rx="5" fill="#ffd75e"/>`, kind: "take", find: ["torch", "🔥 Torch"], text: "You grab the burning torch. Now you can light up dark places!", once: "Just an empty torch holder." },
      { id: "wall", name: "Dark wall", at: [150, 70, 180, 150], art: `<rect x="155" y="75" width="170" height="140" rx="8" fill="#1a1020"/><text x="240" y="165" font-size="60" text-anchor="middle" fill="#5b4a6b" font-weight="900">?</text>`, gone: `<rect x="155" y="75" width="170" height="140" rx="8" fill="#f0d49a" stroke="#5b3a1c" stroke-width="5"/><g fill="#a8321f">${[0, 1, 2, 3, 4].map(i => `<path d="M${172 + i * 29} 104q10-14 20 0q-10 8-20 0z"/>`).join("")}</g><g fill="none" stroke="#2f7a4a" stroke-width="6" stroke-linecap="round">${[0, 1].map(i => `<path d="M${180 + i * 50} 146q8-14 16 0t16 0"/>`).join("")}</g><g fill="#2b2450">${[0, 1, 2].map(i => `<path d="M${178 + i * 46} 176l6 10h12l6-10v24h-24z"/>`).join("")}</g>`, kind: "take", needs: ["torch", "It is too dark to see this wall. You need some light."], find: ["wall", "🖼️ Wall painting"], text: "Your torch lights up an old painting! You see 5 birds, 2 snakes and 3 cats.", once: "The painting shows 5 birds, 2 snakes and 3 cats." },
      { id: "sphinx", name: "Stone sphinx", at: [20, 290, 190, 170], art: `<path d="M40 450v-50q60-50 150 0v50z" fill="#d9b072" stroke="#5b3a1c" stroke-width="5"/><path d="M50 400v-60q36-60 90 0v60z" fill="#3a6fe0" stroke="#5b3a1c" stroke-width="5"/><rect x="66" y="335" width="58" height="60" rx="22" fill="#d9b072"/>${face(82, 358)}${face(106, 358)}<path d="M84 380q10 8 22 0" stroke="#5b3a1c" stroke-width="4" fill="none"/>`, kind: "pick", ask: "The sphinx blinks! \"Answer my riddle,\" it says. \"What has a mouth but never eats, and a bed but never sleeps?\"", options: ["A river", "A crocodile", "A pillow"], clue: "It is long and full of water. Egypt has a famous one called the Nile.", find: ["order", "📜 Clue: snake, cat, bird"], text: "\"Correct!\" says the sphinx. \"Remember this order: snake, cat, bird.\"", once: "The sphinx says: \"Snake, cat, bird.\"" },
      { id: "chest", name: "Locked chest", at: [225, 330, 160, 130], art: `<rect x="240" y="370" width="130" height="80" rx="8" fill="#8a3f1f" stroke="#3a1a0c" stroke-width="5"/><path d="M240 375q65-60 130 0z" fill="#a8522a" stroke="#3a1a0c" stroke-width="5"/><rect x="290" y="372" width="30" height="34" rx="6" fill="#ffd75e"/>`, gone: `<rect x="240" y="385" width="130" height="65" rx="8" fill="#8a3f1f" stroke="#3a1a0c" stroke-width="5"/><path d="M240 385l14-50h102l14 50z" fill="#5b2a14" stroke="#3a1a0c" stroke-width="5"/>`, kind: "code", needs: [["wall", "order"], "The chest has three number wheels. You need the wall painting and the sphinx's clue first."], ask: "The chest has three number wheels. What is the code?", answer: "235", clue: "Count the animals in the wall painting. Then put the numbers in the order the sphinx told you.", find: ["scarab", "🪲 Golden beetle"], text: "Click! Inside is a shiny golden beetle.", once: "The chest is empty now." },
      { id: "door", name: "Stone door", at: [410, 120, 170, 290], art: `<path d="M425 395V180q70-70 140 0v215z" fill="#6f6a78" stroke="#2f2a38" stroke-width="6"/><path d="M495 145v250" stroke="#2f2a38" stroke-width="4"/><ellipse cx="495" cy="270" rx="26" ry="32" fill="#2f2a38"/><path d="M470 250l-14-10M470 272h-16M472 292l-14 10M520 250l14-10M520 272h16M518 292l14 10" stroke="#2f2a38" stroke-width="6"/>`, kind: "exit", needs: ["scarab", "The door is locked. It has a hole shaped like a beetle."] }
    ] },
  pirate: { name: "Stuck on the Pirate Ship", emoji: "🏴‍☠️", color: "#58a6e8", story: "You wake up in the captain's cabin of a pirate ship. The door is locked! Only a bossy parrot is here. Can you get out before the pirates come back?", win: "You burst out onto the deck, jump in a rowboat and row away. The parrot waves goodbye!",
    bg: `<rect width="600" height="520" fill="#7a4a2a"/><g stroke="#5e361c" stroke-width="4"><path d="M0 60H600M0 130H600M0 200H600M0 270H600M0 340H600"/></g><path d="M0 395H600V520H0z" fill="#a3683c"/><path d="M0 395H600M100 395l-60 125M250 395l-30 125M400 395l30 125M520 395l60 125" stroke="#5e361c" stroke-width="5"/>`,
    spots: [
      { id: "parrot", name: "Parrot", at: [20, 60, 120, 200], art: `<path d="M20 235h120" stroke="#3a2010" stroke-width="10" stroke-linecap="round"/><path d="M62 230q-14-120 30-130q44 10 20 130z" fill="#38c95c"/><circle cx="84" cy="112" r="32" fill="#ff3b3b"/><path d="M106 104q30 6 8 30q-4-14-14-14z" fill="#ffc531"/>${face(90, 104)}<path d="M66 160q-10 40 6 60q18-20 14-60z" fill="#2f8bff"/>`, kind: "take", find: ["squawk", "🦜 Red, blue, blue, yellow"], text: "\"SQUAWK! Red! Blue! Blue! Yellow! SQUAWK!\" Hmm. The parrot sounds very sure about that.", once: "\"SQUAWK! Red! Blue! Blue! Yellow!\"" },
      { id: "locker", name: "Locker with buttons", at: [20, 290, 150, 170], art: `<rect x="30" y="300" width="130" height="150" rx="8" fill="#3d4f73" stroke="#1c2740" stroke-width="6"/><circle cx="62" cy="370" r="14" fill="#ff3b3b"/><circle cx="96" cy="370" r="14" fill="#2f8bff"/><circle cx="130" cy="370" r="14" fill="#ffc531"/>`, gone: `<rect x="30" y="300" width="130" height="150" rx="8" fill="#131b2e" stroke="#1c2740" stroke-width="6"/><path d="M30 300l-16 14v128l16 8z" fill="#3d4f73"/>`, kind: "order", needs: ["squawk", "The locker has colored buttons. You don't know the order yet. Ask around!"], ask: "Press the four buttons in the right order.", buttons: ["Red", "Blue", "Yellow"], answer: ["Red", "Blue", "Blue", "Yellow"], clue: "What does the parrot keep shouting?", find: ["glass", "🔭 Spyglass"], text: "The locker pops open. You found a spyglass!", once: "The locker is empty." },
      { id: "window", name: "Round window", at: [170, 60, 170, 170], art: `<circle cx="255" cy="145" r="74" fill="#ffc531"/><circle cx="255" cy="145" r="60" fill="#8fd8ff"/><path d="M196 160q60-20 118 0a60 60 0 0 1-118 0z" fill="#1f7fc0"/><path d="M240 156q18-22 40 0z" fill="#e8c274"/><path d="M260 146v-26" stroke="#5b3a1c" stroke-width="5"/><path d="M260 120q-18-6-22 8M260 120q18-6 22 8" stroke="#2f9b4b" stroke-width="6" fill="none"/>`, kind: "take", needs: ["glass", "You see a tiny island. Something is written there, but it is too far away to read."], find: ["sign", "🏝️ 3 right, 2 down"], text: "Through the spyglass you read a sign: \"From the skull, go 3 squares right and 2 squares down.\"", once: "The sign says: \"From the skull, go 3 squares right and 2 squares down.\"" },
      { id: "map", name: "Treasure map", at: [205, 290, 190, 150], art: `<path d="M210 440l20-60h150l20 60z" fill="#5b3a1c"/><path d="M222 305q80 18 160-4v84q-80 20-160 2z" fill="#f3dca4" stroke="#8a5f34" stroke-width="5"/><path d="M240 335q40-20 60 10t60-4" stroke="#a8321f" stroke-width="5" stroke-dasharray="10 9" fill="none"/><path d="M350 350l18 18M368 350l-18 18" stroke="#a8321f" stroke-width="6"/>`, kind: "grid", needs: ["sign", "It's a map with a skull in one corner. You don't know which way to go yet."], ask: "The skull is in the top left corner. Tap the square where the key is hidden.", cols: 5, rows: 4, answer: 13, clue: "Start on the skull. Count 3 squares to the right, then 2 squares down. Don't count the skull.", find: ["key", "🗝️ Rusty key"], text: "You lift the map right there and find a rusty key taped underneath!", once: "Just an old map now." },
      { id: "door", name: "Cabin door", at: [420, 100, 160, 310], art: `<rect x="430" y="115" width="140" height="280" rx="10" fill="#4a2a14" stroke="#2a1508" stroke-width="7"/><path d="M477 120v270M523 120v270" stroke="#2a1508" stroke-width="4"/><circle cx="500" cy="180" r="24" fill="#f4efe2"/><rect x="488" y="196" width="24" height="16" fill="#f4efe2"/><circle cx="491" cy="180" r="6"/><circle cx="509" cy="180" r="6"/><circle cx="548" cy="270" r="13" fill="#ffc531"/><path d="M548 268v12" stroke="#2a1508" stroke-width="5"/>`, kind: "exit", needs: ["key", "Locked! There is a keyhole. You need a key."] }
    ] },
  garage: { name: "The Haunted Garage", emoji: "👻", color: "#b69bff", story: "You are looking for your ball in an old garage. CLUNK! The big door drops shut and the lights go out. Something in the corner goes \"Woooo...\"", win: "The big door rolls up. The ghost was only a robot vacuum under a sheet! You even found your ball.",
    bg: `<rect width="600" height="520" fill="#2d2a4a"/><path d="M0 395H600V520H0z" fill="#46425f"/><path d="M0 395H600" stroke="#17152a" stroke-width="6"/><path d="M0 40H600M0 48H600" stroke="#3b3760" stroke-width="5"/>`,
    spots: [
      { id: "poster", name: "Race poster", at: [20, 60, 150, 150], art: `<rect x="28" y="68" width="134" height="134" fill="#fff1c9" stroke="#8a5f34" stroke-width="5"/><text x="95" y="96" font-size="19" font-weight="900" text-anchor="middle" fill="#a8321f">WINNERS</text><g font-size="21" font-weight="900" fill="#14102b"><text x="42" y="126">1st: car 7</text><text x="42" y="155">2nd: car 4</text><text x="42" y="184">3rd: car 9</text></g>`, kind: "take", find: ["poster", "🏁 1st: 7, 2nd: 4, 3rd: 9"], text: "An old race poster. Car 7 came first. Car 4 came second. Car 9 came third.", once: "First: car 7. Second: car 4. Third: car 9." },
      { id: "box", name: "Toolbox", at: [20, 330, 160, 130], art: `<path d="M60 365v-22h80v22" stroke="#7a1f1f" stroke-width="10" fill="none"/><rect x="30" y="365" width="140" height="80" rx="8" fill="#e8443a" stroke="#7a1f1f" stroke-width="5"/><rect x="42" y="395" width="116" height="34" rx="4" fill="#ffe66b"/><text x="100" y="418" font-size="17" font-weight="900" text-anchor="middle" fill="#14102b">3rd 1st 2nd</text>`, gone: `<rect x="30" y="380" width="140" height="65" rx="8" fill="#e8443a" stroke="#7a1f1f" stroke-width="5"/><path d="M30 380l16-40h108l16 40z" fill="#7a1f1f"/>`, kind: "code", needs: ["poster", "A sticky note on the toolbox says: \"3rd, 1st, 2nd.\" Find the race poster first."], ask: "A sticky note on the toolbox says: \"3rd, 1st, 2nd.\" What is the code?", answer: "974", clue: "Look at the winners on the race poster. Start with the car that came third.", find: ["fuse", "🔌 Fuse"], text: "The toolbox opens. You found a fuse! It can turn the power back on.", once: "Only old screws are left." },
      { id: "power", name: "Power box", at: [190, 70, 120, 140], art: `<rect x="200" y="80" width="100" height="120" rx="8" fill="#8d97ab" stroke="#3b4256" stroke-width="5"/><path d="M256 98l-26 46h20l-8 38 32-50h-22z" fill="#ffc531" stroke="#3b4256" stroke-width="3"/>`, gone: `<rect x="200" y="80" width="100" height="120" rx="8" fill="#8d97ab" stroke="#3b4256" stroke-width="5"/><circle cx="250" cy="140" r="30" fill="#7dff9b"/><path d="M236 140l10 12 20-24" stroke="#14532d" stroke-width="7" fill="none"/>`, kind: "pick", needs: ["fuse", "The power is off. One fuse is missing."], ask: "The fuse fits! Now pick the switch that comes next: 2, 4, 6, 8, ...", options: ["10", "9", "12"], clue: "The numbers go up by 2 each time.", find: ["light", "💡 Lights on"], text: "Click! The lights come on. Now you can see what is making that noise.", once: "The power is on." },
      { id: "ghost", name: "Spooky ghost", at: [195, 270, 150, 190], art: `<path d="M205 450V340q0-60 62-60t62 60v110l-20-18-21 18-21-18-21 18-21-18z" fill="#f4f1ff" stroke="#b9aef0" stroke-width="5"/><circle cx="246" cy="345" r="12" fill="#14102b"/><circle cx="288" cy="345" r="12" fill="#14102b"/><ellipse cx="267" cy="382" rx="13" ry="18" fill="#14102b"/>`, gone: `<path d="M200 455q20-40 50-20t40 4 45 16z" fill="#f4f1ff" stroke="#b9aef0" stroke-width="4"/><ellipse cx="267" cy="415" rx="58" ry="22" fill="#3b4256"/><ellipse cx="267" cy="407" rx="58" ry="22" fill="#8d97ab"/><circle cx="267" cy="403" r="9" fill="#7dff9b"/>`, kind: "take", needs: ["light", "\"Woooo!\" It is too dark to look at that thing. Turn the lights on first."], find: ["beeps", "🤖 Long, short, short, long"], text: "You pull off the sheet. It's just a robot vacuum! It beeps at you: long, short, short, long.", once: "The robot vacuum beeps: long, short, short, long." },
      { id: "car", name: "Old race car", at: [350, 300, 230, 160], art: `<path d="M365 430v-40l40-12 34-46h90l28 46 16 12v40z" fill="#2f8bff" stroke="#123a75" stroke-width="5"/><path d="M420 378l26-36h34v36zM492 378v-36h30l22 36z" fill="#cfeaff"/><circle cx="410" cy="434" r="26" fill="#14102b"/><circle cx="410" cy="434" r="11" fill="#c3ccdb"/><circle cx="530" cy="434" r="26" fill="#14102b"/><circle cx="530" cy="434" r="11" fill="#c3ccdb"/><text x="470" y="414" font-size="28" font-weight="900" text-anchor="middle" fill="#fff">7</text>`, kind: "order", needs: ["beeps", "The horn has two buttons, long and short. You need the right pattern."], ask: "Honk the horn in the right pattern!", buttons: ["Long", "Short"], answer: ["Long", "Short", "Short", "Long"], clue: "Copy the robot's beeps.", find: ["remote", "📟 Door remote"], text: "HOOONK! Honk! Honk! HOOONK! The glove box pops open. There is the door remote!", once: "Nice old car. The glove box is empty." },
      { id: "door", name: "Garage door", at: [350, 60, 230, 220], art: `<rect x="360" y="70" width="210" height="205" fill="#5f5a80" stroke="#17152a" stroke-width="7"/><path d="M360 110h210M360 152h210M360 194h210M360 236h210" stroke="#17152a" stroke-width="4"/><circle cx="465" cy="255" r="9" fill="#ff3b3b"/>`, kind: "exit", needs: ["remote", "It's too heavy to lift. A little red light is blinking. It needs a remote."] }
    ] }
};
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function start(root, id, done, checkpoint, save) {
  const R = ROOMS[id], bag = [], solved = new Set(); let open = null, typed = [], options = [];
  let hints = Number.isSafeInteger(checkpoint?.hints) ? checkpoint.hints : 0;
  for (const key of Array.isArray(checkpoint?.solved) ? checkpoint.solved : []) {
    const spot = R.spots.find(s => s.id === key);
    if (spot?.find && !solved.has(key)) { solved.add(key); bag.push(spot.find); }
  }
  const remember = () => save?.({hints, solved:[...solved]});
  const has = k => Array.isArray(k) ? k.every(has) : bag.some(b => b[0] === k);
  const nextSpot = () => R.spots.find(s => !solved.has(s.id) && (!s.needs || has(s.needs[0])) && s.kind !== "exit") || R.spots.find(s => s.kind === "exit");
  const spotHtml = s => `${solved.has(s.id) && s.gone || s.art}<rect x="${s.at[0]}" y="${s.at[1]}" width="${s.at[2]}" height="${s.at[3]}" rx="16" class="hit"/>`;
  const bagHtml = () => bag.length ? bag.map(b => `<span>${esc(b[1])}</span>`).join("") : "<em>Tap things in the room to search them.</em>";
  function scene(focus) {
    root.innerHTML = `<div class="room"><svg viewBox="0 0 600 520" role="group" aria-label="${esc(R.name)}">${R.bg}${R.spots.map(s => `<g class="spot" role="button" tabindex="0" data-spot="${s.id}" aria-label="${esc(s.name)}"${solved.has(s.id) ? ` aria-disabled="true"` : ""}>${spotHtml(s)}</g>`).join("")}</svg></div>
      <div class="bag" aria-label="Things you found">${bagHtml()}</div><div id="say" class="note" aria-live="polite"></div>`;
    if (focus) root.querySelector(`[data-spot="${focus}"]`)?.focus({ preventScroll: true });
  }
  function paint() {
    for (const s of R.spots) {
      const g = root.querySelector(`[data-spot="${s.id}"]`);
      if (!g) continue;
      if (solved.has(s.id)) g.setAttribute("aria-disabled", "true"); else g.removeAttribute("aria-disabled");
      g.innerHTML = spotHtml(s);
    }
    const bagEl = root.querySelector(".bag");
    if (bagEl) bagEl.innerHTML = bagHtml();
  }
  function adopt(data) {
    if (!data || typeof data !== "object") return false;
    let changed = false, repaint = false;
    for (const key of Array.isArray(data.solved) ? data.solved : []) {
      const spot = R.spots.find(s => s.id === key);
      if (spot?.find && !solved.has(key)) { solved.add(key); bag.push(spot.find); changed = repaint = true; }
    }
    const h = Number.isSafeInteger(data.hints) ? data.hints : 0;
    if (h > hints) { hints = h; changed = true; }
    if (repaint) paint();
    return changed;
  }
  const say = html => { const el = root.querySelector("#say"); el.innerHTML = html; if (innerWidth < 950) el.scrollIntoView({ block: "nearest" }); };
  function solve(s) { if (!solved.has(s.id)) { solved.add(s.id); bag.push(s.find); } remember(); open = null; scene(s.id); say(`<p><b>${esc(s.text)}</b></p><p>You found: <b>${esc(s.find[1])}</b></p>`); }
  function panel(s, msg = "") {
    const body = { code: () => `<div class="typed" aria-label="Your code">${[0, 1, 2].map(i => `<b>${typed[i] ?? "_"}</b>`).join("")}</div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button data-type="${n}">${n}</button>`).join("")}</div>`,
      order: () => `<div class="typed small-typed">${s.answer.map((_, i) => `<b>${esc(typed[i] ?? "_")}</b>`).join("")}</div><div class="keys wide">${s.buttons.map(n => `<button data-type="${n}" class="k-${n.toLowerCase()}">${n}</button>`).join("")}</div>`,
      pick: () => `<div class="opts">${options.map(o => `<button class="opt" data-type="${esc(o)}">${esc(o)}</button>`).join("")}</div>`,
      grid: () => `<div class="squares" style="grid-template-columns:repeat(${s.cols},1fr)">${Array.from({ length: s.cols * s.rows }, (_, i) => `<button data-type="${i}" aria-label="Row ${Math.floor(i / s.cols) + 1}, square ${i % s.cols + 1}">${i ? "" : "☠️"}</button>`).join("")}</div>` }[s.kind]();
    say(`<p><b>${esc(s.ask)}</b></p>${msg ? `<p class="try">${esc(msg)}</p>` : ""}${body}${["code","order"].includes(s.kind) ? `<button class="btn plain small" data-type="undo" ${typed.length ? "" : "disabled"}>⌫ Undo</button>` : ""}`);
    if (innerWidth >= 950) root.querySelector("[data-type]")?.focus({preventScroll:true});
  }
  function tap(s) {
    typed = []; open = null;
    if (solved.has(s.id)) return say(`<p>${esc(s.once)}</p>`);
    if (s.needs && !has(s.needs[0])) return say(`<p>${esc(s.needs[1])}</p>`);
    if (s.kind === "exit") return done({ id, hints });
    if (s.kind === "take") return solve(s);
    open = s; if (s.kind === "pick") options = mix(s.options); panel(s);
  }
  function type(v) {
    const s = open; if (!s) return;
    if (v === "undo") { typed.pop(); return panel(s); }
    if (s.kind === "pick") return v === s.options[0] ? solve(s) : panel(s, `Not that one. Clue: ${s.clue}`);
    if (s.kind === "grid") return +v === s.answer ? solve(s) : panel(s, `Nothing here. Clue: ${s.clue}`);
    typed.push(v); if (typed.length < s.answer.length) return panel(s);
    const ok = typed.join() === [...s.answer].join(); typed = []; ok ? solve(s) : panel(s, `That's not it. Clue: ${s.clue}`);
  }
  function hint() { hints++; remember(); const s = nextSpot(); open = null; typed = []; say(`<p>💡 Try the <b>${esc(s.name.toLowerCase())}</b>.${s.clue ? ` ${esc(s.clue)}` : ""}</p>`); }
  root.onclick = e => { const a = e.target.closest("[data-spot]"), b = e.target.closest("[data-type]"); if (a) tap(R.spots.find(s => s.id === a.dataset.spot)); else if (b) type(b.dataset.type); };
  root.onkeydown = e => {
    const a = e.target.closest("[data-spot]");
    if (a && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tap(R.spots.find(s => s.id === a.dataset.spot)); }
    if (e.key === "Backspace" && ["code","order"].includes(open?.kind)) { e.preventDefault(); type("undo"); }
    if (open?.kind === "code" && /^[0-9]$/.test(e.key)) { e.preventDefault(); type(e.key); }
  };
  scene(); say(`<p>${esc(R.story)}</p>`);
  return { hint, adopt };
}
window.ESCAPE = { ROOMS, start };
})();
