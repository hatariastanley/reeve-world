import {test} from "node:test";
import assert from "node:assert/strict";
globalThis.window = globalThis;
await import("../play-time.js");

function fixture(hist = []) {
  const db = {lock:true, hist};
  const values = new Map();
  const store = {getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v)};
  let day = new Date().toDateString();
  const load = () => PLAY_TIME.create(db,store,()=>day);
  return { db, load, nextDay:() => { day = "tomorrow"; } };
}

test("first qualifying quiz per title and day earns the selected minutes", () => {
  const {load,nextDay} = fixture();
  const clock = load();
  assert.equal(clock.locked,true);
  assert.equal(clock.credit("gecko","no"),0);
  assert.equal(clock.credit("gecko","yes"),10);
  assert.equal(clock.credit("gecko","some"),0);
  clock.spend(1500);
  assert.equal(clock.label,"9:59");
  clock.setMinutes(5);
  assert.equal(load().credit("trex","some"),5);
  assert.equal(load().ms,898500);
  nextDay();
  assert.equal(load().credit("gecko","yes"),5);
  assert.equal(load().ms,1198500);
});

test("the final second, reload, second tab, and override keep one balance", () => {
  const {db,load} = fixture();
  const first = load(), second = load();
  first.credit("a","yes");
  second.spend(599999);
  assert.equal(load().label,"0:01");
  first.spend(500);
  assert.equal(load().locked,true);
  db.lock = false;
  assert.equal(load().locked,false);
  assert.equal(first.credit("b","yes"),10);
  assert.equal(load().ms,600000);
  db.lock = true;
  assert.equal(load().credit("b","yes"),0);
  db.lock = false;
  first.spend(5000);
  assert.equal(load().ms,600000);
});

test("reading while the limit is off banks minutes for later and still spends nothing", () => {
  const {db,load,nextDay} = fixture();
  db.lock = false;
  const clock = load();
  assert.equal(clock.credit("gecko","no"),0);
  assert.equal(clock.credit("gecko","yes"),10);
  assert.equal(load().ms,600000);
  assert.equal(load().credit("gecko","some"),0);
  clock.spend(600000);
  assert.equal(load().ms,600000);
  db.lock = true;
  assert.equal(load().locked,false);
  assert.equal(load().label,"10:00");
  nextDay();
  assert.equal(load().credit("gecko","yes"),10);
  assert.equal(load().ms,1200000);
});

test("legacy same-day access migrates once, not on each page load", () => {
  const {load} = fixture([{id:"one",level:"yes",at:Date.now()},{id:"two",level:"some",at:Date.now()}]);
  const clock = load();
  assert.equal(clock.ms,600000);
  clock.spend(600000);
  assert.equal(load().locked,true);
  assert.equal(load().credit("one","yes"),0);
  assert.equal(load().credit("three","yes"),10);
});

test("the clock still runs out when the browser stops saving", () => {
  const values = new Map([[PLAY_TIME.KEY, JSON.stringify({ms:60000,minutes:10,day:"x",earned:[]})]]);
  const clock = PLAY_TIME.create({lock:true,hist:[]}, {getItem:k=>values.get(k), setItem(){ throw new Error("full"); }});
  for (let i = 0; i < 120; i++) clock.spend(500);
  assert.equal(clock.locked,true);
});
