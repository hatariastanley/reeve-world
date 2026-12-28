(() => {
  'use strict';

  const say = (phrase) => `<button type="button" class="say" data-say="${phrase}">Listen</button>`;
  const sound = (key, phrase) => `<button type="button" class="sound" data-sound="${key}" data-say="${phrase}">Listen</button>`;
  const blend = (word) => {
    const letters = word.match(/qu|./g).map((ch) => {
      const key = ch === 'qu' ? 'q' : ch;
      const phrase = SOUND_PHRASE(ch);
      return `<button type="button" class="sound" data-sound="${key}" data-say="${phrase}">${ch}</button>`;
    }).join('');
    return `<div class="blend">${letters}<button type="button" class="hear" data-say="${word}">Blend</button></div>`;
  };

  const KEYWORD = {
    a: 'apple', b: 'ball', c: 'cat', d: 'dog', e: 'egg', f: 'fish', g: 'goat',
    h: 'hat', i: 'igloo', j: 'jam', k: 'kite', l: 'leaf', m: 'moon', n: 'nest',
    o: 'octopus', p: 'pig', q: 'queen', r: 'rabbit', s: 'sun', t: 'tiger',
    u: 'umbrella', v: 'van', w: 'web', x: 'fox', y: 'yarn', z: 'zebra'
  };
  const SOUND_PHRASE = (ch) => ch === 'x' ? 'last two sounds in fox' : ch === 'q' || ch === 'qu' ? 'first two sounds in queen' : `first sound in ${KEYWORD[ch]}`;

  const pick = (allowed, correct) => {
    const key = v => Array.isArray(v) ? v[0] : v;
    const ck = key(correct);
    const out = [correct];
    const seen = new Set([ck]);
    const n = allowed.length;
    if (!n) return out;
    const idx = allowed.findIndex(v => key(v) === ck);
    // Take nearby distractors from both sides, such as 18, 19 and 17 for 20.
    for (let step = 1; step < 2 * n && out.length < 4; step++) {
      const offset = step % 2 ? -(step + 1) / 2 : step / 2;
      const pos = idx + offset;
      if (pos < 0 || pos >= n) continue;
      const v = allowed[pos];
      const k = key(v);
      if (seen.has(k)) continue;
      if ((k === 'c' && seen.has('k')) || (k === 'k' && seen.has('c'))) continue;
      seen.add(k);
      out.push(v);
    }
    return out;
  };
  const VOWELS = ['a', 'e', 'i', 'o', 'u'];
  const letter = l => `<span class="letter">${l}</span>`;
  const word = w => `<span class="word">${w}</span>`;
  const choice = (html, label) => ({ html, label });

  // ---------- ABC ----------
  const ABC = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const abcRounds = [];
  for (const ch of ABC) {
    const up = ch.toUpperCase();
    const phrase = SOUND_PHRASE(ch);
    abcRounds.push({
      prompt: `Find the lowercase ${up}.`,
      voice: `Find the little letter ${up}.`,
      demo: letter(up),
      choices: pick(ABC, ch).map((c) => choice(`<span class="letter">${c}</span>`, c)),
      answer: 0,
      praise: `Yes! Big ${up} and little ${up}.`
    });
    abcRounds.push({
      prompt: "Hear the sound. Find the letter.",
      voice: `Hear the ${phrase}. Find the letter.`,
      demo: sound(ch, phrase) + `<details><summary>Sound hint</summary>${phrase}</details>`,
      choices: pick(ABC, ch).map(c => choice(letter(c === 'q' ? 'qu' : c.toUpperCase() + c), c === 'q' ? 'qu' : c)),
      answer: 0,
      praise: ch === 'q' ? 'Great! Q and U together.' : `Great! That is ${ch}.`
    });
  }

  // ---------- Reading ----------
  const GROUPS = [
    { letters: 'm a s t p i n'.split(' '), words: ['mat', 'sat', 'pat', 'tap', 'nap', 'pan', 'man', 'pin', 'tin', 'sit', 'pit', 'tip', 'sip', 'map', 'sap', 'tan', 'an', 'at', 'in', 'it', 'am'] },
    { letters: 'o c d h e r'.split(' '), words: ['cot', 'dot', 'hot', 'red', 'hen', 'pen', 'ten', 'men', 'den', 'rod', 'cod', 'nod', 'hop', 'top', 'mop', 'cop', 'pet', 'set', 'met', 'net', 'on'] },
    { letters: 'k g u l f b'.split(' '), words: ['bug', 'rug', 'mug', 'tug', 'lug', 'fun', 'run', 'sun', 'bun', 'gum', 'hum', 'cup', 'pup', 'up', 'us', 'but', 'cut', 'nut', 'hut', 'leg', 'peg', 'beg', 'big', 'dig', 'fig', 'pig', 'kid', 'kit', 'log', 'fog', 'dog', 'bog'] },
    { letters: 'j v w x y z qu'.split(' '), words: ['jam', 'jet', 'jig', 'job', 'jug', 'van', 'vet', 'web', 'wet', 'wig', 'box', 'fox', 'six', 'mix', 'fix', 'yes', 'yet', 'yap', 'zip', 'zap', 'quiz', 'quit', 'quip'] }
  ];

  const PHRASES = [
    ['red pen', 'red hen', 'red mat', 'red hat'],
    ['Sam can sit', 'Sam can sip', 'Sam can tap', 'Sam can nap'],
    ['big dog', 'big log', 'big mug', 'big bug'],
    ['hot sun', 'hot pan', 'hot pot', 'hot rod'],
    ['Sam can run', 'Sam can jog', 'Sam can hum', 'Sam can hop'],
    ['hot dog', 'hot log', 'hot pot', 'hot rod']
  ];

  const readRounds = [];
  const taught = [];
  const soundIntro = (ch) => {
    const phrase = SOUND_PHRASE(ch);
    const allowed = taught.length === 1 ? ['m', 'a'] : taught;
    const opts = pick(allowed, ch);
    return {
      prompt: `Match the ${phrase}.`,
      voice: `Hear the ${phrase}. Find the match.`,
      demo: `<div class="letter">${ch}</div>${sound(ch === 'qu' ? 'q' : ch, phrase)}`,
      choices: opts.map((c) => choice(letter(c), c)),
      answer: 0,
      praise: ch === 'qu' ? 'Great! Q and U together.' : `Yes, that is ${ch}.`
    };
  };

  const soundReview = (ch) => {
    const phrase = SOUND_PHRASE(ch);
    const opts = pick(taught, ch);
    return {
      prompt: "Hear the sound. Find the letter.",
      voice: `Hear the ${phrase}. Find the letter.`,
      demo: sound(ch === 'qu' ? 'q' : ch, phrase) + `<details><summary>Sound hint</summary>${phrase}</details>`,
      choices: opts.map(c => choice(letter(c === 'qu' ? 'qu' : c.toUpperCase() + c), c)),
      answer: 0,
      praise: ch === 'qu' ? 'Great! Q and U together.' : `Great! That is ${ch}.`
    };
  };

  const wordBlend = (w, pool) => ({
    prompt: `Tap each sound, then blend the word.`,
    voice: "Tap each sound. Then put the sounds together and pick the word.",
    demo: blend(w),
    choices: pick(pool, w).map(x => choice(word(x), x)),
    answer: 0,
    praise: `Great! That word is ${w}.`
  });

  const wordSecond = (w, pool, wi) => {
    const parts = w.match(/qu|./g);
    const mode = wi % 4;
    if (mode === 0) {
      const vowel = parts.find(p => VOWELS.includes(p));
      const masked = parts.map(p => (p === vowel ? "_" : p)).join("");
      const vPool = VOWELS.filter(v => taught.includes(v));
      const options = pick(vPool, vowel);
      return {
        prompt: "Which sound is missing?",
        voice: `Find the missing sound in ${w}.`,
        demo: letter(masked) + say(w) + `<details><summary>Show word</summary>${w}</details>`,
        choices: options.map(x => choice(letter(x), x)),
        answer: 0,
        praise: `Yes! The word is ${w}.`
      };
    }
    if ((mode === 1 && parts[0] !== 'qu') || (mode === 2 && parts.at(-1) !== 'x')) {
      const first = mode === 1;
      const target = first ? parts[0] : parts.at(-1);
      return {
        prompt: first ? 'Which letter starts this word?' : 'Which letter ends this word?',
        voice: `Find the ${first ? 'first' : 'last'} sound in ${w}.`,
        demo: say(w) + `<details><summary>Show word</summary>${w}</details>`,
        choices: pick(taught, target).map(x => choice(letter(x), x)),
        answer: 0,
        praise: `Yes! ${w} ${first ? 'starts' : 'ends'} with ${target}.`
      };
    }
    return wordReview(w, pool);
  };

  const wordReview = (w, pool) => ({
    prompt: 'Listen and pick the word.',
    voice: `Listen and find the word ${w}.`,
    demo: say(w) + `<details><summary>Show word</summary>${w}</details>`,
    choices: pick(pool, w).map(x => choice(word(x), x)),
    answer: 0,
    praise: `Yes! ${w}.`
  });

  const phraseRound = ([correct, ...rest]) => ({
    prompt: 'Listen and find the words.',
    voice: `Hear the phrase ${correct}. Find the phrase.`,
    demo: say(correct) + `<details><summary>Show words</summary>${correct}</details>`,
    choices: [correct, ...rest].map(x => choice(word(x), x)),
    answer: 0,
    praise: `Yes! ${correct}.`
  });

  function introduce(ch) {
    taught.push(ch);
    readRounds.push(soundIntro(ch));
  }

  // The first two lessons introduce seven sounds, then revisit three by ear.
  GROUPS[0].letters.forEach(introduce);
  readRounds.push(soundReview('m'), soundReview('a'), soundReview('s'));

  // One new word per lesson. Bring in each new sound before its word group begins.
  const wordPool = [];
  GROUPS.forEach(({words}, groupIndex) => {
    const nextLetters = GROUPS[groupIndex + 1]?.letters || [];
    words.forEach((w, wi) => {
      const index = wordPool.length;
      const newLetter = nextLetters[wi - (words.length - nextLetters.length)];
      const reviewIndex = index % taught.length;
      if (newLetter) introduce(newLetter);
      else readRounds.push(soundReview(taught[reviewIndex]));

      readRounds.push(wordBlend(w, words), wordSecond(w, words, wi));
      // Review a recent word and a more distant one. The earliest
      // lessons use sound practice until there are enough review words.
      if (index >= 2) {
        const recent = wordPool[index - 2];
        readRounds.push(wordReview(recent, index < 4 ? words : wordPool));
      } else {
        readRounds.push(soundReview(taught[reviewIndex + 1]));
      }
      const phraseIndex = wi - (words.length - PHRASES.length + 1);
      if (groupIndex === GROUPS.length - 1 && phraseIndex >= 0) {
        readRounds.push(phraseRound(PHRASES[phraseIndex]));
      } else if (index >= 8) {
        readRounds.push(wordReview(wordPool[index - 8], wordPool));
      } else {
        readRounds.push(soundReview(taught[(reviewIndex + 3) % taught.length]));
      }
      wordPool.push(w);
    });
  });

  readRounds.push(
    soundReview('qu'), wordReview('quit', wordPool),
    soundReview('x'), wordReview('fox', wordPool),
    phraseRound(PHRASES.at(-1))
  );

  // ---------- Count ----------
  const dotBox = (n) => {
    const dots = Array.from({ length: n }, () => '<i></i>').join('');
    return `<div class="dots">${dots}</div>`;
  };
  const countRounds = [];
  for (let n = 0; n <= 20; n++) {
    const pool = Array.from({ length: 21 }, (_, i) => i);
    countRounds.push({
      prompt: `How many dots?`,
      voice: `How many dots?`,
      demo: dotBox(n),
      choices: pick(pool, n).map((v) => choice(`<span class="word">${v}</span>`, String(v))),
      answer: 0,
      praise: `Yes, ${n} ${n === 1 ? 'dot' : 'dots'}.`
    });
  }
  for (let a = 0; a <= 5; a++) {
    for (let b = 0; a + b <= 5; b++) {
      const sum = a + b;
      countRounds.push({
        prompt: `${a} and ${b} more. How many?`,
        voice: `${a} and ${b} more. How many?`,
        demo: `<div class="dots-row">${dotBox(a)}<span class="plus">+</span>${dotBox(b)}</div>`,
        choices: pick([0, 1, 2, 3, 4, 5], sum).map((v) => choice(`<span class="word">${v}</span>`, String(v))),
        answer: 0,
        praise: `Yes, ${a} and ${b} make ${sum}.`
      });
    }
  }
  for (let n = 1; n <= 10; n++) {
    const counts = n % 2 ? [n + 2, n] : [n, n + 2];
    const compare = n % 2 ? 'more' : 'fewer';
    const prompt = `Which box has ${compare} dots?`;
    countRounds.push({
      prompt,
      voice: prompt,
      demo: '',
      choices: counts.map(count => choice(dotBox(count), `${count} ${count === 1 ? "dot" : "dots"}`)),
      answer: 0,
      praise: `Yes! This box has ${compare} dots.`
    });
  }

  // ---------- Colors ----------
  const COLORS = [
    ['red', '#e53935'], ['orange', '#fb8c00'], ['yellow', '#fdd835'], ['green', '#43a047'],
    ['blue', '#1e88e5'], ['purple', '#8e24aa'], ['pink', '#ec407a'], ['brown', '#6d4c41'],
    ['black', '#212121'], ['white', '#ffffff'], ['gray', '#9e9e9e'], ['teal', '#00897b']
  ];
  const swatch = (name, hex) => `<span class="swatch" style="background:${hex}"></span>`;
  const colorRounds = [];
  for (const [name, hex] of COLORS) {
    colorRounds.push({
      prompt: `Find ${name}.`,
      voice: `Find ${name}.`,
      demo: swatch(name, hex),
      choices: pick(COLORS, [name, hex]).map(([n, h]) => choice(swatch(n, h), n)),
      answer: 0,
      praise: `Yes, that is ${name}.`
    });
    colorRounds.push({
      prompt: `Find ${name}.`,
      voice: `Find ${name}.`,
      demo: say(name),
      choices: pick(COLORS, [name, hex]).map(([n, h]) => choice(swatch(n, h), n)),
      answer: 0,
      praise: `Yes, ${name}.`
    });
  }

  // ---------- Shapes ----------
  const SHAPES = [
    ['circle', '<circle cx="50" cy="50" r="42"/>'],
    ['square', '<rect x="10" y="10" width="80" height="80"/>'],
    ['triangle', '<polygon points="50,10 90,90 10,90"/>'],
    ['rectangle', '<rect x="8" y="25" width="84" height="50"/>'],
    ['oval', '<ellipse cx="50" cy="50" rx="44" ry="30"/>'],
    ['star', '<polygon points="50,8 61,38 93,38 67,57 77,90 50,70 23,90 33,57 7,38 39,38"/>'],
    ['diamond', '<polygon points="50,4 82,50 50,96 18,50"/>']
  ];
  const shapeSvg = (name, body) => `<svg class="shape" width="100" height="100" viewBox="0 0 100 100" role="img" aria-label="${name}" fill="#1e88e5">${body}</svg>`;
  const shapeRounds = [];
  for (const [name, body] of SHAPES) {
    // Squares are rectangles too. Avoid two valid answers.
    const shapes = name === 'rectangle' ? SHAPES.filter(([n]) => n !== 'square') : SHAPES;
    shapeRounds.push({
      prompt: `Find the ${name}.`,
      voice: `Find the ${name}.`,
      demo: shapeSvg(name, body),
      choices: pick(shapes, [name, body]).map(([n, b]) => choice(shapeSvg(n, b), n)),
      answer: 0,
      praise: `Yes, that is ${name === "oval" ? "an" : "a"} ${name}.`
    });
    shapeRounds.push({
      prompt: `Find the ${name}.`,
      voice: `Find the ${name}.`,
      demo: say(name),
      choices: pick(shapes, [name, body]).map(([n, b]) => choice(shapeSvg(n, b), n)),
      answer: 0,
      praise: `Yes, ${name === "oval" ? "an" : "a"} ${name}.`
    });
  }

  function makePatterns() {
    const out = [];
    for (const unit of [[0,1],[0,0,1],[0,1,2]]) {
      for (let offset = 0; offset < 5; offset++) {
        const itemAt = i => SHAPES[(offset + unit[i % unit.length]) % SHAPES.length];
        const shownCount = unit.length === 2 ? 4 : 5;
        const shown = Array.from({length: shownCount}, (_, i) => itemAt(i));
        const missing = itemAt(shownCount);
        const [correct, ...distractors] = pick(SHAPES, missing);
        out.push({
          prompt: 'What comes next?',
          voice: 'What comes next?',
          demo: `<div class="sequence">${shown.map(([n, b]) => shapeSvg(n, b)).join('')}<span class="word">?</span></div>`,
          choices: [correct, ...distractors].map(([n, b]) => choice(shapeSvg(n, b), n)),
          answer: 0,
          praise: `Yes! The next shape is the ${missing[0]}.`
        });
      }
    }
    return out;
  }

  const patternRounds = makePatterns();

  window.LESSONS = {
    abc: abcRounds,
    read: readRounds,
    count: countRounds,
    colors: colorRounds,
    shapes: shapeRounds,
    patterns: patternRounds
  };
})();
