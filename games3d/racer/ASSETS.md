# Turbo Racer 3D assets

Turbo Racer 3D ships no image, model, audio or font files of its own. Everything it draws or plays is generated at runtime in the browser, apart from the shared three.js build and the site fonts.

| Asset | Where it comes from | Author | Licence |
| --- | --- | --- | --- |
| `games3d/vendor/three.min.js` (three.js 0.188.0 ES module build with `GLTFLoader`, `mergeGeometries`, `mergeVertices`, `Sky`, `RoomEnvironment`) | https://threejs.org · https://github.com/mrdoob/three.js · rebuilt with esbuild as described in `README.md` | Three.js Authors (© 2010-2026 three.js authors) | MIT, full text in `games3d/vendor/THREE-LICENSE.txt` |
| Fonts Bungee and Nunito (HUD and pause card, loaded from the site's `fonts/` folder) | https://fonts.google.com/specimen/Bungee · https://fonts.google.com/specimen/Nunito | David Jonathan Ross (Bungee); Vernon Adams, Cyreal, Jacques Le Bailly (Nunito) | SIL Open Font License 1.1 |
| Car bodies, wheels, glass, wings and lights | Generated in code by `car.js` (lofted body mesh, vertex colours, simple boxes and cylinders) | This project | Same as the site |
| Asphalt, road markings, kerbs, barriers, gantry, chevrons, buildings and windows, neon signs, street lamps, shopfronts, awnings, parked cars, crowds, overhead signs, footbridge, stars, cones, wet-road light pools and streaks, sky, smoke and sparks | Generated in code by `render.js` and `textures.js` (canvas-drawn textures and shaders) | This project | Same as the site |
| Dino Canyon mesas, arches, rocks, cacti, dust motes and long-neck dinosaurs; Galaxy Road planet, rings, moon, crystals, asteroids, rails, ring-station arches and glowing motes | Generated in code by `render.js` (lofted and merged low-poly geometry, vertex colours and shaders) | This project | Same as the site |
| Environment reflection map | Six canvas faces generated in `textures.js` | This project | Same as the site |
| Track map, HUD panels, pills, pips and icons (emoji) | Generated in code by `hud.js` (DOM, CSS and a 2D canvas minimap) | This project | Same as the site |
| Engine, wind, tyre, boost and sound effects | Synthesised in `audio.js` with the Web Audio API oscillators, filters and seeded noise | This project | Same as the site |
| Circuit shapes (Neon City, Dino Canyon, Galaxy Road), per-circuit physics, banking, rivals, drivers, 3D goals and records | Written for this project in `sim.js`, `drivers.js` and `goals.js` | This project | Same as the site |
| Home screen covers `icons/race-cover.webp` and `icons/rescue-cover.webp` | Real in-game captures taken from this project in Chromium and compressed to WebP (14 KB and 18 KB) | This project | Same as the site |

No third-party textures, 3D models, sounds, music or fonts are downloaded by the game. The whole download is `games3d/racer/` plus `games3d/vendor/three.min.js` and `games3d/loader.js`, about 1 MB.
