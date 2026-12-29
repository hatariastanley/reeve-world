import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("../math.js");
const M = globalThis.MATH_GAME;
const T = M._test;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function expectedFromMeta(q) {
  const m = q.meta;
  assert.ok(m && typeof m === "object", `${q.templateId || q.skill}: missing meta`);
  switch (m.op) {
    case "add": return m.a + m.b;
    case "sub": return m.a - m.b;
    case "mul":
      if (q.answerType === "choice") return `${m.a} × ${m.b}`;
      return m.a * m.b;
    case "add3": return m.a + m.b + m.c;
    case "addsub": return m.a - m.b + m.c;
    case "sub2": return m.a - m.b - m.c;
    case "mulsub": return m.a * m.b - m.c;
    case "place": return m.h * 100 + m.t * 10 + m.o;
    case "compare": return m.a > m.b ? ">" : "<";
    case "pattern": return m.start + m.step * m.index;
    case "parity": return m.n % 2 === 1 ? "odd" : "even";
    case "coins": return m.coins.reduce((sum, c) => sum + c.value * c.count, 0);
    case "count": return m.values.length;
    case "length": return m.length;
    case "clock": return T.fmtTime(m.hour, m.minute);
    case "time":
      if (m.mode === "end") return T.fmtTime(T.addMin(m.startH, m.startM, m.dur).h, T.addMin(m.startH, m.startM, m.dur).m);
      if (m.mode === "duration") return m.dur;
      if (m.mode === "back") return T.fmtTime(T.addMin(m.endH, m.endM, -m.dur).h, T.addMin(m.endH, m.endM, -m.dur).m);
      throw new Error(`unknown time mode ${m.mode}`);
    case "fraction": return `${m.numerator}/${m.denominator}`;
    case "div": return m.a / m.b;
    case "choice": return m.correct;
    case "add4": return m.values.reduce((a, b) => a + b, 0);
    case "missingFactor": return m.missing;
    default: throw new Error(`unknown meta op ${m.op}`);
  }
}

function checkQuestion(q, label) {
  assert.equal(typeof q.story, "string", `${label}: story`);
  assert.equal(typeof q.ask, "string", `${label}: ask`);
  assert.ok(q.story.length > 10, `${label}: story too short`);
  assert.ok(q.ask.length > 4 && q.ask.endsWith("?"), `${label}: ask should be a question`);
  assert.equal(typeof q.context, "string", `${label}: context`);
  assert.ok(q.context.length > 0, `${label}: context empty`);
  assert.equal(typeof q.icon, "string", `${label}: icon`);
  assert.ok(q.icon.length > 0, `${label}: icon empty`);
  assert.equal(typeof q.hint, "string", `${label}: hint`);
  assert.ok(q.hint.length > 5, `${label}: hint too short`);
  assert.equal(typeof q.explanation, "string", `${label}: explanation`);
  assert.ok(q.explanation.length > 5, `${label}: explanation too short`);
  assert.ok(Array.isArray(q.steps) && q.steps.length >= 1, `${label}: steps`);
  q.steps.forEach((s, i) => {
    assert.equal(typeof s, "string", `${label}: step ${i} type`);
    assert.ok(s.length > 2, `${label}: step ${i} too short`);
    assert.ok(!/undefined|NaN|null/.test(s), `${label}: bad step ${s}`);
  });
  assert.equal(q.prompt, `${q.story} ${q.ask}`, `${label}: prompt`);
  for (const field of [q.story, q.ask, q.hint, q.explanation, q.context]) {
    assert.ok(!/undefined|NaN|null/.test(field), `${label}: bad text ${field}`);
  }
  assert.ok(q.meta && typeof q.meta === "object", `${label}: meta`);
  const expected = expectedFromMeta(q);
  if (q.answerType === "number") {
    assert.ok(Number.isInteger(q.answer), `${label}: numeric answer must be integer, got ${q.answer}`);
    assert.ok(q.answer >= 0, `${label}: numeric answer negative: ${q.answer}`);
    assert.ok(q.answer <= 1000, `${label}: numeric answer too large: ${q.answer}`);
    assert.equal(q.answer, expected, `${label}: answer ${q.answer} does not match meta ${JSON.stringify(q.meta)}`);
    assert.ok(q.unit === undefined || typeof q.unit === "string", `${label}: unit`);
    assert.ok(q.misconceptions && typeof q.misconceptions === "object", `${label}: misconceptions`);
    for (const [wrong, note] of Object.entries(q.misconceptions)) {
      assert.notEqual(wrong, String(q.answer), `${label}: misconception equals answer`);
      assert.equal(typeof note, "string", `${label}: misconception note`);
      assert.ok(note.length > 5, `${label}: misconception note too short`);
    }
    const wrong = q.answer + 1;
    const feedback = T.diagnose(q, wrong);
    assert.equal(typeof feedback, "string", `${label}: diagnose`);
    assert.ok(feedback.length > 5, `${label}: diagnose too short`);
  } else if (q.answerType === "choice") {
    assert.ok(Array.isArray(q.options) && q.options.length >= 2, `${label}: choice options`);
    const values = q.options.map(o => String(o.value));
    const labels = q.options.map(o => String(o.label));
    assert.equal(new Set(values).size, values.length, `${label}: duplicate option values ${values}`);
    assert.equal(new Set(labels).size, labels.length, `${label}: duplicate option labels ${labels}`);
    assert.ok(values.includes(String(q.answer)), `${label}: answer ${q.answer} not in options ${values}`);
    assert.equal(String(q.answer), String(expected), `${label}: choice answer ${q.answer} does not match meta ${JSON.stringify(q.meta)}`);
    for (const o of q.options) {
      assert.equal(typeof o.value, "string", `${label}: option value`);
      assert.equal(typeof o.label, "string", `${label}: option label`);
      assert.ok(o.label.length > 0, `${label}: empty option label`);
      assert.ok(!/undefined|NaN|null/.test(o.label), `${label}: bad option label ${o.label}`);
    }
    const wrongOpt = q.options.find(o => String(o.value) !== String(q.answer));
    assert.ok(wrongOpt, `${label}: no wrong option`);
    const feedback = T.diagnose(q, wrongOpt.value);
    assert.equal(typeof feedback, "string", `${label}: choice diagnose`);
    assert.ok(feedback.length > 5, `${label}: choice diagnose too short`);
  } else {
    assert.fail(`${label}: unknown answerType ${q.answerType}`);
  }
  if (q.visual) {
    const html = T.renderVisual(q.visual);
    assert.equal(typeof html, "string", `${label}: visual html`);
    assert.ok(html.includes("<figure"), `${label}: visual should render a figure`);
    assert.ok(html.includes("aria-label="), `${label}: visual should have aria-label`);
    assert.ok(!/undefined|NaN/.test(html), `${label}: bad visual html ${html.slice(0, 200)}`);
  }
  const formatted = T.fmtAnswer(q);
  assert.equal(typeof formatted, "string", `${label}: fmtAnswer`);
  assert.ok(formatted.length > 0, `${label}: fmtAnswer empty`);
  assert.ok(!/undefined|NaN/.test(formatted), `${label}: bad fmtAnswer ${formatted}`);
}

test("existing MATH_GAME API stays compatible", () => {
  assert.ok(Array.isArray(M.LEVELS));
  assert.equal(M.LEVELS.length, 20);
  assert.equal(M.ROUND, 8);
  assert.equal(M.UP, 3);
  assert.ok(Array.isArray(M.BADGES) && M.BADGES.length >= 13);
  assert.equal(typeof M.clean, "function");
  assert.equal(typeof M.start, "function");
  assert.equal(typeof M.stop, "function");
  assert.ok(T && typeof T.generateQuestion === "function");
});

test("levels cover grade 2 skills and units", () => {
  const validSkills = new Set(Object.keys(T.SKILL_NAMES));
  const seen = new Set();
  const names = new Set();
  const unitCounts = [0, 0, 0, 0, 0];
  for (const [i, l] of M.LEVELS.entries()) {
    assert.ok(l.name && typeof l.name === "string", `level ${i + 1} name`);
    assert.ok(!names.has(l.name), `duplicate level name ${l.name}`);
    names.add(l.name);
    assert.ok(l.emoji, `level ${i + 1} emoji`);
    assert.ok(Number.isInteger(l.unit) && l.unit >= 0 && l.unit < 5, `level ${i + 1} unit`);
    unitCounts[l.unit]++;
    assert.ok([1, 2, 3].includes(l.tier), `level ${i + 1} tier`);
    assert.ok(Array.isArray(l.skills) && l.skills.length >= 1, `level ${i + 1} skills`);
    for (const s of l.skills) {
      assert.ok(validSkills.has(s), `level ${i + 1} unknown skill ${s}`);
      seen.add(s);
    }
    assert.ok(l.blurb && l.blurb.length > 10, `level ${i + 1} blurb`);
  }
  assert.deepEqual(unitCounts, [4, 4, 4, 4, 4]);
  assert.deepEqual([...seen].sort(), [...validSkills].sort(), "every skill should appear in at least one level");
  assert.equal(T.UNITS.length, 5);
});

test("template registry is complete and varied", () => {
  const ids = new Set();
  const bySkill = {};
  for (const t of T.TEMPLATES) {
    assert.ok(t.id && typeof t.id === "string", "template id");
    assert.ok(!ids.has(t.id), `duplicate template id ${t.id}`);
    ids.add(t.id);
    assert.ok(Object.hasOwn(T.SKILL_NAMES, t.skill), `unknown template skill ${t.skill}`);
    assert.ok(t.minTier >= 1 && t.minTier <= 3, `${t.id} minTier`);
    assert.ok(t.maxTier >= t.minTier && t.maxTier <= 3, `${t.id} maxTier`);
    assert.equal(typeof t.fn, "function", `${t.id} fn`);
    bySkill[t.skill] = (bySkill[t.skill] || 0) + 1;
  }
  for (const skill of Object.keys(T.SKILL_NAMES)) {
    assert.ok((bySkill[skill] || 0) >= 5, `skill ${skill} has only ${bySkill[skill] || 0} templates`);
  }
  assert.ok(T.TEMPLATES.length >= 80, `expected broad template coverage, got ${T.TEMPLATES.length}`);
});

test("every generator is accurate and well-formed across tiers and seeds", () => {
  const visualTypes = new Set();
  let checked = 0;
  for (const t of T.TEMPLATES) {
    for (let tier = t.minTier; tier <= t.maxTier; tier++) {
      for (let seed = 1; seed <= 35; seed++) {
        const rng = seeded(seed * 1009 + tier * 97 + t.id.length * 13);
        const q = t.fn(tier, rng);
        const label = `${t.id} tier ${tier} seed ${seed}`;
        assert.equal(q.skill, t.skill, `${label}: skill`);
        assert.equal(q.tier, tier, `${label}: tier`);
        checkQuestion(q, label);
        if (q.visual) visualTypes.add(q.visual.type);
        checked++;
      }
    }
  }
  assert.ok(checked > 5000, `expected thousands of generated questions, got ${checked}`);
  const expectedVisuals = ["bar", "picture", "tally", "lineplot", "array", "groups", "clock", "coins", "ruler", "numberline", "shape", "partition", "table"];
  for (const type of expectedVisuals) assert.ok(visualTypes.has(type), `visual type ${type} was never generated`);
});

test("generateQuestion respects skills, tier, avoidance and determinism", () => {
  for (const [i, level] of M.LEVELS.entries()) {
    const templates = [];
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed * 7919 + i * 101);
      const q = T.generateQuestion(level.skills, level.tier, rng);
      assert.ok(level.skills.includes(q.skill), `level ${i + 1}: skill ${q.skill} not in ${level.skills}`);
      assert.equal(q.tier, level.tier, `level ${i + 1}: tier`);
      assert.equal(q.skillName, T.SKILL_NAMES[q.skill], `level ${i + 1}: skillName`);
      assert.ok(T.TEMPLATES.some(t => t.id === q.templateId), `level ${i + 1}: templateId ${q.templateId}`);
      checkQuestion(q, `level ${i + 1} seed ${seed}`);
      templates.push(q.templateId);
    }
    assert.ok(new Set(templates).size >= 4, `level ${i + 1} should vary templates, got ${new Set(templates).size}`);
  }
  const level20 = M.LEVELS[19];
  const skillsSeen = new Set();
  for (let seed = 1; seed <= 120; seed++) {
    const q = T.generateQuestion(level20.skills, level20.tier, seeded(seed * 31 + 7));
    skillsSeen.add(q.skill);
  }
  assert.ok(skillsSeen.size >= 8, `champion level should mix skills, got ${skillsSeen.size}`);

  const a = T.generateQuestion(["money"], 2, seeded(12345));
  const b = T.generateQuestion(["money"], 2, seeded(12345));
  assert.equal(a.templateId, b.templateId);
  assert.equal(a.story, b.story);
  assert.equal(a.ask, b.ask);
  assert.equal(a.answer, b.answer);

  const avoid = ["mn-count-coins", "mn-buy-two", "mn-change", "mn-compare-amounts"];
  for (let seed = 1; seed <= 30; seed++) {
    const q = T.generateQuestion(["money"], 2, seeded(seed * 17 + 3), avoid);
    assert.ok(!avoid.includes(q.templateId), `avoided template ${q.templateId} was chosen`);
  }
});

test("clean sanitizes old and damaged saved data", () => {
  const blank = M.clean(null);
  assert.deepEqual(blank, { level: 0, best: 0, stars: 0, correct: 0, answered: 0, rounds: 0, bestStreak: 0, badges: [], sound: true });
  assert.deepEqual(M.clean("bad"), blank);
  assert.deepEqual(M.clean([]), blank);
  const old = M.clean({ level: 99, best: 99, stars: -5, correct: 12.5, answered: "7", rounds: 3, bestStreak: 5, badges: ["first", "nope", "first"], sound: false });
  assert.equal(old.level, 19);
  assert.equal(old.best, 19);
  assert.equal(old.stars, 0);
  assert.equal(old.correct, 0);
  assert.equal(old.answered, 0);
  assert.equal(old.rounds, 3);
  assert.equal(old.bestStreak, 5);
  assert.equal(old.sound, false);
  assert.ok(old.badges.includes("first"));
  assert.ok(old.badges.includes("streak5"));
  assert.ok(!old.badges.includes("nope"));
  assert.equal(new Set(old.badges).size, old.badges.length);
  const valid = M.clean({ level: 4, best: 7, stars: 60, correct: 10, answered: 12, rounds: 2, bestStreak: 3, badges: ["stars10"], sound: true });
  assert.equal(valid.level, 4);
  assert.equal(valid.best, 7);
  assert.equal(valid.stars, 60);
  assert.ok(valid.badges.includes("stars10"));
  assert.ok(valid.badges.includes("stars50"));
  assert.ok(valid.badges.includes("first"));
  assert.ok(valid.badges.includes("level5"));
});

test("diagnose gives targeted feedback and fmtAnswer formats units", () => {
  const addQ = {
    answerType: "number", answer: 84, unit: "rolls", hint: "Add the ones, then the tens.",
    misconceptions: { "8": "You subtracted instead of adding." },
    meta: { op: "add", a: 46, b: 38 }
  };
  assert.equal(T.diagnose(addQ, 8), "You subtracted instead of adding.");
  assert.match(T.diagnose(addQ, 94), /10 too high/);
  assert.match(T.diagnose(addQ, 48), /digits got swapped/);
  assert.match(T.diagnose(addQ, 999), /Add the ones/);
  const choiceQ = {
    answerType: "choice", answer: "meters", hint: "Think about length.",
    options: [{ value: "meters", label: "meters", why: "" }, { value: "centimeters", label: "centimeters", why: "Too short." }]
  };
  assert.equal(T.diagnose(choiceQ, "centimeters"), "Too short.");
  assert.match(T.diagnose(choiceQ, "kilometers"), /Think about length/);
  assert.equal(T.fmtAnswer({ answerType: "number", answer: 84, unit: "rolls" }), "84 rolls");
  assert.equal(T.fmtAnswer({ answerType: "number", answer: 35, unit: "¢" }), "35¢");
  assert.equal(T.fmtAnswer({ answerType: "number", answer: 4, unit: "$" }), "$4");
  assert.equal(T.fmtAnswer({ answerType: "number", answer: 12 }), "12");
  assert.equal(T.fmtAnswer({ answerType: "choice", answer: "1/2", options: [{ value: "1/2", label: "1/2" }] }), "1/2");
});

test("time and money helpers handle edge cases", () => {
  assert.equal(T.fmtTime(0, 50), "12:50");
  assert.equal(T.fmtTime(12, 0), "12:00");
  assert.equal(T.fmtTime(13, 5), "1:05");
  assert.equal(T.fmtTime(24, 0), "12:00");
  assert.deepEqual(T.addMin(11, 50, 20), { h: 12, m: 10 });
  assert.deepEqual(T.addMin(0, 10, -20), { h: 23, m: 50 });
  assert.deepEqual(T.addMin(1, 0, 60), { h: 2, m: 0 });
  assert.equal(T.fmtMoney(35), "35¢");
  assert.equal(T.fmtMoney(100), "$1");
  assert.equal(T.fmtMoney(125), "$1.25");
  assert.equal(T.plural(1, "quarter"), "1 quarter");
  assert.equal(T.plural(2, "quarter"), "2 quarters");
});

test("visual renderer handles every visual type directly", () => {
  const visuals = [
    { type: "bar", title: "Books", labels: ["A", "B"], values: [3, 5], unit: "books" },
    { type: "picture", title: "Fruit", rows: [{ label: "Apples", icon: "🍎", count: 3 }], key: "Each picture stands for 2." },
    { type: "tally", title: "Fruit", rows: [{ label: "Apples", count: 7 }] },
    { type: "lineplot", title: "Ribbons", unit: "inches", values: [3, 4, 4, 5], min: 3, max: 5 },
    { type: "array", rows: 2, cols: 3, icon: "🔵", label: "2 rows of 3" },
    { type: "groups", groups: 2, size: 3, icon: "🍪", label: "2 groups of 3" },
    { type: "clock", hour: 3, minute: 25, label: "3:25" },
    { type: "coins", coins: [{ name: "quarter", value: 25, count: 2 }, { name: "penny", value: 1, count: 3 }] },
    { type: "ruler", start: 2, length: 7, max: 12, unit: "inches", label: "ribbon" },
    { type: "numberline", min: 0, max: 20, step: 1, point: 13 },
    { type: "shape", kind: "circle", parts: 4, shaded: 1 },
    { type: "shape", kind: "rectangle", parts: 3, shaded: 2 },
    { type: "shape", kind: "hexagon" },
    { type: "partition", rows: 3, cols: 4, label: "3 rows and 4 columns" },
    { type: "table", caption: "Data", headers: ["Day", "Cups"], rows: [["Mon", 4], ["Tue", "?"]] }
  ];
  for (const v of visuals) {
    const html = T.renderVisual(v);
    assert.ok(html.includes("<figure"), `${v.type}: figure`);
    assert.ok(html.includes("aria-label="), `${v.type}: aria-label`);
    assert.ok(!/undefined|NaN/.test(html), `${v.type}: bad html`);
  }
  assert.equal(T.renderVisual(null), "");
});
