import { PHYS } from "./sim.js";

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapAngle = a => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };

function rng(seed) {
  let a = (seed >>> 0) || 0x85ebca6b;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drivers(sim) {
  const course = sim.course, L = course.length, items = sim.items, rand = rng(((sim.seed | 0) >>> 0) * 2246822519 + 11);
  const phys = sim.phys || PHYS, { TOP, BRAKE } = phys, STARS_PER_TURBO = PHYS.STARS_PER_TURBO;
  const gripAt = s => course.gripAt ? course.gripAt(s) : phys.GRIP;
  const st = {
    brakeRL: false, brakeCL: false, brakeNB: false, brakeClumsy: false,
    wobble: 0, wobbleGoal: 0, wobbleT: 0, straightBrake: 0, straightBrakeCd: 2.5 + rand() * 3.5, phase: rand() * 6.28, lastT: 0
  };
  const ahead = (s, from) => { let d = (s - from) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  const idleInput = { steer: 0, brake: false, turbo: false };

  function steerTo(p, sAhead, offset, gain) {
    const hw = course.halfWidth(p.s), off = clamp(offset, -(hw - 1.2), hw - 1.2);
    const tp = course.pointAt(sAhead, off);
    return clamp(wrapAngle(Math.atan2(tp.x - p.x, tp.z - p.z) - p.heading) * gain, -1, 1);
  }

  function avoidCones(p, target, range) {
    const hw = course.halfWidth(p.s);
    let shift = 0;
    for (const it of items) {
      if (it.kind !== "cone" || it.gone) continue;
      const d = ahead(it.s, p.s);
      if (d > 0.8 && d < range) {
        const line = course.racingOffset(it.s) + shift;
        if (Math.abs(it.offset - line) < 2.0) {
          const dir = it.offset >= line ? -1 : 1;
          const cand = it.offset + dir * 2.8;
          shift += Math.abs(cand) <= hw - 1.5 ? dir * 2.8 : -dir * 5.4;
        }
      }
    }
    return clamp(target + shift, -(hw - 1.4), hw - 1.4);
  }

  function avoidRivals(p, target, range) {
    const hw = course.halfWidth(p.s);
    for (const r of sim.rivals) {
      const d = ahead(r.s, p.s);
      if (d > 1.5 && d < range && Math.abs(r.offset - target) < 1.9) {
        const dir = r.offset >= target ? -1 : 1;
        const cand = r.offset + dir * 2.3;
        target = clamp(Math.abs(cand) <= hw - 1.5 ? cand : r.offset - dir * 2.3, -(hw - 1.4), hw - 1.4);
      }
    }
    return target;
  }

  function speedLimit(s, curv, factor, top, look) {
    let lim = top;
    for (let k = 0; k <= look; k += 4) {
      const kk = Math.abs(curv(s + k));
      const vc = Math.sqrt(gripAt(s + k) * factor / Math.max(kk, 0.0009));
      const allow = Math.sqrt(vc * vc + 2 * BRAKE * 0.85 * Math.max(0, k - 3));
      if (allow < lim) lim = allow;
    }
    return lim;
  }

  function straight(s, curv, dist, thresh) {
    for (let k = 0; k <= dist; k += 5) if (Math.abs(curv(s + k)) > thresh) return false;
    return true;
  }

  const rlCurv = s => course.racingCurvature(s), cCurv = s => course.curvature(s);

  function racingLine() {
    const p = sim.player;
    if (p.wait > 0 || p.over) return idleInput;
    const look = clamp(4.5 + p.speed * 0.24, 6, 17), sA = p.s + look;
    const steer = steerTo(p, sA, avoidRivals(p, avoidCones(p, course.racingOffset(sA), 24), 19), 2.6);
    const lim = speedLimit(p.s, rlCurv, 0.93, TOP * 0.99, 112);
    if (!st.brakeRL && p.speed > lim * 1.012) st.brakeRL = true;
    else if (st.brakeRL && p.speed < lim * 0.995) st.brakeRL = false;
    const turbo = p.fuel >= STARS_PER_TURBO && p.boost <= 0 && p.speed > 14 && straight(p.s, rlCurv, 65, 0.011);
    return { steer, brake: st.brakeRL, turbo };
  }

  function centreLine() {
    const p = sim.player;
    if (p.wait > 0 || p.over) return idleInput;
    const look = clamp(4.5 + p.speed * 0.24, 6, 17), sA = p.s + look;
    const steer = steerTo(p, sA, avoidRivals(p, avoidCones(p, 0, 24), 19), 2.6);
    const lim = speedLimit(p.s, cCurv, 0.93, TOP * 0.99, 112);
    if (!st.brakeCL && p.speed > lim * 1.012) st.brakeCL = true;
    else if (st.brakeCL && p.speed < lim * 0.995) st.brakeCL = false;
    const turbo = p.fuel >= STARS_PER_TURBO && p.boost <= 0 && p.speed > 14 && straight(p.s, cCurv, 65, 0.011);
    return { steer, brake: st.brakeCL, turbo };
  }

  function neverBrake() {
    const p = sim.player;
    if (p.wait > 0 || p.over) return idleInput;
    const look = clamp(6 + p.speed * 0.4, 8, 25), sA = p.s + look;
    const steer = steerTo(p, sA, avoidRivals(p, avoidCones(p, course.racingOffset(sA), 30), 24), 2.3);
    const turbo = p.fuel >= STARS_PER_TURBO && p.boost <= 0 && p.speed > 14 && straight(p.s, rlCurv, 65, 0.011);
    return { steer, brake: false, turbo };
  }

  function clumsy() {
    const p = sim.player;
    if (p.wait > 0 || p.over) return idleInput;
    const dt = clamp(p.time - st.lastT, 0, 0.1); st.lastT = p.time;
    st.wobbleT -= dt;
    if (st.wobbleT <= 0) { st.wobbleT = 0.3 + rand() * 0.55; st.wobbleGoal = (rand() - 0.5) * 1.3; }
    st.wobble += (st.wobbleGoal - st.wobble) * Math.min(1, dt * 3.6);
    const look = clamp(4.5 + p.speed * 0.3, 6, 19), sA = p.s + look;
    const base = steerTo(p, sA, avoidCones(p, course.racingOffset(sA), 12), 4.6);
    const steer = clamp(base + st.wobble + Math.sin(p.time * 2.7 + st.phase) * 0.26, -1, 1);
    const lim = speedLimit(p.s, rlCurv, 0.72, TOP * 0.9, 40);
    if (!st.brakeClumsy && p.speed > lim * 1.3) st.brakeClumsy = true;
    else if (st.brakeClumsy && p.speed < lim * 1.1) st.brakeClumsy = false;
    st.straightBrakeCd -= dt;
    if (st.straightBrakeCd <= 0 && st.straightBrake <= 0) {
      if (p.speed > 14) st.straightBrake = 0.85;
      st.straightBrakeCd = 3 + rand() * 3.5;
    }
    if (st.straightBrake > 0) st.straightBrake -= dt;
    const turbo = p.fuel >= STARS_PER_TURBO && p.boost <= 0 && straight(p.s, rlCurv, 55, 0.011) && rand() < 0.35;
    return { steer, brake: st.brakeClumsy || st.straightBrake > 0, turbo };
  }

  function idle() { return idleInput; }

  return { racingLine, centreLine, neverBrake, clumsy, idle };
}

export const POLICY_NAMES = ["racingLine", "centreLine", "neverBrake", "clumsy", "idle"];
