import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";

globalThis.window = globalThis;
for (const file of ["credits", "stories", "more-stories", "math", "rescue", "science"]) {
  await import(`../${file}.js`);
}

const clip = name => assert.ok(statSync(new URL(`../read-aloud/${name}.mp3`, import.meta.url)).size > 1000, name);

test("all reading pages, experiment stages and Math Garden number prompts have audio", () => {
  for (const story of STORIES) story.pages.forEach((_, i) => clip(`${story.id}-${i}`));
  for (const exp of SCIENCE_LAB.EXPERIMENTS) {
    for (const [age, activity] of Object.entries(exp.ages)) {
      const key = `${exp.id}-${age}`;
      for (const stage of ["intro", "predict", "observe", "explain"]) clip(`${stage}-${key}`);
      activity.steps.forEach((_, i) => clip(`step-${key}-${i}`));
      assert.ok(activity.safety.length && activity.steps.every(step => step.grownup));
      assert.equal(activity.predict.options.filter(opt => opt.id === activity.predict.answer).length, 1);
    }
  }
  for (let n = 1; n <= 12; n++) clip(`number-${n}`);
  for (let n = 3; n <= 10; n++) clip(`show-${n}`);
  for (let n = 4; n <= 10; n++) for (let k = 1; k < n; k++) clip(`take-${n}-${k}`);
  for (let n = 1; n <= 6; n++) for (let k = 1; k <= Math.min(6,10-n); k++) clip(`add-${n}-${k}`);
  for (const name of ["make-5","make-10","zero","pick","left","sample","finished"]) clip(name);
});

test("each chart's hints lead to every swimmer and return within budget", () => {
  for (const [i, optimal] of [16,24,22,26].entries()) {
    const bay = RESCUE.chart(i);
    let pos = bay.home, remaining = bay.targets, fuel = 0;
    assert.equal(bay.best, optimal);
    while (remaining.length || pos !== bay.home) {
      const q = bay.route(pos,remaining).path[0];
      assert.equal(Math.abs(q%6-pos%6)+Math.abs(Math.floor(q/6)-Math.floor(pos/6)), 1);
      assert.notEqual(bay.map[q], "#");
      fuel += bay.map[q] === "~" ? 3 : 1;
      assert.ok(fuel <= bay.tank);
      remaining = remaining.filter(p => p !== q);
      pos = q;
    }
    assert.equal(fuel, optimal);
  }
});

test("every mission has matching practice problems at every reachable difficulty", () => {
  const {missionTopics,generateQuestion} = MATH_GAME._test;
  MATH_GAME.LEVELS.forEach((level,i) => {
    for (let tier = Math.max(i === 4 ? 2 : 1, level.tier-1); tier <= Math.min(3,level.tier+1); tier++) {
      const q = generateQuestion(level.skills, tier, Math.random, [], missionTopics[i]);
      assert.match(q.templateId, missionTopics[i]);
    }
  });
});

test("odd and even questions have exactly one mathematically valid option", () => {
  for (const t of MATH_GAME._test.TEMPLATES.filter(t => ["mm-even-odd","pa-odd-even"].includes(t.id))) {
    for (let i = 0; i < 500; i++) {
      const q = t.fn(1, Math.random);
      const matches = q.options.filter(o => Number(o.value)%2 === Number(q.ask.includes("odd")));
      assert.deepEqual(matches.map(m => m.value), [q.answer]);
    }
  }
});

test("addition and subtraction missions stay within 100", () => {
  for (const t of MATH_GAME._test.TEMPLATES.filter(t => t.skill === "add-sub-100")) {
    for (let tier=t.minTier; tier<=t.maxTier; tier++) for (let i=0; i<100; i++) {
      const {answer} = t.fn(tier, Math.random);
      if (Number.isFinite(Number(answer))) assert.ok(Number(answer) <= 100, t.id);
    }
  }
});
