# Coast Rescue 3D assets

Coast Rescue 3D makes no network requests and loads no external images, models, textures, fonts or sounds. Everything is generated at runtime from code in this repository.

| Asset | Source | Licence |
| --- | --- | --- |
| Water, sky, clouds, stars, headlands, islands, trees, houses, boulders, harbour, lighthouse, pier, boathouse, buoys, swimmers, rescue boat, crew, tug, wake, bow wave, spray, rain, lightning, gulls, dolphins, sailboat, confetti, light beams and glows | Procedural three.js geometry, canvas textures, shaders and vertex colours in `world.js` | Original code in this repository |
| Planning chart, mini chart, compass, HUD, win card and icons | DOM, CSS and inline SVG in `main.js` and `style.css` | Original code in this repository |
| Engine, waves, rain, gulls, pickup, win, tug, horn, thunder, foghorn, click and bump sounds | Procedural Web Audio oscillators and noise in `audio.js` | Original code in this repository |
| Mission maps, costs, names and briefs | `rescue.js`, shared with the 2D fallback | Original code in this repository |
| three.js renderer and addons (`GLTFLoader`, `mergeGeometries`, `mergeVertices`, `Sky`, `RoomEnvironment`) | `games3d/vendor/three.min.js`, built from `three@0.188.0` | MIT, see `games3d/vendor/THREE-LICENSE.txt` |
| Bungee and Nunito | `fonts/bungee.woff2`, `fonts/nunito.woff2`, already used by the site | SIL Open Font License |

`games3d/vendor/three.min.js` is 836 KB and the files in `games3d/rescue/` total about 235 KB uncompressed. The 3D game downloads about 1 MB when opened, well under the 6 MB budget. The vendor bundle and rescue files are requested only after the player opens a 3D game.
