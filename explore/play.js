(function () {
  "use strict";

  var TOPICS = ["abc", "read", "count", "colors", "shapes", "patterns"];
  var GAME_KEYS = ["rocket", "safari", "bubbles", "builder"];
  var TOPIC_LABELS = {
    abc: "ABC",
    read: "Read",
    count: "Count",
    colors: "Colors",
    shapes: "Shapes",
    patterns: "Patterns"
  };
  var TOPIC_ICONS = {
    abc: "../icons/abc.svg",
    read: "../icons/read.svg",
    count: "../icons/count.svg",
    colors: "../icons/colors.svg",
    shapes: "../icons/shapes.svg",
    patterns: "../icons/patterns.svg"
  };
  var PROFILES = {
    fox: { name: "Fox", icon: "../icons/fox.svg" },
    whale: { name: "Whale", icon: "../icons/whale.svg" }
  };
  var SET_SIZE = 5;
  // Each lesson is split into sets of up to SET_SIZE rounds; a short lesson's last set is smaller.
  function setInfo(solved, rounds) {
    var len = rounds.length, pos = solved % len;
    var start = Math.floor(pos / SET_SIZE) * SET_SIZE;
    return { pos: pos - start, size: Math.min(SET_SIZE, len - start), number: Math.floor(pos / SET_SIZE) + 1, count: Math.ceil(len / SET_SIZE) };
  }
  function lessonLabel(solved) {
    var rounds = window.LESSONS.read, info = setInfo(solved, rounds);
    return (solved >= rounds ? "Review " : "Lesson ") + info.number + " of " + info.count;
  }
  var STORAGE_PREFIX = "twins-";

  var app = document.getElementById("app");
  var memoryStore = {};
  var audioEl = null;
  var speechToken = 0;
  var current = null;
  var leaveHooks = [];

  function onLeave(fn) {
    if (typeof fn === "function") leaveHooks.push(fn);
  }
  function runLeaving() {
    var hooks = leaveHooks;
    leaveHooks = [];
    hooks.forEach(function (fn) {
      try { fn(); } catch (err) { /* ignore */ }
    });
    if (window.COACH) { try { window.COACH.cleanup(); } catch (err) { /* ignore */ } }
    if (window.GAMES) { try { window.GAMES.cleanup(); } catch (err) { /* ignore */ } }
    stopAllSound();
  }
  function mount(screen) {
    app.replaceChildren(screen);
  }
  function otherProfile(profile) {
    return profile === "fox" ? "whale" : "fox";
  }

  /* ---------- Storage ---------- */

  function capInt(value, min, max, fallback) {
    if (!Number.isSafeInteger(value)) return fallback;
    return Math.max(min, Math.min(max, value));
  }

  function defaultState() {
    var games = {};
    GAME_KEYS.forEach(function (k) { games[k] = { stars: 0, plays: 0, bestCombo: 0 }; });
    return {
      stars: 0,
      progress: { abc: 0, read: 0, count: 0, colors: 0, shapes: 0, patterns: 0 },
      stickers: 0,
      coach: {
        level: 0, round: 0, streak: 0, done: 0, stars: 0,
        sessions: 0, sessionCount: 0, reviews: 0, bestLevel: 0,
        mic: false, lastSessionDay: ""
      },
      games: games,
      turns: 0
    };
  }

  function cleanState(parsed) {
    var state = defaultState();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return state;
    state.stars = capInt(parsed.stars, 0, 1000000, 0);
    if (parsed.progress && typeof parsed.progress === "object" && !Array.isArray(parsed.progress)) {
      TOPICS.forEach(function (t) {
        state.progress[t] = capInt(parsed.progress[t], 0, 1000000, 0);
      });
    }
    state.stickers = capInt(parsed.stickers, 0, 100000, 0);
    state.turns = capInt(parsed.turns, 0, 1000000, 0);
    if (parsed.coach && typeof parsed.coach === "object" && !Array.isArray(parsed.coach)) {
      var maxLevel = window.COACH ? window.COACH.LEVELS.length - 1 : 9;
      var c = parsed.coach;
      state.coach.level = capInt(c.level, 0, maxLevel, 0);
      state.coach.round = capInt(c.round, 0, 999, 0);
      state.coach.streak = capInt(c.streak, 0, 2, 0);
      state.coach.done = capInt(c.done, 0, 1000000, 0);
      state.coach.stars = capInt(c.stars, 0, 1000000, 0);
      state.coach.sessions = capInt(c.sessions, 0, 100000, 0);
      state.coach.sessionCount = capInt(c.sessionCount, 0, 7, 0);
      state.coach.reviews = capInt(c.reviews, 0, 1000000, 0);
      state.coach.bestLevel = capInt(c.bestLevel, 0, maxLevel, 0);
      state.coach.mic = c.mic === true;
      state.coach.lastSessionDay = typeof c.lastSessionDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c.lastSessionDay) ? c.lastSessionDay : "";
    }
    if (parsed.games && typeof parsed.games === "object" && !Array.isArray(parsed.games)) {
      GAME_KEYS.forEach(function (k) {
        var g = parsed.games[k];
        if (g && typeof g === "object" && !Array.isArray(g)) {
          state.games[k].stars = capInt(g.stars, 0, 1000000, 0);
          state.games[k].plays = capInt(g.plays, 0, 100000, 0);
          state.games[k].bestCombo = capInt(g.bestCombo, 0, 100000, 0);
        }
      });
    }
    return state;
  }

  function loadState(profile) {
    var key = STORAGE_PREFIX + profile;
    var raw = memoryStore[key];
    if (!raw) {
      try {
        raw = window.localStorage.getItem(key);
      } catch (err) {
        return defaultState();
      }
    }
    if (!raw) {
      return defaultState();
    }
    try {
      var parsed = JSON.parse(raw);
      var state = cleanState(parsed);
      // Rewrite damaged or legacy records so bad data never lingers.
      var canonical = JSON.stringify(state);
      if (raw !== canonical) saveState(profile, state);
      return state;
    } catch (err) {
      saveState(profile, defaultState());
      return defaultState();
    }
  }

  function saveState(profile, state) {
    var key = STORAGE_PREFIX + profile;
    var raw = JSON.stringify(state);
    memoryStore[key] = raw;
    try {
      window.localStorage.setItem(key, raw);
      delete memoryStore[key];
    } catch (err) {
      /* memory fallback already updated */
    }
  }

  /* ---------- Audio / Speech ---------- */

  function stopAllSound() {
    speechToken += 1;
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch (err) {
        /* ignore */
      }
      audioEl = null;
    }
    if (window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (err) {
        /* ignore */
      }
    }
  }

  function speak(text) {
    if (!text) {
      return;
    }
    stopAllSound();
    var idx = window.VOICE_INDEX && Object.prototype.hasOwnProperty.call(window.VOICE_INDEX, text) ? window.VOICE_INDEX[text] : null;
    if (idx !== null && typeof idx === "number") {
      playClip("voice/" + idx + ".mp3", function () { localSpeech(text); });
      return;
    }
    localSpeech(text);
  }

  function localSpeech(text) {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance === "undefined") {
      return;
    }
    try {
      var voices = window.speechSynthesis.getVoices() || [];
      var voice = voices.find(function (v) { return v.localService && /^en(-US)?$/i.test(v.lang); })
        || voices.find(function (v) { return /^en/i.test(v.lang); })
        || voices[0];
      var utter = new window.SpeechSynthesisUtterance(text);
      if (voice) utter.voice = voice;
      utter.lang = "en-US";
      utter.rate = 0.9;
      utter.pitch = 1.05;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      /* text fallback already visible */
    }
  }

  function playClip(src, fallback) {
    stopAllSound();
    var token = speechToken;
    var audio = new Audio(src);
    audioEl = audio;
    var fellBack = false;
    function doFallback() {
      if (fellBack || token !== speechToken) {
        return;
      }
      fellBack = true;
      audioEl = null;
      if (typeof fallback === "function") {
        fallback();
      }
    }
    audio.addEventListener("error", doFallback);
    audio.addEventListener("ended", function () {
      if (audioEl === audio) {
        audioEl = null;
      }
    });
    var playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(doFallback);
    }
  }

  function playSound(letter, fallbackPhrase) {
    playClip("sounds/" + letter + ".mp3", function () {
      speak(fallbackPhrase || letter);
    });
  }

  /* ---------- Routing ---------- */

  function parseHash() {
    var raw = window.location.hash.replace(/^#\/?/, "");
    var parts = raw.split("/").filter(Boolean);
    if (parts.length === 0) {
      return { view: "chooser" };
    }
    if (parts[0] === "home" && parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1])) {
      return { view: "home", profile: parts[1] };
    }
    if (parts[0] === "topic" && parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1]) && parts[2] && TOPICS.indexOf(parts[2]) !== -1) {
      return { view: "topic", profile: parts[1], topic: parts[2] };
    }
    if (parts[0] === "coach") {
      return parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1])
        ? { view: "coach", profile: parts[1] } : { view: "coach" };
    }
    if (parts[0] === "games") {
      return parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1])
        ? { view: "games", profile: parts[1] } : { view: "games" };
    }
    if (parts[0] === "game" && parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1]) && parts[2] && GAME_KEYS.indexOf(parts[2]) !== -1) {
      return { view: "game", profile: parts[1], game: parts[2] };
    }
    if (parts[0] === "grownups") {
      return { view: "grownups", profile: parts[1] && Object.prototype.hasOwnProperty.call(PROFILES, parts[1]) ? parts[1] : "fox" };
    }
    return { view: "chooser" };
  }

  function go(hash) {
    if (window.location.hash === hash) {
      render();
    } else {
      window.location.hash = hash;
    }
  }

  /* ---------- Helpers ---------- */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "class") {
          node.className = attrs[key];
        } else if (key === "text") {
          node.textContent = attrs[key];
        } else if (key === "html") {
          node.innerHTML = attrs[key];
        } else if (key.indexOf("on") === 0) {
          node.addEventListener(key.slice(2).toLowerCase(), attrs[key]);
        } else if (attrs[key] === true) {
          node.setAttribute(key, "");
        } else if (attrs[key] !== false && attrs[key] != null) {
          node.setAttribute(key, attrs[key]);
        }
      });
    }
    if (children) {
      children.forEach(function (child) {
        if (child == null) {
          return;
        }
        if (typeof child === "string") {
          node.appendChild(document.createTextNode(child));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function makeStarSvg() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "star-icon");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.1 6.1 20.2l1.2-6.5L2.5 9.1l6.6-.9z");
    path.setAttribute("fill", "#ffd45c");
    path.setAttribute("stroke", "#f7b733");
    path.setAttribute("stroke-width", "1.4");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function makeSpeakerSvg() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("aria-hidden", "true");
    var speaker = document.createElementNS(ns, "path");
    speaker.setAttribute("d", "M8 18h8l10-8v28l-10-8H8z");
    speaker.setAttribute("fill", "#17324d");
    var wave1 = document.createElementNS(ns, "path");
    wave1.setAttribute("d", "M31 17c3 3 3 11 0 14");
    wave1.setAttribute("fill", "none");
    wave1.setAttribute("stroke", "#17324d");
    wave1.setAttribute("stroke-width", "3.4");
    wave1.setAttribute("stroke-linecap", "round");
    var wave2 = document.createElementNS(ns, "path");
    wave2.setAttribute("d", "M36 12c6 6 6 18 0 24");
    wave2.setAttribute("fill", "none");
    wave2.setAttribute("stroke", "#17324d");
    wave2.setAttribute("stroke-width", "3.4");
    wave2.setAttribute("stroke-linecap", "round");
    svg.appendChild(speaker);
    svg.appendChild(wave1);
    svg.appendChild(wave2);
    return svg;
  }

  function shuffleWithAnswer(choices, answerIndex) {
    var order = choices.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    var correctPos = order.indexOf(answerIndex);
    var shuffled = order.map(function (orig) { return choices[orig]; });
    return { choices: shuffled, answer: correctPos };
  }

  function bindDemoButtons(container) {
    container.querySelectorAll("button[data-say], button[data-sound]").forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        var sound = btn.getAttribute("data-sound");
        var say = btn.getAttribute("data-say");
        if (sound) {
          playSound(sound.toLowerCase(), say || sound);
        } else if (say) {
          speak(say);
        }
      });
    });
  }

  /* ---------- Views ---------- */

  function renderChooser(route) {
    runLeaving();
    if (route && route.view === "coach") {
      window.setTimeout(function () {
        var next = window.location.hash;
        if (next === "#/coach" || next === "" || next === "#/") {
          speak("Choose who is reading today!");
        }
      }, 160);
    }
    var profiles = el("div", { class: "profiles" }, Object.keys(PROFILES).map(function (key) {
      var p = PROFILES[key];
      var state = loadState(key);
      return el("button", {
        class: "profile-card " + key,
        type: "button",
        "aria-label": "Play as " + p.name + ", " + state.stars + " stars",
        onclick: function () { go((route && route.view === "coach" ? "#/coach/" : "#/home/") + key); }
      }, [
        el("div", { class: "art" }, [
          el("img", { src: p.icon, alt: "" })
        ]),
        el("div", { class: "name", text: p.name }),
        el("div", { class: "stars" }, [
          makeStarSvg(),
          el("span", { text: String(state.stars) })
        ])
      ]);
    }));

    var screen = el("div", { class: "screen chooser" }, [
      el("h1", { text: route && route.view === "coach" ? "Reading Coach" : "Little Explorers" }),
      el("p", { class: "subtitle", text: route && route.view === "coach" ? "Who is reading today?" : "Who is playing today?" }),
      profiles,
      el("a", { class: "world-link", href: "../" }, [
        el("span", { text: "Reeve's World" })
      ])
    ]);
    mount(screen);
  }

  function renderHome(profile) {
    runLeaving();
    var p = PROFILES[profile];
    var state = loadState(profile);
    var other = otherProfile(profile);
    var coachLevel = window.COACH ? state.coach.level + 1 : 1;

    var header = el("div", { class: "home-header" }, [
      el("div", { class: "avatar" }, [
        el("img", { src: p.icon, alt: "" })
      ]),
      el("div", { class: "hello" }, [
        el("h2", { text: "Hello, " + p.name + "!" }),
        el("p", { text: "Pick a place to explore." })
      ]),
      el("div", { class: "pill", "aria-label": state.stars + " stars" }, [
        makeStarSvg(),
        el("span", { text: String(state.stars) })
      ]),
      el("button", {
        class: "icon-btn ghost turn-btn",
        type: "button",
        "aria-label": "Take turns: switch to " + PROFILES[other].name,
        onclick: function () { go("#/home/" + other); }
      }, ["🔄 Take Turns"])
    ]);

    var featured = el("div", { class: "featured-row" }, [
      el("button", {
        class: "feature-card feature-coach",
        type: "button",
        onclick: function () { go("#/coach/" + profile); }
      }, [
        el("div", { class: "tile-art" }, [el("img", { src: "../icons/coach.svg", alt: "" })]),
        el("div", { class: "feature-info" }, [
          el("b", { text: "📖 Reading Coach" }),
          el("span", { text: "Sound to Word · Level " + coachLevel + " · 8 smooth blends a day" }),
          el("small", { text: "Pure sounds → digraphs → vowel teams → little books" })
        ]),
        el("span", { class: "feature-go", text: "Play →" })
      ]),
      el("button", {
        class: "feature-card arcade-card",
        type: "button",
        onclick: function () { go("#/games/" + profile); }
      }, [
        el("div", { class: "tile-art" }, [el("img", { src: "../icons/rocket.svg", alt: "" })]),
        el("div", { class: "feature-info" }, [
          el("b", { text: "🕹️ Arcade Games" }),
          el("span", { text: "Word Rocket · Sound Safari · Bubble Count · Shape Builder" }),
          el("small", { text: "Stars, combos, stickers and Take Turns!" })
        ]),
        el("span", { class: "feature-go", text: "Play →" })
      ])
    ]);

    var tiles = el("div", { class: "tiles" }, TOPICS.map(function (topic) {
      var solved = state.progress[topic] || 0;
      return el("button", {
        class: "tile " + topic,
        type: "button",
        "aria-label": TOPIC_LABELS[topic] + ", " + solved + " solved",
        onclick: function () { go("#/topic/" + profile + "/" + topic); }
      }, [
        el("div", { class: "tile-art" }, [
          el("img", { src: TOPIC_ICONS[topic], alt: "" })
        ]),
        el("div", { class: "tile-label", text: TOPIC_LABELS[topic] }),
        el("div", { class: "tile-progress", text: topic === "read" ? lessonLabel(solved) : solved + " solved" })
      ]);
    }));

    var footer = el("div", { class: "home-footer" }, [
      el("button", {
        class: "world-link",
        type: "button",
        onclick: function () { go("#/grownups/" + profile); }
      }, [el("span", { text: "🔒 Grown-ups: Reading progress" })]),
      el("a", { class: "world-link", href: "../" }, [
        el("span", { text: "Reeve's World" })
      ])
    ]);

    var screen = el("div", { class: "screen home" }, [header, featured, tiles, footer]);
    mount(screen);
    speak("Pick a place to explore.");
  }

  function renderGamesMenu(profile) {
    runLeaving();
    var p = PROFILES[profile];
    var state = loadState(profile);
    var other = otherProfile(profile);
    var items = window.GAMES.LIST.map(function (g) {
      var rec = state.games[g.key];
      return el("button", {
        class: "tile " + g.className + " game-tile",
        type: "button",
        "aria-label": g.name + ", " + rec.stars + " stars",
        onclick: function () { go("#/game/" + profile + "/" + g.key); }
      }, [
        el("div", { class: "tile-art" }, [el("img", { src: g.icon, alt: "" })]),
        el("div", { class: "tile-label", text: g.name }),
        el("div", { class: "tile-progress", text: rec.stars + " ⭐ · played " + rec.plays + "×" })
      ]);
    });
    var topbar = el("div", { class: "topbar" }, [
      el("button", { class: "icon-btn ghost", type: "button", onclick: function () { go("#/home/" + profile); } }, ["Home"]),
      el("button", { class: "icon-btn ghost turn-btn", type: "button", onclick: function () { go("#/home/" + other); } }, ["🔄 Take Turns"]),
      el("div", { class: "spacer" }),
      el("div", { class: "pill", "aria-label": state.stars + " stars" }, [makeStarSvg(), el("span", { text: String(state.stars) })]),
      el("div", { class: "avatar" }, [el("img", { src: p.icon, alt: "" })])
    ]);
    var screen = el("div", { class: "screen home games-menu" }, [
      topbar,
      el("h2", { class: "menu-title", text: "Little Explorers Arcade" }),
      el("p", { class: "menu-sub", text: "Pick a game, earn stars and stickers, then take turns!" }),
      el("div", { class: "tiles" }, items)
    ]);
    mount(screen);
  }

  function renderGrownups(profile) {
    runLeaving();
    var state = loadState(profile);
    var panel = el("div", { class: "grownup-panel" });
    panel.appendChild(el("h2", { text: "Little Explorers — Grown-ups" }));
    panel.appendChild(el("p", { text: "Everything is stored only on this device in twins-fox and twins-whale. No microphone audio is recorded or sent anywhere." }));
    Object.keys(PROFILES).forEach(function (key) {
      var st = loadState(key);
      var box = el("div", { class: "grownup-profile" }, [
        el("h3", { text: PROFILES[key].name + " · ⭐ " + st.stars + " stars · " + st.stickers + " stickers" }),
        el("p", { text: "Reading Coach: " + (window.COACH ? window.COACH.summary(key) : "") }),
        el("p", { text: "Arcade: " + (window.GAMES ? window.GAMES.summary(key) : "") }),
        el("p", { text: "Lessons: " + TOPICS.map(function (t) { return TOPIC_LABELS[t] + " " + st.progress[t]; }).join(" · ") })
      ]);
      panel.appendChild(box);
    });
    panel.appendChild(el("button", {
      class: "icon-btn primary",
      type: "button",
      onclick: function () { go("#/home/" + profile); }
    }, ["Back to Little Explorers"]));
    mount(el("div", { class: "screen grownups" }, [
      el("div", { class: "topbar" }, [
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { go("#/home/" + profile); } }, ["Home"])
      ]),
      panel
    ]));
  }

  function renderTopic(profile, topic) {
    runLeaving();
    window.scrollTo(0, 0);
    var p = PROFILES[profile];
    var state = loadState(profile);
    var rounds = window.LESSONS && window.LESSONS[topic];
    if (!rounds || !rounds.length) {
      go("#/home/" + profile);
      return;
    }
    var total = state.progress[topic] || 0;
    var roundIndex = total % rounds.length;
    var round = rounds[roundIndex];
    var set = setInfo(total, rounds);
    var shuffled = shuffleWithAnswer(round.choices, round.answer);

    current = {
      profile: profile,
      topic: topic,
      roundIndex: roundIndex,
      round: round,
      shuffled: shuffled,
      answered: false,
      correct: false
    };

    var topbar = el("div", { class: "topbar" }, [
      el("button", {
        class: "icon-btn ghost",
        type: "button",
        "aria-label": "Back to home",
        onclick: function () { go("#/home/" + profile); }
      }, ["Home"]),
      el("div", { class: "spacer" }),
      el("div", { class: "pill", "aria-label": state.stars + " stars" }, [
        makeStarSvg(),
        el("span", { text: String(state.stars) })
      ]),
      el("div", { class: "avatar" }, [
        el("img", { src: p.icon, alt: "" })
      ])
    ]);

    var speakerBtn = el("button", {
      class: "speaker-btn",
      type: "button",
      "aria-label": "Hear the question again",
      onclick: function () { speak(round.voice); }
    }, [makeSpeakerSvg()]);

    var questionCard = el("div", { class: "question-card" }, [
      speakerBtn,
      el("div", null, [
        el("p", { class: "question-text", text: round.prompt }),
        el("p", { class: "question-meta", text: (topic === "read" ? lessonLabel(total) : TOPIC_LABELS[topic]) + " · " + (set.pos + 1) + " of " + set.size })
      ])
    ]);

    var demoCard = el("div", { class: "demo-card" });
    if (round.demo) {
      demoCard.innerHTML = round.demo;
      bindDemoButtons(demoCard);
    }

    var choicesEl = el("div", {
      class: "choices" + (shuffled.choices.length <= 2 ? " single" : "")
    });

    var feedbackMsg = el("div", { class: "msg", "aria-live": "polite" });
    var nextBtn = el("button", {
      class: "next-btn",
      type: "button",
      hidden: true,
      text: "Next →"
    });
    var feedback = el("div", { class: "feedback" }, [feedbackMsg, nextBtn]);

    shuffled.choices.forEach(function (choice, idx) {
      var btn = el("button", {
        class: "choice",
        type: "button",
        "aria-label": choice.label || round.prompt,
        html: choice.html
      });
      btn.addEventListener("click", function () {
        handleChoice(btn, idx, choicesEl, feedbackMsg, nextBtn, profile, topic);
      });
      choicesEl.appendChild(btn);
    });

    nextBtn.addEventListener("click", function () {
      advance(profile, topic);
    });

    var screen = el("div", { class: "screen activity" }, [
      topbar,
      questionCard,
      demoCard,
      choicesEl,
      feedback
    ]);
    mount(screen);

    var pendingToken = speechToken;
    window.setTimeout(function () {
      if (pendingToken !== speechToken) {
        return;
      }
      if (current && current.topic === topic && !current.answered) {
        speak(round.voice);
      }
    }, 180);
  }

  function handleChoice(btn, idx, choicesEl, feedbackMsg, nextBtn, profile, topic) {
    if (!current || current.answered) {
      return;
    }
    var round = current.round;
    var isCorrect = idx === current.shuffled.answer;
    var buttons = Array.prototype.slice.call(choicesEl.querySelectorAll(".choice"));

    if (isCorrect) {
      current.answered = true;
      current.correct = true;
      btn.classList.add("correct");
      buttons.forEach(function (b) {
        if (b !== btn) {
          b.classList.add("dim");
          b.disabled = true;
        }
      });
      btn.disabled = true;

      var state = loadState(profile);
      state.stars += 1;
      state.progress[topic] = (state.progress[topic] || 0) + 1;
      saveState(profile, state);

      var starPill = app.querySelector(".topbar .pill");
      if (starPill) {
        var starCount = starPill.querySelector("span");
        if (starCount) {
          starCount.textContent = String(state.stars);
        }
        starPill.setAttribute("aria-label", state.stars + " stars");
      }

      feedbackMsg.textContent = round.praise || "Great job!";
      speak(round.praise || "Great job!");
      nextBtn.hidden = false;
      nextBtn.focus();
    } else {
      btn.classList.add("wrong");
      btn.disabled = true;
      feedbackMsg.textContent = "Try again!";
      speak("Try again.");
    }
  }

  function advance(profile, topic) {
    var state = loadState(profile);
    var total = state.progress[topic] || 0;
    var last = setInfo(total - 1, window.LESSONS[topic]);
    if (total > 0 && last.pos + 1 === last.size) {
      renderCelebration(profile, topic);
    } else {
      renderTopic(profile, topic);
    }
  }

  function renderCelebration(profile, topic) {
    runLeaving();
    window.scrollTo(0, 0);
    var p = PROFILES[profile];
    var state = loadState(profile);
    var set = setInfo(state.progress[topic] - 1, window.LESSONS[topic]);
    var stars = el("div", { class: "big-stars" });
    for (var i = 0; i < set.size; i += 1) {
      stars.appendChild(el("img", { src: "../icons/stickers.svg", alt: "" }));
    }

    var screen = el("div", { class: "screen celebration" }, [
      el("div", { class: "topbar" }, [
        el("button", {
          class: "icon-btn ghost",
          type: "button",
          "aria-label": "Back to home",
          onclick: function () { go("#/home/" + profile); }
        }, ["Home"]),
        el("div", { class: "spacer" }),
        el("div", { class: "pill", "aria-label": state.stars + " stars" }, [
          makeStarSvg(),
          el("span", { text: String(state.stars) })
        ]),
        el("div", { class: "avatar" }, [
          el("img", { src: p.icon, alt: "" })
        ])
      ]),
      stars,
      el("h2", { text: "You did it!" }),
      el("p", { text: topic === "read" ? lessonLabel(state.progress.read - 1) + " complete!" : "You earned " + set.size + " stars in " + TOPIC_LABELS[topic] + "!" }),
      el("div", { class: "actions" }, [
        el("button", {
          class: "icon-btn primary",
          type: "button",
          onclick: function () { renderTopic(profile, topic); }
        }, ["Keep Going"]),
        el("button", {
          class: "icon-btn ghost",
          type: "button",
          onclick: function () { go("#/home/" + profile); }
        }, ["Home"])
      ])
    ]);
    mount(screen);
    speak(set.size === SET_SIZE ? "You did it! Five stars!" : "You did it!");
  }

  /* ---------- Render ---------- */

  function render() {
    var route = parseHash();
    if (route.view === "home") {
      renderHome(route.profile);
    } else if (route.view === "topic") {
      renderTopic(route.profile, route.topic);
    } else if (route.view === "coach") {
      if (route.profile) {
        window.COACH.render(route.profile);
      } else {
        renderChooser(route);
      }
    } else if (route.view === "games") {
      renderGamesMenu(route.profile);
    } else if (route.view === "game") {
      window.GAMES.render(route.profile, route.game);
    } else if (route.view === "grownups") {
      renderGrownups(route.profile);
    } else {
      renderChooser(route);
    }
    try {
      window.scrollTo(0, 0);
    } catch (err) {
      /* ignore */
    }
  }

  window.TWINS = {
    PROFILES: PROFILES, GAME_KEYS: GAME_KEYS,
    load: loadState, save: saveState, clean: cleanState, defaultState: defaultState,
    go: go, mount: mount, onLeave: onLeave, otherProfile: otherProfile,
    stopAllSound: stopAllSound, speak: speak, localSpeech: localSpeech,
    playClip: playClip, playSound: playSound,
    el: el, makeStarSvg: makeStarSvg, makeSpeakerSvg: makeSpeakerSvg
  };

  window.addEventListener("hashchange", render);
  window.addEventListener("beforeunload", runLeaving);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      runLeaving();
    }
  });

  render();
})();
