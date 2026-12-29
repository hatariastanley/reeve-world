# Reeve's World

A small static website with true stories for curious kids. Each story ends with a 3-question quiz.

- `stories.js`: the original stories and quizzes. In each question the first answer is the correct one. The app shuffles them.
- `more-stories.js`: the newer Bible, history, science, K-pop, geography and made-up stories, plus `window.GEO` (country facts keyed by story id: ISO code, capital, famous place, continent). `app.js` uses `GEO` for flags, fact boxes, country cards and the capital city game.
- `app.js`: picks stories, tracks reading time, runs the quiz and games, and keeps the reading log. `style.css`: all styling, including local `fonts/` (Bungee and Nunito).
- `progress.js`: merges saved progress when two tabs change it at once.
- `hideout.js`: Island Workshop, a 19-block challenge to connect four shores on a persistent 10×10 island. Existing island and buddy customizations are kept.
- `race.js`: Turbo Racer (three canvas tracks, star pickup, turbo, Web Audio sound effects).
- `escape.js`: Escape Rooms (three SVG puzzle rooms; `needs` gates puzzles so the sequence must be solved in order).
- `explore/`: Little Explorers, a separate kindergarten area (`index.html`, `content.js`, `voice.js`, `play.js`, `play.css`) with 100 phonics/reading lessons across six topics and two local profiles (Fox and Whale). Spoken prompts use local MP3 clips with browser speech synthesis as a fallback; progress is stored in `twins-<profile>`.
- `credits.html` and `credits.js`: photo credits and fact sources.

Reading history, likes, race times, stickers and hideout progress are saved only in the browser (`localStorage`, key `reeves-world`); Little Explorers uses its own `twins-*` keys. A grown-up can see quiz scores and reading checks under Grown-ups on the same device.

No CDN, external scripts or secrets: everything is served from this folder, with tight Content-Security-Policy and `no-referrer` meta tags. `favicon.ico` and `icon.svg` are local icons. `.nojekyll` tells GitHub Pages to publish the folder as-is.

To run it locally: `python3 -m http.server` and open http://localhost:8000.

## Real-time 3D games

`games3d/loader.js` is a classic script loaded with the page that exposes `window.GAMES3D`. When a game opens it loads `games3d/racer/main.js` or `games3d/rescue/main.js` and that game's assets on demand, and falls back to the 2D game if WebGL2 is missing, loading fails, the context is lost or loading takes longer than 25 seconds. The loader itself is loaded at the start; the game modules and their assets are requested only when a game opens.

Coast Rescue 3D builds its water, islands, harbour, boat, swimmers, buoys, weather, wildlife and sound in code, with no downloaded art or audio; `games3d/rescue/ASSETS.md` lists every source and licence. The harbour has a striped lighthouse with a sweeping beam, a teak pier and boathouse, rounded islands with pines, palms, cottages and sea stacks, plus dolphins, gulls, a distant sailboat, storm swell and rain, and a moon path and warm windows at night; rough water shows breaking whitecaps. Plan a course on the chart or set sail and steer freely. On the water, hold or drag on the sea to steer toward that spot and release to coast; glide in slowly to pick up a swimmer. Arrows or WASD steer and throttle, C opens the chart to replan mid-mission, H adds gold hint buoys, U undoes a leg while planning, R restarts, 1–4 switches missions, M toggles sound, Space sounds the horn while sailing and Enter or Space sets sail. The numbered buoys and compass lead to the next waypoint, and the compass advances once a buoy is reached. Fuel burns 1 per calm square and 3 in rough water; three stars allow 1 unit of steering slack over the best plan. Running dry calls a friendly tug that refills the tank, caps the run at one star and does not save a best fuel. Best 3D fuel is saved per mission in `rescue3d` (lowest wins when tabs merge) and stars share `rescueStars`.

Turbo Racer 3D draws and synthesises nearly everything itself; `games3d/racer/ASSETS.md` lists each asset with its source, author and licence. The six cars are simplified Car Concept glTF models (CC BY 4.0, three levels of detail, number decals and body roll) with a procedural fallback. It has three closed circuits with their own layout, handling, sky and scenery: Neon City (night streets with lit facades, cornices, rooftop clutter, textured shopfronts, awnings, parked cars, crowds, overhead signs and a footbridge), Dino Canyon (golden late-afternoon sun with real car shadows, canyon walls layered with rock strata, red-rock mesas and a rock arch over the road, cacti, scrub, boulders, soft dust, and two long-necks and a three-horned dinosaur that walk and sway behind the barrier) and Galaxy Road (a banked road over a cratered moon with glowing crystals, a big ringed planet ahead on the main straight, a spaceship that sweeps past, lit road studs, energy rails and a big drop). Each lap is about 1.5 km with a tight hairpin and 12–18 m of elevation; a good driver finishes in about 80 seconds and rivals get faster with each win. Every physics substep reads fresh controls, so lap times do not depend on frame rate. Stars are limited to 36 per race (8 charge a turbo, 12 is a goal) so turbo use is a real decision. 3D best times are stored as `best3d` beside the 2D `best` in `db.races[track]`; the two never overwrite each other, goals and wins are shared, and `progress.js` merges `best3d` by lowest time across tabs. The menu and results show the 3D target (86 s city, 84 s desert, 85 s space) and 3D best when the 3D game runs, and the 2D target and best otherwise. The HUD shows the circuit name, the goal for that circuit, a circuit map and a countdown that stays visible through every count. Races call out passes, overtakes, near misses and perfect corners, and the finish sweeps a short victory camera around the car with confetti while the banner sits above the car. Rivals directly behind the player fade out instead of blocking the chase camera, and rival tail lights only glow red when they brake. The player's wheels use the detailed wheel model at high and medium quality and the light wheel at low quality. If every rival has finished, the HUD says "Last push to the finish!" and the race ends kindly 30 seconds of race time later with the player's real place (the 2D fallback does the same); that race counts as a race but saves no best time and does not award or save the finish, clean or time goals, only stars and turbo. A race that finishes loading while the window is unfocused or hidden starts paused on the pause card, and resuming resets the frame clock so a pause never causes a jump. Frames always advance by at most 250 ms, so a very slow machine keeps moving instead of freezing. The pause panel ticks only goals already saved or already certain (stars and turbo). The pause button draws its bars as a vector icon, so it never depends on a font glyph. Road, kerb and sign textures use anisotropy and mipmaps so lines stay clean at distance. Draw calls and triangles stay within 150 calls and 300k triangles at high quality and 80 calls and 100k triangles at low quality at the starting grid on every circuit. The canvas fills the height left by the header and play clock at 1366×650.

`games3d/vendor/three.min.js` is one minified ES module built from `three@0.188.0` with `GLTFLoader`, `mergeGeometries`, `mergeVertices`, `Sky` and `RoomEnvironment`. Its MIT licence is in `games3d/vendor/THREE-LICENSE.txt`. Rebuild it outside the repository with:

```sh
mkdir -p /tmp/three-build && cd /tmp/three-build && npm init -y && npm install three@0.188.0 esbuild@0.28.2
cat > entry.js <<'EOF'
export * from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
export { Sky } from "three/addons/objects/Sky.js";
export { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
EOF
./node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=none --outfile=/workspace/reeve-world/games3d/vendor/three.min.js
cp node_modules/three/LICENSE /workspace/reeve-world/games3d/vendor/THREE-LICENSE.txt
```

## Laptop play and time limits

`laptop.css` puts the reader beside its picture, the answer pad beside the math problem, and learning and games side by side on the home screen. Long story lists and recommendations still scroll. Use arrow keys for story pages and number keys for quiz answers.

Finish a story at reading pace or listen to it, then complete the quiz, to bank **10 minutes** by default. Grown-ups can choose 5, 10, 15, 20 or 30 minutes for future awards or turn the limit off without spending the balance. Stories finished while the limit is off still bank their minutes for later. Each title pays once per local calendar day. Unused time carries over in `reeves-world:play-time` on this browser. Existing same-day reading access migrates once to a single 10-minute allowance. This is a local family routine, not tamper-proof parental control.

Turbo Racer, Coast Rescue, Escape Rooms, Island Workshop and World Tour share the clock. It stops on pause, loss of focus, game results and menus. Press P to pause. Non-racing games also pause after 90 seconds without input. Warnings appear at one minute and 15 seconds. Reading, Math Quest, Science Lab and both Little Explorers profiles stay free.

Steer with arrows or drag across the road, brake with Down and use Space for turbo. Each circuit saves seven goals and a personal best. Its rivals start gently and get faster after each of the first three wins there. Sliding through a bend costs more speed than braking for it. In Coast Rescue, click an adjacent square or use arrows, H for a hint, U for undo and M for sound. Try to earn three stars by bringing everyone back with the least fuel. Escape Rooms save solved clues between visits.

## Family activities

- **Math Quest** has 20 missions and 111 problem templates. Children can practice any mission without moving their saved place. Rounds mix diagrams, number entry and choices; an incorrect answer gets a clue and a second try. Addition, subtraction, place value, clocks, money, measurement, data and equal shares are the core. Multiplication notation, division, fraction comparisons and multi-step challenges are enrichment, not required second-grade fluency.
- **Coast Rescue** has four hand-designed charts. Pick up swimmers and return to base in a limited fuel budget. Waves cost more than calm water, so the fewest moves need not use the least fuel. Hints account for the boat’s actual position and remaining pickups; undo is always available. Turbo Racer now rewards braking before bends and following a racing line. It supports touch and keyboard controls and pauses when the tab loses focus.
- **Math Garden** is reached from either twin’s Little Explorers home. Six hands-on activities cover counting, building a number, comparing sets, making five and ten, addition and taking away. Math Garden keeps its own skill progress and adds stars to the active explorer. The original Count game remains available.
- **Science Lab** has five family experiments: walking water, dancing raisins, milk colors, shadows and fizzy cups. Each has a preschool/kindergarten and a junior version. Read the safety notes with an adult, predict, test, record what actually happened, and compare with the usual result. Each twin’s notebook stays separate from Reeve’s.
- **Read aloud** plays bundled local MP3s by default. Every story page, every lab instruction stage, and all Math Garden round prompts have a recording. The 514 new files total about 44 MB and are loaded individually on demand. They were synthesized offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (v1.0, Apache-2.0 weights, `af_heart`) via `kokoro-onnx`, then encoded as mono MP3. The app does not download the model or send text to a speech provider. Story readers can stop, replay, adjust speed or choose a locally installed English voice. Some variable Math Garden feedback is text-only when no local English voice is available. If a browser blocks automatic audio, tap its speaker button.

Run the zero-dependency checks from the repository root with `node --test tests/*.mjs`. When editing a story or lab stage, update its recording under `read-aloud/` as well. Story assets are named `<story-id>-<zero-based-page>.mp3`; lab assets use `<stage>-<experiment-id>-<age>` and add a zero-based index for individual steps.

To publish: enable GitHub Pages from the `main` branch (root directory). Each push to `main` updates the site.
