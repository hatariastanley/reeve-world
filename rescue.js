(() => {
"use strict";
const bays = [
  ["Beacon Bay", ["...#..", ".#..R.", ".#.#..", "...##.", ".##...", "H....."]],
  ["The Narrows", [".R..#.", ".##.~R", "..~.#.", ".#~.#.", ".#..~.", "H..#.."]],
  ["Storm Point", ["R.~..R", ".##~#.", "..~.~.", ".#.#~.", ".R.#..", "..H..#"]],
  ["Last light", ["..R.#.", ".#.~.R", "R##~#.", "..~...", "~#.#~#", ".R..H."]]
];
const coord = p => "ABCDEF"[p % 6] + (1 + Math.floor(p / 6));
const step = (p, q) => Math.abs(p % 6 - q % 6) + Math.abs(Math.floor(p / 6) - Math.floor(q / 6)) === 1;
function chart(index) {
  const [name, rows] = bays[index], map = rows.join(""), home = map.indexOf("H");
  const targets = [...map].flatMap((c, i) => c === "R" ? [i] : []);
  const cost = p => map[p] === "~" ? 3 : 1;
  const next = p => [p-6,p+1,p+6,p-1].filter(q => map[q] && map[q] !== "#" && step(p,q));
  function route(pos, pending) {
    const queue = [{pos, pending, fuel:0, path:[]}], visited = new Set();
    while (queue.length) {
      queue.sort((a,b) => b.fuel - a.fuel);
      const s = queue.pop(), key = `${s.pos}:${s.pending}`;
      if (visited.has(key)) continue;
      if (!s.pending.length && s.pos === home) return s;
      visited.add(key);
      for (const q of next(s.pos)) queue.push({pos:q, pending:s.pending.filter(i => i !== q), fuel:s.fuel+cost(q), path:[...s.path,q]});
    }
  }
  const best = route(home, targets).fuel;
  return {name, map, home, targets, cost, next, route, best, tank:best + [6,4,3,2][index]};
}
const art = {
  "#": `<path fill="#61d5c2" d="M6 42Q10 12 44 8T93 43L85 76Q54 99 15 77Z"/><path fill="#f8d894" d="M12 46Q15 22 45 15L72 20Q102 61 67 78L38 82Q7 75 12 46"/><path fill="#318865" d="M17 51 34 24 59 20 80 45 68 69 43 75 25 65"/><path fill="#74b965" d="m25 47 20-23 26 22-21 14Z"/><path fill="#d4efa2" d="m35 36 10-12 13 11-8-1-5 6Z"/>`,
  R:`<circle cx="50" cy="50" r="36" fill="none" stroke="#092642" stroke-width="22"/><circle cx="50" cy="50" r="35" fill="none" stroke="white" stroke-width="17"/><circle cx="50" cy="50" r="35" fill="none" stroke="#ff6336" stroke-width="18" stroke-dasharray="27.49 27.49"/>`,
  H:`<path fill="#ffd166" d="M15 38 50 8 85 38V85H15Z"/><path fill="#092642" d="M33 44H43V56H57V44H67V77H57V65H43V77H33Z"/>`,
  "~":`<path stroke="#b4ecff" fill="none" stroke-width="6" d="M10 42Q20 14 36 36T65 31T90 33M10 64Q20 36 36 58T65 53T90 55"/>`
};
function start(root, db, save) {
  let level, bay, log, hint;
  if (!Array.isArray(db.rescues)) db.rescues = [];
  function reset(i) {
    level = i; bay = chart(i);
    log = [{pos:bay.home, pending:bay.targets, fuel:bay.tank}];
    hint = null;
    draw();
  }
  function draw() {
    const {pos,pending,fuel} = log.at(-1), done = !pending.length && pos === bay.home;
    const spent = bay.tank - fuel, possible = bay.route(pos,pending);
    if (done && (!Number.isInteger(db.rescues[level]) || spent < db.rescues[level])) {
      db.rescues[level] = spent; save();
    }
    const message = done ? `Crew safe! You used ${spent} fuel. ${spent === bay.best ? "That’s the most efficient route!" : `Can you do it in ${bay.best}?`}`
      : possible.fuel > fuel ? `You need at least ${possible.fuel} more fuel to finish from here. Undo a move or restart.`
      : hint != null ? `Steer to ${coord(hint)}. The shortest route from here costs ${possible.fuel} fuel.`
      : pending.length ? `Pick up ${pending.length === 1 ? "the last swimmer" : `all ${pending.length} swimmers`}, then return to base ${coord(bay.home)}.` : `Everyone aboard! Return to ${coord(bay.home)}.`;
    const cells = [...bay.map].map((c,i) => {
      if (c === "R" && !pending.includes(i)) c = ".";
      const move = !done && bay.next(pos).includes(i) && fuel >= bay.cost(i);
      const label = i === pos ? "Boat" : ({"#":"Island",R:"Swimmer",H:"Base","~":"Waves",".":"Water"})[c];
      const icon = i === pos ? `<img src="icons/rescue.svg" alt="">` : art[c] ? `<svg viewBox="0 0 100 100" aria-hidden="true">${art[c]}</svg>` : log.some(s => s.pos === i) ? "•" : "";
      return `<button data-cell="${i}" aria-label="${coord(i)} ${label}${move ? `, ${bay.cost(i)} fuel` : ""}" ${move ? "" : "disabled"} class="${hint === i ? "suggest" : ""} ${c === "~" ? "surf" : ""}">${icon}</button>`;
    }).join("");
    root.innerHTML = `<div class="sea-tabs">${bays.map(([n],i) => `<button data-bay="${i}" aria-pressed="${i===level}">${db.rescues[i] ? "✓ " : ""}${n}</button>`).join("")}</div>
      <div class="sea-console"><div class="sea-chart"><div>${[..."ABCDEF"].map(c=>`<b>${c}</b>`).join("")}</div><aside>${[..."123456"].map(c=>`<b>${c}</b>`).join("")}</aside><div class="sea-water">${cells}</div></div>
      <div class="sea-log"><h2>${bay.name}</h2><strong>Fuel ${fuel} / ${bay.tank}</strong><meter min="0" max="${bay.tank}" value="${fuel}" aria-label="Fuel"></meter>
      <p role="status">${message}</p>
      ${done ? `<button class="btn" data-act="next">${level === bays.length-1 ? "Back to Beacon Bay" : "Next rescue"}</button>` : `<p>Tap a lit square or use arrow keys. Water costs 1 fuel. Waves cost 3. Sail around islands.</p>`}
      <div class="sea-controls"><button data-act="undo" ${log.length===1 ? "disabled" : ""}>Undo</button><button data-act="reset">Restart</button>${done ? "" : `<button data-act="hint">Hint</button>`}</div>
      <small>Best fuel used: ${Number.isInteger(db.rescues[level]) ? db.rescues[level] : "—"} · Goal: ${bay.best}</small></div></div>`;
  }
  function move(q) {
    const s = log.at(-1);
    if (!root.querySelector(`[data-cell="${q}"]:enabled`)) return;
    log.push({pos:q,pending:s.pending.filter(i=>i!==q),fuel:s.fuel-bay.cost(q)});
    hint = null; draw();
  }
  root.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    const {cell,bay:index,act} = b.dataset;
    if (index != null) return reset(+index);
    if (cell != null) return move(+cell);
    if (act === "reset") return reset(level);
    if (act === "next") return reset((level+1)%bays.length);
    const s = log.at(-1);
    hint = act === "hint" ? bay.route(s.pos,s.pending).path[0] : null;
    if (act === "undo" && log.length>1) log.pop();
    draw();
  };
  const steer = e => {
    const delta = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-6, ArrowDown:6}[e.key];
    if (!delta || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); move(log.at(-1).pos+delta);
  };
  window.addEventListener("keydown",steer);
  reset(0);
  return () => window.removeEventListener("keydown",steer);
}
window.RESCUE = {start,chart};
})();
