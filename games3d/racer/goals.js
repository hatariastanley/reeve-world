const PAR = { city: 86, desert: 84, space: 85 };
const GOALS = [
  { id: "finish", label: "Finish the race", test: r => r.place >= 1 },
  { id: "podium", label: "Finish in the top 3", test: r => r.place <= 3 },
  { id: "win", label: "Win the race", test: r => r.place === 1 },
  { id: "time", label: t => `Beat ${t} seconds`, test: (r, t) => r.time <= t },
  { id: "stars", label: "Collect 12 stars in one race", test: r => r.stars >= 12 },
  { id: "clean", label: "Don't hit any cones", test: r => r.conesHit === 0 },
  { id: "turbo", label: "Use turbo twice in one race", test: r => r.turboUses >= 2 }
];
const MEDALS = { gold: 3, silver: 2, bronze: 1 };
const medalFor = place => place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
const betterMedal = (a, b) => (MEDALS[b] || 0) > (MEDALS[a] || 0) ? b : a || null;
const num = v => typeof v === "number" && Number.isFinite(v) ? v : null;

export function par3d(track) {
  return PAR[track] != null ? PAR[track] : PAR.city;
}
export function goalDefs(track) {
  const par = par3d(track);
  return GOALS.map(g => ({ id: g.id, label: typeof g.label === "function" ? g.label(par) : g.label }));
}
export function recordOf(records, track) {
  const raw = records && records[track];
  const base = { best: null, best3d: null, bestPlace: 0, wins: 0, races: 0, stars: 0, turboUses: 0, cleanRaces: 0, medal: null, goals: {} };
  if (typeof raw === "number") return { ...base, best: raw };
  if (!raw || typeof raw !== "object") return base;
  return {
    best: num(raw.best) != null ? raw.best : num(raw.time),
    best3d: num(raw.best3d),
    bestPlace: raw.bestPlace || 0,
    wins: raw.wins || 0,
    races: raw.races || 0,
    stars: raw.stars || 0,
    turboUses: raw.turboUses || 0,
    cleanRaces: raw.cleanRaces || 0,
    medal: raw.medal || null,
    goals: raw.goals && typeof raw.goals === "object" ? raw.goals : {}
  };
}
export function goalsFor(track, records, live) {
  const par = par3d(track), rec = recordOf(records, track);
  return GOALS.map(g => ({
    id: g.id,
    label: typeof g.label === "function" ? g.label(par) : g.label,
    done: !!(rec.goals && rec.goals[g.id]) || !!(live && g.test(live, par))
  }));
}
export function merge3DRecord(prev, r) {
  const base = recordOf({ x: prev }, "x");
  const goals = { ...base.goals };
  for (const g of r.goals || []) if (g.done) goals[g.id] = true;
  const time = num(r.time);
  const best3d = base.best3d == null ? time : time == null ? base.best3d : Math.min(base.best3d, time);
  return {
    best: base.best,
    best3d,
    bestPlace: base.bestPlace ? Math.min(base.bestPlace, r.place) : r.place,
    wins: base.wins + (r.place === 1 ? 1 : 0),
    races: base.races + 1,
    stars: Math.max(base.stars, r.stars || 0),
    turboUses: Math.max(base.turboUses, r.turboUses || 0),
    cleanRaces: base.cleanRaces + (r.conesHit === 0 ? 1 : 0),
    medal: betterMedal(base.medal, r.medal),
    goals
  };
}
export { GOALS, PAR, medalFor, betterMedal };
