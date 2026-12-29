(() => {
"use strict";
const MEDALS = { gold: 3, silver: 2, bronze: 1 };
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const betterMedal = (a, b) => (MEDALS[b] || 0) > (MEDALS[a] || 0) ? b : a || null;

function raceRecord(raw) {
  if (typeof raw === "number") return { best: raw, best3d: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
  if (!isObj(raw)) return { best: null, best3d: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
  return {
    best: typeof raw.best === "number" ? raw.best : (typeof raw.time === "number" ? raw.time : null),
    best3d: typeof raw.best3d === "number" && Number.isFinite(raw.best3d) ? raw.best3d : null,
    bestPlace: raw.bestPlace || 0, wins: raw.wins || 0, races: raw.races || 0,
    stars: raw.stars || 0, turboUses: raw.turboUses || 0, cleanRaces: raw.cleanRaces || 0,
    medal: raw.medal || null, goals: isObj(raw.goals) ? raw.goals : {}
  };
}
function mergeRace(ours, theirs) {
  if (typeof ours === "number" && typeof theirs === "number") return Math.min(ours, theirs);
  const a = raceRecord(ours), b = raceRecord(theirs), goals = {};
  for (const k of new Set([...Object.keys(a.goals), ...Object.keys(b.goals)])) if (a.goals[k] || b.goals[k]) goals[k] = true;
  const merged = {
    best: a.best == null ? b.best : b.best == null ? a.best : Math.min(a.best, b.best),
    best3d: a.best3d == null ? b.best3d : b.best3d == null ? a.best3d : Math.min(a.best3d, b.best3d),
    bestPlace: a.bestPlace && b.bestPlace ? Math.min(a.bestPlace, b.bestPlace) : (a.bestPlace || b.bestPlace || 0),
    wins: Math.max(a.wins, b.wins),
    races: Math.max(a.races, b.races),
    stars: Math.max(a.stars, b.stars),
    turboUses: Math.max(a.turboUses, b.turboUses),
    cleanRaces: Math.max(a.cleanRaces, b.cleanRaces),
    medal: betterMedal(a.medal, b.medal),
    goals
  };
  if (isObj(ours)) { Object.assign(ours, merged); return ours; }
  return merged;
}
function mergeObject(base, ours, theirs, mergeValue) {
  const out = isObj(ours) ? ours : {}, b = isObj(base) ? base : {}, t = isObj(theirs) ? theirs : {};
  for (const k of new Set([...Object.keys(b), ...Object.keys(out), ...Object.keys(t)])) {
    const inB = has(b, k), inO = has(out, k), inT = has(t, k);
    const unchangedHere = inO === inB && same(out[k], b[k]);
    const unchangedThere = inT === inB && same(t[k], b[k]);
    if (unchangedHere) {
      if (inT) out[k] = t[k]; else delete out[k];
    } else if (!unchangedThere && mergeValue && inO && inT) {
      out[k] = mergeValue(out[k], t[k]);
    }
  }
  return out;
}
function mergeHist(base, ours, theirs) {
  const key = h => `${h.at}:${h.id}`;
  const before = new Set((Array.isArray(base) ? base : []).map(key));
  const now = new Set((Array.isArray(theirs) ? theirs : []).map(key));
  const own = new Set((Array.isArray(ours) ? ours : []).map(key));
  const merged = [
    ...(Array.isArray(ours) ? ours : []).filter(h => !before.has(key(h)) || now.has(key(h))),
    ...(Array.isArray(theirs) ? theirs : []).filter(h => !before.has(key(h)) && !own.has(key(h)))
  ].sort((a, b) => a.at - b.at);
  if (Array.isArray(ours)) { ours.splice(0, ours.length, ...merged); return ours; }
  return merged;
}
function mergeEscaped(base, ours, theirs) {
  const out = Array.isArray(ours) ? ours : [], before = new Set(Array.isArray(base) ? base : []);
  for (const x of Array.isArray(theirs) ? theirs : []) if (!before.has(x) && !out.includes(x)) out.push(x);
  return out;
}
function mergeRoom(ours, theirs) {
  if (!isObj(ours)) return isObj(theirs) ? theirs : ours;
  if (!isObj(theirs)) return ours;
  const solved = Array.isArray(ours.solved) ? ours.solved : [];
  for (const x of Array.isArray(theirs.solved) ? theirs.solved : []) if (!solved.includes(x)) solved.push(x);
  ours.solved = solved;
  const a = Number.isSafeInteger(ours.hints) ? ours.hints : 0;
  const b = Number.isSafeInteger(theirs.hints) ? theirs.hints : 0;
  ours.hints = Math.max(a, b);
  return ours;
}
function mergeBest(ours, theirs, pick) {
  const out = Array.isArray(ours) ? ours : [], t = Array.isArray(theirs) ? theirs : [];
  const len = Math.max(out.length, t.length), result = [];
  for (let i = 0; i < len; i++) {
    const a = i < out.length && out[i] != null ? out[i] : undefined;
    const b = i < t.length && t[i] != null ? t[i] : undefined;
    const v = a === undefined ? b : b === undefined ? a : pick(a, b);
    if (v !== undefined) result[i] = v;
  }
  if (Array.isArray(ours)) {
    ours.length = result.length;
    for (let i = 0; i < result.length; i++) { if (i in result) ours[i] = result[i]; else delete ours[i]; }
    return ours;
  }
  return result;
}
function merge(k, base, ours, theirs) {
  if (k === "hist") return mergeHist(base, ours, theirs);
  if (k === "escaped") return mergeEscaped(base, ours, theirs);
  if (k === "rescues") return mergeBest(ours, theirs, Math.min);
  if (k === "rescueStars") return mergeBest(ours, theirs, Math.max);
  if (k === "rescue3d") return mergeBest(ours, theirs, Math.min);
  if (k === "likes" || k === "hideout") return ours;
  if (isObj(ours) || isObj(theirs) || isObj(base)) return mergeObject(base, ours, theirs, k === "races" ? mergeRace : k === "rooms" ? mergeRoom : null);
  return ours;
}
window.PROGRESS = { merge, mergeObject, mergeRace, mergeRoom, mergeHist, mergeEscaped, mergeBest };
})();
