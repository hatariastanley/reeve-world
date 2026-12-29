import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const hud = read("../games3d/racer/hud.js");
const main = read("../games3d/racer/main.js");
const render = read("../games3d/racer/render.js");
const textures = read("../games3d/racer/textures.js");
const sim = read("../games3d/racer/sim.js");
const goals = read("../games3d/racer/goals.js");
const audio = read("../games3d/racer/audio.js");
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
  assert.match(main, /pauseGoalsFor\(track, records, p\)/, "pause goals come from the chosen track");
  assert.match(main, /finish3DResult\(track, records, live/, "the result carries its track");
  assert.match(goals, /track, place: live\.place, time,/, "the result carries its track");
  assert.equal(/const PAR = \[/.test(main), false, "the old shared 2D par list is gone");
  assert.match(main, /import \{ goalsFor, recordOf, finish3DResult, pauseGoalsFor, medalFor \} from "\.\/goals\.js"/);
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
  assert.match(render, /const ws = fade > 0\.03 \? 1 : 0\.001;/, "wheels fade with the body");
  assert.match(render, /dummy\.scale\.set\(\(lx < 0 \? -1 : 1\) \* ws, ws, ws\)/, "mirrored wheels keep the fade scale");
  assert.match(render, /dummy\.scale\.setScalar\(fade > 0\.03 \? 1 : 0\.001\)/, "shadow blobs fade with the body");
  assert.match(render, /headSize \* hf/, "rival headlight halos fade too");
  assert.match(render, /tailSize \* hf/, "rival tail halos fade too");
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
  assert.match(app, /function raceMenu\(\) \{\s*const threeD = GAMES3D\.available\("race"\);/, "menu checks whether 3D is available");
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
  assert.match(main, /sim\.step\(step, readInput\)/, "the simulation evaluates input per substep");
  assert.match(sim, /const dynamic = typeof input === "function"/);
  assert.match(sim, /tick\(SUB, dynamic \? input\(\) : input\)/);
});

test("city facades have real material, shop windows, cornices and rooftop detail", () => {
  assert.match(render, /MeshStandardMaterial\(\{ color: 0x6a6f9a/, "facades use a visible base material");
  assert.match(render, /float cornice = smoothstep\(vTopY - 0\.95/, "every building gets a cornice band");
  assert.match(render, /float trim = smoothstep\(0\.11, 0\.16, f\.x\)/, "windows get visible frames and sills");
  assert.match(render, /map: T\.shop, vertexColors: true/, "ground-floor shop windows are textured");
  assert.match(render, /rooftop clutter/, "rooftops carry tanks, plant boxes and antenna masts");
  assert.match(textures, /T\.shop = tex\(c, false, false, aniso\)/, "the shopfront texture is mipmapped and anisotropic");
});

test("the road shows asphalt texture, lane wear and, in the desert, sand and rubber", () => {
  assert.match(render, /roadMat\.onBeforeCompile = shader =>/, "road material carries a wear shader");
  assert.match(render, /float trackL = smoothstep\(0\.30, 0\.16/, "tyre wear bands follow the lanes");
  assert.match(render, /float skid = smoothstep\(0\.82, 0\.97/, "rubber skid marks darken the tarmac");
  assert.match(render, /float sandMask = smoothstep/, "desert sand drifts over the tarmac edges");
  assert.match(render, /const sandAmt = track === "desert" \? "1\.0" : "0\.0"/, "only the desert gets sand");
  assert.match(textures, /#2a2c3c/, "asphalt texture is no longer near black");
});

test("textures set anisotropy and mip levels, and kerbs use a mipmapped stripe texture", () => {
  assert.match(textures, /t\.anisotropy = aniso;/, "canvas textures take anisotropy");
  assert.match(textures, /LinearMipmapLinearFilter/, "mip levels are set explicitly");
  assert.match(render, /const maxAniso = Math\.min\(8, renderer\.capabilities\.getMaxAnisotropy\(\)\)/, "renderer passes its max anisotropy");
  assert.match(render, /T\.kerb = makeKerbTexture\(TH\.kerb\.cols\[0\], TH\.kerb\.cols\[1\], maxAniso\)/, "kerbs are textured");
  assert.match(render, /\(s, u\) => \[u, s \/ 8\.4\], 2\.2, side < 0/, "kerb strips are subdivided along the bend");
  assert.match(render, /const segs = Math\.max\(1, Math\.ceil\(L \/ stepM\)\)/, "ribbons sample the course at arbitrary s");
  assert.match(render, /polygonOffsetFactor: -4, polygonOffsetUnits: -4/, "lane markings keep their depth offset");
});

test("headlight beams start narrow at the lamp, close halos fade and rivals stay dim unless braking", () => {
  assert.match(render, /c\.rotateX\(-Math\.PI \/ 2\);\s*\n\s*c\.translate\(sx \* 0\.56, 0\.64, 2\.3 \+ 5\.5\)/, "beams widen ahead of the car instead of pooling on it");
  assert.match(render, /smoothstep\(0\.0, 0\.22, vT\)/, "beams fade in at the lamp");
  assert.match(render, /vFade = smoothstep\(3\.5, 13\.0, d\)/, "halos fade when the camera gets close");
  assert.match(render, /c\.brake \? 1\.55 : 0\.14/, "rival tail lights are dim unless braking");
  assert.match(render, /b \? 2\.2 : 0\.32/, "rival tail halos are small unless braking");
  assert.match(render, /const tailCol = b \? \[1\.0, 0\.16, 0\.08\]/, "braking rivals glow red");
});

test("desert has canyon walls, a rock arch over the road, walking dinosaurs and soft dust", () => {
  assert.match(render, /canyon walls hugging the road/, "canyon walls stand near the road");
  assert.match(render, /natural rock arch over the road/, "a rock arch spans the road");
  assert.match(render, /const strataAt = y =>/, "rock layers use strata colours");
  assert.match(render, /sauBodyGeo\(\)/, "the long-neck is a smooth body");
  assert.match(render, /triHeadGeo\(\)/, "the three-horned dinosaur has frill and horns");
  assert.match(render, /const stride = d\.kind === "sau" \? 1\.5 : 2\.1/, "walking legs use a stride");
  assert.match(render, /sauNeckM\.setMatrixAt\(d\.i, outM\)/, "the long neck sways");
  assert.match(render, /sauTailM\.setMatrixAt\(d\.i, outM\)/, "the tail sways");
  assert.match(render, /triLegM\.setMatrixAt\(d\.i \* 4 \+ w, outM\)/, "the three-horned dinosaur walks");
  assert.match(render, /map: T\.soft, vertexColors: true, transparent: true, opacity: 0\.3/, "dust uses a soft sprite, not hard squares");
});

test("space shows the planet on the main straight, a passing ship and lit road studs", () => {
  assert.match(render, /planet\.position\.set\(mainStraight\.x \+ mainStraight\.dx \* 590/, "the planet sits ahead on the main straight");
  assert.match(render, /ship\.visible = true;/, "a spaceship passes by");
  assert.match(render, /lit road studs along both edges and the lane centre/, "road studs are lit");
  assert.match(render, /map: T\.soft, vertexColors: true, transparent: true, opacity: 0\.8/, "space motes use a soft sprite");
});

test("cars cast real sun shadows through a low-detail proxy and the player's wheels are detailed at high and medium quality", () => {
  assert.match(render, /const shadowOnlyMat = new THREE\.MeshBasicMaterial\(\{ colorWrite: false, depthWrite: false \}\)/, "the shadow proxy is invisible in the colour pass");
  assert.match(render, /shadowProxy\.castShadow = true/, "the proxy casts the car's sun shadow");
  assert.match(render, /body\.castShadow = !def\.player/, "rivals cast their own shadows and the player uses the proxy");
  assert.match(render, /car\.shadowProxy\.visible = q\.shadows/, "the proxy is skipped at low quality");
  assert.match(render, /new THREE\.InstancedMesh\(carGeo\.wheelLow, wheelMat, 5 \* 4\)/, "rival wheels use the low-detail wheel mesh");
  assert.match(render, /new THREE\.InstancedMesh\(carGeo\.wheelHigh, wheelMat, 4\)/, "the player gets a four-wheel detailed mesh");
  assert.match(render, /const wg = wheelGeometry\(carGeo, qualityIdx\)/, "quality picks the player wheel geometry");
  assert.match(render, /playerWheels\.geometry = wg\.player; wheelMesh\.geometry = wg\.rivals;/, "quality swaps the player wheel mesh");
  assert.match(render, /wheelMesh\.castShadow = false/, "wheels do not double the shadow pass");
  assert.match(render, /playerWheels\.castShadow = false/, "the player wheels do not double the shadow pass");
});

test("the finish has confetti, a short victory camera and a banner that never covers the car", () => {
  assert.match(render, /function spawnConfetti\(\)/, "confetti is spawned at the finish");
  assert.match(render, /ev\.type === "finish"[\s\S]{0,80}spawnConfetti\(\)/, "the finish event starts the confetti");
  assert.match(render, /const ang = h \+ Math\.PI \+ \(0\.62 - Math\.PI\) \* e/, "the victory camera sweeps from behind to a front three-quarter view");
  assert.match(render, /const t = clamp\(finishT \/ 2\.4, 0, 1\)/, "the sweep is short");
  assert.match(render, /ev\.type === "perfect"[\s\S]{0,140}emit\(sparks/, "a perfect corner gets sparkles");
  assert.match(hud, /\.r3-finish\{position:absolute;left:0;right:0;top:0;/, "the finish banner sits at the top of the canvas");
  assert.equal(/\.r3-finish\{position:absolute;inset:0;/.test(hud), false, "the finish banner no longer covers the middle of the screen");
});

test("race cues and goal wording read well for an eight-year-old", () => {
  assert.match(main, /"Overtaken! Get them back!"/, "overtaken cue");
  assert.match(main, /"So close! Near miss!"/, "near-miss cue");
  assert.match(main, /"Perfect corner! Smooth driving\."/, "perfect-corner cue");
  assert.match(main, /audio\.sfx\("overtaken"\)/, "overtaken sound");
  assert.match(main, /audio\.sfx\("nearmiss"\)/, "near-miss sound");
  assert.match(main, /audio\.sfx\("perfect"\)/, "perfect-corner sound");
  assert.match(audio, /name === "overtaken"/, "audio defines the overtaken cue");
  assert.match(audio, /name === "perfect"/, "audio defines the perfect-corner cue");
  assert.match(goals, /Beat \$\{t\} seconds/, "time goal says seconds in full");
  assert.match(goals, /"Collect 12 stars in one race"/, "star goal is simple");
  assert.match(goals, /"Don't hit any cones"/, "clean goal is simple");
  assert.match(goals, /"Use turbo twice in one race"/, "turbo goal is simple");
  assert.match(goals, /"Finish the race"/, "the first goal stays simple");
  assert.match(app, /r\.conesHit === 1 \? "1 cone hit"/, "results say 1 cone hit, not 1 cones hit");
});

test("the 3D HUD calls out the last push and finishes an unfinished race kindly", () => {
  assert.match(main, /ev\.type === "lastPush"\) \{ audio\.sfx\("ready"\); eventTip = \{ text: "Last push to the finish!", t: 3\.5 \}; \}/, "the last-push event shows the cue");
  assert.match(main, /if \(sim\.lastPushLeft > 0\) return "Last push to the finish!";/, "the tip keeps saying last push during the window");
  assert.match(main, /finish\(ev\.place, ev\.time, ev\.unfinished\)/, "the finish event passes the unfinished flag");
  assert.match(main, /finishInfo = \{ place, time: timeR, unfinished: !!unfinished \}/, "finish stores the facts for the delayed commit");
  assert.match(main, /Nice try!<\/b><span>You kept going/, "the banner is kind for an unfinished race");
  assert.match(main, /function commitFinish\(\) \{[\s\S]{0,420}finish3DResult\(track, records, live/, "the result is built at commit time from the latest records");
  assert.match(main, /doneCalled = true;\s*\n\s*commitFinish\(\);/, "the delayed done callback commits the finish");
});

test("the 3D pause panel ticks only saved or certain goals and the 2D fallback calls a last push", () => {
  assert.match(main, /hud\.renderGoals\(pauseGoalsFor\(track, records, p\)\)/, "the pause panel uses the certain-goals helper");
  assert.match(goals, /export function pauseGoalsFor\(track, records, p\)/, "the helper is exported from goals.js");
  assert.equal(/hud\.renderGoals\(goalsFor\(track, records, \{ place/.test(main), false, "the pause panel no longer passes place, time and cones as live facts");
  assert.match(read("../race.js"), /ev\.type === "lastPush"\) \{\s*\n\s*audio\.sfx\("ready"\); eventTip = \{ text: "Last push to the finish!"/, "the 2D game calls out the last push");
  assert.match(read("../race.js"), /if \(sim\.lastPushLeft > 0\) \{ say\("lastpush", "Last push to the finish!"/, "the 2D coach keeps saying last push during the window");
  assert.match(read("../race.js"), /p\.over = true; p\.unfinished = true;/, "the 2D timeout marks the race unfinished");
});
