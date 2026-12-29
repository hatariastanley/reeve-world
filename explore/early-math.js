(() => {
  "use strict";

  const ROUNDS_PER_SET = 5;
  const STORAGE_PREFIX = "twins-";
  const OWN_SUFFIX = "-earlymath";
  const NUM_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

  const PROFILES = {
    fox: { name: "Fox", icon: "../icons/fox.svg" },
    whale: { name: "Whale", icon: "../icons/whale.svg" }
  };

  const SKILLS = [
    { id: "count", name: "Count & Tap", desc: "Count objects to 10", icon: "count", color: "sun" },
    { id: "show", name: "Show the Number", desc: "Build numbers to 10", icon: "show", color: "mint" },
    { id: "compare", name: "More or Fewer", desc: "Compare groups to 10", icon: "compare", color: "lilac" },
    { id: "make", name: "Make 5 & 10", desc: "Fill a frame to make 5 or 10", icon: "make", color: "coral" },
    { id: "add", name: "Add Together", desc: "Put groups together to 10", icon: "add", color: "blue" },
    { id: "take", name: "Take Away", desc: "Take away and count what is left", icon: "take", color: "pink" }
  ];
  const SKILL_MAP = {};
  SKILLS.forEach(s => { SKILL_MAP[s.id] = s; });

  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" class="em-sprite" aria-hidden="true" focusable="false"><defs>
    <symbol id="em-c-dot" viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="18" fill="#5bb8ff" stroke="#17324d" stroke-width="3.5"/>
      <ellipse cx="18" cy="17" rx="5" ry="3.5" fill="#ffffff" opacity=".55" transform="rotate(-25 18 17)"/>
    </symbol>
    <symbol id="em-c-berry" viewBox="0 0 48 48">
      <path d="M24 15 C33 15 39 21 38 29 C37 37 30 42 24 42 C18 42 11 37 10 29 C9 21 15 15 24 15 Z" fill="#ff6b6b" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M24 15 C22 11 18 9 14 10 C16 13 19 15 24 15 Z" fill="#58c98a" stroke="#17324d" stroke-width="3" stroke-linejoin="round"/>
      <path d="M24 15 C26 11 30 9 34 10 C32 13 29 15 24 15 Z" fill="#58c98a" stroke="#17324d" stroke-width="3" stroke-linejoin="round"/>
      <path d="M24 15 L24 9" stroke="#17324d" stroke-width="3" stroke-linecap="round"/>
      <circle cx="19" cy="25" r="1.8" fill="#fff3b0"/><circle cx="28" cy="24" r="1.8" fill="#fff3b0"/><circle cx="23" cy="32" r="1.8" fill="#fff3b0"/><circle cx="31" cy="32" r="1.8" fill="#fff3b0"/><circle cx="16" cy="33" r="1.8" fill="#fff3b0"/>
    </symbol>
    <symbol id="em-c-flower" viewBox="0 0 48 48">
      <g fill="#ff9ecb" stroke="#17324d" stroke-width="3" stroke-linejoin="round">
        <circle cx="24" cy="12" r="7"/><circle cx="35" cy="20" r="7"/><circle cx="31" cy="33" r="7"/><circle cx="17" cy="33" r="7"/><circle cx="13" cy="20" r="7"/>
      </g>
      <circle cx="24" cy="24" r="7" fill="#ffd45c" stroke="#17324d" stroke-width="3"/>
      <circle cx="22" cy="22" r="2" fill="#fff3b0"/>
    </symbol>
    <symbol id="em-c-seed" viewBox="0 0 48 48">
      <path d="M24 8 C33 13 38 21 36 30 C34 38 28 42 24 42 C20 42 14 38 12 30 C10 21 15 13 24 8 Z" fill="#ffd45c" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M24 13 C29 17 31 22 30 28" fill="none" stroke="#fff3b0" stroke-width="3" stroke-linecap="round"/>
      <circle cx="20" cy="30" r="2" fill="#e0a52a"/><circle cx="28" cy="32" r="2" fill="#e0a52a"/>
    </symbol>
    <symbol id="em-ico-count" viewBox="0 0 64 64">
      <circle cx="16" cy="32" r="10" fill="#5bb8ff" stroke="#17324d" stroke-width="3.5"/>
      <circle cx="32" cy="32" r="10" fill="#ff6b6b" stroke="#17324d" stroke-width="3.5"/>
      <circle cx="48" cy="32" r="10" fill="#ffd45c" stroke="#17324d" stroke-width="3.5"/>
      <circle cx="13" cy="29" r="2.5" fill="#fff" opacity=".6"/><circle cx="29" cy="29" r="2.5" fill="#fff" opacity=".6"/><circle cx="45" cy="29" r="2.5" fill="#fff" opacity=".6"/>
    </symbol>
    <symbol id="em-ico-show" viewBox="0 0 64 64">
      <rect x="8" y="10" width="48" height="44" rx="10" fill="#d9a066" stroke="#17324d" stroke-width="3.5"/>
      <rect x="14" y="16" width="16" height="14" rx="4" fill="#fff8e8"/><rect x="34" y="16" width="16" height="14" rx="4" fill="#fff8e8"/>
      <rect x="14" y="34" width="16" height="14" rx="4" fill="#fff8e8"/><rect x="34" y="34" width="16" height="14" rx="4" fill="#fff8e8"/>
      <circle cx="22" cy="23" r="5" fill="#ff6b6b" stroke="#17324d" stroke-width="2.5"/><circle cx="42" cy="23" r="5" fill="#ff6b6b" stroke="#17324d" stroke-width="2.5"/><circle cx="22" cy="41" r="5" fill="#ff6b6b" stroke="#17324d" stroke-width="2.5"/>
    </symbol>
    <symbol id="em-ico-compare" viewBox="0 0 64 64">
      <path d="M32 10 V50 M20 54 H44" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>
      <path d="M12 20 H52" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>
      <path d="M12 20 L6 34 H18 Z" fill="#5bb8ff" stroke="#17324d" stroke-width="3" stroke-linejoin="round"/>
      <path d="M52 20 L46 34 H58 Z" fill="#ffa552" stroke="#17324d" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="14" r="5" fill="#ffd45c" stroke="#17324d" stroke-width="3"/>
    </symbol>
    <symbol id="em-ico-make" viewBox="0 0 64 64">
      <rect x="8" y="12" width="48" height="40" rx="10" fill="#d9a066" stroke="#17324d" stroke-width="3.5"/>
      <rect x="14" y="18" width="16" height="13" rx="4" fill="#fff8e8"/><rect x="34" y="18" width="16" height="13" rx="4" fill="#fff8e8"/>
      <rect x="14" y="34" width="16" height="13" rx="4" fill="#fff8e8"/><rect x="34" y="34" width="16" height="13" rx="4" fill="#fff8e8"/>
      <circle cx="22" cy="24.5" r="4.5" fill="#ff9ecb" stroke="#17324d" stroke-width="2.5"/><circle cx="42" cy="24.5" r="4.5" fill="#ff9ecb" stroke="#17324d" stroke-width="2.5"/><circle cx="22" cy="40.5" r="4.5" fill="#ff9ecb" stroke="#17324d" stroke-width="2.5"/>
      <path d="M42 36 V46 M37 41 H47" stroke="#17324d" stroke-width="3.5" stroke-linecap="round"/>
    </symbol>
    <symbol id="em-ico-add" viewBox="0 0 64 64">
      <circle cx="18" cy="32" r="9" fill="#5bb8ff" stroke="#17324d" stroke-width="3.5"/>
      <circle cx="46" cy="32" r="9" fill="#ffd45c" stroke="#17324d" stroke-width="3.5"/>
      <path d="M32 20 V44 M20 32 H44" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>
    </symbol>
    <symbol id="em-ico-take" viewBox="0 0 64 64">
      <path d="M10 28 H54 L48 52 H16 Z" fill="#ffa552" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M20 28 C20 16 44 16 44 28" fill="none" stroke="#17324d" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M22 40 H42" stroke="#17324d" stroke-width="4" stroke-linecap="round"/>
      <circle cx="32" cy="12" r="6" fill="#ff6b6b" stroke="#17324d" stroke-width="3"/>
    </symbol>
    <symbol id="em-ico-star" viewBox="0 0 48 48">
      <path d="M24 5 L30 17 L43 19 L33 29 L36 42 L24 35 L12 42 L15 29 L5 19 L18 17 Z" fill="#ffd45c" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
    </symbol>
    <symbol id="em-ico-speaker" viewBox="0 0 48 48">
      <path d="M8 18 H16 L26 10 V38 L16 30 H8 Z" fill="#17324d"/>
      <path d="M31 17 C34 20 34 28 31 31" fill="none" stroke="#17324d" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M36 12 C42 18 42 30 36 36" fill="none" stroke="#17324d" stroke-width="3.4" stroke-linecap="round"/>
    </symbol>
    <symbol id="em-ico-mute" viewBox="0 0 48 48">
      <path d="M8 18 H16 L26 10 V38 L16 30 H8 Z" fill="#17324d"/>
      <path d="M32 18 L42 30 M42 18 L32 30" stroke="#17324d" stroke-width="3.4" stroke-linecap="round"/>
    </symbol>
    <symbol id="em-ico-home" viewBox="0 0 48 48">
      <path d="M8 24 L24 9 L40 24" fill="none" stroke="#17324d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M12 22 V39 H36 V22" fill="#ffd45c" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="20" y="28" width="8" height="11" rx="2" fill="#17324d"/>
    </symbol>
    <symbol id="em-ico-check" viewBox="0 0 48 48">
      <path d="M10 25 L20 35 L38 14" fill="none" stroke="#1c6b43" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </symbol>
    <symbol id="em-ico-arrow" viewBox="0 0 48 48">
      <path d="M10 24 H36 M26 13 L38 24 L26 35" fill="none" stroke="#17324d" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    </symbol>
    <symbol id="em-ico-eye" viewBox="0 0 48 48">
      <path d="M5 24 C12 13 36 13 43 24 C36 35 12 35 5 24 Z" fill="#fff8e8" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="24" cy="24" r="7" fill="#5bb8ff" stroke="#17324d" stroke-width="3"/>
      <circle cx="24" cy="24" r="2.5" fill="#17324d"/>
    </symbol>
    <symbol id="em-ico-basket" viewBox="0 0 48 48">
      <path d="M7 20 H41 L36 39 H12 Z" fill="#ffa552" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M15 20 C15 10 33 10 33 20" fill="none" stroke="#17324d" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M17 28 H31 M19 34 H29" stroke="#17324d" stroke-width="3" stroke-linecap="round"/>
    </symbol>
    <symbol id="em-ico-flower" viewBox="0 0 48 48">
      <g fill="#ff9ecb" stroke="#17324d" stroke-width="3" stroke-linejoin="round">
        <circle cx="24" cy="12" r="7"/><circle cx="35" cy="20" r="7"/><circle cx="31" cy="33" r="7"/><circle cx="17" cy="33" r="7"/><circle cx="13" cy="20" r="7"/>
      </g>
      <circle cx="24" cy="24" r="7" fill="#ffd45c" stroke="#17324d" stroke-width="3"/>
    </symbol>
    <symbol id="em-ico-grownup" viewBox="0 0 48 48">
      <path d="M10 12 H24 V38 H10 Z" fill="#d9f4ff" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M24 12 H38 V38 H24 Z" fill="#fff0c2" stroke="#17324d" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M15 20 H19 M15 26 H19 M29 20 H33 M29 26 H33" stroke="#17324d" stroke-width="3" stroke-linecap="round"/>
    </symbol>
  </defs></svg>`;

  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const icon = (name, cls) => `<svg class="em-icon${cls ? " " + cls : ""}" aria-hidden="true" focusable="false"><use href="#em-ico-${name}"></use></svg>`;
  const counterSvg = type => `<svg class="em-counter-svg" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="#em-c-${type}"></use></svg>`;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Storage ---------- */

  const memoryStore = {};

  function readRaw(key) {
    if (Object.prototype.hasOwnProperty.call(memoryStore, key)) return memoryStore[key];
    try { return window.localStorage.getItem(key); } catch (err) { return null; }
  }

  function writeRaw(key, raw) {
    memoryStore[key] = raw;
    try {
      window.localStorage.setItem(key, raw);
      delete memoryStore[key];
    } catch (err) {
      /* memory fallback already updated */
    }
  }

  function loadShared(profile) {
    const raw = readRaw(STORAGE_PREFIX + profile);
    let parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (err) { parsed = null; }
    }
    const stars = parsed && Number.isSafeInteger(parsed.stars) && parsed.stars >= 0 ? parsed.stars : 0;
    const progress = {};
    if (parsed && parsed.progress && typeof parsed.progress === "object" && !Array.isArray(parsed.progress)) {
      Object.keys(parsed.progress).forEach(k => {
        const v = parsed.progress[k];
        if (Number.isSafeInteger(v) && v >= 0) progress[k] = v;
      });
    }
    return { stars, progress };
  }

  function addSharedStar(profile) {
    const key = STORAGE_PREFIX + profile;
    const raw = readRaw(key);
    let parsed = null;
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (err) { parsed = null; }
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) parsed = {};
    const stars = Number.isSafeInteger(parsed.stars) && parsed.stars >= 0 ? parsed.stars : 0;
    parsed.stars = stars + 1;
    if (!parsed.progress || typeof parsed.progress !== "object" || Array.isArray(parsed.progress)) parsed.progress = {};
    writeRaw(key, JSON.stringify(parsed));
    return { stars: parsed.stars, progress: parsed.progress };
  }

  function freshOwn() {
    const skills = {};
    SKILLS.forEach(s => {
      skills[s.id] = { solved: 0, firstTry: 0, sets: 0, nextRound: 0, mastered: false };
    });
    return { version: 1, sound: true, skills, lastSkill: null };
  }

  function cleanOwn(raw) {
    const out = freshOwn();
    if (!raw || typeof raw !== "object") return out;
    out.sound = raw.sound !== false;
    if (raw.skills && typeof raw.skills === "object") {
      SKILLS.forEach(s => {
        const r = raw.skills[s.id];
        if (!r || typeof r !== "object") return;
        const num = v => Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 1000000000) : 0;
        const st = out.skills[s.id];
        st.solved = num(r.solved);
        st.firstTry = Math.min(num(r.firstTry), st.solved);
        st.sets = num(r.sets);
        st.nextRound = Math.min(num(r.nextRound), ROUNDS_PER_SET - 1);
        st.mastered = r.mastered === true || st.sets > 0;
        if (st.mastered && st.sets === 0) st.sets = 1;
      });
    }
    if (raw.lastSkill && SKILL_MAP[raw.lastSkill]) out.lastSkill = raw.lastSkill;
    return out;
  }

  function loadOwn(profile) {
    const raw = readRaw(STORAGE_PREFIX + profile + OWN_SUFFIX);
    if (!raw) return freshOwn();
    try { return cleanOwn(JSON.parse(raw)); } catch (err) { return freshOwn(); }
  }

  function saveOwn(profile, own) {
    writeRaw(STORAGE_PREFIX + profile + OWN_SUFFIX, JSON.stringify(own));
  }

  /* ---------- Audio ---------- */

  let audioEl = null;
  let speechToken = 0;
  let soundOn = true;
  let ac = null;

  function stopAllSound() {
    speechToken += 1;
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch (err) { /* ignore */ }
      audioEl = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (err) { /* ignore */ }
    }
  }

  function localSpeech(text) {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance === "undefined") return;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      const voice = voices.find(v => v.localService && /^en(-US|-GB|-AU|-CA)?$/i.test(v.lang))
        || voices.find(v => v.localService && /^en/i.test(v.lang));
      if (!voice) return;
      const utter = new window.SpeechSynthesisUtterance(text);
      utter.voice = voice;
      utter.lang = voice.lang || "en-US";
      utter.rate = 0.9;
      utter.pitch = 1.05;
      window.speechSynthesis.speak(utter);
    } catch (err) { /* text fallback already visible */ }
  }

  function playClip(src, fallback) {
    stopAllSound();
    const token = speechToken;
    const audio = new Audio(src);
    audioEl = audio;
    let fellBack = false;
    function doFallback() {
      if (fellBack || token !== speechToken) return;
      fellBack = true;
      audioEl = null;
      if (typeof fallback === "function") fallback();
    }
    audio.addEventListener("error", doFallback);
    audio.addEventListener("ended", () => {
      if (audioEl === audio) audioEl = null;
    });
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(doFallback);
  }

  function speak(text, clip) {
    if (!text || !soundOn) return;
    stopAllSound();
    const idx = window.VOICE_INDEX && Object.prototype.hasOwnProperty.call(window.VOICE_INDEX, text) ? window.VOICE_INDEX[text] : null;
    if (typeof idx === "number") {
      playClip("voice/" + idx + ".mp3", () => localSpeech(text));
      return;
    }
    if (text === "Pick a math game.") clip = "pick";
    if (text === "How many are left?") clip = "left";
    if (text === "Zero.") clip = "zero";
    if (clip) playClip("../read-aloud/" + clip + ".mp3", () => localSpeech(text));
    else localSpeech(text);
  }

  function speakNumber(n) {
    if (!soundOn) return;
    stopAllSound();
    speak(NUM_WORDS[n] || String(n), n ? "number-" + n : "zero");
  }

  function playTone(freq, dur, type, vol) {
    if (!soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = ac || new Ctx();
      if (ac.state === "suspended" && ac.resume) ac.resume();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, ac.currentTime);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, ac.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(g).connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + dur + 0.02);
    } catch (err) { /* no sound on this device */ }
  }

  function playTapTone(n) {
    const scale = [0, 262, 294, 330, 349, 392, 440, 494, 523, 587, 659];
    playTone(scale[Math.min(n, 10)] || 523, 0.14, "triangle", 0.05);
  }

  function playGoodTone() {
    [523, 659, 784].forEach((f, i) => schedule(() => playTone(f, 0.18, "triangle", 0.06), i * 110));
  }

  function playTryTone() {
    playTone(220, 0.18, "sine", 0.04);
  }

  /* ---------- Round generation ---------- */

  function makeRng(seed) {
    let s = ((seed >>> 0) + 0x9e3779b9) >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function ri(rng, a, b) {
    return a + Math.floor(rng() * (b - a + 1));
  }

  function shuffle(rng, arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = out[i];
      out[i] = out[j];
      out[j] = t;
    }
    return out;
  }

  function makeChoices(rng, correct, min, max, count) {
    const want = count || 3;
    const set = new Set([correct]);
    const pool = [];
    for (let d = 1; d <= 4; d++) {
      if (correct - d >= min) pool.push(correct - d);
      if (correct + d <= max) pool.push(correct + d);
    }
    const shuffledPool = shuffle(rng, pool);
    for (let i = 0; i < shuffledPool.length && set.size < want; i++) set.add(shuffledPool[i]);
    for (let v = min; v <= max && set.size < want; v++) set.add(v);
    const choices = shuffle(rng, Array.from(set));
    return { choices, answerIndex: choices.indexOf(correct) };
  }

  function makeRounds(skillId, seed) {
    const rng = makeRng((seed || 0) * 97 + skillId.length * 13 + 7);
    const rounds = [];
    if (skillId === "count") {
      const base = [3, 5, 7, 9, 10];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        let n = base[i];
        if (seed > 0) n = clamp(n + ri(rng, -1, 1), 2, 10);
        const c = makeChoices(rng, n, 0, 10, 3);
        rounds.push({
          skill: "count", n, layout: n >= 6 ? "frame" : "row",
          prompt: "How many dots?", voice: "How many dots?",
          choices: c.choices, answerIndex: c.answerIndex
        });
      }
    } else if (skillId === "show") {
      const base = [4, 6, 8, 9, 10];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        let target = base[i];
        if (seed > 0) target = clamp(target + ri(rng, -1, 1), 3, 10);
        rounds.push({
          skill: "show", target, clip: `show-${target}`,
          prompt: `Show me ${target}.`, voice: `Show me ${target}.`
        });
      }
    } else if (skillId === "compare") {
      const base = [
        { a: 5, b: 3, ask: "more" },
        { a: 4, b: 7, ask: "fewer" },
        { a: 8, b: 5, ask: "more" },
        { a: 6, b: 9, ask: "fewer" },
        { a: 7, b: 4, ask: "more" }
      ];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        let a = base[i].a;
        let b = base[i].b;
        const ask = base[i].ask;
        if (seed > 0) {
          a = clamp(a + ri(rng, -1, 1), 2, 9);
          b = clamp(b + ri(rng, -1, 1), 2, 9);
          if (a === b) b = b < 9 ? b + 1 : b - 1;
        }
        const prompt = ask === "more" ? "Which box has more dots?" : "Which box has fewer dots?";
        rounds.push({ skill: "compare", a, b, ask, prompt, voice: prompt });
      }
    } else if (skillId === "make") {
      const base = [
        { target: 5, start: 2 },
        { target: 5, start: 3 },
        { target: 10, start: 4 },
        { target: 10, start: 6 },
        { target: 10, start: 7 }
      ];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        const target = base[i].target;
        let start = base[i].start;
        if (seed > 0) start = target === 5 ? ri(rng, 1, 4) : ri(rng, 2, 8);
        const prompt = `Make ${target}.`;
        const voice = `Make ${target}. Tap the empty spaces to add flowers.`;
        rounds.push({ skill: "make", target, start, prompt, voice, clip: `make-${target}` });
      }
    } else if (skillId === "add") {
      const base = [[3, 2], [4, 3], [5, 2], [6, 3], [4, 5]];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        let a = base[i][0];
        let b = base[i][1];
        if (seed > 0) {
          a = ri(rng, 1, 6);
          b = ri(rng, 1, Math.min(6, 10 - a));
          if (a + b < 3) b = Math.min(6, 10 - a);
        }
        const sum = a + b;
        const c = makeChoices(rng, sum, 0, 10, 3);
        const prompt = `${a} and ${b} more. How many altogether?`;
        rounds.push({
          skill: "add", a, b, sum, prompt, voice: prompt, clip: `add-${a}-${b}`,
          choices: c.choices, answerIndex: c.answerIndex
        });
      }
    } else if (skillId === "take") {
      const base = [
        { start: 5, take: 2 },
        { start: 6, take: 2 },
        { start: 7, take: 3 },
        { start: 8, take: 4 },
        { start: 9, take: 3 }
      ];
      for (let i = 0; i < ROUNDS_PER_SET; i++) {
        let start = base[i].start;
        let take = base[i].take;
        if (seed > 0) {
          start = ri(rng, 4, 10);
          take = ri(rng, 1, start - 1);
        }
        const left = start - take;
        const c = makeChoices(rng, left, 0, 10, 3);
        const prompt = `Take away ${take}. Tap ${take} ${take === 1 ? "berry" : "berries"}.`;
        const voice = `There are ${start} berries. Take away ${take}. Tap ${take} ${take === 1 ? "berry" : "berries"}.`;
        rounds.push({
          skill: "take", start, take, left, prompt, voice, clip: `take-${start}-${take}`,
          choices: c.choices, answerIndex: c.answerIndex
        });
      }
    }
    return rounds;
  }

  /* ---------- App state ---------- */

  let root = null;
  let active = false;
  let standalone = false;
  let profile = null;
  let own = null;
  let session = null;
  let timers = [];
  let onClick = null;
  let mountOpts = null;
  let hashBound = false;
  let dialogEl = null;

  function schedule(fn, ms) {
    const id = window.setTimeout(() => {
      timers = timers.filter(t => t !== id);
      fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(id => window.clearTimeout(id));
    timers = [];
  }

  function ensureSprite() {
    if (document.querySelector(".em-sprite")) return;
    document.body.insertAdjacentHTML("afterbegin", SPRITE);
  }

  /* ---------- Shared UI ---------- */

  function starPillHtml(stars) {
    return `<div class="em-pill" aria-label="${stars} stars">${icon("star")}<span>${stars}</span></div>`;
  }

  function soundBtnHtml() {
    return `<button class="em-icon-btn em-ghost em-sound" type="button" data-action="sound" aria-pressed="${soundOn}" aria-label="${soundOn ? "Sound on. Turn sound off." : "Sound off. Turn sound on."}">${icon(soundOn ? "speaker" : "mute")}<span class="em-btn-text">${soundOn ? "Sound on" : "Sound off"}</span></button>`;
  }

  function topbarHtml(opts) {
    return `<header class="em-topbar">
      <button class="em-icon-btn em-ghost" type="button" data-action="${opts.homeAction || "home"}" aria-label="${esc(opts.homeLabel || "Back to Math Garden")}">${icon(opts.homeIcon || "home")}<span class="em-btn-text">${esc(opts.homeText || "Home")}</span></button>
      ${opts.progressHtml || ""}
      <div class="em-spacer"></div>
      ${starPillHtml(opts.stars)}
      ${soundBtnHtml()}
      ${opts.avatarHtml || ""}
    </header>`;
  }

  function progressDotsHtml(roundIndex) {
    const dots = Array.from({ length: ROUNDS_PER_SET }, (_, i) => `<i class="${i < roundIndex ? "on" : i === roundIndex ? "now" : ""}"></i>`).join("");
    return `<div class="em-progress-dots" role="img" aria-label="Question ${roundIndex + 1} of ${ROUNDS_PER_SET}">${dots}</div>`;
  }

  function choicesHtml(round) {
    return `<div class="em-choices" role="group" aria-label="Choose the answer">${round.choices.map((c, idx) => `<button class="em-choice" type="button" data-choice="${idx}" aria-label="${c}">${c}</button>`).join("")}</div>`;
  }

  function equationHtml(a, op, b, result) {
    return `<div class="em-equation" aria-hidden="true"><span class="em-chip em-chip-a">${a}</span><span class="em-op">${op}</span><span class="em-chip em-chip-b">${b}</span><span class="em-op">=</span><span class="em-chip em-chip-ans">${result}</span></div>`;
  }

  function updateStarPill(stars) {
    if (!root) return;
    root.querySelectorAll(".em-pill").forEach(p => {
      p.setAttribute("aria-label", stars + " stars");
      const s = p.querySelector("span");
      if (s) s.textContent = String(stars);
    });
  }

  function updateSoundButtons() {
    if (!root) return;
    root.querySelectorAll(".em-sound").forEach(btn => {
      btn.setAttribute("aria-pressed", String(soundOn));
      btn.setAttribute("aria-label", soundOn ? "Sound on. Turn sound off." : "Sound off. Turn sound on.");
      btn.innerHTML = icon(soundOn ? "speaker" : "mute") + `<span class="em-btn-text">${soundOn ? "Sound on" : "Sound off"}</span>`;
    });
  }

  function toggleSound(force) {
    const next = typeof force === "boolean" ? force : !soundOn;
    if (next === soundOn) return;
    soundOn = next;
    if (profile) {
      own = loadOwn(profile);
      own.sound = soundOn;
      saveOwn(profile, own);
    }
    if (!soundOn) stopAllSound();
    else playTapTone(5);
    updateSoundButtons();
  }

  function setFeedback(html) {
    const fb = root && root.querySelector("#em-feedback");
    if (fb) fb.innerHTML = html;
  }

  function clearFeedback() {
    setFeedback("");
  }

  function goodFeedback(title, detail, extraHtml) {
    setFeedback(`<div class="em-feedback-card em-good">
      <div class="em-feedback-icon" aria-hidden="true">${icon("check")}</div>
      <div class="em-feedback-body">
        <p class="em-feedback-title">${esc(title)}</p>
        ${detail ? `<p class="em-feedback-detail">${esc(detail)}</p>` : ""}
        ${extraHtml || ""}
      </div>
      <button class="em-next-btn" type="button" data-action="next" aria-label="Next question">Next ${icon("arrow")}</button>
    </div>`);
    const next = root.querySelector(".em-next-btn");
    if (next) next.focus({ preventScroll: true });
  }

  function tryFeedback(title, detail, extraHtml) {
    setFeedback(`<div class="em-feedback-card em-try">
      <div class="em-feedback-icon" aria-hidden="true">${icon("eye")}</div>
      <div class="em-feedback-body">
        <p class="em-feedback-title">${esc(title)}</p>
        ${detail ? `<p class="em-feedback-detail">${esc(detail)}</p>` : ""}
        ${extraHtml || ""}
      </div>
    </div>`);
  }

  function countingFeedback(title, detail) {
    setFeedback(`<div class="em-feedback-card em-try">
      <div class="em-feedback-icon" aria-hidden="true">${icon("count")}</div>
      <div class="em-feedback-body">
        <p class="em-feedback-title">${esc(title)}</p>
        <p class="em-feedback-detail">${esc(detail)}</p>
      </div>
    </div>`);
  }

  function updateReadout(text) {
    const r = root && root.querySelector("#em-count-readout");
    if (r) r.textContent = text;
  }

  function disableChoices() {
    if (!root) return;
    root.querySelectorAll(".em-choice").forEach(b => { b.disabled = true; });
  }

  /* ---------- Counting animation ---------- */

  function animateCount(elements, opts) {
    const token = session ? session.token : 0;
    const reduced = prefersReducedMotion();
    const stepMs = reduced ? 80 : opts.speakNumbers ? 650 : 180;
    elements.forEach(el => {
      el.classList.remove("is-counted");
      const badge = el.querySelector(".em-count-badge");
      if (badge) badge.textContent = "";
    });
    elements.forEach((el, i) => {
      schedule(() => {
        if (!active || !session || session.token !== token) return;
        el.classList.add("is-counted");
        const badge = el.querySelector(".em-count-badge");
        if (badge) badge.textContent = String(i + 1);
        playTapTone(i + 1);
        if (opts.speakNumbers) speakNumber(i + 1);
      }, i * stepMs);
    });
    schedule(() => {
      if (!active || !session || session.token !== token) return;
      opts.onDone();
    }, elements.length * stepMs + (reduced ? 60 : 180));
  }

  function guidedCount(elements, st, finalize) {
    st.busy = true;
    disableChoices();
    countingFeedback("Count with me.", "Watch the numbers.");
    playTryTone();
    animateCount(elements, {
      speakNumbers: true,
      onDone: () => {
        st.busy = false;
        if (!root) return;
        root.querySelectorAll(".em-choice").forEach(b => {
          if (!b.classList.contains("is-wrong")) b.disabled = false;
        });
        finalize();
      }
    });
  }

  /* ---------- Workspace renderers ---------- */

  function renderWorkspace(round) {
    const ws = root.querySelector("#em-workspace");
    if (!ws) return;
    if (round.skill === "count") renderCountWorkspace(ws, round);
    else if (round.skill === "show") renderShowWorkspace(ws, round);
    else if (round.skill === "compare") renderCompareWorkspace(ws, round);
    else if (round.skill === "make") renderMakeWorkspace(ws, round);
    else if (round.skill === "add") renderAddWorkspace(ws, round);
    else if (round.skill === "take") renderTakeWorkspace(ws, round);
  }

  function renderCountWorkspace(ws, round) {
    const n = round.n;
    if (round.layout === "frame") {
      const cells = Array.from({ length: 10 }, (_, i) => {
        if (i < n) {
          return `<button class="em-cell em-cell-btn em-counter-btn" type="button" data-counter="${i}" aria-label="Dot ${i + 1}. Tap to count.">${counterSvg("dot")}<span class="em-count-badge" aria-hidden="true"></span></button>`;
        }
        return `<span class="em-cell em-cell-empty" aria-hidden="true"></span>`;
      }).join("");
      ws.innerHTML = `<p class="em-tap-hint">Tap each dot to count.</p><div class="em-frame em-frame-10" role="group" aria-label="Ten frame with ${n} dots">${cells}</div>${choicesHtml(round)}`;
    } else {
      const row = Array.from({ length: n }, (_, i) => `<button class="em-row-counter em-counter-btn" type="button" data-counter="${i}" aria-label="Dot ${i + 1}. Tap to count.">${counterSvg("dot")}<span class="em-count-badge" aria-hidden="true"></span></button>`).join("");
      ws.innerHTML = `<p class="em-tap-hint">Tap each dot to count.</p><div class="em-row" role="group" aria-label="${n} dots">${row}</div>${choicesHtml(round)}`;
    }
  }

  function renderShowWorkspace(ws, round) {
    const target = round.target;
    const cells = Array.from({ length: 10 }, (_, i) => `<button class="em-cell em-cell-btn em-cell-empty" type="button" data-cell="${i}" aria-label="Empty space ${i + 1}. Tap to add a berry."><span class="em-cell-plus" aria-hidden="true">+</span></button>`).join("");
    const peekDots = Array.from({ length: target }, () => "<i></i>").join("");
    ws.innerHTML = `<div class="em-show-layout">
      <p class="em-tap-hint">Tap empty spaces to add berries.</p>
      <div class="em-target-card">
        <span class="em-target-label">Show me</span>
        <span class="em-target-num" aria-hidden="true">${target}</span>
        <button class="em-peek-btn" type="button" data-action="peek" aria-pressed="false" aria-label="Show ${target} dots">${icon("eye")} Peek</button>
        <div class="em-peek-dots" id="em-peek-dots" hidden>${peekDots}</div>
      </div>
      <div class="em-frame em-frame-10" role="group" aria-label="Ten frame. Show ${target}.">${cells}</div>
      <p class="em-count-readout" id="em-count-readout" aria-live="polite">0 berries</p>
    </div>`;
  }

  function renderCompareWorkspace(ws, round) {
    const box = (label, n, cls, key) => {
      const cells = Array.from({ length: 10 }, (_, i) => `<span class="em-mini-cell${i < n ? " is-filled" : ""}">${i < n ? counterSvg("dot") : ""}</span>`).join("");
      return `<button class="em-group-box em-group-${cls}" type="button" data-box="${key}" aria-label="${label} box, ${n} dots">
        <span class="em-group-label">${label}</span>
        <span class="em-frame-mini" aria-hidden="true">${cells}</span>
      </button>`;
    };
    ws.innerHTML = `<p class="em-tap-hint">Tap the box with ${round.ask} dots.</p><div class="em-compare-row">${box("Blue", round.a, "blue", "a")}<span class="em-vs" aria-hidden="true">or</span>${box("Orange", round.b, "orange", "b")}</div>`;
  }

  function renderMakeWorkspace(ws, round) {
    const target = round.target;
    const start = round.start;
    const cells = Array.from({ length: target }, (_, i) => {
      if (i < start) {
        return `<span class="em-cell em-cell-filled em-cell-fixed" data-cell="${i}" aria-label="Flower already in the frame">${counterSvg("flower")}<span class="em-count-badge" aria-hidden="true"></span></span>`;
      }
      return `<button class="em-cell em-cell-btn em-cell-empty" type="button" data-cell="${i}" aria-label="Empty space ${i + 1}. Tap to add a flower."><span class="em-cell-plus" aria-hidden="true">+</span></button>`;
    }).join("");
    ws.innerHTML = `<div class="em-make-layout">
      <div class="em-make-head">
        <div class="em-target-card"><span class="em-target-label">Make</span><span class="em-target-num" aria-hidden="true">${target}</span></div>
        <p class="em-make-hint">${start} flowers are already there. Add more to make ${target}.</p>
      </div>
      <div class="em-frame em-frame-${target}" role="group" aria-label="${target} frame. Make ${target}.">${cells}</div>
      <p class="em-count-readout" id="em-count-readout" aria-live="polite">${start} of ${target}</p>
    </div>`;
  }

  function renderAddWorkspace(ws, round) {
    const a = round.a;
    const b = round.b;
    const cells = Array.from({ length: 10 }, (_, i) => {
      if (i < a) {
        return `<button class="em-cell em-cell-btn em-counter-btn em-group-a" type="button" data-counter="${i}" aria-label="Blue dot ${i + 1}. Tap to count.">${counterSvg("dot")}<span class="em-count-badge" aria-hidden="true"></span></button>`;
      }
      if (i < a + b) {
        return `<button class="em-cell em-cell-btn em-counter-btn em-group-b" type="button" data-counter="${i}" aria-label="Gold seed ${i - a + 1}. Tap to count.">${counterSvg("seed")}<span class="em-count-badge" aria-hidden="true"></span></button>`;
      }
      return `<span class="em-cell em-cell-empty" aria-hidden="true"></span>`;
    }).join("");
    ws.innerHTML = `<p class="em-tap-hint">Tap each dot and seed to count.</p>
      <div class="em-equation-preview" aria-hidden="true"><span class="em-chip em-chip-a">${a}</span><span class="em-op">+</span><span class="em-chip em-chip-b">${b}</span><span class="em-op">=</span><span class="em-chip em-chip-q">?</span></div>
      <div class="em-frame em-frame-10" role="group" aria-label="Ten frame with ${a} blue dots and ${b} gold seeds">${cells}</div>
      ${choicesHtml(round)}`;
  }

  function renderTakeWorkspace(ws, round) {
    const start = round.start;
    const take = round.take;
    const cells = Array.from({ length: 10 }, (_, i) => {
      if (i < start) {
        return `<button class="em-cell em-cell-btn em-counter-btn em-berry-btn" type="button" data-berry="${i}" aria-label="Berry ${i + 1}. Tap to take away.">${counterSvg("berry")}<span class="em-count-badge" aria-hidden="true"></span></button>`;
      }
      return `<span class="em-cell em-cell-empty" aria-hidden="true"></span>`;
    }).join("");
    ws.innerHTML = `<p class="em-tap-hint">Tap berries to put them in the basket.</p>
      <div class="em-take-head">
        <div class="em-target-card em-take-card"><span class="em-target-label">Take away</span><span class="em-target-num" aria-hidden="true">${take}</span></div>
        <div class="em-basket" id="em-basket" aria-label="Basket. 0 of ${take} berries taken.">
          <span class="em-basket-label">${icon("basket")} Basket <b id="em-basket-count">0</b> / ${take}</span>
          <div class="em-basket-items" id="em-basket-items"></div>
        </div>
      </div>
      <div class="em-frame em-frame-10" role="group" aria-label="Ten frame with ${start} berries">${cells}</div>
      <div class="em-choices-wrap" id="em-choices-wrap" hidden>
        <p class="em-choices-label">How many are left?</p>
        ${choicesHtml(round)}
      </div>`;
  }

  /* ---------- Round state ---------- */

  function createRoundState(round) {
    const st = {
      solved: false,
      attempts: 0,
      hadCorrection: false,
      busy: false,
      wrongChoices: new Set(),
      wrongBoxes: new Set(),
      counted: 0,
      countedOrder: new Map(),
      filled: new Set(),
      removed: new Set(),
      removedOrder: [],
      phase: "play"
    };
    if (round.skill === "make") {
      for (let i = 0; i < round.start; i++) st.filled.add(i);
    }
    if (round.skill === "take") st.phase = "take";
    return st;
  }

  function markSolved(firstTry) {
    const st = session.state;
    if (st.solved) return false;
    st.solved = true;
    st.busy = false;
    if (firstTry) session.firstTryCount += 1;
    own = loadOwn(profile);
    const skillState = own.skills[session.skillId];
    skillState.solved = Math.min(skillState.solved + 1, 1000000);
    if (firstTry) skillState.firstTry = Math.min(skillState.firstTry + 1, skillState.solved);
    skillState.nextRound = (skillState.nextRound + 1) % ROUNDS_PER_SET;
    if (skillState.nextRound === 0) {
      skillState.sets = Math.min(skillState.sets + 1, 1000000);
      skillState.mastered = true;
    }
    own.lastSkill = session.skillId;
    saveOwn(profile, own);
    const shared = addSharedStar(profile);
    updateStarPill(shared.stars);
    return true;
  }

  /* ---------- Count handlers ---------- */

  function countCounterClick(btn) {
    const st = session.state;
    if (st.solved || st.busy) return;
    const i = Number(btn.dataset.counter);
    if (st.countedOrder.has(i)) {
      speakNumber(st.countedOrder.get(i));
      return;
    }
    st.counted += 1;
    st.countedOrder.set(i, st.counted);
    btn.classList.add("is-counted");
    const badge = btn.querySelector(".em-count-badge");
    if (badge) badge.textContent = String(st.counted);
    playTapTone(st.counted);
    speakNumber(st.counted);
  }

  function countChoiceClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy) return;
    const idx = Number(btn.dataset.choice);
    if (st.wrongChoices.has(idx)) return;
    if (idx === round.answerIndex) {
      st.busy = true;
      disableChoices();
      root.querySelectorAll(".em-counter-btn").forEach(b => { b.disabled = true; });
      const counters = Array.from(root.querySelectorAll(".em-counter-btn"));
      animateCount(counters, {
        speakNumbers: false,
        onDone: () => {
          st.busy = false;
          markSolved(st.attempts === 0 && !st.hadCorrection);
          const n = round.n;
          const title = `Yes! ${n} ${n === 1 ? "dot" : "dots"}.`;
          goodFeedback(title, `You counted ${n}.`);
          speak(`Yes, ${n} ${n === 1 ? "dot" : "dots"}.`);
          playGoodTone();
        }
      });
    } else {
      st.attempts += 1;
      st.wrongChoices.add(idx);
      btn.classList.add("is-wrong");
      btn.disabled = true;
      const counters = Array.from(root.querySelectorAll(".em-counter-btn"));
      guidedCount(counters, st, () => {
        const n = round.n;
        const hint = st.attempts >= 2;
        const correctBtn = root.querySelector(`.em-choice[data-choice="${round.answerIndex}"]`);
        if (hint && correctBtn) correctBtn.classList.add("is-hint");
        tryFeedback(`That's ${n}.`, hint ? `Tap ${n}.` : "Try again.");
        speak(`That's ${n}. ${hint ? `Tap ${n}.` : "Try again."}`);
        if (hint && correctBtn) correctBtn.focus({ preventScroll: true });
        else {
          const first = root.querySelector(".em-choice:not(:disabled)");
          if (first) first.focus({ preventScroll: true });
        }
      });
    }
  }

  /* ---------- Show handlers ---------- */

  function showCellClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy) return;
    const i = Number(btn.dataset.cell);
    if (st.filled.has(i)) {
      st.filled.delete(i);
      btn.classList.remove("em-cell-filled");
      btn.classList.add("em-cell-empty");
      btn.innerHTML = `<span class="em-cell-plus" aria-hidden="true">+</span>`;
      btn.setAttribute("aria-label", `Empty space ${i + 1}. Tap to add a berry.`);
      const count = st.filled.size;
      updateReadout(`${count} ${count === 1 ? "berry" : "berries"}`);
      playTapTone(count);
      if (count > 0) speakNumber(count);
      else speak("Zero.");
      if (count === round.target) solveShow(round, st);
      else if (count > round.target) {
        st.hadCorrection = true;
        tryFeedback(`That's ${count}.`, `We need ${round.target}. Tap a berry to take one away.`);
        speak(`That's ${count}. We need ${round.target}. Tap a berry to take one away.`);
        playTryTone();
      } else clearFeedback();
    } else {
      st.filled.add(i);
      btn.classList.remove("em-cell-empty");
      btn.classList.add("em-cell-filled");
      btn.innerHTML = `${counterSvg("berry")}<span class="em-count-badge" aria-hidden="true"></span>`;
      btn.setAttribute("aria-label", "Berry. Tap to take away.");
      const count = st.filled.size;
      updateReadout(`${count} ${count === 1 ? "berry" : "berries"}`);
      playTapTone(count);
      speakNumber(count);
      if (count === round.target) solveShow(round, st);
      else if (count > round.target) {
        st.hadCorrection = true;
        tryFeedback(`That's ${count}.`, `We need ${round.target}. Tap a berry to take one away.`);
        speak(`That's ${count}. We need ${round.target}. Tap a berry to take one away.`);
        playTryTone();
      } else clearFeedback();
    }
  }

  function solveShow(round, st) {
    if (st.solved) return;
    st.busy = true;
    const cells = Array.from(root.querySelectorAll(".em-cell-btn"));
    cells.forEach(c => { c.disabled = true; });
    const filled = cells.filter(c => st.filled.has(Number(c.dataset.cell)));
    animateCount(filled, {
      speakNumbers: false,
      onDone: () => {
        st.busy = false;
        markSolved(st.attempts === 0 && !st.hadCorrection);
        const title = `Yes! ${round.target} berries.`;
        goodFeedback(title, `You showed ${round.target}.`);
        speak(`Yes! ${round.target} berries. You showed ${round.target}.`);
        playGoodTone();
      }
    });
  }

  function togglePeek(btn) {
    const dots = root && root.querySelector("#em-peek-dots");
    if (!dots) return;
    const show = dots.hidden;
    dots.hidden = !show;
    btn.setAttribute("aria-pressed", String(show));
    if (show) {
      speak(`${session.round.target} dots.`);
      playTapTone(3);
    }
  }

  /* ---------- Compare handlers ---------- */

  function compareStripHtml(a, b) {
    const small = Math.min(a, b);
    const row = (n, cls) => `<div class="em-strip-row ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="em-strip-dot${i >= small ? " is-extra" : ""}"></span>`).join("")}</div>`;
    return `<div class="em-compare-strip">${row(a, "em-strip-a")}${row(b, "em-strip-b")}</div>`;
  }

  function compareBoxClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy) return;
    const key = btn.dataset.box;
    if (st.wrongBoxes.has(key)) return;
    const correctKey = round.ask === "more" ? (round.a > round.b ? "a" : "b") : (round.a < round.b ? "a" : "b");
    const big = Math.max(round.a, round.b);
    const small = Math.min(round.a, round.b);
    if (key === correctKey) {
      markSolved(st.attempts === 0 && !st.hadCorrection);
      root.querySelectorAll(".em-group-box").forEach(b => { b.disabled = true; });
      btn.classList.add("is-correct");
      const title = round.ask === "more" ? `Yes! ${big} is more than ${small}.` : `Yes! ${small} is fewer than ${big}.`;
      const detail = round.ask === "more" ? "The box with more has extra dots." : "The box with fewer has fewer dots.";
      goodFeedback(title, detail, compareStripHtml(round.a, round.b));
      speak(title);
      playGoodTone();
    } else {
      st.attempts += 1;
      st.wrongBoxes.add(key);
      btn.classList.add("is-wrong");
      btn.disabled = true;
      const title = round.ask === "more" ? `${big} is more than ${small}.` : `${small} is fewer than ${big}.`;
      const hint = st.attempts >= 2;
      const correctBtn = root.querySelector(`.em-group-box[data-box="${correctKey}"]`);
      if (hint && correctBtn) correctBtn.classList.add("is-hint");
      const detail = hint ? `Tap the ${correctKey === "a" ? "blue" : "orange"} box.` : "Try again.";
      tryFeedback(title, detail, compareStripHtml(round.a, round.b));
      speak(`${title} ${detail}`);
      playTryTone();
      if (hint && correctBtn) correctBtn.focus({ preventScroll: true });
      else {
        const other = root.querySelector(".em-group-box:not(:disabled)");
        if (other) other.focus({ preventScroll: true });
      }
    }
  }

  /* ---------- Make handlers ---------- */

  function makeCellClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy) return;
    const i = Number(btn.dataset.cell);
    if (st.filled.has(i)) return;
    st.filled.add(i);
    btn.classList.remove("em-cell-empty");
    btn.classList.add("em-cell-filled");
    btn.disabled = true;
    btn.innerHTML = `${counterSvg("flower")}<span class="em-count-badge" aria-hidden="true"></span>`;
    btn.setAttribute("aria-label", "Flower added.");
    const count = st.filled.size;
    updateReadout(`${count} of ${round.target}`);
    playTapTone(count);
    speakNumber(count);
    if (count === round.target) solveMake(round, st);
    else {
      const next = root.querySelector(".em-cell-btn:not(:disabled)");
      if (next) next.focus({ preventScroll: true });
    }
  }

  function solveMake(round, st) {
    if (st.solved) return;
    st.busy = true;
    const cells = Array.from(root.querySelectorAll(".em-cell"));
    const filled = cells.filter(c => st.filled.has(Number(c.dataset.cell)));
    animateCount(filled, {
      speakNumbers: false,
      onDone: () => {
        st.busy = false;
        markSolved(st.attempts === 0 && !st.hadCorrection);
        const add = round.target - round.start;
        const title = `Yes! ${round.start} and ${add} make ${round.target}.`;
        goodFeedback(title, "You filled the frame.", equationHtml(round.start, "+", add, round.target));
        speak(title);
        playGoodTone();
      }
    });
  }

  /* ---------- Add handlers ---------- */

  function addCounterClick(btn) {
    const st = session.state;
    if (st.solved || st.busy) return;
    const i = Number(btn.dataset.counter);
    if (st.countedOrder.has(i)) {
      speakNumber(st.countedOrder.get(i));
      return;
    }
    st.counted += 1;
    st.countedOrder.set(i, st.counted);
    btn.classList.add("is-counted");
    const badge = btn.querySelector(".em-count-badge");
    if (badge) badge.textContent = String(st.counted);
    playTapTone(st.counted);
    speakNumber(st.counted);
  }

  function addChoiceClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy) return;
    const idx = Number(btn.dataset.choice);
    if (st.wrongChoices.has(idx)) return;
    if (idx === round.answerIndex) {
      st.busy = true;
      disableChoices();
      root.querySelectorAll(".em-counter-btn").forEach(b => { b.disabled = true; });
      const counters = Array.from(root.querySelectorAll(".em-counter-btn"));
      animateCount(counters, {
        speakNumbers: false,
        onDone: () => {
          st.busy = false;
          markSolved(st.attempts === 0 && !st.hadCorrection);
          const title = `Yes! ${round.a} and ${round.b} make ${round.sum}.`;
          goodFeedback(title, `You counted ${round.sum}.`, equationHtml(round.a, "+", round.b, round.sum));
          speak(title);
          playGoodTone();
        }
      });
    } else {
      st.attempts += 1;
      st.wrongChoices.add(idx);
      btn.classList.add("is-wrong");
      btn.disabled = true;
      const counters = Array.from(root.querySelectorAll(".em-counter-btn"));
      guidedCount(counters, st, () => {
        const hint = st.attempts >= 2;
        const correctBtn = root.querySelector(`.em-choice[data-choice="${round.answerIndex}"]`);
        if (hint && correctBtn) correctBtn.classList.add("is-hint");
        const title = `${round.a} and ${round.b} make ${round.sum}.`;
        const detail = hint ? `Tap ${round.sum}.` : "Try again.";
        tryFeedback(title, detail, equationHtml(round.a, "+", round.b, round.sum));
        speak(`${title} ${detail}`);
        if (hint && correctBtn) correctBtn.focus({ preventScroll: true });
        else {
          const first = root.querySelector(".em-choice:not(:disabled)");
          if (first) first.focus({ preventScroll: true });
        }
      });
    }
  }

  /* ---------- Take handlers ---------- */

  function takeBerryClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy || st.phase !== "take") return;
    const i = Number(btn.dataset.berry);
    if (st.removed.has(i)) return;
    st.removed.add(i);
    st.removedOrder.push(i);
    btn.classList.remove("em-cell-btn", "em-counter-btn", "em-berry-btn");
    btn.classList.add("em-cell-taken");
    btn.disabled = true;
    btn.innerHTML = `<span class="em-cell-plus" aria-hidden="true">✓</span>`;
    btn.setAttribute("aria-label", "Berry taken.");
    const basket = root.querySelector("#em-basket-items");
    if (basket) basket.insertAdjacentHTML("beforeend", counterSvg("berry"));
    const count = st.removed.size;
    const basketEl = root.querySelector("#em-basket");
    if (basketEl) basketEl.setAttribute("aria-label", `Basket. ${count} of ${round.take} berries taken.`);
    const basketCount = root.querySelector("#em-basket-count");
    if (basketCount) basketCount.textContent = String(count);
    playTapTone(count);
    speakNumber(count);
    if (count === round.take) {
      st.phase = "answer";
      root.querySelectorAll(".em-berry-btn").forEach(b => { b.disabled = true; });
      const wrap = root.querySelector("#em-choices-wrap");
      if (wrap) wrap.hidden = false;
      speak("How many are left?");
      const first = root.querySelector(".em-choice:not(:disabled)");
      if (first) first.focus({ preventScroll: true });
    }
  }

  function takeChoiceClick(btn) {
    const round = session.round;
    const st = session.state;
    if (st.solved || st.busy || st.phase !== "answer") return;
    const idx = Number(btn.dataset.choice);
    if (st.wrongChoices.has(idx)) return;
    if (idx === round.answerIndex) {
      st.busy = true;
      disableChoices();
      const remaining = Array.from(root.querySelectorAll(".em-berry-btn"));
      animateCount(remaining, {
        speakNumbers: false,
        onDone: () => {
          st.busy = false;
          markSolved(st.attempts === 0 && !st.hadCorrection);
          const title = `Yes! ${round.start} take away ${round.take} leaves ${round.left}.`;
          goodFeedback(title, `${round.left} ${round.left === 1 ? "berry is" : "berries are"} left.`, equationHtml(round.start, "−", round.take, round.left));
          speak(title);
          playGoodTone();
        }
      });
    } else {
      st.attempts += 1;
      st.wrongChoices.add(idx);
      btn.classList.add("is-wrong");
      btn.disabled = true;
      const remaining = Array.from(root.querySelectorAll(".em-berry-btn"));
      guidedCount(remaining, st, () => {
        const hint = st.attempts >= 2;
        const correctBtn = root.querySelector(`.em-choice[data-choice="${round.answerIndex}"]`);
        if (hint && correctBtn) correctBtn.classList.add("is-hint");
        const title = `${round.start} take away ${round.take} leaves ${round.left}.`;
        const detail = hint ? `Tap ${round.left}.` : "Try again.";
        tryFeedback(title, detail, equationHtml(round.start, "−", round.take, round.left));
        speak(`${title} ${detail}`);
        if (hint && correctBtn) correctBtn.focus({ preventScroll: true });
        else {
          const first = root.querySelector(".em-choice:not(:disabled)");
          if (first) first.focus({ preventScroll: true });
        }
      });
    }
  }

  /* ---------- Views ---------- */

  function showChooser() {
    clearTimers();
    stopAllSound();
    session = null;
    const cards = Object.keys(PROFILES).map(key => {
      const p = PROFILES[key];
      const shared = loadShared(key);
      return `<button class="em-profile-card ${key}" type="button" data-action="choose-profile" data-profile="${key}" aria-label="Play as ${esc(p.name)}, ${shared.stars} stars">
        <span class="em-art"><img src="${p.icon}" alt=""></span>
        <span class="em-name">${esc(p.name)}</span>
        <span class="em-stars">${icon("star")}<span>${shared.stars}</span></span>
      </button>`;
    }).join("");
    root.innerHTML = `<div class="em-screen em-chooser">
      <h1>Math Garden</h1>
      <p class="em-subtitle">Who is playing today?</p>
      <div class="em-profiles">${cards}</div>
      <a class="em-world-link" href="index.html">Little Explorers</a>
    </div>`;
    schedule(() => { if (active && !profile) speak("Who is playing today?"); }, 260);
  }

  function showHome() {
    clearTimers();
    stopAllSound();
    session = null;
    own = loadOwn(profile);
    soundOn = own.sound;
    const shared = loadShared(profile);
    const p = PROFILES[profile];
    const nextSkill = SKILLS.find(s => !own.skills[s.id].mastered) || SKILL_MAP[own.lastSkill] || SKILLS[0];
    const nextState = own.skills[nextSkill.id];
    const nextStatus = nextState.mastered ? "Mastered! Practice again." : nextState.nextRound > 0 ? `${nextState.nextRound} of ${ROUNDS_PER_SET} done in this set.` : "Start this step.";
    const stones = SKILLS.map((s, idx) => {
      const st = own.skills[s.id];
      const filled = st.mastered ? ROUNDS_PER_SET : st.nextRound;
      const status = st.mastered ? "Mastered" : st.solved > 0 ? `${st.nextRound} of ${ROUNDS_PER_SET} done` : "Not started";
      const dots = Array.from({ length: ROUNDS_PER_SET }, (_, i) => `<i class="${i < filled ? "on" : ""}"></i>`).join("");
      return `<li><button class="em-stone em-stone-${s.color}${st.mastered ? " is-mastered" : ""}" type="button" data-action="play-skill" data-skill="${s.id}" aria-label="${esc(s.name)}. ${esc(s.desc)}. ${esc(status)}.">
        ${st.mastered ? `<span class="em-stone-badge" aria-hidden="true"><img src="../icons/stickers.svg" alt=""></span>` : ""}
        <span class="em-stone-top"><span class="em-stone-num" aria-hidden="true">${idx + 1}</span><span class="em-stone-art" aria-hidden="true">${icon(s.icon)}</span></span>
        <span class="em-stone-text"><b>${esc(s.name)}</b><span>${esc(s.desc)}</span></span>
        <span class="em-stone-dots" aria-hidden="true">${dots}</span>
      </button></li>`;
    }).join("");
    root.innerHTML = `<div class="em-screen em-home">
      ${topbarHtml({ homeAction: "exit", homeLabel: "Back to Little Explorers", homeText: "Little Explorers", stars: shared.stars, avatarHtml: `<button class="em-avatar-btn" type="button" data-action="switch" aria-label="Switch player"><img src="${p.icon}" alt=""></button>` })}
      <section class="em-hero">
        <div class="em-brand">
          <span class="em-brand-mark" aria-hidden="true">${icon("make")}</span>
          <h1 class="em-logo">Math Garden</h1>
          <p class="em-hero-sub">Count, build, and play with numbers.</p>
          <button class="em-big-btn em-secondary" type="button" data-action="repeat-home" aria-label="Hear the words again">${icon("speaker")} Listen</button>
        </div>
        <div class="em-next-card">
          <p class="em-next-label">Next up</p>
          <div class="em-next-head">
            <span class="em-next-art" aria-hidden="true">${icon(nextSkill.icon)}</span>
            <div><h2>${esc(nextSkill.name)}</h2><p>${esc(nextSkill.desc)}</p></div>
          </div>
          <p class="em-next-status">${esc(nextStatus)}</p>
          <button class="em-big-btn em-primary" type="button" data-action="play-skill" data-skill="${nextSkill.id}" aria-label="Play ${esc(nextSkill.name)}">Play ${icon("arrow")}</button>
        </div>
      </section>
      <section class="em-path" aria-label="Math path">
        <ol class="em-stones">${stones}</ol>
      </section>
      <footer class="em-home-foot">
        <button class="em-text-btn" type="button" data-action="grownups">${icon("grownup")} Grown-ups</button>
      </footer>
    </div>`;
    schedule(() => { if (active && !session) speak("Pick a math game."); }, 260);
  }

  function renderSkillScreen(round) {
    clearTimers();
    stopAllSound();
    const skill = SKILL_MAP[round.skill];
    const shared = loadShared(profile);
    root.innerHTML = `<div class="em-screen em-skill">
      ${topbarHtml({ homeAction: "home", homeLabel: "Back to Math Garden", homeText: "Home", progressHtml: progressDotsHtml(session.roundIndex), stars: shared.stars })}
      <section class="em-prompt-card">
        <button class="em-speaker-btn" type="button" data-action="repeat" aria-label="Hear the question again">${icon("speaker")}</button>
        <div class="em-prompt-text">
          <p class="em-prompt-title" id="em-prompt" tabindex="-1">${esc(round.prompt)}</p>
          <p class="em-prompt-meta">${esc(skill.name)} · ${session.roundIndex + 1} of ${ROUNDS_PER_SET}</p>
        </div>
      </section>
      <section class="em-workspace" id="em-workspace" aria-label="${esc(skill.name)} play area"></section>
      <div class="em-feedback" id="em-feedback" aria-live="polite" aria-atomic="true"></div>
    </div>`;
    renderWorkspace(round);
    const promptEl = root.querySelector("#em-prompt");
    if (promptEl) promptEl.focus({ preventScroll: true });
    schedule(() => { if (active && session && session.round === round) speak(round.voice, round.clip); }, 240);
  }

  function renderRound() {
    clearTimers();
    stopAllSound();
    session.token += 1;
    const round = session.rounds[session.roundIndex];
    session.round = round;
    session.state = createRoundState(round);
    renderSkillScreen(round);
  }

  function startSkill(skillId) {
    clearTimers();
    stopAllSound();
    if (!profile || !SKILL_MAP[skillId]) {
      showHome();
      return;
    }
    own = loadOwn(profile);
    soundOn = own.sound;
    const skillState = own.skills[skillId];
    const rounds = makeRounds(skillId, skillState.sets);
    const roundIndex = Math.min(skillState.nextRound, ROUNDS_PER_SET - 1);
    session = { skillId, rounds, roundIndex, firstTryCount: 0, token: 0, round: null, state: null };
    own.lastSkill = skillId;
    saveOwn(profile, own);
    renderRound();
  }

  function nextRound() {
    if (!session) return;
    if (session.roundIndex + 1 >= ROUNDS_PER_SET) {
      renderCelebration();
      return;
    }
    session.roundIndex += 1;
    renderRound();
  }

  function nextSkillId(skillId) {
    const idx = SKILLS.findIndex(s => s.id === skillId);
    if (idx < 0 || idx + 1 >= SKILLS.length) return null;
    return SKILLS[idx + 1].id;
  }

  function renderCelebration() {
    clearTimers();
    stopAllSound();
    const skill = SKILL_MAP[session.skillId];
    const shared = loadShared(profile);
    const next = nextSkillId(session.skillId);
    const firstTry = session.firstTryCount;
    root.innerHTML = `<div class="em-screen em-celebrate">
      ${topbarHtml({ homeAction: "home", homeLabel: "Back to Math Garden", homeText: "Home", stars: shared.stars })}
      <section class="em-celebrate-card">
        <div class="em-bloom" aria-hidden="true">${icon("flower")}${icon("star")}${icon("flower")}</div>
        <h1>You did it!</h1>
        <p class="em-celebrate-skill">${esc(skill.name)}</p>
        <div class="em-big-stars" aria-hidden="true">${Array.from({ length: ROUNDS_PER_SET }, () => `<img src="../icons/stickers.svg" alt="">`).join("")}</div>
        <p class="em-celebrate-detail">You finished all ${ROUNDS_PER_SET} rounds${firstTry === ROUNDS_PER_SET ? " on the first try!" : ` with ${firstTry} on the first try.`}</p>
        <div class="em-celebrate-actions">
          <button class="em-big-btn em-primary" type="button" data-action="next-skill" data-skill="${next || ""}">${next ? `Next: ${esc(SKILL_MAP[next].name)}` : "Back to Math Garden"} ${icon("arrow")}</button>
          <button class="em-big-btn em-secondary" type="button" data-action="again" data-skill="${session.skillId}">Play again</button>
          <button class="em-big-btn em-ghost" type="button" data-action="home">Math Garden home</button>
        </div>
      </section>
    </div>`;
    speak("You did it! Five stars!");
    playGoodTone();
    const primary = root.querySelector(".em-celebrate-actions .em-primary");
    if (primary) primary.focus({ preventScroll: true });
  }

  /* ---------- Grown-ups dialog ---------- */

  function ensureDialog() {
    if (dialogEl && document.body.contains(dialogEl)) return dialogEl;
    dialogEl = document.getElementById("em-grownups");
    if (!dialogEl) {
      dialogEl = document.createElement("dialog");
      dialogEl.id = "em-grownups";
      dialogEl.className = "em-dialog";
      document.body.appendChild(dialogEl);
    }
    dialogEl.addEventListener("click", e => {
      if (e.target === dialogEl) {
        closeGrownups();
        return;
      }
      const btn = e.target.closest("[data-action='close-grownups']");
      if (btn) closeGrownups();
    });
    return dialogEl;
  }

  function openGrownups() {
    if (!profile) return;
    const dlg = ensureDialog();
    const ownState = loadOwn(profile);
    const rows = SKILLS.map(s => {
      const st = ownState.skills[s.id];
      const filled = st.mastered ? ROUNDS_PER_SET : st.nextRound;
      const pct = st.solved ? Math.round(st.firstTry / st.solved * 100) : 0;
      const status = st.mastered ? "Mastered" : st.solved > 0 ? "Practicing" : "Not started";
      const statusClass = st.mastered ? "is-mastered" : st.solved > 0 ? "is-practicing" : "";
      return `<li class="em-readiness-row">
        <div class="em-readiness-head"><b>${esc(s.name)}</b><span class="em-status ${statusClass}">${status}</span></div>
        <p>${esc(s.desc)}</p>
        <progress class="em-progress" max="${ROUNDS_PER_SET}" value="${filled}" aria-label="${filled} of ${ROUNDS_PER_SET} done">${filled} of ${ROUNDS_PER_SET}</progress>
        <p>${st.mastered ? "Sticker earned" : `${filled} of ${ROUNDS_PER_SET} in this set`} · ${st.solved} solved · ${pct}% first try</p>
      </li>`;
    }).join("");
    dlg.innerHTML = `<h2 id="em-grownups-title">Grown-ups: kindergarten math readiness</h2>
      <p class="em-dialog-lead">Math Garden practices early kindergarten number sense. Each step has 5 short rounds; a sticker blooms when your child finishes all 5.</p>
      <ul class="em-readiness-list">${rows}</ul>
      <div class="em-dialog-tips"><h3>Try this together</h3><ul>
        <li>Let your child tap each object and count aloud, touching one object per number.</li>
        <li>After counting, ask "How many?" to build cardinality.</li>
        <li>Use everyday objects to make 5 and 10, add, and take away.</li>
      </ul></div>
      <button class="em-big-btn em-primary" type="button" data-action="close-grownups">Close</button>`;
    if (typeof dlg.showModal === "function") {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute("open", "");
    }
    const closeBtn = dlg.querySelector("[data-action='close-grownups']");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeGrownups() {
    if (!dialogEl) return;
    if (typeof dialogEl.close === "function" && dialogEl.open) dialogEl.close();
    else dialogEl.removeAttribute("open");
  }

  /* ---------- Navigation ---------- */

  function parseHash() {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const parts = raw.split("/").filter(Boolean);
    if (parts[0] === "home" && parts[1] && PROFILES[parts[1]]) {
      return { view: "home", profile: parts[1] };
    }
    if (parts[0] === "skill" && parts[1] && PROFILES[parts[1]] && parts[2] && SKILL_MAP[parts[2]]) {
      return { view: "skill", profile: parts[1], skillId: parts[2] };
    }
    return { view: "chooser" };
  }

  function navigate(hash) {
    if (window.location.hash === hash) renderRoute();
    else window.location.hash = hash;
  }

  function goHome() {
    if (standalone) {
      navigate("#/home/" + profile);
      return;
    }
    showHome();
  }

  function goSkill(skillId) {
    if (standalone) {
      navigate("#/skill/" + profile + "/" + skillId);
      return;
    }
    startSkill(skillId);
  }

  function exitToExplorers() {
    if (standalone) {
      window.location.href = "index.html#/home/" + profile;
      return;
    }
    if (mountOpts && typeof mountOpts.onHome === "function") {
      mountOpts.onHome();
      return;
    }
    showHome();
  }

  function switchPlayer() {
    if (standalone) {
      window.location.hash = "#/";
      return;
    }
    if (mountOpts && typeof mountOpts.onSwitch === "function") mountOpts.onSwitch();
  }

  function renderRoute() {
    clearTimers();
    stopAllSound();
    const route = parseHash();
    if (route.view === "home") {
      profile = route.profile;
      own = loadOwn(profile);
      soundOn = own.sound;
      showHome();
    } else if (route.view === "skill") {
      profile = route.profile;
      own = loadOwn(profile);
      soundOn = own.sound;
      startSkill(route.skillId);
    } else {
      profile = null;
      session = null;
      showChooser();
    }
  }

  /* ---------- Events ---------- */

  function onRootClick(e) {
    const actionEl = e.target.closest("[data-action]");
    if (actionEl && root.contains(actionEl)) {
      const action = actionEl.dataset.action;
      if (action === "play-skill") {
        const id = actionEl.dataset.skill;
        if (id) goSkill(id);
        return;
      }
      if (action === "home") { goHome(); return; }
      if (action === "exit") { exitToExplorers(); return; }
      if (action === "switch") { switchPlayer(); return; }
      if (action === "sound") { toggleSound(); return; }
      if (action === "repeat") {
        if (!soundOn) toggleSound(true);
        if (session && session.round) speak(session.round.voice, session.round.clip);
        return;
      }
      if (action === "repeat-home") {
        if (!soundOn) toggleSound(true);
        speak("Pick a math game.");
        return;
      }
      if (action === "next") { nextRound(); return; }
      if (action === "peek") { togglePeek(actionEl); return; }
      if (action === "grownups") { openGrownups(); return; }
      if (action === "again") {
        const id = actionEl.dataset.skill || (session && session.skillId);
        if (id) startSkill(id);
        return;
      }
      if (action === "next-skill") {
        const id = actionEl.dataset.skill;
        if (id) startSkill(id);
        else goHome();
        return;
      }
      if (action === "choose-profile") {
        const key = actionEl.dataset.profile;
        if (PROFILES[key]) {
          if (standalone) window.location.hash = "#/home/" + key;
          else { profile = key; showHome(); }
        }
        return;
      }
    }
    if (!session || !session.round || !session.state) return;
    const st = session.state;
    if (st.solved) return;
    const counter = e.target.closest("[data-counter]");
    if (counter && root.contains(counter)) {
      if (session.skillId === "count") countCounterClick(counter);
      else if (session.skillId === "add") addCounterClick(counter);
      return;
    }
    const cell = e.target.closest("[data-cell]");
    if (cell && root.contains(cell)) {
      if (session.skillId === "show") showCellClick(cell);
      else if (session.skillId === "make") makeCellClick(cell);
      return;
    }
    const berry = e.target.closest("[data-berry]");
    if (berry && root.contains(berry)) {
      if (session.skillId === "take") takeBerryClick(berry);
      return;
    }
    const box = e.target.closest("[data-box]");
    if (box && root.contains(box)) {
      if (session.skillId === "compare") compareBoxClick(box);
      return;
    }
    const choice = e.target.closest("[data-choice]");
    if (choice && root.contains(choice)) {
      if (session.skillId === "count") countChoiceClick(choice);
      else if (session.skillId === "add") addChoiceClick(choice);
      else if (session.skillId === "take") takeChoiceClick(choice);
    }
  }

  function onHashChange() {
    if (standalone) renderRoute();
  }

  /* ---------- Public API ---------- */

  function stop() {
    active = false;
    clearTimers();
    stopAllSound();
    if (root && onClick) root.removeEventListener("click", onClick);
    if (hashBound) {
      window.removeEventListener("hashchange", onHashChange);
      hashBound = false;
    }
    onClick = null;
    session = null;
    root = null;
  }

  function mount(rootEl, opts) {
    stop();
    opts = opts || {};
    root = rootEl;
    mountOpts = opts;
    standalone = false;
    profile = opts.profile && PROFILES[opts.profile] ? opts.profile : "fox";
    active = true;
    ensureSprite();
    root.classList.add("em-app");
    own = loadOwn(profile);
    soundOn = own.sound;
    onClick = onRootClick;
    root.addEventListener("click", onClick);
    showHome();
    return { destroy: stop, goHome: showHome, startSkill: startSkill, getProfile: () => profile };
  }

  function start() {
    stop();
    const app = document.getElementById("em-app");
    if (!app) return null;
    root = app;
    mountOpts = null;
    standalone = true;
    active = true;
    ensureSprite();
    onClick = onRootClick;
    root.addEventListener("click", onClick);
    if (!hashBound) {
      window.addEventListener("hashchange", onHashChange);
      hashBound = true;
    }
    renderRoute();
    return { destroy: stop, goHome: goHome, startSkill: goSkill };
  }

  window.EARLY_MATH = {
    SKILLS,
    ROUNDS_PER_SET,
    start,
    stop,
    mount,
    clean: cleanOwn,
    getProgress: profileKey => loadOwn(profileKey),
    storageKeys: profileKey => ({ shared: STORAGE_PREFIX + profileKey, own: STORAGE_PREFIX + profileKey + OWN_SUFFIX })
  };

  window.addEventListener("beforeunload", stopAllSound);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAllSound();
  });

  if (document.getElementById("em-app")) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }
})();
