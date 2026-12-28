/* Reading Coach — Mentava-style sound-to-word practice.
   Local only: pure-sound Web Audio synthesis, existing MP3 clips and speech
   synthesis fallback. Microphone audio is analysed for energy ONLY, never
   recorded, uploaded or sent anywhere. */
(function () {
  "use strict";

  var SESSION_ROUNDS = 8;
  var STREAK_TO_LEVEL = 3;
  var HOLD_MS = 1150;

  /* ---------- Pure-sound synthesis (no schwa added) ---------- */

  var RECIPES = {
    a: { type: "vowel", f1: 730, f2: 1450, f3: 2500 },
    e: { type: "vowel", f1: 530, f2: 1850, f3: 2500 },
    i: { type: "vowel", f1: 350, f2: 2150, f3: 2900 },
    o: { type: "vowel", f1: 570, f2: 900, f3: 2500 },
    u: { type: "vowel", f1: 440, f2: 1050, f3: 2400 },
    m: { type: "hum", f: 260, f2: 900 },
    n: { type: "hum", f: 320, f2: 1400 },
    l: { type: "hum", f: 380, f2: 1150 },
    r: { type: "hum", f: 420, f2: 1550, f3: 1750 },
    w: { type: "hum", f: 300, f2: 750 },
    y: { type: "hum", f: 440, f2: 2200 },
    h: { type: "noise", freq: 1500, q: 0.9 },
    s: { type: "noise", freq: 6200, q: 1.6 },
    z: { type: "noise", freq: 5200, q: 1.6, voiced: true },
    f: { type: "noise", freq: 4200, q: 1.1 },
    v: { type: "noise", freq: 3400, q: 1.1, voiced: true },
    sh: { type: "noise", freq: 2700, q: 1.1 },
    zh: { type: "noise", freq: 2400, q: 1.1, voiced: true },
    th: { type: "noise", freq: 4600, q: 1.3 },
    "th+v": { type: "noise", freq: 4200, q: 1.3, voiced: true },
    ch: { type: "stop", freq: 2400, burst: 0.09, affricate: 2700 },
    j: { type: "stop", freq: 1800, burst: 0.09, affricate: 2200, voiced: true },
    p: { type: "stop", freq: 2200, burst: 0.055 },
    b: { type: "stop", freq: 480, burst: 0.055, voiced: true },
    t: { type: "stop", freq: 3600, burst: 0.055 },
    d: { type: "stop", freq: 620, burst: 0.055, voiced: true },
    k: { type: "stop", freq: 1900, burst: 0.06 },
    g: { type: "stop", freq: 520, burst: 0.06, voiced: true },
    ck: { type: "stop", freq: 1900, burst: 0.06 },
    ng: { type: "hum", f: 260, f2: 1200, f3: 2300 },
    ee: { type: "glide", from: [310, 2250], to: [310, 2250] },
    ea: { type: "glide", from: [310, 2250], to: [420, 1950] },
    ai: { type: "glide", from: [740, 1350], to: [340, 2200] },
    ay: { type: "glide", from: [740, 1350], to: [380, 2100] },
    oa: { type: "glide", from: [520, 950], to: [400, 850] },
    oo: { type: "vowel", f1: 330, f2: 850, f3: 2300 },
    ar: { type: "glide", from: [730, 1450], to: [620, 1100] },
    or: { type: "glide", from: [520, 900], to: [450, 850] },
    er: { type: "vowel", f1: 490, f2: 1350, f3: 1700 },
    ir: { type: "vowel", f1: 440, f2: 1600, f3: 1900 },
    ur: { type: "vowel", f1: 460, f2: 1250, f3: 1750 },
    ow: { type: "glide", from: [520, 950], to: [380, 1600] },
    ou: { type: "glide", from: [720, 1300], to: [400, 900] },
    oi: { type: "glide", from: [520, 950], to: [350, 2100] },
    oy: { type: "glide", from: [520, 950], to: [380, 2050] },
    "_e": { type: "silent" },
    "": { type: "silent" }
  };

  var audioCtx = null;
  function getCtx() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { audioCtx = new AC(); } catch (err) { return null; }
    }
    if (audioCtx.state === "suspended") {
      try { audioCtx.resume(); } catch (err) { /* ignore */ }
    }
    return audioCtx;
  }

  function noiseBuffer(ctx, dur) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function synthPart(ctx, dest, key, start, dur) {
    var rec = RECIPES[key] || RECIPES[key.toLowerCase()] || { type: "vowel", f1: 500, f2: 1500 };
    if (rec.type === "silent") return dur * 0.45;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + Math.min(0.035, dur * 0.25));
    gain.gain.setValueAtTime(0.22, start + Math.max(0.036, dur - Math.min(0.05, dur * 0.3)));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    gain.connect(dest);

    if (rec.type === "noise" || rec.type === "stop") {
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, dur + 0.02);
      var bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(rec.freq, start);
      bp.Q.value = rec.q || 1.2;
      src.connect(bp);
      bp.connect(gain);
      src.start(start);
      src.stop(start + dur + 0.01);
      if (rec.voiced || rec.type === "stop") {
        var buzz = ctx.createOscillator();
        buzz.type = "sawtooth";
        buzz.frequency.setValueAtTime(rec.type === "stop" ? 150 : 190, start);
        var bg = ctx.createGain();
        bg.gain.setValueAtTime(rec.voiced ? 0.35 : 0.18, start);
        buzz.connect(bg);
        bg.connect(gain);
        buzz.start(start);
        buzz.stop(start + dur);
      }
      if (rec.affricate) {
        var aft = ctx.createBufferSource();
        aft.buffer = noiseBuffer(ctx, 0.09);
        var af = ctx.createBiquadFilter();
        af.type = "bandpass";
        af.frequency.setValueAtTime(rec.affricate, start + dur * 0.55);
        af.Q.value = 1.1;
        var ag = ctx.createGain();
        ag.gain.setValueAtTime(0.0001, start + dur * 0.55);
        ag.gain.exponentialRampToValueAtTime(0.16, start + dur * 0.65);
        ag.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.08);
        aft.connect(af); af.connect(ag); ag.connect(dest);
        aft.start(start + dur * 0.55);
        aft.stop(start + dur + 0.09);
      }
      return dur;
    }

    var osc = ctx.createOscillator();
    osc.type = rec.type === "hum" ? "triangle" : "sawtooth";
    if (rec.type === "vowel" || rec.type === "glide") {
      var f1 = ctx.createBiquadFilter();
      f1.type = "bandpass"; f1.Q.value = 4;
      var f2 = ctx.createBiquadFilter();
      f2.type = "bandpass"; f2.Q.value = 5;
      var f3 = ctx.createBiquadFilter();
      f3.type = "lowpass"; f3.frequency.value = 3600;
      var g1 = ctx.createGain(); g1.gain.value = 1;
      var g2 = ctx.createGain(); g2.gain.value = 0.8;
      var mix = ctx.createGain(); mix.gain.value = 0.6;
      var f1v = rec.f1 || (rec.from && rec.from[0]) || 500;
      var f2v = rec.f2 || (rec.from && rec.from[1]) || 1500;
      f1.frequency.setValueAtTime(f1v, start);
      f2.frequency.setValueAtTime(f2v, start);
      if (rec.type === "glide") {
        f1.frequency.linearRampToValueAtTime(rec.to[0], start + dur);
        f2.frequency.linearRampToValueAtTime(rec.to[1], start + dur);
      }
      osc.connect(f1); osc.connect(f2);
      f1.connect(g1); f2.connect(g2);
      g1.connect(mix); g2.connect(mix);
      mix.connect(f3); f3.connect(gain);
      osc.frequency.setValueAtTime(140, start);
    } else {
      osc.frequency.setValueAtTime(rec.f || 300, start);
      var form = ctx.createBiquadFilter();
      form.type = "bandpass";
      form.frequency.setValueAtTime(rec.f2 || 900, start);
      form.Q.value = 2;
      osc.connect(form);
      form.connect(gain);
    }
    osc.start(start);
    osc.stop(start + dur + 0.01);
    return dur;
  }

  function partDuration(part) {
    var rec = RECIPES[part] || RECIPES[part.toLowerCase()] || RECIPES.a;
    if (rec.type === "silent") return 0.08;
    if (rec.type === "stop") return 0.14;
    if (rec.type === "noise") return 0.2;
    if (rec.type === "glide" || rec.type === "vowel") return 0.28;
    return 0.22;
  }

  // Schedules graphemes back-to-back with zero gap on one AudioContext timeline.
  function scheduleBlend(parts, startTime) {
    var ctx = getCtx();
    if (!ctx) return { duration: 0.8, stop: function () {} };
    var master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    var t = startTime || (ctx.currentTime + 0.04);
    var total = 0;
    parts.forEach(function (part) {
      var d = partDuration(part);
      synthPart(ctx, master, part, t + total, d);
      total += d; // zero pause between phonemes
    });
    return {
      duration: Math.max(0.35, total),
      stop: function () {
        try { master.gain.setValueAtTime(0.0001, ctx.currentTime); } catch (err) { /* ignore */ }
      }
    };
  }

  function scheduleSingle(part) {
    var ctx = getCtx();
    if (!ctx) return;
    synthPart(ctx, ctx.destination, part, ctx.currentTime + 0.02, partDuration(part) + 0.06);
  }

  // Single lowercase letters use the site's existing local MP3; letter pairs
  // use pure-sound synthesis so no "uh" or letter names are ever added.
  function playPureSound(part) {
    var key = soundKey(part);
    if (!key) return;
    if (/^[a-z]$/.test(key) && window.TWINS) {
      window.TWINS.stopAllSound();
      window.TWINS.playSound(key, key);
    } else {
      if (window.TWINS) window.TWINS.stopAllSound();
      scheduleSingle(key);
    }
  }

  /* ---------- Curriculum: Mentava's sequence, shortened for short sessions ---------- */

  function rSound(sound, choices, emoji, praise) {
    return { type: "sound", sound: sound, parts: [sound], word: sound, choices: choices, emoji: emoji || "👂", praise: praise || "Pure sound! Nice listening!" };
  }
  function rBlend(word, parts, choices, emoji, praise, voice) {
    return { type: "blend", word: word, parts: parts, choices: choices, emoji: emoji || "✨", praise: praise || "Smooth blending! You read " + word + "!", voice: voice || word };
  }

  var LEVELS = [
    {
      title: "First sounds: a m s t",
      focus: "Pure sounds, then your very first blends",
      rounds: [
        rSound("m", ["m", "s", "a"], "🌙", "Mmm — that is m!"),
        rSound("a", ["a", "m", "t"], "🍎", "Aaa — that is a!"),
        rSound("s", ["s", "t", "m"], "☀️", "Sss — that is s!"),
        rSound("t", ["t", "a", "s"], "🐯", "T — that is t!"),
        rBlend("at", ["a", "t"], ["at", "am", "sat"], "🎩", "A-t… at! You blended it!"),
        rBlend("am", ["a", "m"], ["am", "at", "mat"], "🙌", "A-m… am! Smooth!"),
        rBlend("mat", ["m", "a", "t"], ["mat", "sat", "map"], "🧱", "M-a-t… mat!"),
        rBlend("sat", ["s", "a", "t"], ["sat", "mat", "pat"], "🪑", "S-a-t… sat!"),
        rBlend("mat", ["m", "a", "t"], ["mat", "map", "mad"], "🐱", "You read mat without stopping!"),
        rBlend("sat", ["s", "a", "t"], ["sat", "sap", "sit"], "😺", "So smooth!")
      ]
    },
    {
      title: "More sounds: f d g",
      focus: "Keep the sounds touching — no pauses",
      rounds: [
        rSound("f", ["f", "s", "t"], "🐟", "Fff — that is f!"),
        rSound("d", ["d", "t", "m"], "🥁", "D — that is d!"),
        rSound("g", ["g", "c", "k"], "🐐", "G — that is g!"),
        rBlend("dad", ["d", "a", "d"], ["dad", "sad", "mad"], "👨", "D-a-d… dad!"),
        rBlend("sad", ["s", "a", "d"], ["sad", "sat", "dad"], "😢", "S-a-d… sad!"),
        rBlend("mad", ["m", "a", "d"], ["mad", "mat", "sad"], "😠", "M-a-d… mad!"),
        rBlend("fat", ["f", "a", "t"], ["fat", "sat", "mat"], "🐷", "F-a-t… fat!"),
        rBlend("fad", ["f", "a", "d"], ["fad", "fat", "dad"], "🕺", "F-a-d… fad!"),
        rBlend("dad", ["d", "a", "d"], ["dad", "bad", "sad"], "👨", "Great smooth voice!"),
        rBlend("sad", ["s", "a", "d"], ["sad", "sat", "mad"], "🐻", "Yes, sad!")
      ]
    },
    {
      title: "New sounds: i n p",
      focus: "Blend three sounds in one breath",
      rounds: [
        rSound("i", ["i", "e", "a"], "🧊", "I — that is i!"),
        rSound("n", ["n", "m", "r"], "🪺", "Nnn — that is n!"),
        rSound("p", ["p", "b", "t"], "🐷", "P — that is p!"),
        rBlend("pin", ["p", "i", "n"], ["pin", "tin", "pan"], "📌", "P-i-n… pin!"),
        rBlend("sit", ["s", "i", "t"], ["sit", "sat", "sip"], "🪑", "S-i-t… sit!"),
        rBlend("pan", ["p", "a", "n"], ["pan", "man", "pin"], "🍳", "P-a-n… pan!"),
        rBlend("man", ["m", "a", "n"], ["man", "map", "pan"], "👨", "M-a-n… man!"),
        rBlend("nap", ["n", "a", "p"], ["nap", "map", "net"], "😴", "N-a-p… nap!"),
        rBlend("pit", ["p", "i", "t"], ["pit", "pin", "sit"], "🕳️", "P-i-t… pit!"),
        rBlend("tin", ["t", "i", "n"], ["tin", "pin", "tan"], "🥫", "T-i-n… tin!")
      ]
    },
    {
      title: "New sounds: h b l c k",
      focus: "Short words with lots of new friends",
      rounds: [
        rSound("h", ["h", "b", "n"], "🎩", "H — that is h!"),
        rSound("b", ["b", "p", "d"], "🐝", "B — that is b!"),
        rSound("l", ["l", "r", "n"], "🍃", "Lll — that is l!"),
        rBlend("hat", ["h", "a", "t"], ["hat", "bat", "sat"], "🎩", "H-a-t… hat!"),
        rBlend("bat", ["b", "a", "t"], ["bat", "hat", "pat"], "🦇", "B-a-t… bat!"),
        rBlend("cat", ["c", "a", "t"], ["cat", "cap", "hat"], "🐱", "C-a-t… cat!"),
        rBlend("cap", ["c", "a", "p"], ["cap", "cat", "map"], "🧢", "C-a-p… cap!"),
        rBlend("lap", ["l", "a", "p"], ["lap", "map", "lip"], "🤗", "L-a-p… lap!"),
        rBlend("kit", ["k", "i", "t"], ["kit", "sit", "kid"], "🧰", "K-i-t… kit!"),
        rBlend("bit", ["b", "i", "t"], ["bit", "bat", "pit"], "🍪", "B-i-t… bit!")
      ]
    },
    {
      title: "New sounds: r u o e w v",
      focus: "Every short vowel, blended smoothly",
      rounds: [
        rSound("u", ["u", "o", "i"], "☂️", "U — that is u!"),
        rSound("o", ["o", "a", "u"], "🔵", "O — that is o!"),
        rSound("e", ["e", "i", "a"], "🥚", "E — that is e!"),
        rBlend("sun", ["s", "u", "n"], ["sun", "run", "sit"], "☀️", "S-u-n… sun!"),
        rBlend("cup", ["c", "u", "p"], ["cup", "pup", "cap"], "🥤", "C-u-p… cup!"),
        rBlend("red", ["r", "e", "d"], ["red", "bed", "rod"], "🔴", "R-e-d… red!"),
        rBlend("pen", ["p", "e", "n"], ["pen", "ten", "pin"], "🖊️", "P-e-n… pen!"),
        rBlend("hot", ["h", "o", "t"], ["hot", "hat", "hop"], "🔥", "H-o-t… hot!"),
        rBlend("dog", ["d", "o", "g"], ["dog", "dig", "bog"], "🐶", "D-o-g… dog!"),
        rBlend("web", ["w", "e", "b"], ["web", "wet", "van"], "🕸️", "W-e-b… web!")
      ]
    },
    {
      title: "Letter pairs: sh ch th ck",
      focus: "Two letters, one sound — keep them together",
      rounds: [
        rSound("sh", ["sh", "ch", "s"], "🤫", "Shhh — sh is one sound!"),
        rSound("ch", ["ch", "sh", "th"], "🚂", "Ch — ch is one sound!"),
        rSound("th", ["th", "f", "s"], "👍", "Th — one sound!"),
        rSound("ck", ["ck", "k", "ch"], "🔨", "Ck says k!"),
        rBlend("ship", ["sh", "i", "p"], ["ship", "chip", "sip"], "⛵", "Sh-i-p… ship!"),
        rBlend("chip", ["ch", "i", "p"], ["chip", "ship", "chin"], "🍟", "Ch-i-p… chip!"),
        rBlend("duck", ["d", "u", "ck"], ["duck", "dock", "bus"], "🦆", "D-u-ck… duck!"),
        rBlend("sock", ["s", "o", "ck"], ["sock", "rock", "sack"], "🧦", "S-o-ck… sock!"),
        rBlend("that", ["th", "a", "t"], ["that", "hat", "this"], "👉", "Th-a-t… that!"),
        rBlend("back", ["b", "a", "ck"], ["back", "black", "bag"], "🔙", "B-a-ck… back!")
      ]
    },
    {
      title: "Letter pairs & blends",
      focus: "st, sp, sn, ng, nd, mp, fl",
      rounds: [
        rSound("st", ["st", "sp", "sn"], "🛑", "S-t together!"),
        rSound("ng", ["ng", "n", "nk"], "🎵", "Ng — one sound!"),
        rBlend("stop", ["st", "o", "p"], ["stop", "spot", "top"], "🛑", "St-o-p… stop!"),
        rBlend("spot", ["sp", "o", "t"], ["spot", "stop", "pot"], "🔦", "Sp-o-t… spot!"),
        rBlend("snap", ["sn", "a", "p"], ["snap", "map", "nap"], "📸", "Sn-a-p… snap!"),
        rBlend("sing", ["s", "i", "ng"], ["sing", "sink", "sit"], "🎤", "S-i-ng… sing!"),
        rBlend("hand", ["h", "a", "nd"], ["hand", "hat", "and"], "✋", "H-a-nd… hand!"),
        rBlend("lamp", ["l", "a", "mp"], ["lamp", "lap", "camp"], "💡", "L-a-mp… lamp!"),
        rBlend("flag", ["fl", "a", "g"], ["flag", "bag", "flat"], "🚩", "Fl-a-g… flag!"),
        rBlend("step", ["st", "e", "p"], ["step", "stop", "sleep"], "👣", "St-e-p… step!")
      ]
    },
    {
      title: "Vowel teams & silent-e",
      focus: "ee, ai, oa and the magic silent e",
      rounds: [
        rSound("ee", ["ee", "ea", "i"], "🐝", "Eee — ee is long e!"),
        rSound("ai", ["ai", "ay", "a"], "🌧️", "Ai says long a!"),
        rBlend("see", ["s", "ee"], ["see", "sea", "sit"], "👀", "S-ee… see!"),
        rBlend("bee", ["b", "ee"], ["bee", "be", "bed"], "🐝", "B-ee… bee!"),
        rBlend("rain", ["r", "ai", "n"], ["rain", "ran", "main"], "🌧️", "R-ai-n… rain!"),
        rBlend("boat", ["b", "oa", "t"], ["boat", "boot", "coat"], "⛵", "B-oa-t… boat!"),
        rBlend("cake", ["c", "a", "k", "_e"], ["cake", "cap", "make"], "🎂", "The e is quiet — c-a-k… cake!"),
        rBlend("name", ["n", "a", "m", "_e"], ["name", "nam", "game"], "🏷️", "N-a-m… name!"),
        rBlend("bike", ["b", "i", "k", "_e"], ["bike", "bit", "like"], "🚲", "B-i-k… bike!"),
        rBlend("home", ["h", "o", "m", "_e"], ["home", "hop", "come"], "🏠", "H-o-m… home!")
      ]
    },
    {
      title: "Common words & heart words",
      focus: "Words that do not follow the usual rules",
      rounds: [
        rBlend("the", ["th", "e"], ["the", "she", "he"], "👉", "The — a heart word!", "the"),
        rBlend("they", ["th", "ey"], ["they", "the", "say"], "👥", "They — a heart word!", "they"),
        rBlend("said", ["s", "ai", "d"], ["said", "sad", "sit"], "💬", "Said — ai says e here!", "said"),
        rBlend("you", ["y", "ou"], ["you", "your", "yes"], "🙋", "You — a heart word!", "you"),
        rBlend("was", ["w", "a", "s"], ["was", "saw", "has"], "✅", "Was — a heart word!", "was"),
        rBlend("are", ["a", "r", "e"], ["are", "arm", "and"], "🌟", "Are — a heart word!", "are"),
        rBlend("have", ["h", "a", "v", "e"], ["have", "has", "save"], "🎁", "Have — a heart word!", "have"),
        rBlend("one", ["o", "n", "e"], ["one", "on", "won"], "1️⃣", "One — a heart word!", "one"),
        rBlend("some", ["s", "o", "m", "e"], ["some", "come", "same"], "🍪", "Some — a heart word!", "some"),
        rBlend("want", ["w", "a", "n", "t"], ["want", "went", "sat"], "🎯", "Want — a heart word!", "want")
      ]
    },
    {
      title: "Little books",
      focus: "Put smooth blending into real sentences",
      rounds: [
        rBlend("Sam", ["s", "a", "m"], ["Sam", "sat", "am"], "🧑", "Sam — you read a name!", "Sam"),
        rBlend("sat", ["s", "a", "t"], ["sat", "sit", "mat"], "🪑", "Sam sat!", "sat"),
        rBlend("mat", ["m", "a", "t"], ["mat", "map", "sat"], "🧱", "on a mat!", "mat"),
        rBlend("cat", ["c", "a", "t"], ["cat", "cap", "hat"], "🐱", "A cat!", "cat"),
        rBlend("hat", ["h", "a", "t"], ["hat", "bat", "cat"], "🎩", "in a hat!", "hat"),
        rBlend("duck", ["d", "u", "ck"], ["duck", "dock", "truck"], "🦆", "The duck!", "duck"),
        rBlend("ship", ["sh", "i", "p"], ["ship", "sheep", "chip"], "⛵", "a big ship!", "ship"),
        rBlend("cake", ["c", "a", "k", "_e"], ["cake", "cap", "make"], "🎂", "We can make a cake!", "cake"),
        rBlend("see", ["s", "ee"], ["see", "sea", "bee"], "👀", "I can see!", "see"),
        rBlend("rain", ["r", "ai", "n"], ["rain", "ran", "main"], "🌧️", "The rain — you did it!", "rain")
      ]
    }
  ];

  function soundKey(part) {
    if (part === "_e") return "";
    return part;
  }

  /* ---------- Live session ---------- */

  var session = null;

  function cleanup() {
    if (!session) return;
    var s = session;
    session = null;
    if (s.stopBlend) s.stopBlend();
    if (s.raf) window.cancelAnimationFrame(s.raf);
    if (s.timer) window.clearTimeout(s.timer);
    if (s.holdTimer) window.clearTimeout(s.holdTimer);
    if (s.stream) {
      s.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) { /* ignore */ } });
    }
    if (s.micCtx) {
      try { s.micCtx.close(); } catch (err) { /* ignore */ }
    }
    if (s.detachHold) s.detachHold();
    if (window.TWINS) window.TWINS.stopAllSound();
  }

  function makeBuddySvg() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = '<path d="M14 40c0-14 8-24 20-24s20 10 20 24c0 9-8 14-20 14S14 49 14 40z" fill="#ffd45c" stroke="#e29c1a" stroke-width="3"/>' +
      '<circle cx="27" cy="32" r="3" fill="#17324d"/><circle cx="39" cy="32" r="3" fill="#17324d"/>' +
      '<path d="M29 40l4 5 4-5z" fill="#ff8b5e"/>' +
      '<path d="M20 17c2-6 7-6 9-1M37 16c2-5 7-5 9 1" fill="none" stroke="#6fe0b5" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M8 43l-5 4M56 43l5 4" stroke="#e29c1a" stroke-width="3" stroke-linecap="round"/>';
    return svg;
  }

  function render(profile) {
    var T = window.TWINS;
    cleanup();
    T.onLeave(cleanup);
    var state = T.load(profile);
    var coach = state.coach;
    var levelIdx = Math.min(coach.level, LEVELS.length - 1);
    var level = LEVELS[levelIdx];
    var roundIdx = coach.round % level.rounds.length;
    var round = level.rounds[roundIdx];
    var el = T.el;

    session = {
      profile: profile,
      levelIdx: levelIdx,
      roundIdx: roundIdx,
      round: round,
      answered: false,
      micActive: false,
      stream: null,
      micCtx: null,
      raf: 0,
      timer: 0,
      stopBlend: null,
      progress: 0,
      lastVoice: 0,
      pauseShown: false
    };

    var feedback = el("div", { class: "coach-msg", "aria-live": "polite", text: "Tap “Hear the sounds”, then blend with your voice — no pauses!" });
    var nextBtn = el("button", { class: "coach-next", type: "button", hidden: true, text: "Next →" });

    var tiles = el("div", { class: "coach-tiles" });
    var canvas = el("canvas", { class: "coach-wave", width: 560, height: 96, "aria-label": "Live voice energy waveform" });
    var buddyTrack = el("div", { class: "coach-track" }, [
      el("div", { class: "coach-track-line" }),
      el("div", { class: "coach-buddy" }, [makeBuddySvg()]),
      el("div", { class: "coach-goal", text: round.type === "sound" ? round.sound : round.word })
    ]);
    var holdBtn = el("button", {
      class: "coach-hold primary",
      type: "button",
      text: "✋ Hold to blend"
    });
    var micBtn = el("button", {
      class: "coach-mic icon-btn ghost",
      type: "button",
      text: "🎤 Try microphone"
    });
    var soundsBtn = el("button", {
      class: "coach-listen icon-btn",
      type: "button",
      text: "🔊 Hear the sounds"
    });
    var wordBtn = el("button", {
      class: "coach-listen icon-btn ghost",
      type: "button",
      text: round.type === "sound" ? "🔊 Hear the sound again" : "🔊 Hear the whole word"
    });
    var choicesEl = el("div", { class: "coach-choices" });

    // Build sound tiles (graphemes). Silent-e tile is marked visually.
    round.parts.forEach(function (part, idx) {
      var btn = el("button", {
        class: "coach-tile" + (part === "_e" ? " silent" : ""),
        type: "button",
        "aria-label": part === "_e" ? "silent e, no sound" : "hear the sound " + soundKey(part),
        text: part === "_e" ? "e" : part
      });
      if (part === "_e") {
        btn.appendChild(el("small", { text: "quiet" }));
      }
      btn.addEventListener("click", function () {
        if (part === "_e") {
          say("The e is quiet. It makes the vowel say its name!");
          feedback.textContent = "The e is quiet — it helps the vowel say its name!";
          return;
        }
        playPureSound(part);
        btn.classList.add("lit");
        window.setTimeout(function () { btn.classList.remove("lit"); }, 420);
      });
      tiles.appendChild(btn);
    });

    function say(msg) {
      feedback.textContent = msg;
    }

    function setBuddy(progress, cls) {
      var buddy = buddyTrack.querySelector(".coach-buddy");
      if (!buddy) return;
      buddy.style.left = Math.max(0, Math.min(100, progress * 92)) + "%";
      if (cls) buddy.className = "coach-buddy " + cls;
    }

    function dropBuddy(msg) {
      if (!session) return;
      session.progress = 0;
      setBuddy(0, "drop");
      say(msg);
      window.setTimeout(function () {
        if (session) setBuddy(0, "");
      }, 750);
    }

    function winBuddy(msg) {
      if (!session) return;
      session.progress = 1;
      setBuddy(1, "win");
      say(msg);
      burst();
      T.speak("Great blending!");
    }

    function burst() {
      var holder = el("div", { class: "coach-burst" });
      for (var i = 0; i < 6; i += 1) {
        holder.appendChild(el("span", { text: "⭐" }));
      }
      buddyTrack.appendChild(holder);
      window.setTimeout(function () { if (holder.parentNode) holder.parentNode.removeChild(holder); }, 900);
    }

    function drawWave(energy, paused, active) {
      var w = canvas.width, h = canvas.height;
      var g = canvas.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, w, h);
      g.fillStyle = "#fffdf5";
      g.fillRect(0, 0, w, h);
      var bars = 34;
      var gap = w / bars;
      for (var i = 0; i < bars; i += 1) {
        var amp = active ? Math.max(4, Math.min(h * 0.42, energy * h * 0.44 * (0.6 + 0.4 * Math.sin(i * 0.7 + session.progress * 6)))) : 3;
        var x = i * gap + gap * 0.2;
        var y = (h - amp) / 2;
        g.fillStyle = paused ? "#ff9e8f" : (energy > 0.02 ? "#4fb8e8" : "#b6d9ee");
        g.beginPath();
        g.roundRect ? g.roundRect(x, y, gap * 0.6, amp, 3) : g.rect(x, y, gap * 0.6, amp);
        g.fill();
      }
      g.fillStyle = "#8fa9bf";
      g.font = "700 15px Nunito, sans-serif";
      g.fillText(paused ? "PAUSE — keep your voice going" : (active ? "Voice on — smooth!" : "Voice energy"), 10, 18);
    }

    // Continuous blend animation: tiles slide together while sounds play with no gap.
    soundsBtn.addEventListener("click", function () {
      if (!session) return;
      if (session.stopBlend) session.stopBlend();
      T.stopAllSound();
      var blend = scheduleBlend(round.parts.map(soundKey));
      session.stopBlend = blend.stop;
      var tileNodes = Array.prototype.slice.call(tiles.querySelectorAll(".coach-tile"));
      var center = tileNodes.length / 2;
      tileNodes.forEach(function (node, i) {
        node.classList.add("sliding");
        var shift = (center - i - 0.5) * 20;
        node.style.transform = "translateX(" + shift + "px) scale(1.04)";
      });
      var start = performance.now();
      var dur = blend.duration * 1000;
      var tick = function (now) {
        if (!session) return;
        var p = Math.min(1, (now - start) / dur);
        drawWave(p < 1 ? 0.16 + 0.14 * Math.sin(p * 18) : 0, false, p < 1);
        setBuddy(p * 0.95, "flying");
        if (p < 1) {
          session.raf = window.requestAnimationFrame(tick);
        } else {
          tileNodes.forEach(function (node) {
            node.classList.remove("sliding");
            node.style.transform = "";
          });
          if (!session.answered) say("Hear how the sounds slide together with no pause? Now blend it yourself!");
        }
      };
      session.raf = window.requestAnimationFrame(tick);
    });

    wordBtn.addEventListener("click", function () {
      if (!session) return;
      var phrase = round.type === "sound" ? soundKey(round.sound) : (round.voice || round.word);
      T.speak(phrase);
      say(round.type === "sound" ? "That is the pure sound " + round.sound + "." : "That is the whole word: " + round.word + ".");
    });

    /* ---- Hold-to-blend fallback (always available, kid-friendly) ---- */
    function stopHold(completed) {
      if (!session) return;
      if (session.holdTimer) { window.clearTimeout(session.holdTimer); session.holdTimer = 0; }
      if (session.stopBlend) { session.stopBlend(); session.stopBlend = null; }
      if (session.detachHold) { session.detachHold(); session.detachHold = null; }
      holdBtn.classList.remove("holding");
      holdBtn.textContent = "✋ Hold to blend";
      if (!completed) {
        drawWave(0, false, false);
        dropBuddy("Oops, the sounds paused! Hold the button all the way across.");
      }
    }

    holdBtn.addEventListener("pointerdown", function (e) {
      if (!session || session.answered || session.micActive) return;
      e.preventDefault();
      T.stopAllSound();
      drawWave(0, false, false);
      holdBtn.classList.add("holding");
      holdBtn.textContent = "Keep holding… keep the sounds going!";
      var blend = scheduleBlend(round.parts.map(soundKey));
      session.stopBlend = blend.stop;
      var dur = Math.max(HOLD_MS, blend.duration * 1000);
      var start = performance.now();
      holdBtn.setPointerCapture && e.pointerId != null && (function () { try { holdBtn.setPointerCapture(e.pointerId); } catch (err) {} })();
      var up = function () { stopHold(false); };
      var cancel = function () { stopHold(false); };
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", cancel);
      session.detachHold = function () {
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
      };
      var tick = function (now) {
        if (!session || !session.detachHold) return;
        var p = Math.min(1, (now - start) / dur);
        session.progress = p;
        setBuddy(p, "flying");
        drawWave(0.22 + 0.12 * Math.sin(p * 16), false, true);
        if (p < 1) {
          session.raf = window.requestAnimationFrame(tick);
        } else {
          stopHold(true);
          winBuddy("You kept the sounds going! Smooth blending! ⭐");
        }
      };
      session.raf = window.requestAnimationFrame(tick);
    });

    /* ---- Local microphone energy feedback (no recording, no upload) ---- */
    function drawMicFrame() {
      if (!session || !session.micActive || !session.analyser) return;
      var analyser = session.analyser;
      var buf = session.micBuf;
      analyser.getByteTimeDomainData(buf);
      var sum = 0;
      for (var i = 0; i < buf.length; i += 1) {
        var v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      var rms = Math.sqrt(sum / buf.length);
      var now = performance.now();
      if (session.baseline == null) session.baseline = rms;
      else session.baseline = session.baseline * 0.995 + rms * 0.005;
      var threshold = Math.max(0.016, session.baseline * 2.4 + 0.008);
      var voiceOn = rms > threshold;
      if (voiceOn) {
        session.lastVoice = now;
        session.progress = Math.min(1, session.progress + 0.022);
        setBuddy(session.progress, "flying");
        drawWave(rms * 5, false, true);
        if (session.progress >= 1 && !session.answered) {
          winBuddy("Your voice stayed on the whole word! Smooth blend! ⭐");
        }
      } else {
        var paused = now - session.lastVoice > 260;
        if (paused && session.progress > 0.02 && !session.answered) {
          session.progress = 0;
          drawWave(0, true, false);
          if (!session.pauseShown) {
            session.pauseShown = true;
            dropBuddy("I heard a little pause! Say the sounds without stopping.");
            window.setTimeout(function () { if (session) session.pauseShown = false; }, 1100);
          }
        } else {
          drawWave(rms * 3, false, voiceOn);
        }
      }
      session.raf = window.requestAnimationFrame(drawMicFrame);
    }

    function stopMic() {
      if (!session) return;
      session.micActive = false;
      if (session.raf) window.cancelAnimationFrame(session.raf);
      session.raf = 0;
      if (session.stream) {
        session.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) {} });
        session.stream = null;
      }
      if (session.micCtx) {
        try { session.micCtx.close(); } catch (err) {}
        session.micCtx = null;
      }
      micBtn.textContent = "🎤 Try microphone";
      micBtn.setAttribute("aria-pressed", "false");
      holdBtn.hidden = false;
      drawWave(0, false, false);
    }

    micBtn.addEventListener("click", function () {
      if (!session) return;
      if (session.micActive) {
        stopMic();
        say(" microphone off. You can use Hold to blend instead!".trim());
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        say("No microphone here — no problem! Hold the button to blend.");
        return;
      }
      say("Asking for microphone… it only watches your voice energy, never records.");
      navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (stream) {
        if (!session) {
          stream.getTracks().forEach(function (t) { t.stop(); });
          return;
        }
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { stopMic(); say("Hold to blend works great on this device!"); return; }
        session.stream = stream;
        session.micCtx = new AC();
        var src = session.micCtx.createMediaStreamSource(stream);
        var analyser = session.micCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser); // no connection to destination: no echo, no recording
        session.analyser = analyser;
        session.micBuf = new Uint8Array(analyser.fftSize);
        session.baseline = null;
        session.lastVoice = performance.now();
        session.progress = 0;
        session.pauseShown = false;
        session.micActive = true;
        micBtn.textContent = "🎤 Microphone on";
        micBtn.setAttribute("aria-pressed", "true");
        holdBtn.hidden = true;
        say("Say " + (round.type === "sound" ? "the sound " + round.sound : round.word) + " in one smooth breath — keep your voice on!");
        session.raf = window.requestAnimationFrame(drawMicFrame);
      }).catch(function () {
        if (!session) return;
        stopMic();
        say("Microphone not available. Hold the big button to blend — just as fun!");
      });
    });

    /* ---- Choice / mastery ---- */
    function finish(correct) {
      if (!session || session.answered) return;
      var s = session;
      s.answered = true;
      if (s.stopBlend) s.stopBlend();
      if (s.micActive) stopMic();
      var st = T.load(profile);
      var c = st.coach;
      if (correct) {
        c.stars += 1;
        c.done += 1;
        c.sessionCount += 1;
        c.streak += 1;
        c.round = (c.round + 1) % LEVELS[c.level].rounds.length;
        var leveled = false;
        if (c.streak >= STREAK_TO_LEVEL && c.level < LEVELS.length - 1) {
          c.level += 1;
          c.bestLevel = Math.max(c.bestLevel, c.level);
          c.streak = 0;
          c.round = 0;
          leveled = true;
        }
        T.save(profile, st);
        say(leveled ? "Three in a row! Level " + (c.level + 1) + " unlocked: " + LEVELS[c.level].title + " ⭐" : round.praise);
        T.speak(leveled ? "New level! Great reading!" : "Great job!");
        nextBtn.textContent = c.sessionCount >= SESSION_ROUNDS ? "Finish today's session →" : "Next →";
        nextBtn.classList.toggle("level-up", leveled);
      } else {
        c.reviews += 1;
        c.round = Math.max(0, c.round - 1); // step back gently, streak untouched
        T.save(profile, st);
        say("Let's hear that one again together — no worries, you can try it right away!");
        nextBtn.textContent = "Review this one →";
      }
      nextBtn.hidden = false;
      nextBtn.focus();
      var pill = appPill();
      if (pill) {
        pill.querySelector("span").textContent = String(st.stars);
        pill.setAttribute("aria-label", st.stars + " stars");
      }
    }

    function appPill() {
      return document.querySelector(".coach-topbar .pill");
    }

    round.choices.forEach(function (choice) {
      var btn = el("button", {
        class: "coach-choice",
        type: "button",
        text: choice
      });
      btn.addEventListener("click", function () {
        if (!session || session.answered) return;
        var ok = choice === (round.type === "sound" ? round.sound : round.word);
        var all = Array.prototype.slice.call(choicesEl.querySelectorAll(".coach-choice"));
        all.forEach(function (b) { b.disabled = true; });
        btn.classList.add(ok ? "correct" : "review");
        finish(ok);
      });
      choicesEl.appendChild(btn);
    });

    nextBtn.addEventListener("click", function () {
      var st = T.load(profile);
      if (st.coach.sessionCount >= SESSION_ROUNDS) {
        st.coach.sessionCount = 0;
        st.coach.sessions += 1;
        st.coach.lastSessionDay = new Date().toISOString().slice(0, 10);
        T.save(profile, st);
        cleanup();
        renderSessionDone(profile);
      } else {
        render(profile);
      }
    });

    var dots = el("div", { class: "coach-dots", "aria-label": "Session progress" });
    for (var i = 0; i < SESSION_ROUNDS; i += 1) {
      dots.appendChild(el("span", { class: i < coach.sessionCount ? "done" : "" }));
    }

    var p = T.PROFILES[profile];
    var topbar = el("div", { class: "topbar coach-topbar" }, [
      el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + profile); } }, ["Home"]),
      el("button", { class: "icon-btn ghost turn-btn", type: "button", onclick: function () { T.go("#/home/" + T.otherProfile(profile)); } }, ["🔄 Take Turns"]),
      el("div", { class: "spacer" }),
      el("div", { class: "pill", "aria-label": state.stars + " stars" }, [T.makeStarSvg(), el("span", { text: String(state.stars) })]),
      el("div", { class: "avatar" }, [el("img", { src: p.icon, alt: "" })])
    ]);

    var screen = el("div", { class: "screen coach" }, [
      topbar,
      el("div", { class: "coach-head" }, [
        el("div", null, [
          el("p", { class: "coach-kicker", text: "Reading Coach · Level " + (levelIdx + 1) + " of " + LEVELS.length }),
          el("h2", { text: level.title }),
          el("p", { class: "coach-focus", text: level.focus })
        ]),
        dots
      ]),
      el("div", { class: "coach-card" }, [
        el("div", { class: "coach-prompt" }, [
          el("span", { class: "coach-emoji", text: round.emoji }),
          el("div", null, [
            el("h3", { text: round.type === "sound" ? "Hear this pure sound, then find it!" : "Slide the sounds together into one word!" }),
            el("p", { text: "Pure sounds — no “uh” added. Keep your voice going without a pause." })
          ])
        ]),
        tiles,
        el("div", { class: "coach-buttons" }, [soundsBtn, wordBtn]),
        el("div", { class: "coach-stage" }, [
          canvas,
          buddyTrack,
          el("p", { class: "coach-tip", text: "Microphone listens only to voice loudness to draw the wave and fly the buddy. Nothing is recorded or sent anywhere." }),
          el("div", { class: "coach-controls" }, [holdBtn, micBtn])
        ]),
        el("div", { class: "coach-pick" }, [
          el("p", { text: round.type === "sound" ? "Which sound did you hear?" : "Which word did you make?" }),
          choicesEl
        ]),
        el("div", { class: "coach-feedback" }, [feedback, nextBtn])
      ])
    ]);
    T.mount(screen);
    drawWave(0, false, false);
  }

  function renderSessionDone(profile) {
    var T = window.TWINS, el = T.el, st = T.load(profile), p = T.PROFILES[profile];
    var stars = el("div", { class: "big-stars" });
    for (var i = 0; i < 5; i += 1) stars.appendChild(el("img", { src: "../icons/stickers.svg", alt: "" }));
    var screen = el("div", { class: "screen celebration" }, [
      el("div", { class: "topbar" }, [
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + profile); } }, ["Home"]),
        el("div", { class: "spacer" }),
        el("div", { class: "pill", "aria-label": st.stars + " stars" }, [T.makeStarSvg(), el("span", { text: String(st.stars) })]),
        el("div", { class: "avatar" }, [el("img", { src: p.icon, alt: "" })])
      ]),
      stars,
      el("h2", { text: "Daily reading done!" }),
      el("p", { text: "You finished 8 smooth-blending rounds. Level " + (st.coach.level + 1) + ": " + LEVELS[st.coach.level].title + "." }),
      el("div", { class: "actions" }, [
        el("button", { class: "icon-btn primary", type: "button", onclick: function () { render(profile); } }, ["Keep Reading"]),
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + profile); } }, ["Home"]),
        el("button", { class: "icon-btn ghost", type: "button", onclick: function () { T.go("#/home/" + T.otherProfile(profile)); } }, ["🔄 " + T.PROFILES[T.otherProfile(profile)].name + "'s Turn"])
      ])
    ]);
    T.mount(screen);
    T.speak("You did it! Daily reading done!");
  }

  function summary(profile) {
    var st = window.TWINS.load(profile);
    var c = st.coach;
    return "Level " + (c.level + 1) + " of " + LEVELS.length + " (" + LEVELS[c.level].title + "), " +
      c.done + " coach rounds, " + c.stars + " coach stars, " + c.sessions + " daily sessions, " + c.reviews + " gentle reviews.";
  }

  window.COACH = {
    render: render, cleanup: cleanup, summary: summary, LEVELS: LEVELS,
    SESSION_ROUNDS: SESSION_ROUNDS, scheduleBlend: scheduleBlend,
    scheduleSingle: scheduleSingle, partDuration: partDuration,
    soundKey: soundKey, playPureSound: playPureSound
  };
})();
