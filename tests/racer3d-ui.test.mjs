import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const hud = read("../games3d/racer/hud.js");
const main = read("../games3d/racer/main.js");
const render = read("../games3d/racer/render.js");
const sim = read("../games3d/racer/sim.js");
const app = read("../app.js");
const style = read("../style.css");

test("the countdown number stays visible for the whole second of every count", () => {
  const pop = hud.match(/\.r3-count\.pop\{([^}]*)\}/);
  assert.ok(pop, "countdown pop rule exists");
  assert.match(pop[1], /opacity:\s*1/, "the popping number is opaque while shown");
  const dur = pop[1].match(/animation:\s*r3pop\s+([\d.]+)s/);
  assert.ok(dur, "countdown animation has an explicit duration");
  assert.ok(Number(dur[1]) >= 1, `countdown animation lasts at least one second (${dur[1]}s)`);
  const kf = hud.match(/@keyframes r3pop\{([\s\S]*?)\}\n/);
  assert.ok(kf, "r3pop keyframes exist");
  const stops = [...kf[1].matchAll(/(\d+)%\{([^}]*)\}/g)].map(m => ({ at: Number(m[1]), body: m[2] }));
  assert.ok(stops.length >= 3, "keyframes have several stops");
  for (const s of stops) {
    const op = s.body.match(/opacity:\s*([\d.]+)/);
    if (s.at >= 10 && op) assert.ok(Number(op[1]) >= 0.9, `countdown stays visible at ${s.at}% (opacity ${op[1]})`);
    if (s.at >= 10) assert.ok(!/opacity:\s*0(?:[;\s]|$)/.test(s.body), `countdown does not fade out at ${s.at}%`);
  }
  const last = stops[stops.length - 1];
  assert.ok(last.at === 100 && /opacity:\s*1/.test(last.body), "the number is still visible when the next count replaces it");
  assert.match(hud, /\.r3-count\{[^}]*opacity:\s*0/, "the empty countdown element stays hidden");
});

test("pause-panel goal ticks use their own class instead of the global .done badge", () => {
  assert.equal(/\$\{g\.done \? "done"/.test(hud), false, "goal items no longer reuse the .done class");
  assert.match(hud, /r3-goal-done/, "goal items use a scoped class");
  assert.match(hud, /\.r3-goals li\.r3-goal-done\{/, "the scoped class has its own style");
  assert.match(style, /\.done\{position:absolute/, "the global .done badge rule is untouched");
  assert.equal(/class="done"/.test(hud), false, "no bare .done class in the HUD");
});

test("the race uses the chosen circuit in the simulation, HUD, renderer and results", () => {
  assert.match(main, /const track = TRACKS\[args\.track\] \? args\.track : "city"/, "main reads the track from the menu");
  assert.equal(/const track = "city"/.test(main), false, "main no longer hardcodes the city track");
  assert.match(main, /createSim\(\{ track, wins, seed \}\)/, "sim is built for the chosen track");
  assert.match(main, /const nextGoal = goalsFor\(track, records\)/, "HUD goal comes from the chosen track");
  assert.match(main, /goalsFor\(track, records, \{/, "pause goals come from the chosen track");
  assert.match(main, /track, place, time: timeR/, "the result carries its track");
  assert.equal(/const PAR = \[/.test(main), false, "the old shared 2D par list is gone");
  assert.match(main, /import \{ goalsFor, recordOf, merge3DRecord, medalFor \} from "\.\/goals\.js"/);
  assert.match(hud, /\$\{course\.name\}/, "HUD shows the circuit name from the course");
  assert.equal(/Neon City/.test(hud), false, "HUD no longer hardcodes Neon City");
  assert.match(hud, /sim\.phys/, "speed and gears scale with the circuit physics");
  assert.match(render, /const track = sim\.track \|\| "city"/, "renderer picks the theme from the simulation");
  assert.match(render, /const TH = THEMES\[track\] \|\| THEMES\.city/);
  for (const t of ["city", "desert", "space"]) assert.match(render, new RegExp(`\\b${t}: \\{`), `renderer has a ${t} theme`);
  assert.equal(/Neon City/.test(render), false, "renderer has no hardcoded city name");
  assert.match(render, /SKY_FRAG\.city, SKY_FRAG\.desert, SKY_FRAG\.space|SKY_FRAG\[track\]/, "each circuit has its own sky");
  assert.match(render, /course\.bank/, "renderer banks the road, cars and camera with the circuit");
  for (const t of ["city", "desert", "space"]) assert.match(sim, new RegExp(`\\b${t}: \\{`), `sim defines the ${t} circuit`);
});

test("the renderer fades rivals that sit behind the player on the chase camera", () => {
  assert.match(sim, /export const rivalFade/, "the fade curve is a pure exported helper");
  assert.match(render, /import \{ PHYS, rivalFade \} from "\.\/sim\.js"/);
  assert.match(render, /const rivalFadeAt = \(r, fx, fz, rx, rz\) => \{/, "renderer measures a rival against the chase camera");
  assert.match(render, /return rivalFade\(dx \* fx \+ dz \* fz, dx \* rx \+ dz \* rz\)/, "renderer fades rivals in the camera's forward corridor");
  assert.match(render, /m\.opacity = fade; m\.transparent = fade < 0\.999/, "car materials fade out");
  assert.match(render, /car\.group\.visible = fade > 0\.03/, "fully faded rivals are skipped");
  assert.match(render, /dummy\.scale\.setScalar\(fade > 0\.03 \? 1 : 0\.001\)/, "wheels and shadows fade with the body");
  assert.match(render, /1\.7 \* hf/, "rival light halos fade too");
});

test("the terrain meets the runoff edge with no gap", () => {
  assert.equal(/by - 0\.12/.test(render), false, "the old terrain drop that left a gap is gone");
  assert.match(render, /by - 0\.3 \+ bankLift\(bi, x, z\) - TH\.ground\.drop/, "terrain sits just under the road edge and follows banking");
  assert.match(render, /0\.02, s => -0\.45 \+ Math\.tan\(bankAt\(s\)\)/, "the runoff outer edge sinks below the terrain on both sides of a banked road");
  assert.match(render, /S\.ys\[k\] - 0\.35 \+ bankLift\(k, x, z\)/, "terrain near another road section is clamped below it");
  assert.match(render, /const lift = -Math\.tan\(S\.bank\[k\]\) \* off \* blend|return -Math\.tan\(S\.bank\[k\]\) \* off \* blend/, "terrain height follows the banking under the road edge");
});

test("the 3D canvas fills the height left by the header and clock at 1366x650", () => {
  const r3 = hud.match(/\.r3\{([^}]*)\}/);
  assert.ok(r3, ".r3 rule exists");
  const h = r3[1].match(/height:min\(calc\(100dvh - (\d+)px\),(\d+)px\)/);
  assert.ok(h, ".r3 uses the viewport height formula");
  assert.equal(Number(h[1]), 116, "header + quit bar + margins are 116px total");
  assert.ok(Number(h[2]) >= 600, "the cap no longer stops the canvas at 560px");
  assert.equal(/146px/.test(r3[1]), false, "the old height formula is gone");
  assert.match(style, /\.top\{display:flex/, "the quit header remains above the stage");
  assert.match(app, /header\?\.insertAdjacentHTML\("beforeend", `<div class="game-time"><span data-clock/, "the play clock stays in the header");
});

test("the menu and results show 3D targets and 3D bests when the 3D game runs", () => {
  assert.match(app, /function raceMenu\(\) \{\s*const threeD = GAMES3D\.supported\(\);/, "menu checks whether 3D is available");
  assert.match(app, /const best = threeD \? rec\.best3d : rec\.best, target = threeD \? t\.par3d : t\.par\[0\]/, "menu picks the best and target for the mode actually played");
  assert.match(app, /RACE\.goalsFor\(k, db\.races, null, threeD\)/, "menu goal labels follow the mode");
  assert.match(app, /Three real 3D circuits/, "menu tells the player in plain words about the 3D circuits");
  assert.match(app, /const finishRace = \(threeD, r\) =>/, "results know which mode finished");
  assert.match(app, /const best = threeD \? r\.record\.best3d : r\.record\.best/, "results show the best for the mode that was played");
  assert.match(app, /RACE\.goalsFor\(r\.track, db\.races, null, threeD\)/, "results goal labels follow the mode");
  assert.match(app, /done: r => finishRace\(true, r\)/, "3D finishes report as 3D");
  assert.match(app, /RACE\.start\(root, \{ \.\.\.opts, done: r => finishRace\(false, r\) \}\)/, "the 2D fallback reports as 2D");
  assert.match(app, /const opts = \{ track, paint, sound, records:db\.races/, "the chosen track reaches the 3D game");
});

test("the live race feeds the driver input as a function so every physics substep reads fresh controls", () => {
  assert.match(main, /const readInput = \(\) => \(\{/, "input is read through a function");
  assert.match(main, /sim\.step\(dt, readInput\)/, "the simulation evaluates input per substep");
  assert.match(sim, /const dynamic = typeof input === "function"/);
  assert.match(sim, /tick\(SUB, dynamic \? input\(\) : input\)/);
});
