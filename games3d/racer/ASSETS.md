# Turbo Racer 3D assets

Turbo Racer 3D generates nearly everything it draws or plays at runtime in the browser, apart from the shared three.js build, the site fonts and the three Car Concept car model files in `games3d/racer/assets/`.

| Asset | Where it comes from | Author | Licence |
| --- | --- | --- | --- |
| `games3d/vendor/three.min.js` (three.js 0.188.0 ES module build with `GLTFLoader`, `mergeGeometries`, `mergeVertices`, `Sky`, `RoomEnvironment`) | https://threejs.org · https://github.com/mrdoob/three.js · rebuilt with esbuild as described in `README.md` | Three.js Authors (© 2010-2026 three.js authors) | MIT, full text in `games3d/vendor/THREE-LICENSE.txt` |
| Fonts Bungee and Nunito (HUD and pause card, loaded from the site's `fonts/` folder) | https://fonts.google.com/specimen/Bungee · https://fonts.google.com/specimen/Nunito | David Jonathan Ross (Bungee); Vernon Adams, Cyreal, Jacques Le Bailly (Nunito) | SIL Open Font License 1.1 |
| Car bodies, glass and lights (`games3d/racer/assets/car-player.glb`, `car-rival.glb`, `car-low.glb`; player, rival and low-detail levels of detail) | Bodies, glass and lights simplified from the “Car Concept” glTF sample model, https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept — rebuilt offline as compact vertex-coloured GLBs with no textures, interior, licence plate or logos. Wheels are modelled for this project (solid rounded tyre, ten-spoke rim, brake disc and caliper), as are the full-width rear light bar, blank plate recess, diffuser and twin exhausts. `car.js` keeps procedural meshes as the fallback if loading fails | Eric Chadwick / Darmstadt Graphics Group GmbH (© 2024) for the Car Concept body, glass and lights; wheels and rear details made for this project | CC BY 4.0 for the Car Concept model, https://creativecommons.org/licenses/by/4.0/ — attributed in `credits.html`; project-made parts same as the site |
| Asphalt, road markings, kerbs, barriers, gantry, chevrons, buildings and windows, neon signs, street lamps, stars, cones, wet-road light pools and streaks, sky, smoke and sparks | Generated in code by `render.js` and `textures.js` (canvas-drawn textures and shaders) | This project | Same as the site |
| Environment reflection map | Six canvas faces generated in `textures.js` | This project | Same as the site |
| Track map, HUD panels, pills, pips and icons (emoji) | Generated in code by `hud.js` (DOM, CSS and a 2D canvas minimap) | This project | Same as the site |
| Engine, wind, tyre, boost and sound effects | Synthesised in `audio.js` with the Web Audio API oscillators, filters and seeded noise | This project | Same as the site |
| Circuit shape, physics, rivals, drivers and race rules | Written for this project in `sim.js` and `drivers.js` | This project | Same as the site |

The only third-party 3D model is the Car Concept model (CC BY 4.0, attributed in `credits.html`); its three GLBs total about 2.0 MB. No third-party textures, sounds, music or fonts are downloaded by the game. The whole download is `games3d/racer/` plus `games3d/vendor/three.min.js` and `games3d/loader.js`, about 3.0 MB.
