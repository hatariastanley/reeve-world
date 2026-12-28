# Reeve's World

A small static website with true stories for curious kids. Each story ends with a 3-question quiz.

- `stories.js`: the original stories and quizzes. In each question the first answer is the correct one. The app shuffles them.
- `more-stories.js`: the newer Bible, history, science, K-pop, geography and made-up stories, plus `window.GEO` (country facts keyed by story id: ISO code, capital, famous place, continent). `app.js` uses `GEO` for flags, fact boxes, country cards and the capital city game.
- `app.js`: picks stories, tracks reading time, runs the quiz and games, and keeps the reading log. `style.css`: all styling, including local `fonts/` (Bungee and Nunito).
- `hideout.js` and `icons/hideout.svg`: Reeve's Hideout, a persistent 10×10 island and a named SVG buddy with unlockable colors, hats, gear, charms and story bricks.
- `race.js`: Turbo Racer (three canvas tracks, star pickup, turbo, Web Audio sound effects).
- `escape.js`: Escape Rooms (three SVG puzzle rooms; `needs` gates puzzles so the sequence must be solved in order).
- `explore/`: Little Explorers, a separate kindergarten area (`index.html`, `content.js`, `voice.js`, `play.js`, `play.css`) with 100 phonics/reading lessons across six topics and two local profiles (Fox and Whale). Spoken prompts use local MP3 clips with browser speech synthesis as a fallback; progress is stored in `twins-<profile>`.
- `credits.html` and `credits.js`: photo credits and fact sources.

Reading history, likes, race times, stickers and hideout progress are saved only in the browser (`localStorage`, key `reeves-world`); Little Explorers uses its own `twins-*` keys. A grown-up can see quiz scores and reading checks under Grown-ups on the same device.

No CDN, external scripts or secrets: everything is served from this folder, with tight Content-Security-Policy and `no-referrer` meta tags. `favicon.ico` and `icon.svg` are local icons. `.nojekyll` tells GitHub Pages to publish the folder as-is.

To run it locally: `python3 -m http.server` and open http://localhost:8000.

To publish: enable GitHub Pages from the `main` branch (root directory). Each push to `main` updates the site.
