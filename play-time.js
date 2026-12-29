(() => {
"use strict";
const KEY = "reeves-world:play-time", OPTIONS = [5,10,15,20,30];
const format = ms => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2,"0")}`;
};

function create(db, store, today = () => new Date().toDateString()) {
  let state, unsaved = false;
  function load() {
    if (unsaved) return;
    try {
      const data = JSON.parse(store.getItem(KEY));
      if (!data || !Number.isFinite(data.ms)) return;
      state = {
        ms: Math.max(0, data.ms), minutes: OPTIONS.includes(data.minutes) ? data.minutes : 10,
        day: data.day, earned: Array.isArray(data.earned) ? data.earned : []
      };
    } catch {}
  }
  function commit() {
    try { store.setItem(KEY, JSON.stringify(state)); unsaved = false; } catch { unsaved = true; }
  }
  load();
  if (!state) {
    const read = db.hist.filter(h => h.level !== "no" && new Date(h.at).toDateString() === today());
    state = { ms: db.lock && read.length ? 600000 : 0, minutes: 10, day: today(), earned: read.map(h => h.id) };
    commit();
  }
  function eligible(id) {
    return state.day !== today() || !state.earned.includes(id);
  }
  function credit(id, level) {
    if (!db.lock || level === "no") return 0;
    load();
    if (!eligible(id)) return 0;
    if (state.day !== today()) { state.earned = []; state.day = today(); }
    state.earned.push(id);
    state.ms += state.minutes * 60000;
    commit();
    return state.minutes;
  }
  function spend(ms) {
    if (!db.lock || ms <= 0) return;
    load();
    state.ms = Math.max(0, state.ms - ms);
    commit();
  }
  function setMinutes(minutes) {
    if (!OPTIONS.includes(minutes)) return;
    load();
    state.minutes = minutes;
    commit();
  }
  return { eligible, credit, spend, setMinutes, load,
    get ms() { return state.ms; }, get minutes() { return state.minutes; },
    get locked() { return db.lock && state.ms <= 0; },
    get label() { return db.lock ? format(state.ms) : "Free play"; }
  };
}
window.PLAY_TIME = {create, format, KEY, OPTIONS};
})();
