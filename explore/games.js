/* Little Explorers arcade mini-games: Word Rocket, Sound Safari,
   Bubble Count / Number Train, Shape Builder / Pattern Party.
   Local only, per-profile saves in twins-fox / twins-whale. */
(function () {
  "use strict";

  var LIST = [
    { key: "rocket", name: "Word Rocket", desc: "Tap sounds to charge & launch", icon: "../icons/rocket.svg", className: "rocket" },
    { key: "safari", name: "Sound Safari", desc: "Catch the sound before it scurries", icon: "../icons/safari.svg", className: "safari" },
    { key: "bubbles", name: "Bubble Count", desc: "Pop bubbles & fill the number train", icon: "../icons/bubbles.svg", className: "bubbles" },
    { key: "builder", name: "Shape Builder", desc: "Build pictures & finish patterns", icon: "../icons/builder.svg", className: "builder" }
  ];

  var cleanupFn = null;
  var ctx = null;

  function cleanup() {
    if (cleanupFn) { var fn = cleanupFn; cleanupFn = null; fn(); }
    if (window.TWINS) window.TWINS.stopAllSound();
  }
  function onLeave(fn) { cleanupFn = fn; }

  function chime(notes) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume();
      var t = ctx.currentTime + 0.01;
      notes.forEach(function (freq, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, t + i * 0.085);
        g.gain.setValueAtTime(0.0001, t + i * 0.085);
        g.gain.exponentialRampToValueAtTime(0.15, t + i * 0.085 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.085 + 0.22);
        o.connect(g); g.connect(ctx.destination);
        o.start(t + i * 0.085); o.stop(t + i * 0.085 + 0.24);
      });
    } catch (err) { /* ignore */ }
  }

  function award(T, profile, amount, pill, key, combo) {
    var st = T.load(profile);
    st.stars += amount;
    if (key) {
      st.games[key].stars += amount;
      if (combo) st.games[key].bestCombo = Math.max(st.games[key].bestCombo, combo);
    }
    T.save(profile, st);
    if (pill) {
      pill.querySelector("span").textContent = String(st.stars);
      pill.setAttribute("aria-label", st.stars + " stars");
    }
    return st;
  }

  function recordPlay(T, profile, key) {
    var st = T.load(profile);
    st.games[key].plays += 1;
    T.save(profile, st);
    return st;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function topbar(T, profile, label) {
    var el = T.el, p = T.PROFILES[profile], st = T.load(profile);
    return el("div", { class: "topbar game-topbar" }, [
      el("button", { class: "icon-btn ghost", type: "button", onclick: function () { cleanup(); T.go("#/home/" + profile); } }, ["Home"]),
      el("button", { class: "icon-btn ghost turn-btn", type: "button", onclick: function () { cleanup(); T.go("#/home/" + T.otherProfile(profile)); } }, ["🔄 Take Turns"]),
      el("div", { class: "spacer" }),
      el("span", { class: "game-badge", text: label }),
      el("div", { class: "pill", "aria-label": st.stars + " stars" }, [T.makeStarSvg(), el("span", { text: String(st.stars) })]),
      el("div", { class: "avatar" }, [el("img", { src: p.icon, alt: "" })])
    ]);
  }

  function hud(el, roundText, combo) {
    return el("div", { class: "game-hud" }, [
      el("span", { class: "hud-round", text: roundText }),
      el("span", { class: "hud-combo", text: combo > 1 ? "🔥 " + combo + " combo!" : "⭐ Ready!" })
    ]);
  }

  function sessionEnd(T, profile, key, title, msg) {
    var el = T.el, st = T.load(profile), p = T.PROFILES[profile];
    var stars = el("div", { class: "big-stars" });
    for (var i = 0; i < 4; i += 1) stars.appendChild(el("img", { src: "../icons/stickers.svg", alt: "" }));
    var screen = el("div", { class: "screen celebration" }, [
      topbar(T, profile, title),
      stars,
      el("h2", { text: title + " complete!" }),
      el("p", { text: msg + " ⭐ " + st.stars + " stars saved for " + p.name + "." }),
      el("div", { class: "actions" }, [
        el("button", { class: "icon-btn primary", type: "button", onclick: function () { render(profile, key); } }, ["Play Again"]),
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + profile); } }, ["Home"]),
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + T.otherProfile(profile)); } }, ["🔄 " + T.PROFILES[T.otherProfile(profile)].name + "'s Turn"])
      ])
    ]);
    T.mount(screen);
    T.speak("You did it! " + title + " complete!");
    chime([523, 659, 784, 1046]);
  }

  function burst(parent, count) {
    var d = document.createElement("div");
    d.className = "game-burst";
    for (var i = 0; i < (count || 6); i += 1) {
      var s = document.createElement("span");
      s.textContent = i % 3 === 0 ? "✨" : "⭐";
      d.appendChild(s);
    }
    parent.appendChild(d);
    window.setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 950);
  }

  /* ==================== 1. WORD ROCKET ==================== */

  var ROCKET_WORDS = [
    { w: "mat", p: ["m", "a", "t"], e: "🧱" },
    { w: "sat", p: ["s", "a", "t"], e: "🪑" },
    { w: "pat", p: ["p", "a", "t"], e: "👋" },
    { w: "pin", p: ["p", "i", "n"], e: "📌" },
    { w: "sun", p: ["s", "u", "n"], e: "☀️" },
    { w: "cat", p: ["c", "a", "t"], e: "🐱" },
    { w: "hat", p: ["h", "a", "t"], e: "🎩" },
    { w: "dog", p: ["d", "o", "g"], e: "🐶" },
    { w: "cup", p: ["c", "u", "p"], e: "🥤" },
    { w: "pen", p: ["p", "e", "n"], e: "🖊️" },
    { w: "ship", p: ["sh", "i", "p"], e: "⛵" },
    { w: "duck", p: ["d", "u", "ck"], e: "🦆" },
    { w: "chip", p: ["ch", "i", "p"], e: "🍟" },
    { w: "stop", p: ["st", "o", "p"], e: "🛑" },
    { w: "cake", p: ["c", "a", "k", "_e"], e: "🎂" },
    { w: "bike", p: ["b", "i", "k", "_e"], e: "🚲" },
    { w: "rain", p: ["r", "ai", "n"], e: "🌧️" },
    { w: "boat", p: ["b", "oa", "t"], e: "⛵" }
  ];

  function rocketWord(level) {
    var maxIdx = level <= 1 ? 6 : level <= 3 ? 10 : level <= 5 ? 14 : ROCKET_WORDS.length;
    var pool = ROCKET_WORDS.slice(0, maxIdx);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function rocket(profile) {
    var T = window.TWINS, el = T.el;
    cleanup();
    var st = T.load(profile);
    var level = st.coach.level;
    var ROUNDS = 5;
    var round = 0, combo = 0, timers = [], launched = false, stopBlend = null;

    onLeave(function () {
      timers.forEach(function (t) { window.clearTimeout(t); });
      if (stopBlend) stopBlend();
    });

    var top = topbar(T, profile, "🚀 Word Rocket");
    var h = hud(el, "Launch 1 of " + ROUNDS + " · Coach Lv " + (level + 1), combo);
    var sky = el("div", { class: "rocket-sky" }, [
      el("div", { class: "rocket-stars", text: "✦  ✧  ⭐  ✦  ✧  ⭐  ✦" }),
      el("div", { class: "rocket-craft" }, [el("span", { text: "🚀" })]),
      el("div", { class: "rocket-flame", text: "🔥" }),
      el("div", { class: "rocket-pad", text: "🪐" })
    ]);
    var msg = el("p", { class: "game-msg", "aria-live": "polite", text: "Tap the sounds in order to charge the rocket!" });
    var tiles = el("div", { class: "arcade-tiles" });
    var launchBtn = el("button", { class: "icon-btn primary launch-btn", type: "button", text: "🚀 Blend & Launch!", disabled: true });
    var nextBtn = el("button", { class: "icon-btn next-btn", type: "button", hidden: true, text: "Next launch →" });
    var controls = el("div", { class: "game-actions" }, [launchBtn, nextBtn]);

    T.mount(el("div", { class: "screen game rocket-game" }, [
      top, h,
      el("div", { class: "game-card" }, [sky, msg, tiles, controls])
    ]));

    function loadRound() {
      launched = false;
      var word = rocketWord(level);
      var idx = 0;
      sky.className = "rocket-sky";
      sky.querySelector(".rocket-craft").className = "rocket-craft";
      h.querySelector(".hud-round").textContent = "Launch " + (round + 1) + " of " + ROUNDS + " · Coach Lv " + (level + 1);
      h.querySelector(".hud-combo").textContent = combo > 1 ? "🔥 " + combo + " combo!" : "⭐ Ready!";
      msg.textContent = "Tap " + word.p[0] + " first to charge the rocket!";
      tiles.replaceChildren();
      launchBtn.disabled = true;
      launchBtn.hidden = false;
      nextBtn.hidden = true;

      word.p.forEach(function (part, i) {
        var b = el("button", {
          class: "arcade-tile",
          type: "button",
          text: part === "_e" ? "e" : part,
          "aria-label": part === "_e" ? "silent e" : "sound " + part
        });
        if (part === "_e") b.classList.add("silent");
        b.addEventListener("click", function () {
          if (launched || b.classList.contains("charged")) return;
          if (i !== idx) {
            b.classList.remove("nope");
            void b.offsetWidth;
            b.classList.add("nope");
            msg.textContent = "Start with " + word.p[idx] + " — you can do it!";
            window.COACH.playPureSound(word.p[idx]);
            return;
          }
          b.classList.add("charged");
          idx += 1;
          if (part !== "_e") {
            window.COACH.playPureSound(part);
          } else {
            msg.textContent = "Quiet e! Now blend and launch!";
          }
          chime([440 + idx * 90]);
          sky.classList.add("charge-" + idx);
          sky.querySelector(".rocket-craft").style.transform = "translateY(" + (-idx * 7) + "px)";
          if (idx < word.p.length) {
            msg.textContent = "Nice! Next sound: " + word.p[idx] + (word.p[idx] === "_e" ? " (quiet e)" : "");
          } else {
            msg.textContent = "All fueled with " + word.w + "! Tap Blend & Launch!";
            launchBtn.disabled = false;
          }
        });
        tiles.appendChild(b);
      });
      T.speak("Charge the rocket with " + word.w + ".");
    }

    launchBtn.addEventListener("click", function () {
      if (launched || launchBtn.disabled) return;
      launched = true;
      launchBtn.disabled = true;
      // Reconstruct the graphemes that were charged into the rocket.
      var parts = Array.prototype.slice.call(tiles.querySelectorAll(".arcade-tile")).map(function (b) { return b.textContent === "e" && b.classList.contains("silent") ? "_e" : b.textContent; });
      var target = ROCKET_WORDS.find(function (x) { return x.p.join("|") === parts.join("|"); }) || ROCKET_WORDS[0];
      var blend = window.COACH.scheduleBlend(parts.map(window.COACH.soundKey));
      stopBlend = blend.stop;
      sky.classList.add("launching");
      burst(sky, 5);
      chime([330, 440, 587, 784, 1046]);
      msg.textContent = target.w + " — blast off! ⭐";
      T.speak("Blast off! " + target.w + "!");
      combo += 1;
      award(T, profile, 2 + Math.min(3, combo - 1), top.querySelector(".pill"), "rocket", combo);
      timers.push(window.setTimeout(function () {
        stopBlend = null;
        launchBtn.hidden = true;
        nextBtn.hidden = false;
        nextBtn.textContent = round + 1 >= ROUNDS ? "Finish mission →" : "Next launch →";
        h.querySelector(".hud-combo").textContent = "🔥 " + combo + " combo!";
      }, 1250));
      nextBtn.onclick = function () {
        round += 1;
        if (round >= ROUNDS) {
          recordPlay(T, profile, "rocket");
          sessionEnd(T, profile, "rocket", "Word Rocket", "You launched " + ROUNDS + " smooth sound rockets!");
        } else loadRound();
      };
    });

    loadRound();
  }

  /* ==================== 2. SOUND SAFARI ==================== */

  var SAFARI = [
    { s: "m", a: "🐒", n: "monkey" }, { s: "s", a: "🐍", n: "snake" },
    { s: "a", a: "🐜", n: "ant" }, { s: "t", a: "🐯", n: "tiger" },
    { s: "p", a: "🐷", n: "pig" }, { s: "b", a: "🐝", n: "bee" },
    { s: "f", a: "🦊", n: "fox" }, { s: "d", a: "🐶", n: "dog" },
    { s: "c", a: "🐱", n: "cat" }, { s: "r", a: "🐰", n: "rabbit" },
    { s: "sh", a: "🦈", n: "shark" }, { s: "ch", a: "🐥", n: "chick" },
    { s: "th", a: "🦉", n: "thrush" }, { s: "ck", a: "🦆", n: "duck" }
  ];

  function safari(profile) {
    var T = window.TWINS, el = T.el;
    cleanup();
    var st = T.load(profile), level = st.coach.level;
    var ROUNDS = 6, round = 0, combo = 0, raf = 0, timeout = 0, caught = false;

    onLeave(function () {
      if (raf) window.cancelAnimationFrame(raf);
      if (timeout) window.clearTimeout(timeout);
    });

    var top = topbar(T, profile, "🦁 Sound Safari");
    var h = hud(el, "Spot 1 of " + ROUNDS + " · Coach Lv " + (level + 1), combo);
    var prompt = el("div", { class: "safari-prompt" }, [
      el("span", { class: "safari-ranger", text: "🧑‍🌾" }),
      el("div", null, [
        el("h3", { text: "Catch the sound!" }),
        el("p", { class: "safari-ask", text: "" })
      ]),
      el("button", { class: "icon-btn ghost safari-say", type: "button", text: "🔊" })
    ]);
    var timerBar = el("div", { class: "safari-timer" }, [el("i")]);
    var field = el("div", { class: "safari-field" }, [
      el("div", { class: "safari-sun", text: "☀️" }),
      el("div", { class: "safari-hill" }),
      el("div", { class: "safari-critters" })
    ]);
    var msg = el("p", { class: "game-msg", "aria-live": "polite", text: "Listen and tap the matching friend before it scurries away!" });
    var nextBtn = el("button", { class: "icon-btn next-btn", type: "button", hidden: true, text: "Next friend →" });

    T.mount(el("div", { class: "screen game safari-game" }, [
      top, h,
      el("div", { class: "game-card" }, [prompt, timerBar, field, msg, nextBtn])
    ]));

    var pool = SAFARI.slice(0, level <= 1 ? 8 : level <= 4 ? 10 : SAFARI.length);
    var currentTarget = null;
    var sayPhrase = "";

    function loadRound() {
      caught = false;
      if (raf) window.cancelAnimationFrame(raf);
      if (timeout) window.clearTimeout(timeout);
      var choices = shuffle(pool).slice(0, 3);
      var isWord = level >= 2 && round % 3 === 2;
      var target = choices[Math.floor(Math.random() * choices.length)];
      currentTarget = target;
      var wordPool = ["mat", "sat", "cat", "sun", "dog", "pen", "cup", "hat", "ship", "duck", "cake", "bike"];
      var targetWord = wordPool[Math.floor(Math.random() * wordPool.length)];

      var ask = isWord ? "Catch the word " + targetWord + "!" : "Catch the /" + target.s + "/ sound!";
      sayPhrase = isWord ? targetWord : target.s;
      prompt.querySelector(".safari-ask").textContent = ask;
      prompt.querySelector("h3").textContent = isWord ? "Catch the word!" : "Catch the sound!";
      h.querySelector(".hud-round").textContent = "Spot " + (round + 1) + " of " + ROUNDS + " · Coach Lv " + (level + 1);
      h.querySelector(".hud-combo").textContent = combo > 1 ? "🔥 " + combo + " combo!" : "⭐ Ready!";
      msg.textContent = "Listen and tap the matching friend!";
      nextBtn.hidden = true;
      field.className = "safari-field";
      var box = field.querySelector(".safari-critters");
      box.replaceChildren();

      if (isWord) {
        var words = shuffle(wordPool.filter(function (w) { return w !== targetWord; })).slice(0, 2).concat([targetWord]);
        shuffle(words).forEach(function (w) {
          var b = el("button", { class: "safari-critter", type: "button", "data-answer": w === targetWord ? "1" : "0" }, [
            el("span", { class: "critter-animal", text: "🐾" }),
            el("span", { class: "critter-badge", text: w })
          ]);
          b.addEventListener("click", function () { attempt(b, w === targetWord, w); });
          box.appendChild(b);
        });
        T.speak(targetWord);
      } else {
        choices.forEach(function (c) {
          var b = el("button", { class: "safari-critter", type: "button", "data-answer": c.s === target.s ? "1" : "0" }, [
            el("span", { class: "critter-animal", text: c.a }),
            el("span", { class: "critter-badge", text: c.s }),
            el("small", { text: c.n })
          ]);
          b.addEventListener("click", function () { attempt(b, c.s === target.s, c.s); });
          box.appendChild(b);
        });
        window.COACH.playPureSound(target.s);
      }

      // Gentle timer: no losing, just a fresh set of friends.
      var DUR = 9000, start = performance.now();
      var bar = timerBar.querySelector("i");
      var tick = function (now) {
        if (caught) return;
        var p = Math.min(1, (now - start) / DUR);
        bar.style.width = (100 - p * 100) + "%";
        if (p < 1) raf = window.requestAnimationFrame(tick);
        else {
          field.classList.add("scurried");
          msg.textContent = "They scurried away — here come new friends!";
          timeout = window.setTimeout(loadRound, 850);
        }
      };
      raf = window.requestAnimationFrame(tick);
    }

    function attempt(btn, ok, label) {
      if (caught) return;
      if (!ok) {
        btn.classList.remove("nope"); void btn.offsetWidth; btn.classList.add("nope");
        msg.textContent = "That friend scurried by! Listen again for " + (sayPhrase.length > 1 ? sayPhrase : "/" + sayPhrase + "/") + ".";
        T.stopAllSound();
        if (sayPhrase.length > 1) T.speak(sayPhrase); else window.COACH.playPureSound(sayPhrase);
        return;
      }
      caught = true;
      window.cancelAnimationFrame(raf);
      btn.classList.add("caught");
      field.classList.add("celebrate");
      burst(field, 6);
      chime([523, 659, 880]);
      combo += 1;
      var gain = 2 + Math.min(3, combo - 1);
      award(T, profile, gain, top.querySelector(".pill"), "safari", combo);
      msg.textContent = "You caught " + label + "! ⭐ Smooth!";
      T.speak("You caught it! Great job!");
      h.querySelector(".hud-combo").textContent = "🔥 " + combo + " combo!";
      nextBtn.hidden = false;
      nextBtn.textContent = round + 1 >= ROUNDS ? "Finish safari →" : "Next friend →";
      nextBtn.onclick = function () {
        round += 1;
        if (round >= ROUNDS) {
          recordPlay(T, profile, "safari");
          sessionEnd(T, profile, "safari", "Sound Safari", "You caught " + ROUNDS + " sounds and words!");
        } else loadRound();
      };
    }

    prompt.querySelector(".safari-say").addEventListener("click", function () {
      T.stopAllSound();
      if (sayPhrase.length > 1) T.speak(sayPhrase); else window.COACH.playPureSound(sayPhrase);
    });

    loadRound();
  }

  /* ==================== 3. BUBBLE COUNT / NUMBER TRAIN ==================== */

  var BUBBLE_COLORS = ["#8fd3ff", "#ff9ecb", "#6fe0b5", "#ffd45c", "#b9a7ff", "#ffa552"];

  function bubbles(profile) {
    var T = window.TWINS, el = T.el;
    cleanup();
    var st = T.load(profile);
    var ROUNDS = 5, round = 0, combo = 0, mode = "bubbles";
    var target = 1, count = 0, done = false, timers = [];

    onLeave(function () { timers.forEach(function (t) { window.clearTimeout(t); }); });

    var top = topbar(T, profile, "🫧 Bubble Count");
    var h = hud(el, "Cargo 1 of " + ROUNDS, combo);
    var tabs = el("div", { class: "game-tabs" }, [
      el("button", { class: "active", type: "button", text: "🫧 Pop Bubbles" }),
      el("button", { type: "button", text: "🚂 Number Train" })
    ]);
    var prompt = el("div", { class: "bubble-prompt" }, [
      el("div", { class: "bubble-number", text: "5" }),
      el("div", null, [
        el("h3", { text: "Pop the exact number of bubbles!" }),
        el("p", { class: "bubble-ask", text: "" })
      ]),
      el("button", { class: "icon-btn ghost", type: "button", text: "🔊" })
    ]);
    var train = el("div", { class: "number-train" }, [
      el("div", { class: "train-engine", text: "🚂" }),
      el("div", { class: "train-cars" }),
      el("div", { class: "train-count", text: "0 / 5" })
    ]);
    var field = el("div", { class: "bubble-field" });
    var msg = el("p", { class: "game-msg", "aria-live": "polite", text: "Pop the bubbles to load the train!" });
    var nextBtn = el("button", { class: "icon-btn next-btn", type: "button", hidden: true, text: "Next cargo →" });

    T.mount(el("div", { class: "screen game bubbles-game" }, [
      top, h,
      el("div", { class: "game-card" }, [tabs, prompt, train, field, msg, nextBtn])
    ]));

    function speakTarget() {
      T.speak("Pop " + target + " bubbles to fill the train!");
    }

    function loadRound() {
      done = false;
      count = 0;
      target = Math.min(10, 2 + Math.floor(Math.random() * (3 + Math.min(6, st.games.bubbles.plays + st.progress.count))));
      h.querySelector(".hud-round").textContent = "Cargo " + (round + 1) + " of " + ROUNDS;
      h.querySelector(".hud-combo").textContent = combo > 1 ? "🔥 " + combo + " combo!" : "⭐ Ready!";
      prompt.querySelector(".bubble-number").textContent = String(target);
      prompt.querySelector(".bubble-ask").textContent = mode === "bubbles"
        ? "Pop exactly " + target + " bubbles to fill the train!"
        : "Load exactly " + target + " bubbles of cargo onto the train!";
      train.className = "number-train";
      train.querySelector(".train-count").textContent = "0 / " + target;
      var cars = train.querySelector(".train-cars");
      cars.replaceChildren();
      for (var i = 0; i < target; i += 1) cars.appendChild(el("span", { class: "train-slot" }));
      field.replaceChildren();
      var total = target + 2 + Math.floor(Math.random() * 2);
      var positions = shuffle(Array.from({ length: total }, function (_, i) { return i; }));
      for (var k = 0; k < total; k += 1) {
        (function (idx) {
          var b = el("button", {
            class: "bubble",
            type: "button",
            "aria-label": "Pop bubble " + (idx + 1),
            text: "🫧"
          });
          b.style.setProperty("--delay", (idx * 0.13) + "s");
          b.style.setProperty("--x", (8 + positions[idx] * (84 / Math.max(1, total - 1))) + "%");
          b.style.setProperty("--tone", BUBBLE_COLORS[idx % BUBBLE_COLORS.length]);
          b.addEventListener("click", function () { pop(b); });
          field.appendChild(b);
        })(k);
      }
      msg.textContent = "Pop " + target + " bubbles — count with me!";
      nextBtn.hidden = true;
      speakTarget();
    }

    function pop(btn) {
      if (done || btn.classList.contains("popped")) return;
      btn.classList.add("popped");
      count += 1;
      chime([392 + count * 55]);
      var slots = train.querySelectorAll(".train-slot");
      if (slots[count - 1]) {
        slots[count - 1].classList.add("filled");
        slots[count - 1].style.background = BUBBLE_COLORS[(count - 1) % BUBBLE_COLORS.length];
      }
      train.querySelector(".train-count").textContent = count + " / " + target;
      if (count === target) {
        done = true;
        train.classList.add("chugging");
        burst(train, 7);
        combo += 1;
        var gain = 2 + Math.min(3, combo - 1);
        award(T, profile, gain, top.querySelector(".pill"), "bubbles", combo);
        msg.textContent = "Exactly " + target + "! Choo choo! ⭐";
        T.speak("Yes! " + target + " bubbles. Choo choo!");
        h.querySelector(".hud-combo").textContent = "🔥 " + combo + " combo!";
        nextBtn.hidden = false;
        nextBtn.textContent = round + 1 >= ROUNDS ? "Finish trip →" : "Next cargo →";
      } else if (count > target) {
        done = true;
        msg.textContent = "Oops, one too many! Let's pop " + target + " again together.";
        timers.push(window.setTimeout(loadRound, 1300));
      } else {
        msg.textContent = count + " popped — " + (target - count) + " more to go!";
      }
    }

    tabs.querySelectorAll("button").forEach(function (btn, i) {
      btn.addEventListener("click", function () {
        mode = i === 0 ? "bubbles" : "train";
        tabs.querySelectorAll("button").forEach(function (b, j) { b.classList.toggle("active", i === j); });
        loadRound();
      });
    });
    prompt.querySelector("button").addEventListener("click", speakTarget);
    nextBtn.addEventListener("click", function () {
      round += 1;
      if (round >= ROUNDS) {
        recordPlay(T, profile, "bubbles");
        sessionEnd(T, profile, "bubbles", "Bubble Count", "You filled " + ROUNDS + " number trains!");
      } else loadRound();
    });

    loadRound();
  }

  /* ==================== 4. SHAPE BUILDER / PATTERN PARTY ==================== */

  var SHAPES = {
    circle: { label: "circle", emoji: "●", svg: '<circle cx="30" cy="30" r="22"/>' },
    square: { label: "square", emoji: "■", svg: '<rect x="9" y="9" width="42" height="42" rx="4"/>' },
    triangle: { label: "triangle", emoji: "▲", svg: '<path d="M30 7L54 52H6z"/>' },
    rectangle: { label: "rectangle", emoji: "▭", svg: '<rect x="4" y="16" width="52" height="28" rx="4"/>' },
    star: { label: "star", emoji: "★", svg: '<path d="M30 5l7 16 17 2-12 12 3 17-15-8-15 8 3-17L6 23l17-2z"/>' },
    oval: { label: "oval", emoji: "⬭", svg: '<ellipse cx="30" cy="30" rx="25" ry="16"/>' }
  };
  var COLORS = { red: "#ff7b6b", blue: "#5bb8ff", yellow: "#ffd45c", green: "#6fe0b5", purple: "#b9a7ff", orange: "#ffa552" };

  var PICTURES = [
    { name: "A little house", emoji: "🏠", slots: [
      { shape: "square", color: "yellow", x: 26, y: 44 }, { shape: "triangle", color: "red", x: 14, y: 10 },
      { shape: "rectangle", color: "blue", x: 40, y: 66 }, { shape: "circle", color: "orange", x: 68, y: 16 }
    ] },
    { name: "A happy rocket", emoji: "🚀", slots: [
      { shape: "oval", color: "blue", x: 24, y: 8 }, { shape: "rectangle", color: "red", x: 26, y: 34 },
      { shape: "triangle", color: "yellow", x: 26, y: 68 }, { shape: "circle", color: "purple", x: 70, y: 24 }
    ] },
    { name: "A sunny flower", emoji: "🌼", slots: [
      { shape: "circle", color: "yellow", x: 38, y: 16 }, { shape: "oval", color: "green", x: 6, y: 8 },
      { shape: "oval", color: "green", x: 68, y: 12 }, { shape: "rectangle", color: "green", x: 42, y: 56 }
    ] },
    { name: "A sailing boat", emoji: "⛵", slots: [
      { shape: "triangle", color: "red", x: 32, y: 4 }, { shape: "rectangle", color: "blue", x: 12, y: 54 },
      { shape: "circle", color: "yellow", x: 68, y: 10 }, { shape: "star", color: "purple", x: 72, y: 50 }
    ] }
  ];

  function shapeSvg(shape, color) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 60 60");
    svg.setAttribute("aria-hidden", "true");
    var wrap = document.createElementNS(ns, "g");
    wrap.innerHTML = SHAPES[shape].svg;
    var node = wrap.firstElementChild;
    if (node) {
      node.setAttribute("fill", COLORS[color]);
      node.setAttribute("stroke", "#17324d");
      node.setAttribute("stroke-width", "3");
      node.setAttribute("stroke-linejoin", "round");
      svg.appendChild(node);
    }
    return svg;
  }

  function builder(profile) {
    var T = window.TWINS, el = T.el;
    cleanup();
    var st = T.load(profile);
    var ROUNDS = 4, round = 0, combo = 0, mode = "builder", timers = [];

    onLeave(function () { timers.forEach(function (t) { window.clearTimeout(t); }); });

    var top = topbar(T, profile, "🧩 Shape Builder");
    var h = hud(el, "Picture 1 of " + ROUNDS, combo);
    var tabs = el("div", { class: "game-tabs" }, [
      el("button", { class: "active", type: "button", text: "🧩 Shape Builder" }),
      el("button", { type: "button", text: "🎉 Pattern Party" })
    ]);
    var prompt = el("div", { class: "builder-prompt" }, [
      el("h3", { text: "Build the picture!" }),
      el("p", { class: "builder-ask", text: "Tap the next shape to fill the outline." }),
      el("button", { class: "icon-btn ghost", type: "button", text: "🔊" })
    ]);
    var canvas = el("div", { class: "builder-canvas" });
    var tray = el("div", { class: "builder-tray" });
    var msg = el("p", { class: "game-msg", "aria-live": "polite", text: "Find the matching shape and color!" });
    var nextBtn = el("button", { class: "icon-btn next-btn", type: "button", hidden: true, text: "Next picture →" });

    T.mount(el("div", { class: "screen game builder-game" }, [
      top, h,
      el("div", { class: "game-card" }, [tabs, prompt, canvas, tray, msg, nextBtn])
    ]));

    var seq = [], step = 0, done = false;

    function loadRound() {
      done = false;
      step = 0;
      h.querySelector(".hud-round").textContent = (mode === "builder" ? "Picture " : "Pattern ") + (round + 1) + " of " + ROUNDS;
      h.querySelector(".hud-combo").textContent = combo > 1 ? "🔥 " + combo + " combo!" : "⭐ Ready!";
      prompt.querySelector("h3").textContent = mode === "builder" ? "Build the picture!" : "Finish the colourful pattern!";
      nextBtn.hidden = true;
      canvas.className = "builder-canvas" + (mode === "builder" ? " picture" : " pattern");
      canvas.replaceChildren();
      tray.replaceChildren();

      if (mode === "builder") {
        var pic = PICTURES[round % PICTURES.length];
        seq = pic.slots.slice();
        prompt.querySelector(".builder-ask").textContent = "Find the " + seq[0].color + " " + seq[0].shape + " for " + pic.name + "!";
        seq.forEach(function (slot, i) {
          var s = el("div", { class: "builder-slot", "data-i": i });
          s.style.left = slot.x + "%";
          s.style.top = slot.y + "%";
          var holder = el("div", { class: "slot-outline" });
          holder.appendChild(shapeSvg(slot.shape, "white"));
          s.appendChild(holder);
          canvas.appendChild(s);
        });
      } else {
        var shapes = shuffle(["circle", "square", "triangle", "star"]);
        var colors = shuffle(["red", "blue", "yellow", "green"]);
        var a = { shape: shapes[0], color: colors[0] }, b = { shape: shapes[1], color: colors[1] };
        var pat = (round % 2 === 0) ? [a, b, a, b, a, b] : [a, a, b, a, a, b];
        seq = pat.slice(0, 4).concat([pat[4], pat[5]]);
        seq.forEach(function (slot, i) {
          var cell = el("div", {
            class: "pattern-cell" + (i >= 4 ? " blank" : ""),
            "data-shape": slot.shape,
            "data-color": slot.color
          });
          if (i < 4) cell.appendChild(shapeSvg(slot.shape, slot.color));
          else cell.appendChild(el("span", { class: "pattern-q", text: "?" }));
          canvas.appendChild(cell);
        });
        prompt.querySelector(".builder-ask").textContent = "Which shape comes next in the pattern?";
      }

      renderTray();
      msg.textContent = mode === "builder" ? "Tap the " + seq[step].color + " " + seq[step].shape + "!" : "Tap what comes next!";
      if (mode === "pattern") T.speak("What comes next?");
      else T.speak("Find the " + seq[step].color + " " + seq[step].shape + ".");
    }

    function renderTray() {
      tray.replaceChildren();
      var options = [seq[step]];
      var all = [];
      Object.keys(SHAPES).forEach(function (sh) {
        Object.keys(COLORS).forEach(function (co) { all.push({ shape: sh, color: co }); });
      });
      var seen = {};
      seen[seq[step].shape + ":" + seq[step].color] = true;
      while (options.length < 3) {
        var c = all[Math.floor(Math.random() * all.length)];
        var k = c.shape + ":" + c.color;
        if (seen[k]) continue;
        seen[k] = true;
        options.push(c);
      }
      shuffle(options).forEach(function (opt) {
        var b = el("button", {
          class: "tray-shape", type: "button",
          "aria-label": opt.color + " " + opt.shape,
          "data-shape": opt.shape, "data-color": opt.color
        });
        b.appendChild(shapeSvg(opt.shape, opt.color));
        b.appendChild(el("small", { text: opt.color + " " + opt.shape }));
        b.addEventListener("click", function () { pick(b, opt); });
        tray.appendChild(b);
      });
    }

    function pick(btn, opt) {
      if (done) return;
      var want = seq[step];
      if (opt.shape !== want.shape || opt.color !== want.color) {
        btn.classList.remove("nope"); void btn.offsetWidth; btn.classList.add("nope");
        msg.textContent = "Look for the " + want.color + " " + want.shape + " — you'll find it!";
        T.speak("Find the " + want.color + " " + want.shape + ".");
        return;
      }
      btn.classList.add("used");
      chime([440 + step * 110, 660 + step * 110]);
      if (mode === "builder") {
        var slot = canvas.querySelector('.builder-slot[data-i="' + step + '"]');
        slot.classList.add("filled");
        slot.replaceChildren(shapeSvg(want.shape, want.color));
      } else {
        var cell = canvas.querySelectorAll(".pattern-cell")[step];
        cell.classList.remove("blank");
        cell.replaceChildren(shapeSvg(want.shape, want.color));
      }
      step += 1;
      if (step < seq.length) {
        prompt.querySelector(".builder-ask").textContent = mode === "builder"
          ? "Find the " + seq[step].color + " " + seq[step].shape + "!"
          : "Great! What comes next?";
        msg.textContent = "Yes! Now the " + seq[step].color + " " + seq[step].shape + "!";
        renderTray();
      } else {
        done = true;
        canvas.classList.add("complete");
        burst(canvas, 7);
        combo += 1;
        var gain = 2 + Math.min(3, combo - 1);
        var fresh = award(T, profile, gain, top.querySelector(".pill"), "builder", combo);
        fresh.stickers += 1;
        T.save(profile, fresh);
        msg.textContent = "Picture complete! You earned a sticker! ⭐";
        T.speak("You did it! A new sticker!");
        h.querySelector(".hud-combo").textContent = "🔥 " + combo + " combo!";
        nextBtn.hidden = false;
        nextBtn.textContent = round + 1 >= ROUNDS ? "Finish creating →" : "Next " + (mode === "builder" ? "picture" : "pattern") + " →";
      }
    }

    tabs.querySelectorAll("button").forEach(function (btn, i) {
      btn.addEventListener("click", function () {
        mode = i === 0 ? "builder" : "pattern";
        tabs.querySelectorAll("button").forEach(function (b, j) { b.classList.toggle("active", i === j); });
        round = 0; combo = 0;
        loadRound();
      });
    });
    prompt.querySelector("button").addEventListener("click", function () {
      if (mode === "pattern") T.speak("What comes next?");
      else T.speak("Find the " + seq[step].color + " " + seq[step].shape + ".");
    });
    nextBtn.addEventListener("click", function () {
      round += 1;
      if (round >= ROUNDS) {
        recordPlay(T, profile, "builder");
        sessionEnd(T, profile, "builder", mode === "builder" ? "Shape Builder" : "Pattern Party", "You earned " + ROUNDS + " stickers!");
      } else loadRound();
    });

    loadRound();
  }

  function render(profile, key) {
    if (key === "rocket") rocket(profile);
    else if (key === "safari") safari(profile);
    else if (key === "bubbles") bubbles(profile);
    else if (key === "builder") builder(profile);
  }

  function summary(profile) {
    var st = window.TWINS.load(profile), g = st.games, parts = [];
    LIST.forEach(function (game) {
      var x = g[game.key];
      if (x.plays || x.stars) parts.push(game.name + ": " + x.stars + " stars, " + x.plays + " plays, best combo " + x.bestCombo);
    });
    return (parts.length ? parts.join("; ") : "No arcade games played yet") + ". " + st.stickers + " stickers.";
  }

  window.GAMES = { render: render, cleanup: cleanup, summary: summary, LIST: LIST };
})();
