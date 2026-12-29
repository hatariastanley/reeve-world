const DS = 2, SUB = 1 / 120, MAX_STEER = 0.62, WHEELBASE = 2.7;
const STARS_PER_TURBO = 8, COUNTDOWN = 3, START_S = 2, RUNOFF = 3.4, WALL_REST = 0.18, GRAV = 9.8, LAST_PUSH = 30;
const TOP = 46, BRAKE = 26, GRIP = 13.5, ENGINE = 12.5;

const TRACKS = {
  city: {
    name: "Neon City", laps: 2, width: 14.5, bank: 0,
    phys: { TOP: 46, BRAKE: 26, GRIP: 13.5, ENGINE: 12.5, MAX_STEER, WHEELBASE },
    points: [
      [-160, 0, 0], [-40, 0, 0], [80, 0, 0], [145, 2, 0.4], [195, 16, 1.5], [225, 50, 3], [232, 95, 4.5], [226, 140, 6],
      [215, 190, 7.5], [195, 235, 9], [160, 265, 10.5], [112, 282, 11.5], [60, 285, 12], [5, 278, 12], [-45, 262, 11.5],
      [-88, 235, 11], [-130, 242, 10.5], [-170, 268, 10], [-225, 282, 9.5], [-282, 262, 8.5], [-325, 218, 7.5],
      [-345, 165, 6.5], [-350, 115, 5.5], [-348, 82, 4.5], [-340, 58, 4], [-322, 42, 3.5], [-300, 38, 3], [-280, 32, 2.5],
      [-255, 20, 2], [-228, 8, 1.2], [-200, 2, 0.5]
    ]
  },
  desert: {
    name: "Dino Canyon", laps: 2, width: 16, bank: 0,
    phys: { TOP: 48, BRAKE: 27, GRIP: 12.4, ENGINE: 13.2, MAX_STEER, WHEELBASE },
    points: [
      [0, 0, 0], [8, 0, 0], [16, 0, 0], [24, 0, 0], [32, 0, 0], [40, 0, 0], [48, 0, 0], [56, 0, 0], [64, 0, 0], [72, 0, 0],
      [80, 0, 0], [88, 0, 0], [96, 0, 0], [104, 0, 0], [112.1, 0, 0], [120.1, 0, 0], [128.1, 0, 0], [136.1, 0, 0], [144.1, 0, 0], [152.1, 0, 0],
      [160.1, 0.3, 0.2], [168, 1.1, 0.4], [175.9, 2.5, 0.6], [183.7, 4.5, 0.8], [191.2, 7.1, 1], [198.6, 10.2, 1.2], [205.8, 13.8, 1.4], [212.6, 17.9, 1.5], [219.1, 22.5, 1.7], [225.3, 27.6, 1.9],
      [231.1, 33.1, 2.1], [236.5, 39.1, 2.3], [241.4, 45.4, 2.5], [245.9, 52, 2.7], [249.9, 58.9, 2.9], [253.3, 66.2, 3.1], [256.2, 73.6, 3.3], [258.6, 81.3, 3.5], [260.4, 89.1, 3.7], [261.7, 97, 3.9],
      [262.3, 104.9, 4.1], [262.4, 112.9, 4.3], [261.9, 120.9, 4.5], [260.8, 128.8, 4.7], [259.1, 136.7, 4.9], [256.9, 144.4, 5], [254.2, 151.9, 5.2], [250.8, 159.2, 5.4], [247, 166.2, 5.6], [242.7, 172.9, 5.8],
      [237.9, 179.3, 6], [232.6, 185.3, 6.2], [226.9, 191, 6.4], [220.8, 196.2, 6.6], [214.4, 200.9, 6.8], [207.6, 205.2, 7], [200.7, 209.2, 7.1], [193.7, 213.2, 7.3], [186.8, 217.2, 7.4], [179.9, 221.2, 7.6],
      [173, 225.2, 7.7], [166, 229.2, 7.9], [159.1, 233.2, 8], [152.2, 237.2, 8.1], [145.2, 241.2, 8.3], [138.3, 245.2, 8.4], [131.4, 249.2, 8.6], [124.4, 253.2, 8.7], [117.5, 257.2, 8.9], [110.6, 261.2, 9],
      [103.6, 265.2, 9.1], [96.7, 269.2, 9.3], [89.8, 273.2, 9.4], [82.8, 277.2, 9.6], [75.9, 281.2, 9.7], [69, 285.2, 9.9], [62.1, 289.2, 10], [55.1, 293.2, 10.1], [48.2, 297.2, 10.3], [41.3, 301.2, 10.4],
      [34.3, 305.2, 10.6], [27.4, 309.2, 10.7], [20.5, 313.2, 10.9], [13.5, 317.2, 11], [6.6, 321.2, 11.1], [-0.3, 325.2, 11.3], [-7.3, 329.2, 11.4], [-14.2, 333.2, 11.6], [-21.1, 337.2, 11.7], [-28.1, 341.2, 11.9],
      [-35, 345.2, 12], [-42.1, 348.9, 11.7], [-49.6, 351.8, 11.5], [-57.3, 354, 11.2], [-65.1, 355.4, 11], [-73.1, 356, 10.7], [-81.1, 355.8, 10.5], [-89, 354.7, 10.2], [-96.8, 353, 10], [-104.4, 350.4, 9.7],
      [-111.7, 347.1, 9.5], [-118.6, 343.1, 9.2], [-125.1, 338.4, 8.9], [-131.1, 333.1, 8.7], [-136.5, 327.2, 8.4], [-141.3, 320.8, 8.2], [-145.5, 314, 8], [-149.5, 307, 7.8], [-153.5, 300.1, 7.7], [-157.5, 293.2, 7.6],
      [-161.5, 286.2, 7.5], [-165.5, 279.3, 7.3], [-169.5, 272.4, 7.2], [-173.5, 265.4, 7.1], [-177.5, 258.5, 7], [-181.5, 251.6, 6.8], [-185.5, 244.7, 6.7], [-189.5, 237.7, 6.6], [-193.5, 230.8, 6.5], [-197.5, 223.9, 6.3],
      [-201.5, 216.9, 6.2], [-205.5, 210, 6.1], [-209.5, 203.1, 6], [-213.5, 196.1, 5.8], [-217.5, 189.2, 5.7], [-221.5, 182.3, 5.6], [-225.5, 175.3, 5.4], [-229.5, 168.4, 5.3], [-233.5, 161.5, 5.2], [-237.5, 154.5, 5.1],
      [-241.5, 147.6, 4.9], [-245.5, 140.7, 4.8], [-249.5, 133.7, 4.7], [-253.5, 126.8, 4.6], [-257.5, 119.9, 4.4], [-261.6, 113, 4.3], [-265.6, 106, 4.2], [-269.6, 99.1, 4.1], [-273.6, 92.2, 3.9], [-277.6, 85.2, 3.8],
      [-281.6, 78.3, 3.7], [-285.6, 71.4, 3.6], [-289.6, 64.4, 3.4], [-293.6, 57.5, 3.3], [-297.6, 50.6, 3.2], [-301.6, 43.6, 3.1], [-305.2, 36.5, 2.8], [-306.9, 28.7, 2.6], [-306.3, 20.8, 2.3], [-303.3, 13.4, 2],
      [-298.3, 7.2, 1.7], [-291.7, 2.7, 1.4], [-284.1, 0.3, 1.1], [-276.1, 0, 1], [-268.1, 0, 1], [-260.1, 0, 0.9], [-252.1, 0, 0.9], [-244.1, 0, 0.9], [-236.1, 0, 0.8], [-228.1, 0, 0.8],
      [-220.1, 0, 0.8], [-212.1, 0, 0.8], [-204.1, 0, 0.7], [-196.1, 0, 0.7], [-188.1, 0, 0.7], [-180.1, 0, 0.6], [-172.1, 0, 0.6], [-164.1, 0, 0.6], [-156.1, 0, 0.6], [-148.1, 0, 0.5],
      [-140.1, 0, 0.5], [-132.1, 0, 0.5], [-124.1, 0, 0.4], [-116.1, 0, 0.4], [-108.1, 0, 0.4], [-100, 0, 0.4], [-92, 0, 0.3], [-84, 0, 0.3], [-76, 0, 0.3], [-68, 0, 0.2],
      [-60, 0, 0.2], [-52, 0, 0.2], [-44, 0, 0.2], [-36, 0, 0.1], [-28, 0, 0.1], [-20, 0, 0.1], [-12, 0, 0], [-4, 0, 0]
    ]
  },
  space: {
    name: "Galaxy Road", laps: 2, width: 15, bank: 0.9,
    phys: { TOP: 48, BRAKE: 26, GRIP: 11.8, ENGINE: 13.2, MAX_STEER, WHEELBASE },
    points: [
      [0, 0, 0], [8, 0, 0], [16, 0, 0.1], [24, 0, 0.1], [32, 0, 0.2], [40, 0, 0.2], [48, 0, 0.3], [56, 0, 0.3], [64, 0, 0.4], [72, 0, 0.4],
      [80, 0, 0.5], [88, 0, 0.5], [96, 0, 0.6], [104, 0, 0.6], [112, 0, 0.7], [120, 0, 0.7], [128, 0, 0.8], [136, 0, 0.8], [144, 0, 0.9], [152, 0, 0.9],
      [160, 0, 1], [168, 0.2, 1.2], [176, 0.7, 1.4], [183.9, 1.8, 1.7], [191.8, 3.2, 1.9], [199.6, 5, 2.1], [207.3, 7.3, 2.3], [214.8, 10, 2.6], [222.2, 13, 2.8], [229.4, 16.5, 3],
      [236.4, 20.3, 3.3], [243.2, 24.5, 3.5], [249.8, 29.1, 3.7], [256.1, 34, 3.9], [262.2, 39.2, 4.2], [267.9, 44.7, 4.4], [273.4, 50.6, 4.6], [278.5, 56.7, 4.9], [283.4, 63.1, 5.1], [287.8, 69.8, 5.3],
      [291.9, 76.6, 5.6], [295.6, 83.7, 5.8], [299, 91, 6], [301.9, 98.4, 6.2], [304.5, 106, 6.5], [306.6, 113.7, 6.7], [308.3, 121.5, 6.9], [309.7, 129.4, 7.2], [310.5, 137.4, 7.4], [311, 145.3, 7.6],
      [311, 153.3, 7.8], [310.6, 161.3, 8.1], [309.8, 169.3, 8.3], [308.6, 177.2, 8.5], [306.9, 185, 8.8], [304.9, 192.7, 9], [302.4, 200.3, 9.2], [299.5, 207.8, 9.5], [296.2, 215.1, 9.7], [292.5, 222.2, 9.9],
      [288.6, 229.2, 10.1], [284.6, 236.1, 10.4], [280.6, 243, 10.6], [276.6, 249.9, 10.9], [272.6, 256.9, 11.1], [268.6, 263.8, 11.3], [264.6, 270.7, 11.6], [260.6, 277.7, 11.8], [256.6, 284.6, 12], [252.6, 291.5, 12.3],
      [248.6, 298.5, 12.5], [244.6, 305.4, 12.8], [240.6, 312.3, 13], [236.6, 319.2, 13.2], [232.6, 326.2, 13.5], [228.6, 333.1, 13.7], [224.6, 340, 14], [220.6, 347, 14.2], [216.6, 353.9, 14.4], [212.6, 360.8, 14.7],
      [208.6, 367.7, 14.9], [204.5, 374.6, 14.8], [200, 381.2, 14.6], [195.1, 387.5, 14.3], [189.7, 393.5, 14.1], [184, 399.1, 13.8], [177.9, 404.3, 13.6], [171.5, 409.1, 13.3], [164.8, 413.4, 13.1], [157.8, 417.3, 12.8],
      [150.6, 420.7, 12.6], [143.1, 423.6, 12.3], [135.5, 426, 12], [127.7, 427.9, 11.8], [119.8, 429.3, 11.5], [111.9, 430.2, 11.3], [103.9, 430.5, 11], [95.9, 430.3, 10.8], [87.9, 429.5, 10.5], [80, 428.3, 10.3],
      [72.2, 426.5, 10], [64.6, 424.2, 9.8], [57.1, 421.3, 9.5], [49.8, 418, 9.2], [42.8, 414.2, 9], [36, 410, 8.7], [29.5, 405.3, 8.5], [23.4, 400.2, 8.2], [17.6, 394.7, 8], [12.1, 388.8, 7.7],
      [7.1, 382.6, 7.5], [2.5, 376, 7.2], [-1.6, 369.2, 7], [-5.6, 362.2, 6.8], [-9.6, 355.3, 6.5], [-13.6, 348.4, 6.3], [-17.6, 341.5, 6.1], [-21.6, 334.5, 5.9], [-25.6, 327.6, 5.7], [-29.6, 320.7, 5.5],
      [-33.6, 313.7, 5.3], [-37.6, 306.8, 5.1], [-41.6, 299.9, 4.9], [-45.6, 293, 4.7], [-49.6, 286, 4.4], [-53.6, 279.1, 4.2], [-57.6, 272.2, 4], [-61.6, 265.2, 3.8], [-65.6, 258.3, 3.6], [-69.6, 251.4, 3.4],
      [-73.6, 244.5, 3.2], [-77.6, 237.5, 3], [-81.6, 230.6, 2.8], [-85.6, 223.7, 2.6], [-89.6, 216.7, 2.3], [-93.6, 209.8, 2.1], [-97.6, 202.9, 1.9], [-101.6, 196, 1.7], [-105.6, 189, 1.5], [-109.6, 182.1, 1.3],
      [-113.6, 175.2, 1.1], [-117.6, 168.2, 0.9], [-121.6, 161.3, 0.7], [-125.6, 154.4, 0.5], [-129.6, 147.5, 0.2], [-133.6, 140.5, 0], [-137.6, 133.6, -0.2], [-141.6, 126.7, -0.4], [-145.6, 119.7, -0.6], [-149.6, 112.8, -0.8],
      [-153.6, 105.9, -1], [-157.6, 98.9, -1.2], [-161.6, 92, -1.4], [-165.6, 85.1, -1.6], [-169.6, 78.2, -1.9], [-173.6, 71.2, -2.1], [-177.6, 64.3, -2.3], [-181.6, 57.4, -2.5], [-185.6, 50.4, -2.7], [-189.6, 43.5, -2.9],
      [-193.3, 36.4, -2.8], [-194.9, 28.6, -2.3], [-194.2, 20.7, -1.9], [-191.2, 13.3, -1.5], [-186.2, 7.1, -1.1], [-179.6, 2.6, -0.6], [-172, 0.3, -0.2], [-164, 0, 0], [-156, 0, 0], [-148, 0, 0],
      [-140, 0, 0], [-132, 0, 0], [-124, 0, 0], [-116, 0, 0], [-108, 0, 0], [-100, 0, 0], [-92, 0, 0], [-84, 0, 0], [-76, 0, 0], [-68, 0, 0],
      [-60, 0, 0], [-52, 0, 0], [-44, 0, 0], [-36, 0, 0], [-28, 0, 0], [-20, 0, 0], [-12, 0, 0], [-4, 0, 0]
    ]
  }
};
const RIVAL_DEFS = [
  { paint: "#b26bff", num: "2", pace: 0.9, corner: 0.875, start: 12, offset: -2.6 },
  { paint: "#ff8fd0", num: "3", pace: 0.895, corner: 0.87, start: 20, offset: 2.6 },
  { paint: "#23e6d5", num: "4", pace: 0.89, corner: 0.865, start: 28, offset: -2.4 },
  { paint: "#ff9a3d", num: "5", pace: 0.885, corner: 0.86, start: 36, offset: 2.4 },
  { paint: "#f4f4f4", num: "6", pace: 0.88, corner: 0.855, start: 44, offset: 0 }
];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapAngle = a => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const mix = (a, b, t) => a + (b - a) * t;

function rng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function crPoint(p0, p1, p2, p3, u) {
  const d = (a, b) => Math.max(1e-4, Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * 1.6));
  const t0 = 0, t1 = t0 + Math.sqrt(d(p0, p1)), t2 = t1 + Math.sqrt(d(p1, p2)), t3 = t2 + Math.sqrt(d(p2, p3));
  const t = t1 + (t2 - t1) * u;
  const L = (a, b, ta, tb) => [((tb - t) * a[0] + (t - ta) * b[0]) / (tb - ta), ((tb - t) * a[1] + (t - ta) * b[1]) / (tb - ta), ((tb - t) * a[2] + (t - ta) * b[2]) / (tb - ta)];
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  const B1 = L(A1, A2, t0, t2), B2 = L(A2, A3, t1, t3);
  return L(B1, B2, t1, t2);
}

function smooth(arr, passes = 2) {
  const n = arr.length, out = Float64Array.from(arr);
  for (let p = 0; p < passes; p++) {
    const src = Float64Array.from(out);
    for (let i = 0; i < n; i++) out[i] = (src[(i - 1 + n) % n] + src[i] * 2 + src[(i + 1) % n]) / 4;
  }
  return out;
}

function buildRacing(xs, zs, hs, halfW, N, ds, ks) {
  const avail = new Float64Array(N);
  for (let i = 0; i < N; i++) avail[i] = Math.max(1.5, halfW[i] - 1.9);
  const o = new Float64Array(N), rx = (i, off) => xs[i] + Math.cos(hs[i]) * off, rz = (i, off) => zs[i] - Math.sin(hs[i]) * off;
  const kS = smooth(ks, 10);
  for (let i = 0; i < N; i++) o[i] = clamp(kS[i] * 340, -avail[i], avail[i]);
  const span = 5, cands = [];
  for (let k = -10; k <= 10; k++) cands.push(k / 10);
  const score = (i, off) => {
    const a = (i - span + N) % N, b = (i + span) % N;
    const px = rx(a, o[a]), pz = rz(a, o[a]), cx = rx(i, off), cz = rz(i, off), nx = rx(b, o[b]), nz = rz(b, o[b]);
    const ux = cx - px, uz = cz - pz, vx = nx - cx, vz = nz - cz, wx = nx - px, wz = nz - pz;
    const la = Math.hypot(ux, uz), lb = Math.hypot(vx, vz), lc = Math.hypot(wx, wz);
    const k = 2 * (ux * vz - uz * vx) / (la * lb * lc + 1e-6);
    const sm = off - (o[(i - 1 + N) % N] + o[(i + 1) % N]) * 0.5;
    return k * k * 1e5 + sm * sm * 26 + (off / avail[i]) * (off / avail[i]) * 0.04;
  };
  for (let iter = 0; iter < 36; iter++) {
    for (let n = 0; n < N; n++) {
      const i = iter % 2 ? N - 1 - n : n;
      let best = o[i], bs = score(i, o[i]);
      for (const c of cands) {
        const off = c * avail[i], sc = score(i, off);
        if (sc < bs) { bs = sc; best = off; }
      }
      o[i] = best;
    }
    const prev = Float64Array.from(o);
    for (let i = 0; i < N; i++) o[i] = clamp((prev[(i - 1 + N) % N] + prev[i] * 2 + prev[(i + 1) % N]) / 4, -avail[i], avail[i]);
  }
  const sm = smooth(o, 2);
  for (let i = 0; i < N; i++) o[i] = clamp(sm[i], -avail[i], avail[i]);
  const lx = new Float64Array(N), lz = new Float64Array(N), lh = new Float64Array(N), lk = new Float64Array(N), seg = new Float64Array(N);
  for (let i = 0; i < N; i++) { lx[i] = rx(i, o[i]); lz[i] = rz(i, o[i]); }
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; lh[i] = Math.atan2(lx[a] - lx[b], lz[a] - lz[b]); seg[i] = Math.hypot(lx[a] - lx[i], lz[a] - lz[i]); }
  for (let i = 0; i < N; i++) {
    const a = (i + 1) % N, b = (i - 1 + N) % N;
    lk[i] = wrapAngle(lh[a] - lh[b]) / Math.max(0.5, seg[b] + seg[i]);
  }
  return { offsets: o, lx, lz, lh, lk: smooth(lk, 2), arc: smooth(seg, 1) };
}

const courseCache = new Map();
function buildCourse(def) {
  const n = def.points.length, dense = [], STEPS = 56;
  for (let i = 0; i < n; i++) {
    const p0 = def.points[(i - 1 + n) % n], p1 = def.points[i], p2 = def.points[(i + 1) % n], p3 = def.points[(i + 2) % n];
    for (let k = 0; k < STEPS; k++) dense.push(crPoint(p0, p1, p2, p3, k / STEPS));
  }
  const m = dense.length, cum = new Float64Array(m + 1);
  for (let i = 0; i < m; i++) { const a = dense[i], b = dense[(i + 1) % m]; cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  const length = cum[m], N = Math.round(length / DS), ds = length / N;
  const xs = new Float64Array(N), zs = new Float64Array(N), ys = new Float64Array(N);
  let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * ds;
    while (j < m - 1 && cum[j + 1] < s) j++;
    const a = dense[j], b = dense[(j + 1) % m], f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    xs[i] = mix(a[0], b[0], f); zs[i] = mix(a[1], b[1], f); ys[i] = mix(a[2], b[2], f);
  }
  const hs = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; hs[i] = Math.atan2(xs[a] - xs[b], zs[a] - zs[b]); }
  let ks = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; ks[i] = wrapAngle(hs[a] - hs[b]) / (2 * ds); }
  ks = smooth(ks, 2);
  const halfW = new Float64Array(N), slope = new Float64Array(N), bank = new Float64Array(N), gripBoost = new Float64Array(N);
  const phys = def.phys;
  for (let i = 0; i < N; i++) {
    const tight = clamp((Math.abs(ks[i]) - 0.02) / 0.04, 0, 1);
    halfW[i] = def.width / 2 + tight * 0.9;
    slope[i] = (ys[(i + 1) % N] - ys[(i - 1 + N) % N]) / (2 * ds);
    bank[i] = def.bank ? clamp(ks[i] * def.bank * 10, -0.16, 0.16) : 0;
  }
  const smBank = smooth(bank, 2);
  for (let i = 0; i < N; i++) {
    bank[i] = smBank[i];
    gripBoost[i] = clamp(GRAV * Math.sin(bank[i]) / phys.GRIP, -0.3, 0.4);
  }
  const racing = buildRacing(xs, zs, hs, halfW, N, ds, ks);
  const wrapS = s => { s %= length; return s < 0 ? s + length : s; };
  const at = (arr, s) => {
    s = wrapS(s);
    const f = s / ds, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, t = f - Math.floor(f);
    return { i0, i1, t, v: arr[i0] + (arr[i1] - arr[i0]) * t };
  };
  const angleAt = (arr, s) => { s = wrapS(s); const f = s / ds, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, t = f - Math.floor(f); return arr[i0] + wrapAngle(arr[i1] - arr[i0]) * t; };
  const centre = s => { const w = wrapS(s), i = at(xs, w), iz = at(zs, w), iy = at(ys, w); return { x: i.v, y: iy.v, z: iz.v }; };
  const pointAt = (s, offset = 0) => {
    const w = wrapS(s), x = at(xs, w).v, z = at(zs, w).v, y = at(ys, w).v, h = angleAt(hs, w);
    return { x: x + Math.cos(h) * offset, y, z: z - Math.sin(h) * offset, heading: h };
  };
  const racingPoint = s => {
    const w = wrapS(s), f = w / ds, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, t = f - Math.floor(f);
    return { x: mix(racing.lx[i0], racing.lx[i1], t), y: at(ys, w).v, z: mix(racing.lz[i0], racing.lz[i1], t), heading: angleAt(racing.lh, w) };
  };
  const nearest = (x, z, hint) => {
    let best = 0, bd = Infinity;
    if (hint != null && Number.isFinite(hint)) {
      const c = Math.round(wrapS(hint) / ds) % N;
      for (let k = -28; k <= 28; k++) {
        const i = (c + k + N) % N, d = (x - xs[i]) ** 2 + (z - zs[i]) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    } else {
      for (let i = 0; i < N; i += 3) { const d = (x - xs[i]) ** 2 + (z - zs[i]) ** 2; if (d < bd) { bd = d; best = i; } }
      const c = best; bd = Infinity;
      for (let k = -4; k <= 4; k++) {
        const i = (c + k + N) % N, d = (x - xs[i]) ** 2 + (z - zs[i]) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    const h = hs[best], dx = x - xs[best], dz = z - zs[best];
    const along = dx * Math.sin(h) + dz * Math.cos(h);
    const lateral = dx * Math.cos(h) - dz * Math.sin(h);
    const cur = Math.abs(ks[best]) > 1e-4 ? Math.atan(along * ks[best]) / ks[best] : along;
    const s = wrapS(best * ds + cur);
    return { s, offset: lateral, index: best };
  };
  const course = {
    id: def.name, name: def.name, length, ds, count: N, laps: def.laps, width: def.width,
    centre,
    width: s => at(halfW, s).v * 2,
    halfWidth: s => at(halfW, s).v,
    elevation: s => at(ys, s).v,
    curvature: s => at(ks, s).v,
    heading: s => angleAt(hs, s),
    slope: s => at(slope, s).v,
    bank: s => at(bank, s).v,
    gripAt: s => phys.GRIP * (1 + at(gripBoost, s).v),
    phys,
    racingOffset: s => at(racing.offsets, s).v,
    racingCurvature: s => at(racing.lk, s).v,
    racingHeading: s => angleAt(racing.lh, s),
    sample: s => {
      const w = wrapS(s), h = angleAt(hs, w);
      return { s: w, x: at(xs, w).v, y: at(ys, w).v, z: at(zs, w).v, heading: h, curvature: at(ks, w).v, width: at(halfW, w).v * 2, halfWidth: at(halfW, w).v, slope: at(slope, w).v, tx: Math.sin(h), tz: Math.cos(h), rx: Math.cos(h), rz: -Math.sin(h) };
    },
    pointAt,
    racingPoint,
    nearest,
    samples: { xs, zs, ys, hs, ks, halfW, slope, bank, gripBoost, offsets: racing.offsets, lx: racing.lx, lz: racing.lz, lh: racing.lh, lk: racing.lk }
  };
  return course;
}

export function getCourse(track = "city") {
  const def = TRACKS[track] || TRACKS.city;
  if (!courseCache.has(def.name)) courseCache.set(def.name, buildCourse(def));
  return courseCache.get(def.name);
}

export function centre(track, s) { return getCourse(track).centre(s); }
export function width(track, s) { return getCourse(track).width(s); }
export function elevation(track, s) { return getCourse(track).elevation(s); }
export function curvature(track, s) { return getCourse(track).curvature(s); }
export function heading(track, s) { return getCourse(track).heading(s); }
export function pointAt(track, s, offset = 0) { return getCourse(track).pointAt(s, offset); }
export function racingOffset(track, s) { return getCourse(track).racingOffset(s); }
export function racingPoint(track, s) { return getCourse(track).racingPoint(s); }

function buildItems(course, rand) {
  const L = course.length, items = [], hw = course.width(0) / 2;
  let id = 0;
  const clusters = 8, gap = (L - 120) / clusters;
  for (let k = 0; k < clusters; k++) {
    const cs = 64 + k * gap + (rand() - 0.5) * 26, n = k % 4 === 1 ? 3 : 2, base = course.racingOffset(cs);
    for (let j = 0; j < n; j++) {
      const ss = Math.min(L - 40, cs + j * 7);
      const off = clamp(course.racingOffset(ss) * 0.85 + base * 0.15 + (rand() - 0.5) * 0.5, -(hw - 2.6), hw - 2.6);
      items.push({ id: id++, kind: "star", s: ss, offset: off, collectedLap: -1, gone: false });
    }
  }
  let cs = 105 + rand() * 55;
  while (cs < L - 70) {
    const base = course.racingOffset(cs), dir = Math.abs(base) > 1.0 ? -Math.sign(base) : (rand() < 0.5 ? -1 : 1);
    const off = clamp(Math.abs(base) > 1.0 ? base + dir * (7.4 + rand() * 1.4) : dir * (3.4 + rand() * 1.2), -(hw - 1.8), hw - 1.8);
    items.push({ id: id++, kind: "cone", s: cs, offset: off, collectedLap: -1, gone: false });
    if (rand() < 0.3) items.push({ id: id++, kind: "cone", s: cs + 4, offset: clamp(off + dir * 1.3, -(hw - 1.8), hw - 1.8), collectedLap: -1, gone: false });
    cs += 88 + rand() * 70;
  }
  items.sort((a, b) => a.s - b.s);
  return items;
}

export function createSim({ track = "city", wins = 0, seed = 1 } = {}) {
  const course = getCourse(track), phys = course.phys, L = course.length, laps = course.laps, hw0 = course.width / 2;
  const { TOP, BRAKE, GRIP, ENGINE } = phys;
  const rand = rng((Math.floor(seed) >>> 0) * 2654435761 + 0x51ed27);
  const winLevel = clamp(Math.floor(wins) || 0, 0, 3);
  const ease = [1, 1.022, 1.046, 1.086][winLevel];
  const items = buildItems(course, rand);
  const events = [];

  const p = {
    position: { x: 0, y: 0, z: 0 }, heading: course.heading(START_S), speed: 0, lateral: 0, slide: false, offroad: false,
    progress: START_S, lap: 1, place: 6, stars: 0, turboUses: 0, conesHit: 0, time: 0, over: false, unfinished: false,
    wait: COUNTDOWN, s: START_S, offset: 0, vx: 0, vz: 0, total: START_S, lapsCompleted: 0,
    boost: 0, fuel: 0, turboReady: false, draft: 0, bump: 0, slip: 0, steer: 0, steerAngle: 0, brake: false,
    offroadTime: 0, topSpeed: 0, passes: 0, lastPlace: 6, wheelSpin: 0, recovered: 0, stuck: 0, wrong: 0,
    wall: 0, finished: false, finishTime: 0, finishedPlace: 0, y: 0, slope: 0, index: 0, nearCd: 0
  };
  let start = course.pointAt(START_S, 0);
  p.x = start.x; p.z = start.z; p.y = start.y; p.heading = start.heading;
  p.position.x = p.x; p.position.y = p.y; p.position.z = p.z;

  const rivals = RIVAL_DEFS.map((d, i) => {
    const j = (rand() - 0.5) * 0.016;
    const r = {
      id: i, num: d.num, paint: d.paint, pace: (d.pace + j) * ease, corner: clamp((d.corner + j * 0.6) * ease, 0.8, 1.02),
      total: d.start, s: d.start, lap: 1, offset: clamp(d.offset, -(hw0 - 2), hw0 - 2), speed: 0, heading: 0,
      x: 0, y: 0, z: 0, boost: 0, boostCd: 0, finished: false, finishTime: 0, bias: (rand() - 0.5) * 0.7,
      delay: 0.05 + i * 0.03, brake: false, wheelSpin: 0, progress: d.start, place: i + 1, startOffset: d.offset,
      prevOffset: d.offset, vx: 0, vz: 0, topSpeed: 0, passed: 0
    };
    const pt = course.pointAt(r.s, r.offset);
    r.x = pt.x; r.z = pt.z; r.y = pt.y; r.heading = pt.heading;
    return r;
  });

  let acc = 0, prevTurbo = false, raceTime = 0, goEmitted = false, resultLocked = false, cornerT = 0, cornerOK = false;
  let allRivalsAt = -1;

  function rank() {
    const list = [{ ref: p, fin: p.finished, ft: p.finishTime, total: p.total }].concat(rivals.map(r => ({ ref: r, fin: r.finished, ft: r.finishTime, total: r.total })));
    list.sort((a, b) => {
      if (a.fin !== b.fin) return a.fin ? -1 : 1;
      if (a.fin) return a.ft - b.ft || b.total - a.total;
      return b.total - a.total;
    });
    for (let i = 0; i < list.length; i++) list[i].ref.place = i + 1;
    return p.place;
  }

  function useTurbo() {
    if (p.over || p.wait > 0 || p.fuel < STARS_PER_TURBO || p.boost > 0) return false;
    p.fuel = 0; p.boost = 2.6; p.turboUses++;
    return true;
  }

  function recover() {
    const pt = course.pointAt(p.s, 0);
    p.x = pt.x; p.z = pt.z; p.y = pt.y; p.heading = pt.heading; p.offset = 0;
    p.vx = Math.sin(pt.heading) * 9; p.vz = Math.cos(pt.heading) * 9; p.speed = 9; p.lateral = 0;
    p.slide = false; p.offroad = false; p.stuck = 0; p.wrong = 0; p.offroadTime = 0; p.bump = 0.2; p.recovered++;
    events.push({ type: "recover" });
  }

  function updateRivals(dt) {
    for (const r of rivals) {
      r.boost = Math.max(0, r.boost - dt); r.boostCd = Math.max(0, r.boostCd - dt);
      if (p.wait > 0) { r.brake = false; continue; }
      if (r.delay > 0) { r.delay -= dt; continue; }
      const sNow = r.s, hw = course.halfWidth(sNow);
      let lim = TOP * r.pace * (r.finished ? 0.7 : 1) * (r.boost > 0 ? 1.12 : 1);
      for (let k = 0; k <= 96; k += 4) {
        const kk = Math.abs(course.racingCurvature(sNow + k));
        const vl = Math.sqrt(course.gripAt(sNow + k) * r.corner / Math.max(kk, 0.0009));
        const allow = Math.sqrt(vl * vl + 2 * BRAKE * 0.8 * Math.max(0, k - 2));
        if (allow < lim) lim = allow;
      }
      const gap = r.total - p.total;
      if (!r.finished && !p.finished) {
        if (gap < -70) lim *= 1.04; else if (gap > 90) lim *= 0.965;
        if (r.boost <= 0 && r.boostCd <= 0 && gap < -22 && Math.abs(course.racingCurvature(sNow)) < 0.012 && Math.abs(course.racingCurvature(sNow + 28)) < 0.014) { r.boost = 1.8; r.boostCd = 9; }
      }
      const acc = ENGINE * 0.95 * (r.boost > 0 ? 1.55 : 1);
      if (r.speed < lim) r.speed = Math.min(lim, r.speed + acc * (1 - 0.55 * r.speed / (TOP * r.pace)) * dt);
      else r.speed = Math.max(lim, r.speed - BRAKE * 0.85 * dt);
      r.brake = r.speed > lim + 0.25 && r.speed < lim + 12;
      let target = course.racingOffset(sNow) + r.bias;
      for (const it of items) {
        if (it.kind !== "cone" || it.gone) continue;
        const d = wrapDelta(it.s - sNow, L);
        if (d > 2 && d < 28 && Math.abs(it.offset - target) < 2.0) target = it.offset + (it.offset >= target ? -2.5 : 2.5);
      }
      const others = [];
      for (const o of rivals) if (o !== r) others.push(o);
      others.push({ s: p.s, offset: p.offset, speed: p.speed });
      const edge = hw - 1.6, cands = [target - 5.2, target - 2.6, target, target + 2.6, target + 5.2].map(v => clamp(v, -edge, edge));
      let best = clamp(target, -edge, edge), bestScore = -1e9;
      for (const c of cands) {
        let minClear = 99;
        for (const o of others) {
          const d = wrapDelta(o.s - sNow, L);
          if (d > -7 && d < 16) minClear = Math.min(minClear, Math.abs(o.offset - c));
        }
        let score = Math.min(minClear, 4) * 10 - Math.abs(c - target) * 0.7;
        if (minClear < 2.2) score -= 40;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      target = best;
      for (const o of others) {
        const d = wrapDelta(o.s - sNow, L);
        if (d > 0.5 && d < 9 && Math.abs(o.offset - target) < 2.3) lim = Math.min(lim, Math.max(7, o.speed * 0.97 - (9 - d) * 0.15));
      }
      const maxShift = Math.min(7.5, 2.0 + r.speed * 0.15) * dt;
      const prevOff = r.offset;
      r.offset = clamp(r.offset + clamp(target - r.offset, -maxShift, maxShift), -(hw - 1.5), hw - 1.5);
      const offVel = (r.offset - prevOff) / dt;
      r.total += r.speed * dt;
      r.s = r.total % L;
      r.progress = r.total;
      r.lap = Math.min(laps, Math.floor(r.total / L) + 1);
      if (r.total >= laps * L && !r.finished) { r.finished = true; r.finishTime = raceTime; }
      r.topSpeed = Math.max(r.topSpeed, r.speed);
      const pt = course.pointAt(r.s, r.offset);
      r.prevOffset = r.offset;
      r.x = pt.x; r.z = pt.z; r.y = pt.y;
      r.heading = wrapAngle(pt.heading + Math.atan2(offVel, Math.max(8, r.speed)));
      r.wheelSpin = (r.wheelSpin + r.speed * dt / 0.34) % (Math.PI * 2);
    }
    for (let i = 0; i < rivals.length; i++) for (let k = i + 1; k < rivals.length; k++) {
      const a = rivals[i], b = rivals[k], ds = wrapDelta(b.s - a.s, L), doff = b.offset - a.offset;
      if (Math.abs(ds) < 3.5 && Math.abs(doff) < 1.4) {
        const push = (1.4 - Math.abs(doff)) * 0.5 * Math.sign(doff || 1);
        a.offset -= push; b.offset += push;
        if (ds > 0) a.speed = Math.min(a.speed, b.speed); else b.speed = Math.min(b.speed, a.speed);
      }
    }
  }

  function tick(dt, input) {
    if (p.over) return;
    if (p.wait > 0) {
      p.wait -= dt;
      if (p.wait > 1e-6) return;
      p.wait = 0;
      if (!goEmitted) { goEmitted = true; events.push({ type: "go" }); }
      return;
    }
    raceTime += dt; p.time = raceTime;
    p.boost = Math.max(0, p.boost - dt); p.bump = Math.max(0, p.bump - dt); p.wall = Math.max(0, p.wall - dt); p.nearCd = Math.max(0, p.nearCd - dt);
    const steer = clamp(Number(input && input.steer) || 0, -1, 1);
    const braking = !!(input && input.brake);
    const wantTurbo = !!(input && input.turbo);
    if (wantTurbo && !prevTurbo && useTurbo()) events.push({ type: "turbo" });
    prevTurbo = wantTurbo;
    p.brake = braking;
    p.steer += (steer - p.steer) * Math.min(1, dt * 14);
    p.steerAngle = p.steer;

    const hw = course.halfWidth(p.s);
    const onKerb = Math.abs(p.offset) > hw - 0.1 && Math.abs(p.offset) <= hw + 1.3;
    const off = Math.abs(p.offset) > hw + 1.3;
    p.offroad = off;
    if (off) p.offroadTime += dt; else p.offroadTime = Math.max(0, p.offroadTime - dt * 2);

    let draftTarget = 0;
    for (const r of rivals) {
      const d = wrapDelta(r.s - p.s, L), doff = Math.abs(r.offset - p.offset);
      if (d > 2.5 && d < 28 && doff < 2.8) draftTarget = 1;
    }
    p.draft += (draftTarget - p.draft) * Math.min(1, dt * 3);
    if (p.draft < 0.02) p.draft = 0;

    const boosting = p.boost > 0;
    const bankNow = course.bank(p.s);
    const oldH = p.heading, ofx = Math.sin(oldH), ofz = Math.cos(oldH), orx = Math.cos(oldH), orz = -Math.sin(oldH);
    let fx = ofx, fz = ofz, rx = orx, rz = orz;
    let u = p.vx * fx + p.vz * fz, w = p.vx * rx + p.vz * rz;
    const topNow = TOP * (boosting ? 1.22 : 1) * (off ? 0.6 : onKerb ? 0.93 : 1) * (1 + 0.05 * p.draft);
    if (braking) {
      const dec = BRAKE * (off ? 0.5 : 1) * dt;
      u = u > 0 ? Math.max(0, u - dec) : Math.min(0, u + dec);
    } else {
      const power = ENGINE * (boosting ? 1.72 : 1) * (off ? 0.42 : onKerb ? 0.9 : 1) * (1 + 0.22 * p.draft);
      const ratio = clamp(u / topNow, 0, 1);
      if (u < topNow) u = Math.min(topNow, u + power * (1 - 0.68 * ratio * ratio) * dt);
      else u = Math.max(topNow, u - 5 * dt);
    }
    u -= u * (0.055 + (off ? 1.5 : onKerb ? 0.3 : 0)) * dt;

    const speedAbs = Math.max(Math.abs(u), 0.001);
    const lowYaw = MAX_STEER * Math.min(speedAbs, 26) / WHEELBASE;
    const gripNow = course.gripAt(p.s) * (off ? 0.42 : onKerb ? 0.86 : 1) * (boosting ? 0.94 : 1);
    const yawMax = gripNow * 1.28 / Math.max(speedAbs, 5);
    let yaw = p.steer * Math.min(lowYaw, yawMax) * (u >= 0 ? 1 : 0);
    const trackH = course.heading(p.s);
    const herr = wrapAngle(trackH - p.heading);
    if (Math.abs(p.steer) < 0.14 && speedAbs > 2 && Math.abs(herr) > 0.22) yaw += Math.sign(herr) * Math.min(1, (Math.abs(herr) - 0.22) * 2.2) * 0.5 * (1 - Math.abs(p.steer) / 0.14) * Math.min(1, speedAbs / 12);
    const slip0 = Math.atan2(w, Math.max(Math.abs(u), 3));
    if (Math.abs(slip0) > 0.32) yaw -= clamp(slip0 - Math.sign(slip0) * 0.32, -0.5, 0.5) * 2.4 * dt * 3;
    p.heading = wrapAngle(oldH + yaw * dt);
    fx = Math.sin(p.heading); fz = Math.cos(p.heading); rx = Math.cos(p.heading); rz = -Math.sin(p.heading);
    const vx0 = ofx * u + orx * w, vz0 = ofz * u + orz * w;
    u = vx0 * fx + vz0 * fz; w = vx0 * rx + vz0 * rz;

    const latGrip = gripNow;
    if (bankNow !== 0) w += GRAV * Math.sin(bankNow) * dt;
    w *= 1 - Math.min(1, 2.2 * dt);
    const maxDv = latGrip * dt;
    w = Math.abs(w) <= maxDv ? 0 : w - Math.sign(w) * maxDv;

    const slip = Math.atan2(w, Math.max(Math.abs(u), 4));
    const sliding = Math.abs(w) > 1.0 || Math.abs(slip) > 0.05;
    p.slide = sliding && Math.abs(u) > 7;
    p.slip = Math.abs(slip);
    if (p.slide) {
      const scrub = Math.abs(w) * 0.6 + Math.abs(slip) * Math.abs(u) * 0.36;
      u -= Math.sign(u || 1) * Math.min(Math.abs(u), scrub * dt);
    }
    p.vx = fx * u + rx * w; p.vz = fz * u + rz * w;
    let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
    const near = course.nearest(nx, nz, p.s);
    let s = near.s, offs = near.offset;
    const limit = hw + RUNOFF;
    if (Math.abs(offs) > limit) {
      const side = Math.sign(offs);
      offs = side * limit;
      const pt = course.pointAt(s, offs);
      nx = pt.x; nz = pt.z;
      const th = course.heading(s), tfx = Math.sin(th), tfz = Math.cos(th), trx = Math.cos(th), trz = -Math.sin(th);
      let vu = p.vx * tfx + p.vz * tfz, vw = p.vx * trx + p.vz * trz;
      if (vw * side > 0) vw *= -WALL_REST;
      vu *= 0.87;
      p.vx = tfx * vu + trx * vw; p.vz = tfz * vu + trz * vw;
      const wh = wrapAngle(th - p.heading);
      p.heading = wrapAngle(p.heading + clamp(wh, -0.7, 0.7) * 0.4);
      if (p.wall <= 0) events.push({ type: "wall" });
      p.bump = 0.35; p.wall = 0.35;
    }
    const prevS = p.s;
    const dsMoved = wrapDelta(s - prevS, L);
    p.total += dsMoved;
    p.s = s; p.offset = offs;
    p.x = nx; p.z = nz;
    p.y = course.elevation(s);
    p.position.x = nx; p.position.y = p.y; p.position.z = nz;
    p.speed = p.vx * Math.sin(p.heading) + p.vz * Math.cos(p.heading);
    p.lateral = p.vx * Math.cos(p.heading) - p.vz * Math.sin(p.heading);
    p.lapsCompleted = Math.max(0, Math.floor(p.total / L));
    p.lap = Math.min(laps, p.lapsCompleted + 1);
    p.progress = p.total;
    p.topSpeed = Math.max(p.topSpeed, p.speed);
    p.wheelSpin = (p.wheelSpin + p.speed * dt / 0.34) % (Math.PI * 2);

    for (const it of items) {
      if (it.kind === "star") {
        if (it.collectedLap === p.lapsCompleted) continue;
        const d = wrapDelta(it.s - s, L);
        if (d >= -Math.max(0.6, Math.abs(p.speed) * dt + 0.35) && d <= 0.6 && Math.abs(it.offset - offs) < 2.6) {
          it.collectedLap = p.lapsCompleted;
          p.stars++;
          const before = p.fuel;
          p.fuel = Math.min(STARS_PER_TURBO, p.fuel + 1);
          events.push({ type: "star", s: it.s, offset: it.offset, fuel: p.fuel });
          if (p.fuel >= STARS_PER_TURBO && before < STARS_PER_TURBO) { p.turboReady = true; events.push({ type: "turboReady" }); }
        }
      } else if (it.kind === "cone" && !it.gone) {
        const d = wrapDelta(it.s - s, L);
        if (d >= -Math.max(0.5, Math.abs(p.speed) * dt + 0.3) && d <= 0.5 && Math.abs(it.offset - offs) < 1.25) {
          it.gone = true; p.conesHit++; p.vx *= 0.72; p.vz *= 0.72; p.bump = 0.45;
          events.push({ type: "cone", s: it.s, offset: it.offset });
        }
      }
    }

    for (const r of rivals) {
      const d = wrapDelta(r.s - p.s, L), doff = r.offset - p.offset;
      if (Math.abs(d) < 3.6 && Math.abs(doff) < 1.65 && p.bump <= 0.05) {
        const side = doff >= 0 ? -1 : 1;
        p.offset = clamp(p.offset + side * 0.75, -(hw + 2.6), hw + 2.6);
        r.offset = clamp(r.offset - side * 0.5, -(course.halfWidth(r.s) - 1.5), course.halfWidth(r.s) - 1.5);
        const pt = course.pointAt(p.s, p.offset);
        p.x = pt.x; p.z = pt.z;
        p.vx *= 0.94; p.vz *= 0.94;
        if (d > 0) r.speed *= 1.01; else r.speed *= 0.97;
        p.bump = 0.4;
        events.push({ type: "bump" });
      } else if (Math.abs(d) < 2.4 && Math.abs(doff) >= 1.65 && Math.abs(doff) < 3.3 && Math.abs(p.speed) > 12 && p.nearCd <= 0) {
        p.nearCd = 1.8;
        events.push({ type: "nearmiss" });
      }
    }

    if (p.speed < 2.6) p.stuck += dt; else p.stuck = Math.max(0, p.stuck - dt * 2);
    if (Math.abs(wrapAngle(trackH - p.heading)) > 1.35) p.wrong += dt; else p.wrong = Math.max(0, p.wrong - dt * 2);
    if (p.stuck > 1.1 || p.wrong > 0.75 || p.offroadTime > 2.4) recover();

    const kNow = Math.abs(course.curvature(p.s));
    if (kNow > 0.02) {
      if (cornerT === 0) cornerOK = true;
      cornerT += dt;
      if (p.slide || off || p.wall > 0 || p.bump > 0) cornerOK = false;
    } else if (cornerT > 0) {
      if (cornerT > 0.55 && cornerOK && p.speed > 14) events.push({ type: "perfect" });
      cornerT = 0; cornerOK = false;
    }

    updateRivals(dt);
    const before = p.lastPlace;
    rank();
    if (p.place < before && p.wait <= 0) { p.passes++; events.push({ type: "pass", place: p.place }); }
    else if (p.place > before && p.wait <= 0) events.push({ type: "overtaken", place: p.place });
    p.lastPlace = p.place;
    if (p.total >= laps * L && !p.over) {
      p.over = true; p.finished = true; p.finishTime = raceTime; p.lap = laps;
      rank();
      p.finishedPlace = p.place;
      events.push({ type: "finish", place: p.place, time: raceTime });
    } else if (!p.over) {
      if (allRivalsAt < 0 && rivals.every(r => r.finished)) {
        allRivalsAt = raceTime;
        events.push({ type: "lastPush" });
      }
      if (allRivalsAt >= 0 && raceTime - allRivalsAt >= LAST_PUSH) {
        p.over = true; p.finished = true; p.unfinished = true; p.finishTime = raceTime; p.lap = laps;
        rank();
        p.finishedPlace = p.place;
        events.push({ type: "finish", place: p.place, time: raceTime, unfinished: true });
      }
    }
  }

  function wrapDelta(d, L) { d %= L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }

  function step(dt, input = {}) {
    events.length = 0;
    if (p.over) return events;
    let remaining = Number.isFinite(dt) ? Math.min(0.1, Math.max(0, dt)) : 0;
    acc += remaining;
    let guard = 0;
    const dynamic = typeof input === "function";
    while (acc >= SUB - 1e-9 && !p.over && guard++ < 20) {
      acc -= SUB;
      tick(SUB, dynamic ? input() : input);
    }
    if (acc < 0) acc = 0;
    return events;
  }

  const sim = {
    track: TRACKS[track] ? track : "city", wins: winLevel, seed, laps, length: L, course, items, phys,
    player: p, p, rivals, cars: rivals,
    step, useTurbo, place: () => p.place, rank,
    get raceTime() { return raceTime; },
    get lastPushLeft() { return allRivalsAt >= 0 && !p.over ? Math.max(0, LAST_PUSH - (raceTime - allRivalsAt)) : 0; },
    constants: { ...phys, STARS_PER_TURBO, COUNTDOWN, START_S, SUB, LAST_PUSH }
  };
  return sim;
}

export const rivalFade = (depth, lat = 0) => {
  const near = 1 - clamp((depth - 6.0) / 2.5, 0, 1);
  const aligned = 1 - clamp((Math.abs(lat) - 1.6) / 1.8, 0, 1);
  return 1 - near * aligned;
};
export const PHYS = { TOP, BRAKE, GRIP, ENGINE, MAX_STEER, WHEELBASE, STARS_PER_TURBO, COUNTDOWN, START_S, SUB };
export { LAST_PUSH };
export { TRACKS, STARS_PER_TURBO, LAPS };
const LAPS = TRACKS.city.laps;
