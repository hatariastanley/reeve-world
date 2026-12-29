const CSS = `
.r3{position:relative;width:100%;height:min(calc(100dvh - 116px),640px);min-height:300px;border:4px solid #6d5fb3;border-radius:22px;background:#07051a;overflow:hidden;font-family:Nunito,system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none}
.r3 canvas.r3-canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.r3-hud{position:absolute;inset:0;pointer-events:none;font-weight:900;color:#fff}
.r3-tl{position:absolute;left:10px;top:10px;display:flex;flex-direction:column;gap:5px;align-items:flex-start}
.r3-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border-radius:99px;background:rgba(9,7,26,.78);border:1px solid rgba(255,255,255,.14);font-size:.9rem;line-height:1.25;text-shadow:0 1px 2px #000;white-space:nowrap}
.r3-pos{font-size:1.02rem;color:#c6ff4a}
.r3-goal{position:absolute;left:50%;top:10px;transform:translateX(-50%);max-width:42%;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center}
.r3-goal b{font-size:.62rem;letter-spacing:.12em;text-transform:uppercase;color:#ffd23a;background:rgba(9,7,26,.78);padding:2px 9px;border-radius:99px;border:1px solid rgba(255,210,58,.35);white-space:nowrap}
.r3-goal span{font-size:.8rem;background:rgba(9,7,26,.72);padding:3px 10px;border-radius:10px;line-height:1.22;text-shadow:0 1px 2px #000}
.r3-tr{position:absolute;right:10px;top:10px;background:rgba(9,7,26,.9);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:4px}
.r3-map{display:block;width:150px;height:104px}
.r3-bl{position:absolute;left:12px;bottom:12px;display:flex;flex-direction:column;gap:6px}
.r3-turbo{background:rgba(9,7,26,.78);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:6px 10px;display:flex;flex-direction:column;gap:4px;min-width:156px}
.r3-tlabel{font-size:.66rem;letter-spacing:.12em;color:#9fb2ff;display:flex;justify-content:space-between;gap:8px}
.r3-pips{display:flex;gap:3px}
.r3-pips i{flex:1;height:8px;border-radius:3px;background:#2b2450}
.r3-pips i.on{background:#33f0ff}
.r3-pips i.full{background:#c6ff4a;box-shadow:0 0 8px #c6ff4a}
.r3-turbo.ready{border-color:#c6ff4a}
.r3-br{position:absolute;right:14px;bottom:12px;text-align:right;background:rgba(9,7,26,.72);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:5px 12px;min-width:108px}
.r3-speed b{font:400 1.65rem/1 Bungee,sans-serif;color:#fff;text-shadow:0 0 12px rgba(51,240,255,.6)}
.r3-speed small{font-size:.68rem;color:#9fb2ff;margin-left:3px}
.r3-gear{font-size:.66rem;color:#ffd23a;letter-spacing:.1em}
.r3-count{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%);font:400 5.4rem/1 Bungee,sans-serif;color:#c6ff4a;text-shadow:0 0 26px rgba(198,255,74,.7),4px 4px 0 #14102b;opacity:0;white-space:nowrap}
.r3-count.pop{opacity:1;animation:r3pop 1s ease-out both}
@keyframes r3pop{0%{opacity:0;transform:translate(-50%,-50%) scale(1.6)}10%{opacity:1;transform:translate(-50%,-50%) scale(1)}92%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:1;transform:translate(-50%,-50%) scale(.94)}}
.r3-flash{position:absolute;inset:0;pointer-events:none;transition:opacity .2s;opacity:0;background:radial-gradient(circle at 50% 62%, rgba(51,240,255,.32), rgba(51,240,255,0) 62%)}
.r3-flash.on{opacity:1}
.r3-pause{position:absolute;inset:0;display:grid;place-items:center;background:rgba(7,5,22,.74);pointer-events:auto}
.r3-pause[hidden]{display:none}
.r3-card{background:#151033;border:3px solid #6d5fb3;border-radius:20px;padding:14px 20px;max-width:min(420px,86%);text-align:center;box-shadow:0 18px 50px #000a}
.r3-card h2{font:400 1.5rem/1.1 Bungee,sans-serif;color:#c6ff4a;margin:0 0 4px}
.r3-card p{margin:4px 0 6px;font-size:.86rem;color:#d9d2ff}
.r3-goals{list-style:none;margin:6px 0;padding:0;display:grid;gap:3px;text-align:left;font-size:.8rem;font-weight:800}
.r3-goals li{display:flex;gap:6px;align-items:center;color:#cfc8f5}
.r3-goals li.r3-goal-done{color:#c6ff4a}
.r3-keys{font-size:.7rem;color:#a99fd6;margin:5px 0 9px}
.r3-resume{min-height:42px;padding:7px 22px;border-radius:14px;border:3px solid #14102b;background:#c6ff4a;color:#14102b;font:900 1rem Nunito,sans-serif;cursor:pointer}
.r3-finish{position:absolute;left:0;right:0;top:0;display:flex;justify-content:center;align-items:flex-start;padding-top:54px;pointer-events:none;opacity:0;transition:opacity .2s}
.r3-finish.on{opacity:1}
.r3-finish div{text-align:center;background:rgba(9,7,26,.78);border:3px solid #c6ff4a;border-radius:18px;padding:7px 24px;box-shadow:0 0 28px rgba(198,255,74,.35)}
.r3-finish b{display:block;font:400 1.75rem/1.05 Bungee,sans-serif;color:#c6ff4a;text-shadow:3px 3px 0 #14102b}
.r3-finish span{font-size:.88rem;color:#fff}
.r3-pausebtn{position:absolute;right:10px;top:136px;width:34px;height:34px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(9,7,26,.78);color:#fff;font-size:.9rem;pointer-events:auto;cursor:pointer;display:grid;place-items:center;padding:0}
.r3-pausebtn svg{display:block;width:14px;height:14px;fill:currentColor}
.r3-touch{display:none}
@media (max-width:620px){
  .r3-tl{gap:3px;left:8px;top:8px}
  .r3-pill{font-size:.72rem;padding:2px 8px}
  .r3-pos{font-size:.82rem}
  .r3-goal{left:auto;right:8px;top:8px;transform:none;max-width:54%;align-items:flex-end;text-align:right}
  .r3-goal b{font-size:.54rem;padding:2px 7px}
  .r3-goal span{font-size:.68rem;padding:2px 7px}
  .r3-tr{display:none}
  .r3-count{font-size:4rem}
  .r3-finish{padding-top:112px}
  .r3-finish b{font-size:1.35rem}
  .r3-finish span{font-size:.76rem}
  .r3-card{padding:12px 14px}
}
@media (pointer:coarse){
  .r3-touch{display:block}
  .r3-pad{position:absolute;width:60px;height:60px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(9,7,26,.55);color:#fff;font:900 1.3rem Nunito,sans-serif;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;display:grid;place-items:center;padding:0}
  .r3-pad.down{background:rgba(198,255,74,.55);color:#14102b}
  .r3-pad.left{left:12px;bottom:82px}.r3-pad.right{left:80px;bottom:82px}
  .r3-pad.brake{right:96px;bottom:82px;font-size:.68rem}.r3-pad.turbo{right:16px;bottom:82px;font-size:.62rem;background:rgba(255,138,42,.5)}
  .r3-bl{bottom:152px}.r3-br{bottom:152px}
  .r3-tr{top:auto;bottom:152px}
  .r3-pausebtn{top:auto;bottom:152px;right:172px}
}
`;

const ORDINAL = n => ["1st", "2nd", "3rd", "4th", "5th", "6th"][n - 1] || `${n}th`;
export const PAUSE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="5" height="18" rx="1.4"/><rect x="14" y="3" width="5" height="18" rx="1.4"/></svg>`;

export function createHud(root, sim, opts = {}) {
  const course = sim.course, S = course.samples;
  const pips = Array.from({ length: 8 }, () => "<i></i>").join("");
  const wrap = document.createElement("div");
  wrap.className = "r3";
  wrap.innerHTML = `
    <canvas class="r3-canvas" aria-label="3D Turbo Racer. Steer with the arrow keys or A and D, hold Down or S to brake, press Space for turbo, press P to pause, or drag on the road to steer and pull down to brake." role="img"></canvas>
    <div class="r3-hud">
      <div class="r3-tl">
        <span class="r3-pill r3-track">${course.name}</span>
        <span class="r3-pill r3-pos">🏁 6th / 6</span>
        <span class="r3-pill r3-lap">LAP 1/${sim.laps}</span>
        <span class="r3-pill r3-time">⏱ 0.0</span>
      </div>
      <div class="r3-goal"><b id="r3-goal-label">Goal</b><span id="r3-tip" role="status" aria-live="polite">Get ready!</span></div>
      <div class="r3-tr"><canvas class="r3-map" width="300" height="208" aria-label="Track map"></canvas></div>
      <button class="r3-pausebtn" type="button" aria-label="Pause race" aria-pressed="false">${PAUSE_ICON}</button>
      <div class="r3-bl">
        <div class="r3-turbo"><div class="r3-tlabel"><span>TURBO</span><span class="r3-tstate">0 / 8</span></div><div class="r3-pips">${pips}</div></div>
      </div>
      <div class="r3-br">
        <div class="r3-speed"><b>0</b><small>km/h</small></div>
        <div class="r3-gear">GEAR 1</div>
      </div>
      <div class="r3-count" aria-live="polite"></div>
      <div class="r3-flash"></div>
      <div class="r3-finish"><div><b>FINISH!</b><span></span></div></div>
      <div class="r3-pause" hidden role="dialog" aria-modal="true" aria-labelledby="r3-pause-title">
        <div class="r3-card">
          <h2 id="r3-pause-title">Paused</h2>
          <p>Race clock frozen. Goals for ${course.name}:</p>
          <ul class="r3-goals"></ul>
          <div class="r3-keys">← → steer · ↓ brake · Space turbo · P resume · drag on road to steer</div>
          <button class="r3-resume" type="button">Resume race</button>
        </div>
      </div>
    </div>
    <div class="r3-touch" aria-hidden="true">
      <button class="r3-pad left" data-pad="l" type="button" aria-label="Steer left">◀</button>
      <button class="r3-pad right" data-pad="r" type="button" aria-label="Steer right">▶</button>
      <button class="r3-pad brake" data-pad="brake" type="button" aria-label="Brake">BRAKE</button>
      <button class="r3-pad turbo" data-pad="turbo" type="button" aria-label="Turbo">TURBO</button>
    </div>`;
  const style = document.createElement("style");
  style.textContent = CSS;
  root.appendChild(style);
  root.appendChild(wrap);
  const q = sel => wrap.querySelector(sel);
  const canvas = q(".r3-canvas"), map = q(".r3-map"), mctx = map.getContext("2d");
  const el = { pos: q(".r3-pos"), lap: q(".r3-lap"), time: q(".r3-time"), tip: q("#r3-tip"), goalLabel: q("#r3-goal-label"), count: q(".r3-count"), flash: q(".r3-flash"), finish: q(".r3-finish"), pause: q(".r3-pause"), pauseBtn: q(".r3-pausebtn"), resume: q(".r3-resume"), goals: q(".r3-goals"), turbo: q(".r3-turbo"), tstate: q(".r3-tstate"), pips: [...wrap.querySelectorAll(".r3-pips i")], kmh: q(".r3-speed b"), gear: q(".r3-gear") };
  let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
  for (let i = 0; i < course.count; i++) { minx = Math.min(minx, S.xs[i]); maxx = Math.max(maxx, S.xs[i]); minz = Math.min(minz, S.zs[i]); maxz = Math.max(maxz, S.zs[i]); }
  const pad = 10, mw = map.width, mh = map.height, sc = Math.min((mw - pad * 2) / (maxx - minx), (mh - pad * 2) / (maxz - minz));
  const mapX = x => pad + (x - minx) * sc, mapY = z => mh - pad - (z - minz) * sc;
  const last = { pos: "", lap: "", time: "", tip: "", kmh: -1, gear: -1, fuel: -1, pct: -1, count: "", flash: false, tstate: "", goal: "" };

  function drawMap() {
    mctx.clearRect(0, 0, mw, mh);
    mctx.lineJoin = "round"; mctx.lineCap = "round";
    mctx.beginPath();
    for (let i = 0; i <= course.count; i += 4) {
      const j = i % course.count, x = mapX(S.xs[j]), y = mapY(S.zs[j]);
      if (i === 0) mctx.moveTo(x, y); else mctx.lineTo(x, y);
    }
    mctx.closePath();
    mctx.strokeStyle = "rgba(20,16,43,.95)"; mctx.lineWidth = 9; mctx.stroke();
    mctx.strokeStyle = "rgba(109,95,179,.95)"; mctx.lineWidth = 4.5; mctx.stroke();
    mctx.strokeStyle = "rgba(255,62,165,.65)"; mctx.lineWidth = 1.2; mctx.stroke();
    const s0 = course.pointAt(0, 0);
    mctx.fillStyle = "#f4f1ff";
    mctx.fillRect(mapX(s0.x) - 2, mapY(s0.z) - 2, 4, 4);
    for (const it of sim.items) {
      if (it.kind === "star" && it.collectedLap !== sim.player.lapsCompleted) {
        mctx.fillStyle = "rgba(255,225,90,.55)";
        mctx.fillRect(mapX(S.xs[Math.floor(it.s / course.ds) % course.count]) - 1, mapY(S.zs[Math.floor(it.s / course.ds) % course.count]) - 1, 2, 2);
      }
    }
    for (const r of sim.rivals) {
      mctx.beginPath(); mctx.arc(mapX(r.x), mapY(r.z), 3.4, 0, 7);
      mctx.fillStyle = r.paint; mctx.fill();
      mctx.strokeStyle = "rgba(0,0,0,.65)"; mctx.lineWidth = 1; mctx.stroke();
    }
    const p = sim.player;
    mctx.beginPath(); mctx.arc(mapX(p.x), mapY(p.z), 4.6, 0, 7);
    mctx.fillStyle = "#c6ff4a"; mctx.fill();
    mctx.strokeStyle = "#fff"; mctx.lineWidth = 1.6; mctx.stroke();
  }

  function setText(key, node, txt) { if (last[key] !== txt) { last[key] = txt; node.textContent = txt; } }
  function update(dt, info) {
    const p = sim.player;
    setText("pos", el.pos, `🏁 ${ORDINAL(p.place)} / 6`);
    setText("lap", el.lap, `LAP ${p.lap}/${sim.laps}`);
    setText("time", el.time, `⏱ ${p.time.toFixed(1)}`);
    const top = sim.phys ? sim.phys.TOP : 46;
    const kmh = Math.round(clamp01(p.speed / top) * 280);
    if (kmh !== last.kmh) { last.kmh = kmh; el.kmh.textContent = String(kmh); }
    const rate = p.speed / top;
    const gear = rate < 0.2 ? 1 : rate < 0.37 ? 2 : rate < 0.54 ? 3 : rate < 0.72 ? 4 : rate < 0.87 ? 5 : 6;
    if (gear !== last.gear) { last.gear = gear; el.gear.textContent = `GEAR ${gear}${p.boost > 0 ? " · BOOST" : ""}`; }
    const fuel = p.fuel;
    if (fuel !== last.fuel) {
      last.fuel = fuel;
      el.pips.forEach((pip, i) => { pip.classList.toggle("on", i < fuel); pip.classList.toggle("full", fuel >= 8); });
      el.turbo.classList.toggle("ready", fuel >= 8);
      el.tstate.textContent = fuel >= 8 ? "READY!" : `${fuel} / 8`;
    }
    if (info.tip && info.tip !== last.tip) { last.tip = info.tip; el.tip.textContent = info.tip; }
    if (info.goal && info.goal !== last.goal) { last.goal = info.goal; el.goalLabel.textContent = info.goal; }
    if (info.flash !== last.flash) { last.flash = info.flash; el.flash.classList.toggle("on", info.flash); }
    drawMap();
  }
  function setCountdown(txt, pop) {
    if (last.count === txt) return;
    last.count = txt;
    el.count.textContent = txt;
    el.count.classList.remove("pop");
    if (txt) { void el.count.offsetWidth; el.count.classList.add("pop"); }
  }
  function showFinish(html) { el.finish.querySelector("span").innerHTML = html; el.finish.classList.add("on"); }
  function hideFinish() { el.finish.classList.remove("on"); }
  function setPaused(on) { el.pause.hidden = !on; el.pauseBtn.setAttribute("aria-pressed", String(on)); el.pauseBtn.setAttribute("aria-label", on ? "Resume race" : "Pause race"); }
  function renderGoals(goals) {
    el.goals.innerHTML = goals.map(g => `<li class="${g.done ? "r3-goal-done" : ""}"><b>${g.done ? "✓" : "○"}</b><span>${g.label}</span></li>`).join("");
  }
  function dispose() {
    style.remove();
    wrap.remove();
  }
  return { canvas, wrap, el, update, setCountdown, showFinish, hideFinish, setPaused, renderGoals, dispose };
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
