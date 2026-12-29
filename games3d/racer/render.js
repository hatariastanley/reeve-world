import * as THREE from "../vendor/three.min.js";
import { mergeGeometries } from "../vendor/three.min.js";
import { makeTextures, makeKerbTexture } from "./textures.js";
import { buildCar, buildNumberMesh } from "./car.js";
import { PHYS, rivalFade } from "./sim.js";
import { createQualityController } from "./quality.js";

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const wrapAngle = a => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };
const wrapDelta = (d, L) => { d %= L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };

const PAINT = { red: "#ff3b3b", blue: "#2f8bff", green: "#38c95c", gold: "#ffc531", violet: "#b26bff", teal: "#23e6d5" };
const QUALITY = [
  { name: "low", level: 0, dprScale: 0.62, shadows: false, extraLamps: false, mid: false, far: false, extraSigns: false, point: false, shadowSize: 512, particles: 0.45 },
  { name: "medium", level: 1, dprScale: 0.82, shadows: true, extraLamps: true, mid: true, far: false, extraSigns: true, point: true, shadowSize: 512, particles: 0.75 },
  { name: "high", level: 2, dprScale: 1.0, shadows: true, extraLamps: true, mid: true, far: true, extraSigns: true, point: true, shadowSize: 1024, particles: 1 }
];

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SKY_VERT = `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_NOISE = `float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;
const SKY_FRAG = {
  city: `varying vec3 vDir; uniform float uTime;
    ${SKY_NOISE}
    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 top = vec3(0.008, 0.007, 0.044);
      vec3 mid = vec3(0.075, 0.04, 0.22);
      vec3 hor = vec3(0.42, 0.11, 0.46);
      vec3 col = mix(mid, top, smoothstep(0.1, 0.8, h));
      col = mix(hor, col, smoothstep(-0.03, 0.2, h));
      float az = atan(d.z, d.x);
      float cityGlow = pow(max(0.0, 1.0 - abs(h) * 8.0), 2.0) * (0.45 + 0.55 * noise(vec2(az * 3.0, 1.7)));
      col += vec3(1.0, 0.24, 0.6) * cityGlow * 0.42;
      col += vec3(0.18, 0.55, 1.0) * pow(max(0.0, 1.0 - abs(h + 0.03) * 10.0), 3.0) * (0.24 + 0.34 * noise(vec2(az * 2.1 + 4.0, 0.3)));
      vec2 sp = d.xz / max(0.12, d.y + 0.3) * 34.0;
      vec2 cell = floor(sp), f = fract(sp) - 0.5;
      float sr = hash(cell);
      float star = step(0.982, sr) * smoothstep(0.4, 0.0, length(f)) * smoothstep(0.04, 0.24, h);
      col += vec3(0.85, 0.9, 1.0) * star * (0.5 + 0.5 * sin(uTime * 2.2 + sr * 60.0)) * 1.1;
      float cl = noise(d.xz * 2.6 + vec2(uTime * 0.003, 0.0)) * 0.65 + noise(d.xz * 6.2) * 0.35;
      col += vec3(0.36, 0.16, 0.52) * smoothstep(0.5, 0.86, cl) * smoothstep(0.0, 0.2, h) * (1.0 - smoothstep(0.22, 0.6, h)) * 0.6;
      vec3 moonDir = normalize(vec3(-0.42, 0.42, 0.35));
      float md = max(0.0, dot(d, moonDir));
      col += vec3(0.82, 0.88, 1.0) * smoothstep(0.9988, 0.9996, md) * 2.4;
      col += vec3(0.32, 0.42, 0.9) * pow(md, 70.0) * 0.5;
      gl_FragColor = vec4(col, 1.0);
    }`,
  desert: `varying vec3 vDir; uniform float uTime;
    ${SKY_NOISE}
    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 top = vec3(0.12, 0.27, 0.6);
      vec3 mid = vec3(0.9, 0.5, 0.34);
      vec3 hor = vec3(1.0, 0.8, 0.46);
      vec3 col = mix(mid, top, smoothstep(0.05, 0.62, h));
      col = mix(hor, col, smoothstep(-0.04, 0.2, h));
      vec3 sunDir = normalize(vec3(0.62, 0.2, 0.76));
      float md = max(0.0, dot(d, sunDir));
      col += vec3(1.0, 0.7, 0.4) * pow(md, 14.0) * 0.55;
      col += vec3(1.0, 0.84, 0.58) * pow(md, 180.0) * 1.5;
      col += vec3(1.0, 0.96, 0.84) * smoothstep(0.9990, 0.9996, md) * 3.2;
      float cl = noise(d.xz * 2.1 + vec2(uTime * 0.005, 0.0)) * 0.6 + noise(d.xz * 5.2 + 3.0) * 0.4;
      float band = smoothstep(0.04, 0.2, h) * (1.0 - smoothstep(0.3, 0.64, h));
      col = mix(col, vec3(1.0, 0.86, 0.68), smoothstep(0.5, 0.84, cl) * band * 0.6);
      col = mix(col, vec3(0.56, 0.33, 0.42), smoothstep(0.6, 0.9, cl) * (1.0 - smoothstep(0.28, 0.52, h)) * smoothstep(0.0, 0.08, h) * 0.3);
      gl_FragColor = vec4(col, 1.0);
    }`,
  space: `varying vec3 vDir; uniform float uTime;
    ${SKY_NOISE}
    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 top = vec3(0.004, 0.006, 0.03);
      vec3 mid = vec3(0.028, 0.022, 0.11);
      vec3 hor = vec3(0.1, 0.05, 0.25);
      vec3 col = mix(mid, top, smoothstep(0.08, 0.75, h));
      col = mix(hor, col, smoothstep(-0.06, 0.22, h));
      vec2 sp = d.xz / max(0.18, abs(d.y) + 0.35) * 46.0;
      vec2 cell = floor(sp), f = fract(sp) - 0.5;
      float sr = hash(cell);
      float star = step(0.972, sr) * smoothstep(0.42, 0.0, length(f));
      col += vec3(0.85, 0.9, 1.0) * star * (0.55 + 0.45 * sin(uTime * 2.0 + sr * 60.0)) * 1.3;
      vec2 sp2 = d.xz / max(0.18, abs(d.y) + 0.35) * 118.0;
      vec2 c2 = floor(sp2), f2 = fract(sp2) - 0.5;
      float s2 = hash(c2 + 7.0);
      col += vec3(0.75, 0.82, 1.0) * step(0.988, s2) * smoothstep(0.4, 0.0, length(f2)) * 0.9;
      float n = noise(d.xz * 2.4 + vec2(1.7, 0.3)) * 0.6 + noise(d.xz * 5.5 + 4.0) * 0.4;
      float band = exp(-abs(h - 0.14) * 3.2);
      col += vec3(0.42, 0.16, 0.72) * smoothstep(0.46, 0.86, n) * band * 0.6;
      col += vec3(0.1, 0.45, 0.78) * smoothstep(0.55, 0.9, noise(d.xz * 3.1 + 9.0)) * band * 0.38;
      gl_FragColor = vec4(col, 1.0);
    }`
};

const THEMES = {
  city: {
    exposure: 1.12, fog: [0x1e1442, 0.0031], hemi: [0x8f86ff, 0x2c244e, 1.16],
    key: { color: 0xb4c4ff, intensity: 1.55, pos: [-35, 70, 42], off: [6, 0, 0], shadow: 26, far: 190 },
    rim: { color: 0x9fb6ff, intensity: 1.1, pos: [-26, 18, 8], off: [12, 0.7, 8] },
    carLight: [0xffd9b0, 18, 30],
    env: 1.12,
    road: { rough: 0.44, metal: 0.32, env: 1.3, tint: [1.05, 1.07, 1.2], wet: true, emissive: 0x1c1b3c, ei: 0.85 },
    kerb: { cols: [[0.95, 0.9, 0.98], [0.92, 0.13, 0.2]], mat: { rough: 0.48, metal: 0.2, emissive: 0x2a0f22, ei: 0.5, env: 0.7 } },
    runoff: { cols: [[0.13, 0.72, 0.76, 1.15], [0.09, 0.55, 0.6, 0.9]], mat: { rough: 0.7, metal: 0.25, env: 0.5 }, stripe: 8 },
    ground: { near: [0.15, 0.13, 0.25], far: [0.06, 0.05, 0.12], rough: 0.95, metal: 0.05, env: 0.25, drop: 0.07, und: 0.5, v: 0.22 },
    wall: { cols: [[0.12, 0.13, 0.24], [0.2, 0.21, 0.34]], mat: { rough: 0.55, metal: 0.45, env: 0.8 }, neon: [[0.24, 1.25, 1.4], [1.4, 0.3, 0.92]] },
    guide: [0.14, 0.8, 1.0], guideOp: 0.34,
    mark: { white: [0.92, 0.94, 1.0], dim: [0.64, 0.68, 0.86] },
    beam: [0xbfd8ff, 0.1], flame: 0xff8a2a, smoke: [[0.55, 0.56, 0.68], [0.62, 0.5, 0.34]], sparks: [1, 0.55, 0.18],
    underglow: 0.32, glowRing: 0x33f0ff
  },
  desert: {
    exposure: 1.03, fog: [0xffc27e, 0.0018], hemi: [0xffe8c6, 0x8f5a34, 0.95],
    key: { color: 0xffcf8e, intensity: 2.75, pos: [-52, 32, 30], off: [6, 0, 0], shadow: 30, far: 230 },
    rim: { color: 0xffb070, intensity: 0.6, pos: [10, 12, -14], off: [0, 0.7, 0] },
    carLight: [0xffe2b8, 3, 22],
    env: 0.55,
    road: { rough: 0.86, metal: 0.05, env: 0.32, tint: [1.1, 1.02, 0.92], wet: false, emissive: 0x1c140e, ei: 0.24 },
    kerb: { cols: [[0.96, 0.92, 0.84], [0.78, 0.18, 0.14]], mat: { rough: 0.7, metal: 0.05, emissive: 0x000000, ei: 0, env: 0.3 } },
    runoff: { cols: [[0.66, 0.44, 0.28, 1.2], [0.5, 0.33, 0.22, 0.95]], mat: { rough: 0.95, metal: 0.02, env: 0.2 }, stripe: 10 },
    ground: { near: [0.78, 0.5, 0.27], far: [0.62, 0.36, 0.22], rough: 0.96, metal: 0.02, env: 0.18, drop: 0.055, und: 2.6, v: 0.16 },
    wall: { cols: [[0.62, 0.3, 0.17], [0.84, 0.68, 0.5]], mat: { rough: 0.85, metal: 0.05, env: 0.3 }, neon: null },
    guide: [1.0, 0.82, 0.3], guideOp: 0.28,
    mark: { white: [0.98, 0.94, 0.84], dim: [0.74, 0.64, 0.5] },
    beam: [0xffe0b0, 0.05], flame: 0xff8a2a, smoke: [[0.8, 0.66, 0.46], [0.72, 0.52, 0.34]], sparks: [1, 0.65, 0.25],
    underglow: 0.0, glowRing: 0xffb060
  },
  space: {
    exposure: 1.06, fog: [0x0c0a2a, 0.0014], hemi: [0x8a7cff, 0x120c2e, 0.72],
    key: { color: 0xdfe4ff, intensity: 1.8, pos: [-30, 62, 44], off: [6, 0, 0], shadow: 28, far: 200 },
    rim: { color: 0x33f0ff, intensity: 0.95, pos: [-22, 14, 6], off: [10, 0.7, 6] },
    carLight: [0xa8e0ff, 9, 26],
    env: 0.85,
    road: { rough: 0.5, metal: 0.4, env: 1.1, tint: [0.86, 0.86, 1.22], wet: false, emissive: 0x181640, ei: 0.7 },
    kerb: { cols: [[0.95, 0.98, 1.0], [0.1, 0.85, 1.0]], mat: { rough: 0.4, metal: 0.35, emissive: 0x062a3a, ei: 0.9, env: 0.7 } },
    runoff: { cols: [[0.16, 0.14, 0.42, 0.7], [0.1, 0.09, 0.3, 0.55]], mat: { rough: 0.6, metal: 0.4, env: 0.6 }, stripe: 8 },
    ground: { near: [0.19, 0.18, 0.3], far: [0.08, 0.075, 0.15], rough: 0.95, metal: 0.05, env: 0.3, drop: 0.05, und: 1.5, v: 0.24 },
    wall: { cols: [[0.1, 0.1, 0.22], [0.16, 0.16, 0.34]], mat: { rough: 0.45, metal: 0.6, env: 0.9 }, neon: [[0.2, 1.1, 1.4], [0.7, 0.4, 1.4]] },
    guide: [0.3, 0.9, 1.0], guideOp: 0.32,
    mark: { white: [0.9, 0.94, 1.0], dim: [0.58, 0.62, 0.86] },
    beam: [0x9fd8ff, 0.06], flame: 0x33f0ff, smoke: [[0.45, 0.5, 0.75], [0.3, 0.55, 0.8]], sparks: [0.35, 0.85, 1.0],
    underglow: 0.26, glowRing: 0x33f0ff
  }
};

function toParts(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (g.attributes.uv) g.deleteAttribute("uv");
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function paint(geo, c) {
  const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c[0]; arr[i * 3 + 1] = c[1]; arr[i * 3 + 2] = c[2]; }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}
function place(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  geo.applyMatrix4(m);
  return geo;
}
function mergeParts(parts) {
  const g = mergeGeometries(parts, false);
  g.computeVertexNormals();
  return g;
}
function limb(parts, p1, p2, r1, r2, c, sides = 7) {
  const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
  const dir = b.clone().sub(a), len = dir.length();
  const g = toParts(new THREE.CylinderGeometry(r2, r1, len, sides, 1));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  parts.push(paint(g, c));
}

export function releaseRenderer(renderer) {
  try { renderer.dispose(); } catch {}
  try {
    const gl = renderer.getContext && renderer.getContext();
    if (!gl || !gl.isContextLost || !gl.isContextLost()) renderer.forceContextLoss();
  } catch {}
}

export function wheelGeometry(carGeo, qualityIdx) {
  return { player: qualityIdx === 0 ? carGeo.wheelLow : carGeo.wheelHigh, rivals: carGeo.wheelLow };
}

export function createRenderer(canvas, sim, opts = {}) {
  const track = sim.track || "city";
  const TH = THEMES[track] || THEMES.city;
  const course = sim.course, S = course.samples, N = course.count, L = course.length, ds = course.ds;
  const phys = sim.phys || PHYS;
  const paintColor = PAINT[opts.paint] || PAINT.red;
  const reduced = !!opts.reduced;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false, stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = TH.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(TH.fog[0], TH.fog[1]);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.35, 1500);
  camera.position.set(0, 3, -8);
  const T = makeTextures({ aniso: maxAniso });
  scene.environment = T.env;
  scene.environmentIntensity = TH.env;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  function bankAt(s) { return course.bank ? course.bank(s) : 0; }
  function surface(s, off, lift = 0) {
    const x = course.elevation(s), c = course.pointAt(s, off);
    return new THREE.Vector3(c.x, x + lift - Math.tan(bankAt(s)) * off, c.z);
  }
  function roadLift(s, off, lift = 0) { return lift - Math.tan(bankAt(s)) * off; }

  function ribbonGeo(offA, offB, yA, yB, colorFn, uvFn, stepM = 3.5, flip = false) {
    const pos = [], colr = [], uv = [], idx = [];
    const segs = Math.max(1, Math.ceil(L / stepM));
    for (let k = 0; k < segs; k++) {
      const s0 = (k * L) / segs, s1 = ((k + 1) * L) / segs;
      const a0 = offA(s0), b0 = offB(s0), a1 = offA(s1), b1 = offB(s1);
      const y0a = typeof yA === "function" ? yA(s0) : yA, y0b = typeof yB === "function" ? yB(s0) : yB;
      const y1a = typeof yA === "function" ? yA(s1) : yA, y1b = typeof yB === "function" ? yB(s1) : yB;
      const A0 = surface(s0, a0, y0a), B0 = surface(s0, b0, y0b), A1 = surface(s1, a1, y1a), B1 = surface(s1, b1, y1b);
      pos.push(A0.x, A0.y, A0.z, B0.x, B0.y, B0.z, A1.x, A1.y, A1.z, B1.x, B1.y, B1.z);
      const cA0 = colorFn(s0, a0, 0), cB0 = colorFn(s0, b0, 1), cA1 = colorFn(s1, a1, 0), cB1 = colorFn(s1, b1, 1);
      colr.push(...cA0, ...cB0, ...cA1, ...cB1);
      const u0 = uvFn(s0, 0), u1 = uvFn(s0, 1), v0 = uvFn(s1, 0), v1 = uvFn(s1, 1);
      uv.push(u0[0], u0[1], u1[0], u1[1], v0[0], v0[1], v1[0], v1[1]);
      const base = k * 4;
      if (flip) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      else idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function quadCollector() {
    const pos = [], colr = [], uv = [], idx = [];
    return {
      add(p1, p2, p3, p4, c, uvs) {
        const b = pos.length / 3;
        pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z, p4.x, p4.y, p4.z);
        for (let i = 0; i < 4; i++) colr.push(c[0], c[1], c[2]);
        const u = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]];
        for (const q of u) uv.push(q[0], q[1]);
        idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      },
      build() {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
        g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      }
    };
  }
  function roadQuad(collector, s0, s1, o0, o1, lift, c, uvs) {
    const A = surface(s0, o0, lift), B = surface(s0, o1, lift), C = surface(s1, o1, lift), D = surface(s1, o0, lift);
    collector.add(A, B, C, D, c, uvs);
  }

  /* ---------- sky ---------- */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG[track] || SKY_FRAG.city
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 18), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(TH.hemi[0], TH.hemi[1], TH.hemi[2]);
  scene.add(hemi);
  const keyLight = new THREE.DirectionalLight(TH.key.color, TH.key.intensity);
  const rim = new THREE.DirectionalLight(TH.rim.color, TH.rim.intensity);
  scene.add(rim); scene.add(rim.target);
  keyLight.position.set(...TH.key.pos);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  const sc = TH.key.shadow;
  keyLight.shadow.camera.left = -sc; keyLight.shadow.camera.right = sc; keyLight.shadow.camera.top = sc; keyLight.shadow.camera.bottom = -sc;
  keyLight.shadow.camera.near = 10; keyLight.shadow.camera.far = TH.key.far;
  keyLight.shadow.bias = -0.0012;
  scene.add(keyLight); scene.add(keyLight.target);
  const carLight = new THREE.PointLight(TH.carLight[0], TH.carLight[1], TH.carLight[2], 2);
  scene.add(carLight);

  /* ---------- bounds + ground height ---------- */
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
  for (let i = 0; i < N; i++) { bx0 = Math.min(bx0, S.xs[i]); bx1 = Math.max(bx1, S.xs[i]); bz0 = Math.min(bz0, S.zs[i]); bz1 = Math.max(bz1, S.zs[i]); }
  const cxT = (bx0 + bx1) / 2, czT = (bz0 + bz1) / 2;
  const bankLift = (k, x, z) => {
    const off = (x - S.xs[k]) * Math.cos(S.hs[k]) - (z - S.zs[k]) * Math.sin(S.hs[k]);
    const blend = clamp(1 - (Math.abs(off) - 13) / 18, 0, 1);
    return -Math.tan(S.bank[k]) * off * blend;
  };
  const groundY = (x, z) => {
    let bd = Infinity, by = 0, bi = 0;
    for (let k = 0; k < N; k += 3) {
      const dx = x - S.xs[k], dz = z - S.zs[k], d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; by = S.ys[k]; bi = k; }
    }
    const d = Math.sqrt(bd);
    let y = by - 0.3 + bankLift(bi, x, z) - TH.ground.drop * Math.max(0, d - 12.5);
    const t = clamp((d - 16) / 34, 0, 1);
    if (TH.ground.und) y += TH.ground.und * t * (Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027 + 0.4) + 0.5 * Math.sin(x * 0.013 + z * 0.017));
    return y;
  };
  const clearOfTrack = (x, z, rad) => {
    for (let k = 0; k < N; k += 3) {
      const dx = x - S.xs[k], dz = z - S.zs[k], lim = rad + S.halfW[k] + 8;
      if (dx * dx + dz * dz < lim * lim) return false;
    }
    return true;
  };

  /* ---------- road ---------- */
  const roadMat = new THREE.MeshStandardMaterial({
    map: T.asphalt, vertexColors: true, roughness: TH.road.rough, metalness: TH.road.metal,
    roughnessMap: T.rough, envMapIntensity: TH.road.env, color: 0xffffff,
    emissive: TH.road.emissive, emissiveIntensity: TH.road.ei, emissiveMap: T.asphalt
  });
  {
    const sandAmt = track === "desert" ? "1.0" : "0.0";
    const rubberAmt = track === "desert" ? "1.0" : "0.72";
    roadMat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vRoadUv;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvRoadUv = uv;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec2 vRoadUv;
          float rHash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float rNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(rHash(i), rHash(i + vec2(1,0)), f.x), mix(rHash(i + vec2(0,1)), rHash(i + vec2(1,1)), f.x), f.y); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          float rU = vRoadUv.x, rV = vRoadUv.y;
          float lane = fract(rU * 2.0);
          float trackL = smoothstep(0.30, 0.16, abs(lane - 0.26)) + smoothstep(0.30, 0.16, abs(lane - 0.74));
          float laneCentre = smoothstep(0.12, 0.0, abs(lane - 0.5));
          float rN1 = rNoise(vec2(rU * 9.0, rV * 0.55)), rN2 = rNoise(vec2(rU * 23.0, rV * 1.9));
          diffuseColor.rgb *= 1.0 - (0.20 * trackL + 0.10 * laneCentre) * (0.65 + 0.35 * rN1) * ${rubberAmt};
          diffuseColor.rgb *= 0.9 + 0.2 * rN2;
          float skid = smoothstep(0.82, 0.97, rNoise(vec2(rU * 17.0, rV * 0.75))) * smoothstep(0.42, 0.3, abs(lane - 0.5));
          diffuseColor.rgb *= 1.0 - 0.5 * skid * ${rubberAmt};
          float sandEdge = smoothstep(0.34, 0.5, abs(rU - 0.5));
          float sandMask = smoothstep(0.28, 0.72, rNoise(vec2(rU * 11.0, rV * 1.4)) + sandEdge * 0.55) * sandEdge;
          vec3 sandCol = vec3(0.74, 0.55, 0.36) * (0.82 + 0.32 * rN2);
          diffuseColor.rgb = mix(diffuseColor.rgb, sandCol, clamp(sandMask * 1.35, 0.0, 0.92) * ${sandAmt});
          float dust = smoothstep(0.45, 0.9, rNoise(vec2(rU * 5.0 + 3.0, rV * 0.9))) * 0.3 * ${sandAmt};
          diffuseColor.rgb = mix(diffuseColor.rgb, sandCol * 0.82, dust);`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor * 1.5 + 0.24 + 0.1 * rN1 + 0.16 * sandMask * ${sandAmt} + 0.12 * trackL * ${rubberAmt}, 0.12, 1.0);`);
    };
    const g = ribbonGeo(
      s => -course.halfWidth(s), s => course.halfWidth(s), 0, 0,
      (s, off) => {
        const e = Math.abs(off) / Math.max(1, course.halfWidth(s));
        const wet = TH.road.wet ? 0.86 + 0.14 * Math.sin(s * 0.11) * Math.sin(s * 0.037 + 1.3) : 0.94 + 0.06 * Math.sin(s * 0.09) * Math.sin(s * 0.031 + 0.7);
        const edge = 1 - 0.22 * e * e;
        return [TH.road.tint[0] * wet * edge, TH.road.tint[1] * wet * edge, TH.road.tint[2] * wet * edge];
      },
      (s, side) => [side, s / 13],
      3.5
    );
    const road = new THREE.Mesh(g, roadMat);
    road.receiveShadow = true;
    scene.add(road);
  }

  /* ---------- kerbs, runoff, ground, barriers ---------- */
  const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: TH.ground.rough, metalness: TH.ground.metal, envMapIntensity: TH.ground.env });
  {
    T.kerb = makeKerbTexture(TH.kerb.cols[0], TH.kerb.cols[1], maxAniso);
    const kerbMat = new THREE.MeshStandardMaterial({ map: T.kerb, roughness: TH.kerb.mat.rough, metalness: TH.kerb.mat.metal, emissive: TH.kerb.mat.emissive, emissiveIntensity: TH.kerb.mat.ei, envMapIntensity: TH.kerb.mat.env });
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) - 0.05), s => side * (course.halfWidth(s) + 1.05),
        s => 0.0, s => 0.07,
        () => [1, 1, 1],
        (s, u) => [u, s / 8.4], 2.2, side < 0
      );
      scene.add(new THREE.Mesh(g, kerbMat));
    }
    const runMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: TH.runoff.mat.rough, metalness: TH.runoff.mat.metal, envMapIntensity: TH.runoff.mat.env });
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) + 1.05), s => side * (course.halfWidth(s) + 4.4),
        0.02, s => -0.45 + Math.tan(bankAt(s)) * (side * (course.halfWidth(s) + 4.4)),
        (s, off, edge) => {
          const c = TH.runoff.cols[edge ? 1 : 0];
          const line = Math.floor(s / TH.runoff.stripe) % 2 ? 1.0 : 0.82;
          return [c[0] * line, c[1] * line, c[2] * line];
        },
        (s, u) => [u * 2, s / 8], 3.5, side > 0
      );
      const m = new THREE.Mesh(g, runMat);
      m.receiveShadow = true;
      scene.add(m);
    }
    {
      const margin = 220, cell = 12;
      const gx0 = bx0 - margin, gx1 = bx1 + margin, gz0 = bz0 - margin, gz1 = bz1 + margin;
      const nx = Math.ceil((gx1 - gx0) / cell), nz = Math.ceil((gz1 - gz0) / cell);
      const pos = [], colr = [], idx = [];
      const gr = rng(7731);
      for (let iz = 0; iz <= nz; iz++) {
        for (let ix = 0; ix <= nx; ix++) {
          const x = gx0 + ix * cell, z = gz0 + iz * cell;
          let bd = Infinity, by = 0, bi = 0, low = Infinity;
          for (let k = 0; k < N; k += 2) {
            const dx = x - S.xs[k], dz = z - S.zs[k], d2 = dx * dx + dz * dz;
            if (d2 < bd) { bd = d2; by = S.ys[k]; bi = k; }
            if (d2 < 196) { const lim = S.ys[k] - 0.35 + bankLift(k, x, z); if (lim < low) low = lim; }
          }
          const d = Math.sqrt(bd);
          let y = by - 0.3 + bankLift(bi, x, z) - TH.ground.drop * Math.max(0, d - 12.5);
          const t = clamp((d - 16) / 34, 0, 1);
          if (TH.ground.und) y += TH.ground.und * t * (Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027 + 0.4) + 0.5 * Math.sin(x * 0.013 + z * 0.017));
          if (d < 13.5 && low < y) y = low;
          pos.push(x, y, z);
          const tt = clamp((d - 12) / 120, 0, 1), v = 0.88 + gr() * 0.24;
          const n = TH.ground.near, f = TH.ground.far, cr = 1 + (gr() - 0.5) * TH.ground.v;
          colr.push(mix(n[0], f[0], tt) * v * cr, mix(n[1], f[1], tt) * v * cr, mix(n[2], f[2], tt) * v * cr);
        }
      }
      for (let iz = 0; iz < nz; iz++) {
        for (let ix = 0; ix < nx; ix++) {
          const a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const terrain = new THREE.Mesh(g, groundMat);
      terrain.receiveShadow = true;
      scene.add(terrain);
    }
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: TH.wall.mat.rough, metalness: TH.wall.mat.metal, envMapIntensity: TH.wall.mat.env, side: THREE.DoubleSide });
    const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    const wallH = track === "space" ? 0.44 : track === "desert" ? 0.92 : 1.02;
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) + 3.62), s => side * (course.halfWidth(s) + 3.62),
        0.0, wallH,
        (s, off, top) => {
          const c = TH.wall.cols[top ? 1 : 0];
          const p = top ? 1 : (Math.floor(s / 5) % 2 ? 1.0 : 0.86);
          return [c[0] * p, c[1] * p, c[2] * p];
        },
        (s, u) => [s / 6, u], 3.5, side > 0
      );
      const m = new THREE.Mesh(g, wallMat);
      if (track !== "space") m.castShadow = false;
      scene.add(m);
      if (TH.wall.neon) {
        const ng = ribbonGeo(
          s => side * (course.halfWidth(s) + 3.56), s => side * (course.halfWidth(s) + 3.56),
          wallH + 0.01, wallH + 0.12,
          (s) => {
            const seg = Math.floor(s / 38) % 2;
            const p = 0.8 + 0.2 * Math.sin(s * 0.5);
            return seg ? TH.wall.neon[0].map(v => v * p) : TH.wall.neon[1].map(v => v * p);
          },
          (s, u) => [s / 6, u], 3.5, side > 0
        );
        scene.add(new THREE.Mesh(ng, neonMat));
      }
      if (track === "space") {
        for (const [y0, y1] of [[0.52, 0.6], [0.9, 1.02]]) {
          const rg = ribbonGeo(
            s => side * (course.halfWidth(s) + 3.56), s => side * (course.halfWidth(s) + 3.56),
            y0, y1,
            (s) => { const p = 0.82 + 0.18 * Math.sin(s * 0.4 + side); const c = side > 0 ? [0.25 * p, 1.2 * p, 1.45 * p] : [1.25 * p, 0.42 * p, 1.45 * p]; return c; },
            (s, u) => [s / 6, u], 3.5, side > 0
          );
          scene.add(new THREE.Mesh(rg, neonMat));
        }
      }
    }
  }

  /* ---------- markings + racing guide + start line ---------- */
  {
    const q = quadCollector();
    const white = TH.mark.white, dim = TH.mark.dim;
    for (const side of [-1, 1]) {
      for (let s = 0; s < L - 1; s += 2) {
        const o = side * (course.halfWidth(s) - 0.42);
        roadQuad(q, s, s + 2.02, o - 0.09, o + 0.09, 0.03, dim);
      }
    }
    for (let s = 0; s < L - 4; s += 10) roadQuad(q, s + 1, s + 4.4, -0.08, 0.08, 0.03, white);
    for (let row = 0; row < 2; row++) for (let c = 0; c < 12; c++) {
      const o0 = -course.halfWidth(0) + 0.6 + c * (course.halfWidth(0) * 2 - 1.2) / 12;
      const o1 = o0 + (course.halfWidth(0) * 2 - 1.2) / 12;
      const s0 = -3.2 + row * 1.6, s1 = s0 + 1.6;
      const cc = (c + row) % 2 ? [0.95, 0.95, 1.0] : [0.04, 0.04, 0.07];
      roadQuad(q, s0, s1, o0, o1, 0.032, cc);
    }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    scene.add(new THREE.Mesh(q.build(), mat));

    const guideMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: TH.guideOp, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const gg = ribbonGeo(
      s => course.racingOffset(s) - 0.19, s => course.racingOffset(s) + 0.19, 0.03, 0.03,
      (s) => { if (Math.floor(s / 5) % 2) return [0, 0, 0]; const p = 0.7 + 0.3 * Math.sin(s * 0.22); return TH.guide.map(v => v * p); },
      (s, u) => [u, s / 4], 3.5
    );
    scene.add(new THREE.Mesh(gg, guideMat));
  }

  /* ---------- halos helper ---------- */
  const halos = { pos: [], col: [], size: [] };
  function addHalo(p, size, c) { halos.pos.push(p.x, p.y, p.z); halos.col.push(c[0], c[1], c[2]); halos.size.push(size); }

  /* ---------- theme scenery ---------- */
  let midMesh = null, farMesh = null, extraLampGroup = new THREE.Group();
  let themeUpdate = null, themeInfo = null;
  const animGroups = [];
  const qcol = quadCollector(), streakCol = quadCollector();

  function addStreak(s, off, len, wid, c) {
    const p = surface(s, off, 0.032), h = course.heading(s), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const mk = (df, dr) => new THREE.Vector3(p.x - fx * df * len + rx * dr * wid / 2, p.y, p.z - fz * df * len + rz * dr * wid / 2);
    streakCol.add(mk(0, -1), mk(0, 1), mk(1, 1), mk(1, -1), c, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }

  if (track === "city") {
    /* lamps */
    const lamps = [];
    for (let k = 0; ; k++) {
      const s = 22 + k * 34;
      if (s > L - 16) break;
      const side = k % 2 ? 1 : -1, hw = course.halfWidth(s);
      lamps.push({ s, side, off: side * (hw + 2.3), extra: k % 2 === 1 });
    }
    for (const lamp of lamps) {
      const p = surface(lamp.s, lamp.off * 0.72, 0.035);
      const h = course.heading(lamp.s), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
      const mk = (df, dr) => new THREE.Vector3(p.x + fx * df * 8.5 + rx * dr * 6.5, p.y, p.z + fz * df * 8.5 + rz * dr * 6.5);
      qcol.add(mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), [0.95, 0.62, 0.28]);
      addStreak(lamp.s, lamp.off * 0.55, 12, 2.8, [0.8, 0.52, 0.22]);
    }
    const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c3e, roughness: 0.45, metalness: 0.75, envMapIntensity: 0.9 });
    const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false });
    const coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uColor: { value: new THREE.Color(0xffc98a) }, uOpacity: { value: 0.1 } },
      vertexShader: `attribute float aT; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ vT = aT; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vT; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOpacity;
        void main(){ float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (1.0 - vT) * (0.28 + 0.72 * rim) * uOpacity; gl_FragColor = vec4(uColor * (0.5 + 0.8 * (1.0 - vT)), a); }`
    });
    function buildLampSet(list) {
      const group = new THREE.Group();
      const poleGeo = (() => {
        const parts = [];
        const pole = new THREE.CylinderGeometry(0.085, 0.12, 7.4, 8); pole.translate(0, 3.7, 0); parts.push(pole);
        const arm = new THREE.BoxGeometry(2.3, 0.1, 0.1); arm.translate(-1.1, 7.42, 0); parts.push(arm);
        const brace = new THREE.BoxGeometry(0.08, 0.08, 1.4); brace.rotateX(0.9); brace.translate(0, 7.0, 0); parts.push(brace);
        for (const g of parts) if (g.attributes.uv) g.deleteAttribute("uv");
        return mergeGeometries(parts, false);
      })();
      const headGeo = new THREE.BoxGeometry(0.62, 0.14, 0.3);
      const poleMesh = new THREE.InstancedMesh(poleGeo, lampPoleMat, Math.max(1, list.length));
      const headMesh = new THREE.InstancedMesh(headGeo, lampHeadMat, Math.max(1, list.length));
      const coneParts = [];
      list.forEach((lamp, i) => {
        const h = course.heading(lamp.s), rot = h + (lamp.side > 0 ? 0 : Math.PI);
        const base = surface(lamp.s, lamp.off, 0);
        dummy.position.copy(base); dummy.rotation.set(0, rot, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        poleMesh.setMatrixAt(i, dummy.matrix);
        const hx = base.x + Math.sin(rot) * -2.05, hz = base.z + Math.cos(rot) * -2.05, hy = base.y + 7.3;
        dummy.position.set(hx, hy, hz); dummy.rotation.set(0, rot, 0); dummy.updateMatrix();
        headMesh.setMatrixAt(i, dummy.matrix);
        const cg = new THREE.ConeGeometry(3.5, 7.1, 14, 1, true);
        const cp = cg.attributes.position, ct = new Float32Array(cp.count);
        for (let k = 0; k < cp.count; k++) ct[k] = clamp((3.55 - cp.getY(k)) / 7.1, 0, 1);
        cg.setAttribute("aT", new THREE.BufferAttribute(ct, 1));
        cg.translate(0, -3.55, 0);
        cg.applyMatrix4(new THREE.Matrix4().makeTranslation(hx, hy - 0.1, hz));
        coneParts.push(cg);
        addHalo(new THREE.Vector3(hx, hy, hz), 4.4, [1.0, 0.82, 0.55]);
      });
      poleMesh.frustumCulled = false; headMesh.frustumCulled = false;
      group.add(poleMesh, headMesh);
      if (coneParts.length) {
        const cg = mergeGeometries(coneParts.map(g => { if (g.attributes.uv) g.deleteAttribute("uv"); return g; }), false);
        const cones = new THREE.Mesh(cg, coneMat);
        cones.frustumCulled = false;
        group.add(cones);
      }
      return group;
    }
    scene.add(buildLampSet(lamps.filter(l => !l.extra)));
    extraLampGroup = buildLampSet(lamps.filter(l => l.extra));
    scene.add(extraLampGroup);

    /* neon signs */
    const signs = [];
    {
      const r = rng(4242);
      const pal = [[1, 0.25, 0.65], [0.2, 0.9, 1], [1, 0.86, 0.3], [0.5, 1, 0.35], [0.7, 0.48, 1], [1, 0.52, 0.22]];
      let k = 0;
      for (let s = 70; s < L - 40; s += 88) {
        const side = k % 2 ? 1 : -1, hw = course.halfWidth(s), ti = k % T.signs.length;
        signs.push({ s, off: side * (hw + 4.9), y: 5.6 + r() * 1.6, w: 5.4, h: 2.0, ti, color: pal[ti], side, extra: k % 3 === 2 });
        addStreak(s, side * (hw + 2.2), 17, 5.0, pal[ti].map(v => v * 1.12));
        k++;
      }
      for (let k2 = 0; k2 < 6; k2++) {
        const s = 130 + k2 * 230, side = k2 % 2 ? -1 : 1, hw = course.halfWidth(s), ti = (k2 + 2) % T.signs.length;
        signs.push({ s, off: side * (hw + 7.5), y: 10.5, w: 3.4, h: 6.6, ti, color: pal[ti], side, big: true, extra: true });
      }
    }
    const signGroups = T.signs.map((texture, ti) => {
      const list = signs.filter(sg => sg.ti === ti);
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide }), Math.max(1, list.length));
      mesh.frustumCulled = false;
      mesh.userData.extra = [];
      list.forEach((sg, i) => {
        const p = surface(sg.s, sg.off, sg.y), h = course.heading(sg.s);
        dummy.position.copy(p); dummy.rotation.set(0, h + Math.PI + sg.side * -0.34, 0); dummy.scale.set(sg.w, sg.h, 1); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        addHalo(p, sg.big ? 5.5 : 4.2, sg.color);
        if (sg.extra) mesh.userData.extra.push(i);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
      return mesh;
    });
    var applySignVisibility = showExtras => {
      for (const mesh of signGroups) {
        const ex = mesh.userData.extra;
        if (!ex.length) continue;
        const list = signs.filter(sg => sg.ti === signGroups.indexOf(mesh));
        if (showExtras) list.forEach((sg, i) => { const p = surface(sg.s, sg.off, sg.y), h = course.heading(sg.s); dummy.position.copy(p); dummy.rotation.set(0, h + Math.PI + sg.side * -0.34, 0); dummy.scale.set(sg.w, sg.h, 1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
        else ex.forEach(i => { dummy.position.set(0, -999, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
        mesh.instanceMatrix.needsUpdate = true;
      }
    };

    /* buildings */
    const buildingMat = new THREE.MeshStandardMaterial({ color: 0x6a6f9a, roughness: 0.74, metalness: 0.1, envMapIntensity: 0.6 });
    buildingMat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying float vBSeed; varying float vHCoord; varying float vSide; varying float vTopY; varying float vBaseY;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 bwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vWPos = bwp.xyz;
          vec3 bsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          float blh = abs(normal.x) > 0.5 ? transformed.z * bsc.z : transformed.x * bsc.x;
          vHCoord = blh + instanceMatrix[3].x * 0.713 + instanceMatrix[3].z * 0.317;
          vSide = step(abs(normal.y), 0.5);
          vBSeed = mod(floor(abs(instanceMatrix[3].x) * 0.731 + abs(instanceMatrix[3].z) * 0.417), 97.0);
          vTopY = instanceMatrix[3].y + bsc.y * 0.5;
          vBaseY = instanceMatrix[3].y - bsc.y * 0.5;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying float vBSeed; varying float vHCoord; varying float vSide; varying float vTopY; varying float vBaseY;")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          {
            float side = vSide;
            float seed = floor(vBSeed + 0.5);
            vec2 cell = vec2(vHCoord / 3.1, vWPos.y / 3.7);
            vec2 id = floor(cell), f = fract(cell);
            vec2 hp = id + vec2(seed, seed * 1.7 + 3.0);
            hp = fract(hp * vec2(0.1031, 0.1030)); hp += dot(hp, hp.yx + 33.33);
            float r = fract((hp.x + hp.y) * hp.x);
            vec2 hp2 = id + vec2(seed + 11.0, seed * 0.3 + 7.0);
            hp2 = fract(hp2 * vec2(0.1031, 0.1030)); hp2 += dot(hp2, hp2.yx + 33.33);
            float r2 = fract((hp2.x + hp2.y) * hp2.x);
            float win = smoothstep(0.18, 0.24, f.x) * smoothstep(0.82, 0.76, f.x) * smoothstep(0.26, 0.32, f.y) * smoothstep(0.74, 0.68, f.y);
            float mull = smoothstep(0.47, 0.5, f.x) * smoothstep(0.53, 0.5, f.x);
            win *= 1.0 - 0.85 * mull;
            float trim = smoothstep(0.11, 0.16, f.x) * smoothstep(0.89, 0.84, f.x) * smoothstep(0.19, 0.24, f.y) * smoothstep(0.81, 0.76, f.y) * (1.0 - win);
            float floorLine = smoothstep(0.055, 0.0, min(f.y, 1.0 - f.y));
            float pilaster = smoothstep(0.045, 0.0, min(f.x, 1.0 - f.x));
            float lit = step(0.46, r);
            vec3 wc = mix(vec3(1.0, 0.68, 0.34), vec3(0.4, 0.78, 1.0), step(0.84, r2));
            wc = mix(wc, vec3(1.0, 0.34, 0.72), step(0.94, r2));
            float glow = 0.3 + 0.7 * fract(r * 5.1);
            float dcam = length(vWPos - cameraPosition);
            float near = 1.0 - smoothstep(60.0, 260.0, dcam);
            float band = smoothstep(3.3, 3.5, vWPos.y) * (1.0 - smoothstep(4.6, 4.8, vWPos.y)) * side;
            float bs = fract(seed * 3.71);
            vec3 bc = mix(vec3(1.0, 0.22, 0.62), vec3(0.18, 0.85, 1.0), step(0.5, bs));
            bc = mix(bc, vec3(1.0, 0.72, 0.28), step(0.78, bs));
            float cornice = smoothstep(vTopY - 0.95, vTopY - 0.7, vWPos.y) * smoothstep(vTopY + 0.02, vTopY - 0.12, vWPos.y) * side;
            float plinth = smoothstep(vBaseY + 3.3, vBaseY + 3.1, vWPos.y) * side;
            totalEmissiveRadiance += wc * win * lit * glow * side * (0.32 + 0.95 * near) * 0.95 + bc * band * 0.5 * step(0.3, bs) * (0.4 + 0.6 * near);
            float storey = 0.9 + 0.12 * fract(seed * 0.37 + vWPos.y * 0.03);
            diffuseColor.rgb *= storey * (1.0 - 0.28 * floorLine * side) * (1.0 + 0.1 * pilaster * side);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.72 + vec3(0.16, 0.17, 0.24), trim * 0.85 * side);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.45 + vec3(0.10, 0.11, 0.16), cornice);
            diffuseColor.rgb *= 1.0 - 0.5 * win * side;
            diffuseColor.rgb += vec3(0.035, 0.05, 0.09) * win * side * (1.0 - lit * 0.4);
            float street = exp(-max(0.0, vWPos.y - vBaseY) / 9.0) * side;
            diffuseColor.rgb *= 1.0 + street * vec3(0.55, 0.3, 0.34) * 0.55;
            diffuseColor.rgb *= 1.0 - 0.25 * plinth;
          }`);
    };
    function buildBuildingSet(list, seed) {
      const r = rng(seed);
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, Math.max(1, list.length));
      mesh.frustumCulled = false;
      list.forEach((b, i) => {
        dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(0, b.rot, 0); dummy.scale.set(b.dx, b.h, b.dz); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        const tint = 0.72 + r() * 0.5, hue = r();
        if (hue < 0.3) col.setRGB(tint * (0.72 + r() * 0.2), tint * (0.76 + r() * 0.2), tint * (1.0 + r() * 0.22));
        else if (hue < 0.55) col.setRGB(tint * (0.95 + r() * 0.2), tint * (0.72 + r() * 0.15), tint * (0.95 + r() * 0.2));
        else if (hue < 0.8) col.setRGB(tint * (0.62 + r() * 0.15), tint * (0.95 + r() * 0.2), tint * (0.95 + r() * 0.2));
        else col.setRGB(tint * (1.0 + r() * 0.2), tint * (0.8 + r() * 0.15), tint * (0.72 + r() * 0.15));
        mesh.setColorAt(i, col);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return mesh;
    }
    const nearB = [], midB = [], farB = [];
    {
      const r = rng(20261), placed = [];
      const fits = (x, z, rad) => {
        for (let k = 0; k < N; k += 2) {
          const dx = x - S.xs[k], dz = z - S.zs[k], lim = rad + S.halfW[k] + 6.5;
          if (dx * dx + dz * dz < lim * lim) return false;
        }
        for (const b of placed) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < (rad + b.r + 1.2) * (rad + b.r + 1.2)) return false; }
        return true;
      };
      for (let s = 8; s < L - 10; s += 28) {
        for (const side of [-1, 1]) {
          if (r() < 0.1) continue;
          const hw = course.halfWidth(s), h = 9 + r() * 19 + (r() < 0.16 ? 24 + r() * 26 : 0);
          const dx = 10 + r() * 7, dz = 11 + r() * 8, off = side * (hw + 4 + 7 + dx / 2 + r() * 4);
          const p = course.pointAt(s + (r() - 0.5) * 5, off), y = course.elevation(s), rad = Math.hypot(dx, dz) / 2;
          if (!fits(p.x, p.z, rad)) continue;
          placed.push({ x: p.x, z: p.z, r: rad });
          nearB.push({ x: p.x, y: y + h / 2 - 3, z: p.z, dx, h: h + 5, dz, rot: course.heading(s) + (r() - 0.5) * 0.12, s, side, off });
          if (r() < 0.6) {
            const h2 = 24 + r() * 38, dx2 = 14 + r() * 10, dz2 = 16 + r() * 12;
            const off2 = side * (hw + 4 + 28 + dx2 / 2 + r() * 14);
            const p2 = course.pointAt(s + (r() - 0.5) * 6, off2), rad2 = Math.hypot(dx2, dz2) / 2;
            if (fits(p2.x, p2.z, rad2)) {
              placed.push({ x: p2.x, z: p2.z, r: rad2 });
              midB.push({ x: p2.x, y: y + h2 / 2 - 5, z: p2.z, dx: dx2, h: h2 + 10, dz: dz2, rot: course.heading(s) + (r() - 0.5) * 0.25 });
            }
          }
        }
      }
      for (let i = 0; i < 160 && farB.length < 64; i++) {
        const a = r() * Math.PI * 2, rad = 290 + r() * 240, h = 40 + r() * 115, dx = 22 + r() * 22, dz = 22 + r() * 22;
        const x = cxT + Math.cos(a) * rad, z = czT + Math.sin(a) * rad * 0.85, rr = Math.hypot(dx, dz) / 2;
        let clear = true;
        for (let k = 0; k < N; k += 12) if (Math.hypot(x - S.xs[k], z - S.zs[k]) < 90) { clear = false; break; }
        if (!clear || !fits(x, z, rr)) continue;
        placed.push({ x, z, r: rr });
        farB.push({ x, y: h / 2 - 4, z, dx, h: h + 8, dz, rot: r() * 0.5 });
      }
    }
    const nearMesh = buildBuildingSet(nearB, 11);
    midMesh = buildBuildingSet(midB, 12);
    farMesh = buildBuildingSet(farB, 13);
    scene.add(nearMesh, midMesh, farMesh);

    /* street life: shop windows, awnings, parked cars, crowd, overhead signs, bridge */
    {
      const r = rng(8821);
      const shopCols = [[1.0, 0.88, 0.66], [1.0, 0.78, 0.5], [0.66, 0.9, 1.0], [1.0, 0.62, 0.82], [0.8, 1.0, 0.68]];
      const awnCols = [[0.92, 0.24, 0.3], [0.16, 0.72, 0.78], [0.98, 0.76, 0.22], [0.6, 0.36, 0.86], [0.3, 0.78, 0.44]];
      const awnings = [], awnM = [];
      const shopQ = quadCollector();
      for (const b of nearB) {
        if (b.h < 12) continue;
        const h = course.heading(b.s), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
        const faceOff = b.off - b.side * (b.dx * 0.5 + 0.08);
        const p = course.pointAt(b.s, faceOff), base = course.elevation(b.s);
        const w = b.dz * 0.8;
        const mk = (y, dz2) => new THREE.Vector3(p.x + rx * dz2, base + y, p.z + rz * dz2);
        const sc = shopCols[Math.floor(r() * shopCols.length)];
        shopQ.add(mk(0.55, -w / 2), mk(0.55, w / 2), mk(2.75, w / 2), mk(2.75, -w / 2), sc, [[0, 0], [1, 0], [1, 1], [0, 1]]);
        const ac = awnCols[Math.floor(r() * awnCols.length)];
        awnings.push({ x: p.x, y: base + 3.15, z: p.z, rot: h + (b.side > 0 ? Math.PI / 2 : -Math.PI / 2), w, d: 1.9 });
        awnM.push(ac);
      }
      const shopMat = new THREE.MeshBasicMaterial({ map: T.shop, vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
      scene.add(new THREE.Mesh(shopQ.build(), shopMat));

      /* rooftop clutter: tanks, plant boxes and antenna masts */
      {
        const rr = rng(3319);
        const boxes = [], masts = [];
        for (const b of nearB) {
          if (b.h < 14) continue;
          const top = b.y + b.h / 2;
          const c = Math.cos(b.rot), s2 = Math.sin(b.rot);
          const n = 2 + Math.floor(rr() * 3);
          for (let k = 0; k < n; k++) {
            const ox = (rr() - 0.5) * b.dx * 0.62, oz = (rr() - 0.5) * b.dz * 0.62;
            const w = 1.5 + rr() * 2.6, hh = 0.9 + rr() * 2.0, d = 1.5 + rr() * 2.6;
            boxes.push({ x: b.x + ox * c + oz * s2, y: top + hh / 2 - 0.15, z: b.z - ox * s2 + oz * c, w, h: hh, d, rot: b.rot + (rr() - 0.5) * 0.5, tone: rr() });
          }
          if (rr() < 0.6) {
            const ox = (rr() - 0.5) * b.dx * 0.5, oz = (rr() - 0.5) * b.dz * 0.5;
            masts.push({ x: b.x + ox * c + oz * s2, y: top - 0.2, z: b.z - ox * s2 + oz * c, h: 3.2 + rr() * 4.5 });
          }
        }
        if (boxes.length) {
          const boxMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9aa0c6, roughness: 0.62, metalness: 0.3, envMapIntensity: 0.8 }), boxes.length);
          boxMesh.frustumCulled = false;
          boxes.forEach((bx, i) => {
            dummy.position.set(bx.x, bx.y, bx.z); dummy.rotation.set(0, bx.rot, 0); dummy.scale.set(bx.w, bx.h, bx.d); dummy.updateMatrix();
            boxMesh.setMatrixAt(i, dummy.matrix);
            if (bx.tone < 0.4) col.setRGB(0.42, 0.45, 0.6); else if (bx.tone < 0.75) col.setRGB(0.62, 0.55, 0.52); else col.setRGB(0.34, 0.55, 0.6);
            boxMesh.setColorAt(i, col);
          });
          boxMesh.instanceMatrix.needsUpdate = true; if (boxMesh.instanceColor) boxMesh.instanceColor.needsUpdate = true;
          scene.add(boxMesh);
        }
        if (masts.length) {
          const parts = [];
          parts.push(paint(place(toParts(new THREE.CylinderGeometry(0.07, 0.1, 1, 6)), 0, 0.5, 0), [0.72, 0.75, 0.9]));
          parts.push(paint(place(toParts(new THREE.BoxGeometry(0.9, 0.06, 0.06)), 0, 0.86, 0), [0.72, 0.75, 0.9]));
          parts.push(paint(place(toParts(new THREE.BoxGeometry(0.6, 0.06, 0.06)), 0, 0.72, 0), [0.72, 0.75, 0.9]));
          const mastMesh = new THREE.InstancedMesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.8 }), masts.length);
          mastMesh.frustumCulled = false;
          masts.forEach((m, i) => { dummy.position.set(m.x, m.y, m.z); dummy.rotation.set(0, i * 1.7, 0); dummy.scale.set(1, m.h, 1); dummy.updateMatrix(); mastMesh.setMatrixAt(i, dummy.matrix); });
          mastMesh.instanceMatrix.needsUpdate = true;
          scene.add(mastMesh);
        }
      }
      const awnMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05, emissive: 0x221018, emissiveIntensity: 0.5 }), Math.max(1, awnings.length));
      awnings.forEach((a, i) => {
        dummy.position.set(a.x, a.y, a.z); dummy.rotation.set(0, a.rot, 0.1); dummy.scale.set(a.w, 0.16, a.d); dummy.updateMatrix();
        awnMesh.setMatrixAt(i, dummy.matrix);
        col.setRGB(...awnM[i]); awnMesh.setColorAt(i, col);
      });
      awnMesh.instanceMatrix.needsUpdate = true; if (awnMesh.instanceColor) awnMesh.instanceColor.needsUpdate = true;
      scene.add(awnMesh);

      /* parked cars behind the barrier */
      const carParts = [];
      carParts.push(paint(place(toParts(new THREE.BoxGeometry(1.9, 0.72, 4.3)), 0, 0.72, 0), [1, 1, 1]));
      carParts.push(paint(place(toParts(new THREE.BoxGeometry(1.72, 0.62, 2.3)), 0, 1.34, -0.25), [0.82, 0.86, 0.95]));
      carParts.push(paint(place(toParts(new THREE.BoxGeometry(2.0, 0.3, 0.2)), 0, 0.6, 2.18), [1.2, 1.2, 1.1]));
      for (const wx of [-0.92, 0.92]) for (const wz of [-1.35, 1.35]) carParts.push(paint(place(toParts(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8)), wx, 0.34, wz, 0, 0, Math.PI / 2), [0.1, 0.1, 0.12]));
      const parkedGeo = mergeParts(carParts);
      const carCols = [[0.9, 0.24, 0.24], [0.22, 0.5, 0.9], [0.95, 0.72, 0.18], [0.85, 0.85, 0.9], [0.16, 0.72, 0.62], [0.62, 0.32, 0.86], [0.95, 0.42, 0.16]];
      const parked = [];
      for (let s = 42; s < L - 30; s += 62 + r() * 46) {
        const side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s);
        parked.push({ s, off: side * (hw + 6.1 + r() * 0.5), c: carCols[Math.floor(r() * carCols.length)] });
      }
      const parkedMesh = new THREE.InstancedMesh(parkedGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.5, envMapIntensity: 1.4 }), parked.length);
      parked.forEach((pk, i) => {
        const pt = surface(pk.s, pk.off, 0.02), h = course.heading(pk.s);
        dummy.position.copy(pt); dummy.rotation.set(0, h + (r() < 0.5 ? 0 : Math.PI), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        parkedMesh.setMatrixAt(i, dummy.matrix);
        col.setRGB(...pk.c); parkedMesh.setColorAt(i, col);
      });
      parkedMesh.instanceMatrix.needsUpdate = true; if (parkedMesh.instanceColor) parkedMesh.instanceColor.needsUpdate = true;
      parkedMesh.castShadow = true;
      scene.add(parkedMesh);

      /* crowd silhouettes along the barrier */
      const crowdParts = [];
      crowdParts.push(paint(place(toParts(new THREE.CylinderGeometry(0.24, 0.3, 1.05, 6, 1, true)), 0, 0.55, 0), [0.9, 0.9, 0.95]));
      crowdParts.push(paint(place(toParts(new THREE.SphereGeometry(0.2, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.75)), 0, 1.26, 0), [1.05, 0.95, 0.85]));
      const crowdGeo = mergeParts(crowdParts);
      const crowd = [];
      const crowdCols = [[0.24, 0.22, 0.4], [0.36, 0.24, 0.42], [0.2, 0.3, 0.46], [0.42, 0.3, 0.3], [0.28, 0.36, 0.34], [0.5, 0.42, 0.56]];
      for (let s = 30; s < L - 20; s += 46 + r() * 40) {
        const side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), n = 3 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) crowd.push({ s: s + (r() - 0.5) * 9, off: side * (hw + 4.45 + r() * 0.8), c: crowdCols[Math.floor(r() * crowdCols.length)], sc: 0.85 + r() * 0.35 });
      }
      const crowdMesh = new THREE.InstancedMesh(crowdGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 }), crowd.length);
      crowd.forEach((c, i) => {
        const pt = surface(c.s, c.off, 0), h = course.heading(c.s) + (r() - 0.5) * 1.2;
        dummy.position.copy(pt); dummy.rotation.set(0, h, 0); dummy.scale.setScalar(c.sc); dummy.updateMatrix();
        crowdMesh.setMatrixAt(i, dummy.matrix);
        col.setRGB(...c.c); crowdMesh.setColorAt(i, col);
      });
      crowdMesh.instanceMatrix.needsUpdate = true; if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
      scene.add(crowdMesh);

      /* overhead signs over the road */
      const frameParts = [];
      const metal = [0.14, 0.15, 0.24];
      for (const s of [L * 0.24, L * 0.56, L * 0.83]) {
        const hw = course.halfWidth(s), base = surface(s, 0, 0), h = course.heading(s);
        const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
        for (const sx of [-1, 1]) {
          const off = sx * (hw + 3.9), pt = surface(s, off, 0);
          frameParts.push(paint(place(toParts(new THREE.BoxGeometry(0.34, 7.4, 0.34)), pt.x, pt.y + 3.7, pt.z, 0, h, 0), metal));
        }
        frameParts.push(paint(place(toParts(new THREE.BoxGeometry(2 * hw + 8.4, 0.42, 0.5)), base.x, base.y + 7.3, base.z, 0, h, 0), metal));
        const tex = T.signs[Math.floor(r() * T.signs.length)];
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.2), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }));
        sign.position.set(base.x - fx * 0.3, base.y + 6.0, base.z - fz * 0.3);
        sign.rotation.y = h + Math.PI;
        scene.add(sign);
        addHalo(new THREE.Vector3(base.x, base.y + 6.0, base.z), 12, [1.0, 0.45, 0.75]);
      }
      scene.add(new THREE.Mesh(mergeParts(frameParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.8, envMapIntensity: 1.1 })));

      /* footbridge over the road */
      {
        const s = L * 0.4, hw = course.halfWidth(s), base = surface(s, 0, 0), h = course.heading(s);
        const parts = [];
        const c1 = [0.2, 0.2, 0.32], c2 = [0.32, 0.3, 0.46];
        parts.push(paint(place(toParts(new THREE.BoxGeometry(2 * hw + 14, 0.7, 4.4)), base.x, base.y + 8.1, base.z, 0, h, 0), c2));
        parts.push(paint(place(toParts(new THREE.BoxGeometry(2 * hw + 14, 0.9, 0.24)), base.x + Math.cos(h) * 0, base.y + 8.9, base.z, 0, h, 0), c1));
        for (const sx of [-1, 1]) {
          const off = sx * (hw + 5.6), pt = surface(s, off, 0);
          parts.push(paint(place(toParts(new THREE.BoxGeometry(1.5, 8.2, 2.2)), pt.x, pt.y + 4.1, pt.z, 0, h, 0), c1));
        }
        scene.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4, envMapIntensity: 0.8 })));
        const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * hw + 13, 0.16, 0.2), new THREE.MeshBasicMaterial({ color: 0xff3ea5, toneMapped: false }));
        strip.position.set(base.x + Math.sin(h) * -2.25, base.y + 7.62, base.z + Math.cos(h) * -2.25);
        strip.rotation.y = h;
        scene.add(strip);
      }
    }
  } else if (track === "desert") {
    /* canyon walls, mesas, rock arch over the road, cacti, scrub, rocks, dinosaurs, dust */
    const r = rng(5151);
    const strataCols = [[0.6, 0.26, 0.15], [0.78, 0.4, 0.21], [0.9, 0.62, 0.4], [0.68, 0.31, 0.17], [0.84, 0.5, 0.29], [0.95, 0.76, 0.54]];
    const strataAt = y => { const i = Math.floor((y + 100) / 3.4); const c = strataCols[((i % strataCols.length) + strataCols.length) % strataCols.length]; const f = 0.9 + 0.14 * Math.sin(y * 2.1) + 0.06 * Math.sin(y * 5.3); return [c[0] * f, c[1] * f, c[2] * f]; };
    const taken = [];
    const isFree = (x, z, rad) => { for (const t of taken) if (Math.hypot(x - t.x, z - t.z) < rad + t.r) return false; return true; };
    const otherRoad = (x, z, minOff) => Math.abs(course.nearest(x, z).offset) > minOff;
    function mesaGeo(x, y, z, rb, rt, h, sides, seed) {
      const g = toParts(new THREE.CylinderGeometry(rt, rb, h, sides, 4, false));
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), pz = pos.getZ(i), a = Math.atan2(pz, px), w = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 + seed * 2);
        pos.setX(i, px * w); pos.setZ(i, pz * w);
      }
      g.computeVertexNormals();
      const cols = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const yy = pos.getY(i) + h / 2;
        const c = strataAt(yy + seed * 2.3);
        const top = yy > h * 0.93 ? 1.12 : 1;
        cols[i * 3] = c[0] * top; cols[i * 3 + 1] = c[1] * top; cols[i * 3 + 2] = c[2] * top;
      }
      g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      g.translate(x, y + h / 2, z);
      return g;
    }
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true, envMapIntensity: 0.25 });
    const rockMatDS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true, envMapIntensity: 0.25, side: THREE.DoubleSide });

    /* canyon walls hugging the road on some stretches */
    const walls = [];
    const tryWall = (from, side) => {
      const len = 150;
      for (let k = 0; k <= len; k += 10) {
        const s = from + k, hw = course.halfWidth(s);
        if (Math.abs(course.curvature(s)) > 0.0085) return false;
        for (const lat of [12, 22, 34]) { const p = course.pointAt(s, side * (hw + lat)); if (!otherRoad(p.x, p.z, hw + 8)) return false; }
      }
      walls.push({ from, to: from + len, side, seed: from * 0.13 + side });
      return true;
    };
    for (let s = 70; s < L - 200 && walls.length < 2; s += 14) {
      const side = walls.length === 0 ? -1 : 1;
      if (walls.some(w => s < w.to + 70 && s + 150 > w.from - 70)) continue;
      tryWall(s, side);
    }
    {
      const parts = [];
      const spec = [[9.4, 0], [10.0, 2.9], [10.7, 5.6], [12.9, 6.0], [13.5, 9.0], [14.4, 12.0], [16.7, 12.4], [17.4, 15.6], [18.9, 18.8], [21.8, 19.3], [22.8, 22.4], [25.7, 25.9], [29.5, 27.6], [33, 25.6], [37, 20], [42, 12], [46.5, 0]];
      const prof = [];
      for (let i = 0; i < spec.length - 1; i++) {
        prof.push(spec[i]);
        const a = spec[i], b = spec[i + 1];
        if (Math.abs(b[1] - a[1]) > 1.5) prof.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      }
      prof.push(spec[spec.length - 1]);
      for (const w of walls) {
        const rings = [];
        const step = 6.5;
        for (let s = w.from; s <= w.to + 0.01; s += step) {
          const hw = course.halfWidth(s);
          const ring = [];
          const hf = 0.72 + 0.3 * Math.sin(s * 0.019 + w.seed) + 0.12 * Math.sin(s * 0.051 + w.seed * 2);
          for (let k = 0; k < prof.length; k++) {
            const [lat, hgt] = prof[k];
            const tall = clamp(hgt / 26, 0, 1);
            const wob = 1 + (0.1 + 0.16 * tall) * Math.sin(s * 0.043 + k * 0.9 + w.seed) + (0.05 + 0.1 * tall) * Math.sin(s * 0.11 + k * 1.7 + w.seed * 2) + 0.05 * Math.sin(s * 0.21 + k * 2.3);
            const off = w.side * (hw + 5.6 + lat * wob);
            const pt = course.pointAt(s, off);
            const base = groundY(pt.x, pt.z) - 1.4;
            ring.push(new THREE.Vector3(pt.x, base + hgt * hf * (k === 0 || k === prof.length - 1 ? 0.2 : 1), pt.z));
          }
          rings.push(ring);
        }
        const pos = [], colr = [], idx = [], K = prof.length;
        for (const ring of rings) for (const p of ring) { pos.push(p.x, p.y, p.z); const c = strataAt(p.y); colr.push(c[0], c[1], c[2]); }
        for (let ri = 0; ri < rings.length - 1; ri++) for (let k = 0; k < K - 1; k++) {
          const a = ri * K + k, b = a + 1, c = a + K, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        parts.push(g);
        for (let s = w.from; s <= w.to; s += 12) { const p = course.pointAt(s, w.side * (course.halfWidth(s) + 26)); taken.push({ x: p.x, z: p.z, r: 24 }); }
      }
      if (parts.length) {
        const wallMesh = new THREE.Mesh(mergeGeometries(parts, false), rockMatDS);
        wallMesh.castShadow = true; wallMesh.receiveShadow = true;
        scene.add(wallMesh);
      }
    }

    /* natural rock arch over the road */
    let archS = -1;
    {
      let sArch = -1;
      for (let s = L * 0.42; s < L * 0.86; s += 6) {
        let ok = true;
        for (let k = -36; k <= 36; k += 12) if (Math.abs(course.curvature(s + k)) > 0.0075) { ok = false; break; }
        if (ok && !walls.some(w => s > w.from - 50 && s < w.to + 50)) { sArch = s; break; }
      }
      archS = sArch;
      if (sArch >= 0) {
        const hw = course.halfWidth(sArch), base = surface(sArch, 0, 0), h = course.heading(sArch);
        const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
        const span = hw + 8.8, apex = 12.8, N = 20, RAD = 8;
        const curve = [];
        for (let i = 0; i <= N; i++) {
          const a = Math.PI * (1 - i / N);
          curve.push({ lat: Math.cos(a) * span, y: Math.pow(Math.max(0, Math.sin(a)), 0.66) * apex, r: 3.1 - 1.0 * Math.pow(Math.sin(a), 0.8) });
        }
        const pos = [], colr = [], idx = [];
        for (let i = 0; i <= N; i++) {
          const p = curve[i], prev = curve[Math.max(0, i - 1)], next = curve[Math.min(N, i + 1)];
          const tx = next.lat - prev.lat, ty = next.y - prev.y, tl = Math.hypot(tx, ty) || 1;
          const nx = -ty / tl, ny = tx / tl;
          const wob = 1 + 0.09 * Math.sin(i * 1.4 + 2.0);
          for (let k = 0; k < RAD; k++) {
            const a2 = (k / RAD) * Math.PI * 2;
            const dr = Math.cos(a2) * p.r * wob, dz = Math.sin(a2) * p.r * wob;
            const lat2 = p.lat + nx * dr, y2 = p.y + ny * dr;
            const x = base.x + rx * lat2 + fx * dz, z = base.z + rz * lat2 + fz * dz, y = base.y + y2;
            pos.push(x, y, z);
            const c = strataAt(y);
            colr.push(c[0], c[1], c[2]);
          }
        }
        for (let i = 0; i < N; i++) for (let k = 0; k < RAD; k++) {
          const a = i * RAD + k, b = i * RAD + (k + 1) % RAD, c = a + RAD, d = b + RAD;
          idx.push(a, c, b, b, c, d);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(colr, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        const archMesh = new THREE.Mesh(g, rockMatDS);
        archMesh.castShadow = true; archMesh.receiveShadow = true;
        scene.add(archMesh);
      }
    }

    /* mesas */
    const nearParts = [], farParts = [];
    let placedN = 0;
    for (let i = 0; i < 220 && placedN < 19; i++) {
      const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 30 + r() * 56);
      const pt = course.pointAt(s, off), rb = 8 + r() * 12, rad = rb * 1.15;
      if (!otherRoad(pt.x, pt.z, rad + 12) || !isFree(pt.x, pt.z, rad)) continue;
      taken.push({ x: pt.x, z: pt.z, r: rad });
      nearParts.push(mesaGeo(pt.x, groundY(pt.x, pt.z) - 1.5, pt.z, rb, rb * (0.5 + r() * 0.2), 14 + r() * 24, 8 + Math.floor(r() * 3), r() * 9));
      placedN++;
    }
    let placedF = 0;
    for (let i = 0; i < 140 && placedF < 12; i++) {
      const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 100 + r() * 110);
      const pt = course.pointAt(s, off), rb = 20 + r() * 22, rad = rb * 1.15;
      if (!otherRoad(pt.x, pt.z, rad + 12) || !isFree(pt.x, pt.z, rad)) continue;
      taken.push({ x: pt.x, z: pt.z, r: rad });
      farParts.push(mesaGeo(pt.x, groundY(pt.x, pt.z) - 2, pt.z, rb, rb * (0.45 + r() * 0.25), 28 + r() * 40, 9 + Math.floor(r() * 3), r() * 9));
      placedF++;
    }
    const nearRock = new THREE.Mesh(mergeParts(nearParts), rockMat);
    nearRock.castShadow = true; nearRock.receiveShadow = true;
    farMesh = new THREE.Mesh(mergeParts(farParts), rockMat);
    scene.add(nearRock, farMesh);

    /* cacti */
    {
      const parts = [];
      const g1 = [0.2, 0.44, 0.24], g2 = [0.28, 0.54, 0.3];
      parts.push(paint(place(toParts(new THREE.CylinderGeometry(0.3, 0.36, 3.6, 6, 1, true)), 0, 1.8, 0), g1));
      parts.push(paint(place(toParts(new THREE.SphereGeometry(0.3, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2)), 0, 3.6, 0), g2));
      for (const sx of [-1, 1]) {
        const hgt = sx > 0 ? 1.5 : 1.15;
        parts.push(paint(place(toParts(new THREE.CylinderGeometry(0.19, 0.22, 1.0, 5, 1, true)), sx * 0.62, 2.1, 0, 0, 0, Math.PI / 2), g1));
        parts.push(paint(place(toParts(new THREE.CylinderGeometry(0.19, 0.21, hgt, 5, 1, true)), sx * 1.1, 2.1 + hgt / 2, 0), g2));
        parts.push(paint(place(toParts(new THREE.SphereGeometry(0.19, 5, 3, 0, Math.PI * 2, 0, Math.PI / 2)), sx * 1.1, 2.1 + hgt, 0), g2));
      }
      const geo = mergeParts(parts);
      const list = [];
      for (let i = 0; i < 440 && list.length < 92; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 6.6 + r() * 22);
        const pt = course.pointAt(s, off);
        if (!otherRoad(pt.x, pt.z, hw + 5) || !isFree(pt.x, pt.z, 1.2)) continue;
        list.push({ x: pt.x, y: groundY(pt.x, pt.z), z: pt.z, sc: 0.7 + r() * 0.85, rot: r() * 6.28 });
      }
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 }), list.length);
      list.forEach((c, i) => { dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(0, c.rot, 0); dummy.scale.set(c.sc, c.sc * (0.9 + (i % 5) * 0.06), c.sc); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      scene.add(mesh);
    }

    /* scrub bushes near the edge */
    {
      const geo = new THREE.IcosahedronGeometry(1, 0);
      geo.computeVertexNormals();
      const list = [];
      const cols = [[0.52, 0.46, 0.24], [0.42, 0.5, 0.28], [0.66, 0.54, 0.3], [0.36, 0.42, 0.24]];
      for (let i = 0; i < 520 && list.length < 124; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 5.3 + r() * 15);
        const pt = course.pointAt(s, off);
        if (!otherRoad(pt.x, pt.z, hw + 4.6) || !isFree(pt.x, pt.z, 0.8)) continue;
        const sc = 0.5 + r() * 0.75;
        list.push({ x: pt.x, y: groundY(pt.x, pt.z) + sc * 0.28, z: pt.z, sc, rot: r() * 6.28, c: cols[Math.floor(r() * cols.length)] });
      }
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.02, flatShading: true }), list.length);
      list.forEach((c, i) => { dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(0, c.rot, 0); dummy.scale.set(c.sc * 1.35, c.sc * 0.75, c.sc * 1.15); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); col.setRGB(...c.c); mesh.setColorAt(i, col); });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    }

    /* rocks and boulders near the edge */
    {
      const geo = paint(toParts(new THREE.DodecahedronGeometry(1, 0)), [0.74, 0.4, 0.22]);
      geo.computeVertexNormals();
      const list = [];
      for (let i = 0; i < 560 && list.length < 150; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 5.4 + r() * 22);
        const pt = course.pointAt(s, off);
        if (!otherRoad(pt.x, pt.z, hw + 4.6) || !isFree(pt.x, pt.z, 1.0)) continue;
        const big = list.length % 9 === 0;
        const sc = big ? 1.5 + r() * 1.5 : 0.4 + r() * 1.3;
        list.push({ x: pt.x, y: groundY(pt.x, pt.z), z: pt.z, sc, rot: r() * 6.28, tilt: (r() - 0.5) * 0.6 });
      }
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, flatShading: true }), list.length);
      list.forEach((c, i) => { dummy.position.set(c.x, c.y + c.sc * 0.35, c.z); dummy.rotation.set(c.tilt, c.rot, c.tilt * 0.6); dummy.scale.set(c.sc * 1.2, c.sc * 0.8, c.sc); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      scene.add(mesh);
    }

    /* dinosaurs: two long-necks and a three-horned one behind the barrier */
    {
      const BACK = [0.27, 0.36, 0.24], BELLY = [0.58, 0.52, 0.34], DARK = [0.17, 0.25, 0.2], STRIPE = [0.4, 0.46, 0.22], HORN = [0.9, 0.84, 0.66], FRILL = [0.62, 0.3, 0.18], EYE = [0.04, 0.04, 0.06];
      const ell = (parts, c, rx, ry, rz, x, y, z, seg = 12) => parts.push(paint(place(toParts(new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4))), x, y, z, 0, 0, 0, rx, ry, rz), c));
      const joint = (parts, p, rr, c) => ell(parts, c, rr, rr, rr, p[0], p[1], p[2], 9);
      const chain = (parts, pts, radii, c, sides = 9) => {
        for (let i = 0; i < pts.length - 1; i++) limb(parts, pts[i], pts[i + 1], radii[i], radii[i + 1], c, sides);
        for (let i = 0; i < pts.length; i++) joint(parts, pts[i], radii[i] * 0.99, c);
      };
      function sauBodyGeo() {
        const p = [];
        ell(p, BACK, 2.3, 2.05, 4.5, 0, 5.3, 0, 14);
        ell(p, BELLY, 2.05, 1.45, 3.9, 0, 4.45, 0.1, 12);
        ell(p, BACK, 1.85, 1.75, 1.8, 0, 5.6, 2.9, 12);
        ell(p, BACK, 1.8, 1.7, 1.8, 0, 5.35, -2.9, 12);
        for (let i = 0; i < 6; i++) ell(p, STRIPE, 0.95 - Math.abs(i - 2.5) * 0.12, 0.3, 0.62, 0, 7.18 - Math.abs(i - 2.5) * 0.06, 2.6 - i * 1.05, 8);
        return mergeParts(p);
      }
      function sauNeckGeo() {
        const p = [];
        chain(p, [[0, 0, 0], [0, 1.0, 0.4], [0, 2.3, 0.8], [0, 3.6, 1.1], [0, 4.8, 1.4], [0, 5.5, 1.75]], [1.25, 1.05, 0.9, 0.76, 0.66, 0.58], BACK, 10);
        ell(p, BACK, 0.62, 0.5, 1.0, 0, 5.62, 2.2, 10);
        ell(p, BACK, 0.44, 0.34, 0.56, 0, 5.5, 3.0, 9);
        for (const sx of [-1, 1]) ell(p, EYE, 0.1, 0.1, 0.1, sx * 0.42, 5.75, 2.35, 7);
        for (let i = 0; i < 3; i++) ell(p, STRIPE, 0.3, 0.16, 0.42, 0, 5.9, 1.9 - i * 0.55, 7);
        return mergeParts(p);
      }
      function sauTailGeo() {
        const p = [];
        chain(p, [[0, 0, 0], [0, -0.3, -1.4], [0, -0.8, -3.0], [0, -1.4, -4.6], [0, -2.1, -6.2], [0, -2.7, -7.6]], [1.4, 1.15, 0.88, 0.62, 0.36, 0.08], BACK, 9);
        for (let i = 0; i < 3; i++) ell(p, STRIPE, 0.72 - i * 0.16, 0.2, 0.34, 0, 0.82 - i * 0.42, -1.6 - i * 1.5, 7);
        return mergeParts(p);
      }
      function sauLegGeo() {
        const p = [];
        ell(p, BACK, 0.98, 0.98, 0.98, 0, 0, 0, 9);
        limb(p, [0, 0, 0], [0, -2.3, 0.1], 0.95, 0.72, BACK, 9);
        joint(p, [0, -2.3, 0.1], 0.74, BACK);
        limb(p, [0, -2.3, 0.1], [0, -4.15, 0.05], 0.7, 0.56, DARK, 9);
        ell(p, DARK, 0.8, 0.42, 0.92, 0, -4.45, 0.18, 9);
        return mergeParts(p);
      }
      function triBodyGeo() {
        const p = [];
        ell(p, BACK, 1.95, 1.7, 3.0, 0, 3.05, 0, 13);
        ell(p, BELLY, 1.75, 1.2, 2.6, 0, 2.35, 0, 11);
        ell(p, BACK, 1.7, 1.55, 1.7, 0, 3.3, 1.55, 11);
        for (let i = 0; i < 4; i++) ell(p, STRIPE, 0.8 - i * 0.12, 0.24, 0.5, 0, 4.62 - i * 0.05, 1.6 - i * 0.95, 8);
        return mergeParts(p);
      }
      function triHeadGeo() {
        const p = [];
        ell(p, BACK, 0.95, 0.82, 1.05, 0, 0.15, 0.55, 11);
        ell(p, FRILL, 1.72, 1.5, 0.4, 0, 0.95, -0.35, 12);
        for (let k = 0; k < 7; k++) { const a = Math.PI * (0.12 + 0.76 * k / 6); ell(p, HORN, 0.26, 0.26, 0.2, Math.cos(a) * 1.68, 0.95 + Math.sin(a) * 1.45, -0.42, 6); }
        ell(p, HORN, 0.5, 0.34, 0.62, 0, -0.18, 1.42, 8);
        limb(p, [-0.56, 0.55, 0.95], [-0.66, 1.65, 2.15], 0.2, 0.05, HORN, 8);
        limb(p, [0.56, 0.55, 0.95], [0.66, 1.65, 2.15], 0.2, 0.05, HORN, 8);
        limb(p, [0, 0.42, 1.45], [0, 1.0, 1.95], 0.17, 0.04, HORN, 7);
        for (const sx of [-1, 1]) ell(p, EYE, 0.1, 0.1, 0.1, sx * 0.72, 0.32, 1.05, 7);
        return mergeParts(p);
      }
      function triLegGeo() {
        const p = [];
        ell(p, BACK, 0.8, 0.8, 0.8, 0, 0, 0, 8);
        limb(p, [0, 0, 0], [0, -1.35, 0], 0.78, 0.6, BACK, 9);
        joint(p, [0, -1.35, 0], 0.62, BACK);
        limb(p, [0, -1.35, 0], [0, -2.45, 0], 0.58, 0.48, DARK, 9);
        ell(p, DARK, 0.7, 0.34, 0.78, 0, -2.68, 0.1, 8);
        return mergeParts(p);
      }
      function triTailGeo() {
        const p = [];
        chain(p, [[0, 0, 0], [0, -0.35, -1.1], [0, -0.95, -2.3], [0, -1.5, -3.4]], [0.9, 0.68, 0.42, 0.08], BACK, 8);
        return mergeParts(p);
      }
      const spots = [];
      const findSpot = (minOff, maxOff, radius, gap) => {
        for (let i = 0; i < 260; i++) {
          const s = r() * L, side = spots.length % 2 ? 1 : -1, hw = course.halfWidth(s), off = side * (hw + minOff + r() * (maxOff - minOff));
          const pt = course.pointAt(s, off);
          let ok = Math.abs(course.curvature(s)) < 0.012 && otherRoad(pt.x, pt.z, hw + 10) && isFree(pt.x, pt.z, radius);
          for (const w of walls) if (s > w.from - 30 && s < w.to + 30) ok = false;
          if (!ok) continue;
          for (let k = -34; k <= 34; k += 10) { const p2 = course.pointAt(s + k, side * (course.halfWidth(s + k) + minOff)); if (!otherRoad(p2.x, p2.z, course.halfWidth(s + k) + 7)) { ok = false; break; } }
          if (!ok) continue;
          if (spots.some(o => Math.abs(o.s - s) < gap)) continue;
          spots.push({ s, off, side, radius });
          taken.push({ x: pt.x, z: pt.z, r: radius });
          return spots[spots.length - 1];
        }
        return null;
      };
      const graze = findSpot(13, 15.5, 6, 120);
      const walk1 = findSpot(22, 28, 8, 110);
      const walk2 = findSpot(14.5, 18.5, 6, 110);
      themeInfo = { walls: walls.map(w => ({ from: w.from, to: w.to, side: w.side })), arch: archS, dinos: spots.map(sp => ({ s: sp.s, off: sp.off, side: sp.side })) };
      const sau = [graze, walk1].filter(Boolean);
      const tri = walk2 ? [walk2] : [];
      const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
      const mkInst = (geo, n) => { if (!n) return null; const m = new THREE.InstancedMesh(geo, skinMat, n); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
      const sauBodyM = mkInst(sauBodyGeo(), sau.length), sauNeckM = mkInst(sauNeckGeo(), sau.length), sauTailM = mkInst(sauTailGeo(), sau.length), sauLegM = mkInst(sauLegGeo(), sau.length * 4);
      const triBodyM = mkInst(triBodyGeo(), tri.length), triHeadM = mkInst(triHeadGeo(), tri.length), triTailM = mkInst(triTailGeo(), tri.length), triLegM = mkInst(triLegGeo(), tri.length * 4);
      const dinos = [];
      sau.forEach((sp, i) => dinos.push({ kind: "sau", sp, ph: i * 2.1, graze: sp === graze, dir: i === 1 ? 1 : -1, speed: i === 1 ? 1.15 : 0, scale: sp === graze ? 1.18 : 1.12, i }));
      tri.forEach((sp, i) => dinos.push({ kind: "tri", sp, ph: 1.3, graze: false, dir: -1, speed: 1.5, scale: 1.05, i }));
      const baseM = new THREE.Matrix4(), locM = new THREE.Matrix4(), outM = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), vec = new THREE.Vector3(), scl = new THREE.Vector3();
      const compose = (m, x, y, z, rx, ry, rz, s) => { eul.set(rx, ry, rz, "YXZ"); quat.setFromEuler(eul); vec.set(x, y, z); scl.set(s, s, s); m.compose(vec, quat, scl); return m; };
      themeUpdate = (dt, time) => {
        for (const d of dinos) {
          const sp = d.sp, sNow = sp.s + d.dir * d.speed * time;
          const pt = course.pointAt(sNow, sp.off), y = groundY(pt.x, pt.z);
          const hd = d.graze ? course.heading(sNow) + (sp.side > 0 ? -Math.PI / 2 : Math.PI / 2) : course.heading(sNow) + (d.dir < 0 ? Math.PI : 0);
          const stride = d.kind === "sau" ? 1.5 : 2.1, walk = d.speed > 0 ? 1 : 0;
          const bob = walk ? Math.abs(Math.sin(time * stride + d.ph)) * 0.1 : 0;
          compose(baseM, pt.x, y + bob, pt.z, 0, hd + (d.kind === "sau" ? 0 : Math.sin(time * 0.4 + d.ph) * 0.06), 0, d.scale);
          if (d.kind === "sau") {
            outM.multiplyMatrices(baseM, locM.identity()); sauBodyM.setMatrixAt(d.i, outM);
            const pitch = d.graze ? 1.22 + Math.sin(time * 0.5 + d.ph) * 0.07 : -0.1 + Math.sin(time * 0.45 + d.ph) * 0.08;
            compose(locM, 0, d.graze ? 6.2 : 6.55, 3.6, pitch, Math.sin(time * 0.38 + d.ph) * 0.22, Math.sin(time * 0.3 + d.ph) * 0.06, 1);
            outM.multiplyMatrices(baseM, locM); sauNeckM.setMatrixAt(d.i, outM);
            compose(locM, 0, 5.5, -4.0, 0.06 + Math.sin(time * 0.6 + d.ph) * 0.06, Math.sin(time * 0.85 + d.ph) * 0.3, 0, 1);
            outM.multiplyMatrices(baseM, locM); sauTailM.setMatrixAt(d.i, outM);
            const hips = [[-1.32, 4.95, 2.55], [1.32, 4.95, 2.55], [-1.35, 4.9, -2.55], [1.35, 4.9, -2.55]];
            for (let w = 0; w < 4; w++) {
              const swing = walk ? Math.sin(time * stride + d.ph + (w === 0 || w === 3 ? 0 : Math.PI)) * 0.34 : 0;
              compose(locM, hips[w][0], hips[w][1], hips[w][2], swing, 0, 0, 1);
              outM.multiplyMatrices(baseM, locM); sauLegM.setMatrixAt(d.i * 4 + w, outM);
            }
          } else {
            outM.multiplyMatrices(baseM, locM.identity()); triBodyM.setMatrixAt(d.i, outM);
            compose(locM, 0, 3.55, 2.75, Math.sin(time * 0.7 + d.ph) * 0.08 - 0.05, Math.sin(time * 0.55 + d.ph) * 0.22, 0, 1);
            outM.multiplyMatrices(baseM, locM); triHeadM.setMatrixAt(d.i, outM);
            compose(locM, 0, 3.1, -2.75, 0.08 + Math.sin(time * 0.6 + d.ph) * 0.07, Math.sin(time * 0.8 + d.ph) * 0.3, 0, 1);
            outM.multiplyMatrices(baseM, locM); triTailM.setMatrixAt(d.i, outM);
            const hips = [[-1.05, 2.95, 1.55], [1.05, 2.95, 1.55], [-1.08, 2.9, -1.55], [1.08, 2.9, -1.55]];
            for (let w = 0; w < 4; w++) {
              const swing = walk ? Math.sin(time * stride + d.ph + (w === 0 || w === 3 ? 0 : Math.PI)) * 0.36 : 0;
              compose(locM, hips[w][0], hips[w][1], hips[w][2], swing, 0, 0, 1);
              outM.multiplyMatrices(baseM, locM); triLegM.setMatrixAt(d.i * 4 + w, outM);
            }
          }
        }
        for (const m of [sauBodyM, sauNeckM, sauTailM, sauLegM, triBodyM, triHeadM, triTailM, triLegM]) if (m) m.instanceMatrix.needsUpdate = true;
      };
    }

    /* soft dust motes */
    {
      const DN = 120, dpos = new Float32Array(DN * 3), dcol = new Float32Array(DN * 3);
      for (let i = 0; i < DN; i++) { dpos[i * 3] = (r() - 0.5) * 100; dpos[i * 3 + 1] = r() * 11; dpos[i * 3 + 2] = (r() - 0.5) * 100; const w = 0.8 + r() * 0.2; dcol[i * 3] = 1.0 * w; dcol[i * 3 + 1] = 0.84 * w; dcol[i * 3 + 2] = 0.62 * w; }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
      dg.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
      const dm = new THREE.PointsMaterial({ size: 1.3, map: T.soft, vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, sizeAttenuation: true, alphaTest: 0.01 });
      const dust = new THREE.Points(dg, dm);
      dust.frustumCulled = false;
      scene.add(dust);
      const prevUpdate = themeUpdate;
      themeUpdate = (dt, time, p) => {
        if (prevUpdate) prevUpdate(dt, time, p);
        const arr = dg.attributes.position.array;
        for (let i = 0; i < DN; i++) {
          let x = arr[i * 3] + dt * (2.2 + (i % 5) * 0.35), z = arr[i * 3 + 2] + dt * 0.5;
          if (x > p.x + 50) x -= 100; if (x < p.x - 50) x += 100;
          if (z > p.z + 50) z -= 100; if (z < p.z - 50) z += 100;
          arr[i * 3] = x; arr[i * 3 + 2] = z;
          arr[i * 3 + 1] = p.y + 1.2 + ((i * 37) % 11) * 0.85 + Math.sin(time * 0.6 + i) * 0.3;
        }
        dg.attributes.position.needsUpdate = true;
      };
    }
    var applySignVisibility = () => {};
  } else {
    /* space: planet, rings, crystals, asteroids, rails, arches, motes */
    const r = rng(3311);
    /* main straight: longest low-curvature stretch, used for the planet view and the passing ship */
    const mainStraight = (() => {
      let best = { from: 0, to: 0 };
      let start = -1;
      for (let s = 0; s <= L; s += 4) {
        const flat = Math.abs(course.curvature(s % L)) < 0.006;
        if (flat && start < 0) start = s;
        if ((!flat || s >= L) && start >= 0) { if (s - start > best.to - best.from) best = { from: start, to: Math.min(L, s) }; start = -1; }
      }
      const mid = (best.from + best.to) / 2;
      const pt = course.pointAt(mid, 0), h = course.heading(mid);
      return { s: mid, x: pt.x, y: pt.y, z: pt.z, h, dx: Math.sin(h), dz: Math.cos(h), rx: Math.cos(h), rz: -Math.sin(h), len: best.to - best.from };
    })();

    /* planet with rings ahead on the main straight */
    {
      const sunDir = new THREE.Vector3(-0.78, 0.46, 0.34).normalize();
      const PR = 118;
      const pg = new THREE.SphereGeometry(PR, 48, 28);
      const pos = pg.attributes.position, cols = new Float32Array(pos.count * 3), nrm = pg.attributes.normal;
      const bands = [[0.9, 0.62, 0.4], [0.98, 0.82, 0.56], [0.74, 0.46, 0.48], [0.94, 0.72, 0.46], [0.6, 0.42, 0.64]];
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) / PR, b = Math.sin(y * 9.5 + 0.6) * 0.5 + 0.5, bi = Math.min(bands.length - 1, Math.floor(b * bands.length));
        const c = bands[bi], shade = 0.3 + 0.9 * Math.max(0, nrm.getX(i) * sunDir.x + nrm.getY(i) * sunDir.y + nrm.getZ(i) * sunDir.z);
        cols[i * 3] = c[0] * shade; cols[i * 3 + 1] = c[1] * shade; cols[i * 3 + 2] = c[2] * shade;
      }
      pg.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      const planet = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
      planet.position.set(mainStraight.x + mainStraight.dx * 590, mainStraight.y + 158, mainStraight.z + mainStraight.dz * 590);
      scene.add(planet);
      const rc = document.createElement("canvas"); rc.width = 256; rc.height = 8;
      const rg = rc.getContext("2d");
      rg.clearRect(0, 0, 256, 8);
      for (let i = 0; i < 256; i++) {
        const t = i / 256, a = 0.25 + 0.55 * Math.abs(Math.sin(t * 23 + 0.4)) * (0.5 + 0.5 * Math.sin(t * 7.3));
        rg.fillStyle = `rgba(${Math.round(230 + 25 * Math.sin(t * 11))},${Math.round(196 + 30 * Math.sin(t * 9 + 1))},${Math.round(150 + 40 * Math.sin(t * 13 + 2))},${a.toFixed(3)})`;
        rg.fillRect(i, 0, 1, 8);
      }
      const rt = new THREE.CanvasTexture(rc);
      rt.colorSpace = THREE.SRGBColorSpace;
      const ring = new THREE.Mesh(new THREE.RingGeometry(148, 238, 96, 1), new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      ring.position.copy(planet.position);
      ring.rotation.set(-Math.PI / 2 + 0.1, 0, 0.34);
      scene.add(ring);
      const ring2 = new THREE.Mesh(new THREE.RingGeometry(248, 282, 96, 1), new THREE.MeshBasicMaterial({ color: 0x9a7ad8, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      ring2.position.copy(planet.position); ring2.rotation.copy(ring.rotation);
      scene.add(ring2);
      /* small moon */
      const mg = new THREE.SphereGeometry(20, 24, 16);
      const mc = new Float32Array(mg.attributes.position.count * 3), mn = mg.attributes.normal;
      for (let i = 0; i < mg.attributes.position.count; i++) { const s = 0.25 + 0.8 * Math.max(0, mn.getX(i) * sunDir.x + mn.getY(i) * sunDir.y + mn.getZ(i) * sunDir.z); mc[i * 3] = 0.72 * s; mc[i * 3 + 1] = 0.74 * s; mc[i * 3 + 2] = 0.86 * s; }
      mg.setAttribute("color", new THREE.BufferAttribute(mc, 3));
      const moon = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
      const d2 = new THREE.Vector3(-0.62, 0.42, 0.66).normalize();
      moon.position.set(mainStraight.x - mainStraight.dx * 380 + mainStraight.rx * 300, mainStraight.y + 170, mainStraight.z - mainStraight.dz * 380 + mainStraight.rz * 300);
      scene.add(moon);
    }

    /* a spaceship that sweeps past the main straight every few seconds */
    const ship = new THREE.Group();
    let shipGlow = null;
    {
      const hull = [];
      const ell = (c, rx, ry, rz, x, y, z, seg = 12) => hull.push(paint(place(toParts(new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4))), x, y, z, 0, 0, 0, rx, ry, rz), c));
      const hullC = [0.72, 0.76, 0.96], darkC = [0.24, 0.26, 0.42], accentC = [0.3, 1.05, 1.2];
      ell(hullC, 1.25, 0.6, 4.8, 0, 0, 0, 12);
      ell(hullC, 0.85, 0.45, 2.0, 0, 0.28, 2.3, 10);
      ell([0.16, 0.36, 0.62], 0.62, 0.36, 1.35, 0, 0.42, 2.0, 10);
      hull.push(paint(place(toParts(new THREE.BoxGeometry(6.4, 0.14, 1.9)), 0, -0.08, -1.35, 0, 0, 0), hullC));
      hull.push(paint(place(toParts(new THREE.BoxGeometry(0.9, 0.12, 1.5)), 2.9, 0.12, -1.75, 0.1, 0.3, -0.16), accentC));
      hull.push(paint(place(toParts(new THREE.BoxGeometry(0.9, 0.12, 1.5)), -2.9, 0.12, -1.75, 0.1, -0.3, 0.16), accentC));
      for (const sx of [-1, 1]) {
        hull.push(paint(place(toParts(new THREE.BoxGeometry(0.14, 1.25, 1.5)), sx * 1.0, 0.72, -2.9, -0.3, 0, 0), darkC));
        hull.push(paint(place(toParts(new THREE.CylinderGeometry(0.42, 0.5, 1.3, 10)), sx * 0.85, -0.02, -4.4, Math.PI / 2, 0, 0), darkC));
      }
      const hullMesh = new THREE.Mesh(mergeParts(hull), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.65, envMapIntensity: 1.3 }));
      hullMesh.frustumCulled = false;
      ship.add(hullMesh);
      const gl = [];
      for (const sx of [-1, 1]) {
        gl.push(paint(place(toParts(new THREE.SphereGeometry(1, 8, 6)), sx * 0.85, -0.02, -5.15, 0, 0, 0, 0.42, 0.42, 0.95), [0.7, 1.7, 2.2]));
        const trail = new THREE.ConeGeometry(0.34, 5.5, 8, 1, true);
        trail.rotateX(-Math.PI / 2);
        trail.translate(sx * 0.85, -0.02, -8.1);
        gl.push(paint(toParts(trail), [0.32, 1.0, 1.5]));
      }
      shipGlow = new THREE.Mesh(mergeParts(gl), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
      shipGlow.frustumCulled = false;
      ship.add(shipGlow);
      ship.visible = false; ship.name = "ship";
      scene.add(ship);
    }

    /* lit road studs along both edges and the lane centre */
    {
      const spots = [];
      for (let s = 3; s < L; s += 5) for (const side of [-1, 1]) spots.push({ s, off: side * (course.halfWidth(s) - 0.3), c: side > 0 ? [0.5, 2.1, 2.5] : [2.1, 0.7, 2.5] });
      for (let s = 5; s < L; s += 10) spots.push({ s, off: 0, c: [2.1, 2.1, 2.4] });
      const geo = new THREE.OctahedronGeometry(1, 0);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length);
      mesh.frustumCulled = false;
      spots.forEach((c, i) => {
        const pt = surface(c.s, c.off, 0.055);
        dummy.position.copy(pt); dummy.rotation.set(0, course.heading(c.s), 0); dummy.scale.set(0.14, 0.085, 0.26); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        col.setRGB(c.c[0], c.c[1], c.c[2]); mesh.setColorAt(i, col);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    }

    /* crystals */
    {
      const parts = [];
      parts.push(paint(place(toParts(new THREE.ConeGeometry(0.52, 2.7, 6)), 0, 1.35, 0), [0.55, 0.95, 1.0]));
      parts.push(paint(place(toParts(new THREE.ConeGeometry(0.52, 1.3, 6)), 0, -0.65, 0, Math.PI, 0, 0), [0.4, 0.8, 0.95]));
      const geo = mergeParts(parts);
      const list = [];
      for (let i = 0; i < 320 && list.length < 84; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 9.2 + r() * 38);
        const pt = course.pointAt(s, off);
        if (!clearOfTrack(pt.x, pt.z, 1.4)) continue;
        list.push({ x: pt.x, y: groundY(pt.x, pt.z), z: pt.z, sc: 0.8 + r() * 2.2, tilt: (r() - 0.5) * 0.7, rot: r() * 6.28, hue: r() });
      }
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), list.length);
      list.forEach((c, i) => {
        dummy.position.set(c.x, c.y + c.sc * 0.6, c.z); dummy.rotation.set(c.tilt, c.rot, c.tilt * 0.7); dummy.scale.setScalar(c.sc); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        if (c.hue < 0.55) col.setRGB(0.3, 0.95, 1.15); else if (c.hue < 0.85) col.setRGB(0.85, 0.5, 1.2); else col.setRGB(0.95, 0.95, 1.1);
        mesh.setColorAt(i, col);
        if (i % 3 === 0) addHalo(new THREE.Vector3(c.x, c.y + c.sc * 2.2, c.z), 3.2 + c.sc, c.hue < 0.55 ? [0.25, 0.85, 1.1] : [0.75, 0.4, 1.1]);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      /* big crystals further out */
      const big = [];
      for (let i = 0; i < 200 && big.length < 12; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 30 + r() * 55);
        const pt = course.pointAt(s, off);
        if (!clearOfTrack(pt.x, pt.z, 4)) continue;
        big.push({ x: pt.x, y: groundY(pt.x, pt.z), z: pt.z, sc: 3.4 + r() * 3.6, tilt: (r() - 0.5) * 0.9, rot: r() * 6.28, hue: r() });
      }
      const bigMesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), big.length);
      big.forEach((c, i) => {
        dummy.position.set(c.x, c.y + c.sc * 0.8, c.z); dummy.rotation.set(c.tilt, c.rot, c.tilt * 0.6); dummy.scale.setScalar(c.sc); dummy.updateMatrix();
        bigMesh.setMatrixAt(i, dummy.matrix);
        if (c.hue < 0.5) col.setRGB(0.3, 0.9, 1.15); else col.setRGB(0.85, 0.45, 1.2);
        bigMesh.setColorAt(i, col);
        addHalo(new THREE.Vector3(c.x, c.y + c.sc * 2.6, c.z), 8 + c.sc * 2, c.hue < 0.5 ? [0.22, 0.8, 1.05] : [0.72, 0.38, 1.05]);
      });
      bigMesh.instanceMatrix.needsUpdate = true; if (bigMesh.instanceColor) bigMesh.instanceColor.needsUpdate = true;
      scene.add(bigMesh);
    }

    /* asteroids */
    {
      const geo = paint(toParts(new THREE.IcosahedronGeometry(1.4, 0)), [0.32, 0.3, 0.46]);
      geo.computeVertexNormals();
      const list = [];
      for (let i = 0; i < 60; i++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, hw = course.halfWidth(s), off = side * (hw + 22 + r() * 80);
        const pt = course.pointAt(s, off);
        if (!clearOfTrack(pt.x, pt.z, 3)) continue;
        list.push({ x: pt.x, y: groundY(pt.x, pt.z) + 8 + r() * 26, z: pt.z, sc: 0.7 + r() * 2.6, rot: r() * 6.28 });
      }
      midMesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.15, flatShading: true }), list.length);
      list.forEach((c, i) => { dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.rot, c.rot * 1.3, c.rot * 0.7); dummy.scale.set(c.sc, c.sc * 0.8, c.sc * 1.1); dummy.updateMatrix(); midMesh.setMatrixAt(i, dummy.matrix); });
      midMesh.instanceMatrix.needsUpdate = true;
      scene.add(midMesh);
    }

    /* rails: posts + low walls already; add posts */
    {
      const hw0 = course.halfWidth(0);
      const list = [];
      for (let s = 4; s < L; s += 9) for (const side of [-1, 1]) list.push({ s, side });
      const geo = paint(place(toParts(new THREE.BoxGeometry(0.16, 1.14, 0.16)), 0, 0.57, 0), [0.36, 0.38, 0.58]);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.8, envMapIntensity: 1.1 }), list.length);
      list.forEach((c, i) => {
        const pt = surface(c.s, c.side * (course.halfWidth(c.s) + 3.62), 0);
        dummy.position.copy(pt); dummy.rotation.set(0, course.heading(c.s), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
    }

    /* ring-station arches over the road */
    {
      const parts = [];
      for (const sF of [0.27, 0.63]) {
        const s = L * sF, hw = course.halfWidth(s), base = surface(s, 0, 0), h = course.heading(s);
        const tor = toParts(new THREE.TorusGeometry(hw + 5.6, 0.42, 8, 30, Math.PI));
        tor.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(base.x, base.y - 0.2, base.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, h, 0)), new THREE.Vector3(1, 1, 1)));
        parts.push(paint(tor, [0.3, 1.15, 1.4]));
      }
      const mesh = new THREE.Mesh(mergeParts(parts), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
      scene.add(mesh);
      for (const sF of [0.27, 0.63]) {
        const s = L * sF, hw = course.halfWidth(s), base = surface(s, 0, 0);
        for (const sx of [-1, 1]) addHalo(new THREE.Vector3(base.x + Math.cos(course.heading(s)) * sx * (hw + 5.6), base.y + 0.6, base.z - Math.sin(course.heading(s)) * sx * (hw + 5.6)), 7, [0.3, 0.95, 1.2]);
      }
    }

    /* glowing motes */
    {
      const DN = 150, dpos = new Float32Array(DN * 3), dcol = new Float32Array(DN * 3);
      for (let i = 0; i < DN; i++) { dpos[i * 3] = (r() - 0.5) * 110; dpos[i * 3 + 1] = r() * 16; dpos[i * 3 + 2] = (r() - 0.5) * 110; const cyan = r() < 0.6; dcol[i * 3] = cyan ? 0.25 : 0.8; dcol[i * 3 + 1] = cyan ? 0.85 : 0.4; dcol[i * 3 + 2] = 1.0; }
      const dg = new THREE.BufferGeometry();
      dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
      dg.setAttribute("color", new THREE.BufferAttribute(dcol, 3));
      const dm = new THREE.PointsMaterial({ size: 0.6, map: T.soft, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, alphaTest: 0.01 });
      const motes = new THREE.Points(dg, dm);
      motes.frustumCulled = false;
      scene.add(motes);
      themeUpdate = (dt, time, p) => {
        const arr = dg.attributes.position.array;
        for (let i = 0; i < DN; i++) {
          let x = arr[i * 3], y = arr[i * 3 + 1] + dt * (0.5 + (i % 4) * 0.25), z = arr[i * 3 + 2];
          if (y > p.y + 18) y -= 18; if (y < p.y - 2) y += 20;
          if (x > p.x + 55) x -= 110; if (x < p.x - 55) x += 110;
          if (z > p.z + 55) z -= 110; if (z < p.z - 55) z += 110;
          arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z;
        }
        dg.attributes.position.needsUpdate = true;
        const T0 = 10, cyc = (time + 0.9) % T0, u = cyc / T0;
        if (u < 0.5) {
          const t = u / 0.5;
          const sS = mainStraight.s + 250 - t * 420;
          const off = 15 + Math.sin(t * Math.PI) * 4;
          const pt = course.pointAt(sS, off);
          ship.visible = true;
          ship.position.set(pt.x, course.elevation(sS) + 15 + Math.sin(t * Math.PI) * 4, pt.z);
          ship.rotation.order = "YXZ";
          ship.rotation.set(-0.06, mainStraight.h + Math.PI, 0.3 * Math.sin(t * Math.PI * 1.3) + 0.16);
          ship.scale.setScalar(1.7);
          if (shipGlow) shipGlow.material.opacity = 0.65 + 0.25 * Math.sin(time * 30);
        } else ship.visible = false;
      };
    }
    var applySignVisibility = () => {};
  }

  /* ---------- chevrons at tight bends ---------- */
  {
    const groups = [];
    let cur = null;
    for (let i = 0; i < N; i++) {
      const k = S.ks[i];
      if (Math.abs(k) > 0.021) {
        if (cur && Math.sign(cur.sign) === Math.sign(k) && i - cur.to <= 4) cur.to = i;
        else { if (cur && cur.to - cur.from >= 4) groups.push(cur); cur = { from: i, to: i, sign: Math.sign(k) }; }
      } else if (cur && i - cur.to > 4) { if (cur.to - cur.from >= 4) groups.push(cur); cur = null; }
    }
    if (cur && cur.to - cur.from >= 4) groups.push(cur);
    const list = [];
    for (const g of groups) {
      for (const f of [0.15, 0.42, 0.7, 0.95]) {
        const i = Math.round(mix(g.from, g.to, f)), s = i * ds;
        list.push({ s: s - 5, side: -g.sign, sign: g.sign });
      }
    }
    if (list.length) {
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: T.chevron, toneMapped: false, side: THREE.DoubleSide }), list.length);
      mesh.frustumCulled = false;
      list.forEach((c, i) => {
        const hw = course.halfWidth(c.s), p = surface(c.s, c.side * (hw + 3.1), 1.55), h = course.heading(c.s);
        dummy.position.copy(p); dummy.rotation.set(0, h + Math.PI + c.side * -0.25, 0); dummy.scale.set(c.sign > 0 ? -1 : 1, 1, 1); dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        addHalo(p, 3.0, [1.0, 0.82, 0.25]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    }
  }

  /* ---------- gantry ---------- */
  const startLightMats = [];
  {
    const g = new THREE.Group();
    const hw = course.halfWidth(0), base = surface(0, 0, 0), h0 = course.heading(0);
    g.position.set(base.x, base.y, base.z);
    g.rotation.y = h0;
    const metalParts = [];
    const mc = [0.16, 0.17, 0.26];
    const add = (w, h, d, x, y, z, c = mc) => metalParts.push(paint(place(toParts(new THREE.BoxGeometry(w, h, d)), x, y, z), c));
    for (const sx of [-1, 1]) {
      add(0.55, 6.9, 0.55, sx * (hw + 1.5), 3.45, 0);
      add(0.12, 6.4, 0.12, sx * (hw + 1.22), 3.4, 0.22, sx > 0 ? [0.1, 0.9, 1.05] : [1.05, 0.22, 0.65]);
    }
    add(2 * hw + 3.6, 0.72, 0.6, 0, 6.85, 0);
    add(2 * hw + 3.2, 0.12, 0.16, 0, 6.44, 0.36, track === "space" ? [0.2, 0.85, 1.05] : track === "desert" ? [1.0, 0.8, 0.45] : [1.05, 0.22, 0.65]);
    add(2 * hw + 3.2, 0.08, 0.14, 0, 7.24, 0.34, track === "space" ? [0.6, 0.35, 1.05] : [0.15, 0.85, 1.0]);
    const metal = new THREE.Mesh(mergeParts(metalParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.8, envMapIntensity: 1 }));
    g.add(metal);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw + 1.2, 1.55), new THREE.MeshBasicMaterial({ map: T.banner, toneMapped: false }));
    banner.position.set(0, 5.7, 0.36); g.add(banner);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x330808, toneMapped: false });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), mat);
      light.position.set((i - 1) * 0.8, 6.1, 0.45);
      g.add(light); startLightMats.push(mat);
    }
    scene.add(g);
    addHalo(surface(0, 0, 6.2), 8, track === "desert" ? [1, 0.72, 0.35] : [1, 0.35, 0.7]);
    addHalo(surface(0, -(hw + 1.5), 6.4), 5, track === "space" ? [0.3, 0.9, 1.2] : [1, 0.35, 0.7]);
    addHalo(surface(0, hw + 1.5, 6.4), 5, [0.25, 0.9, 1]);
  }

  /* ---------- static halos + pools + streaks ---------- */
  function haloGeometry(list) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list.pos, 3));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(list.col, 3));
    g.setAttribute("aSize", new THREE.Float32BufferAttribute(list.size, 1));
    return g;
  }
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `attribute float aSize; attribute vec3 aColor; varying vec3 vC; varying float vFade; uniform float uScale;
      void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(0.6, -mv.z); vFade = smoothstep(3.5, 13.0, d); gl_PointSize = clamp(aSize * uScale / d, 1.0, 190.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vFade; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.02, d); a *= a * vFade; gl_FragColor = vec4(vC * a, a); }`
  });
  const coreHalos = new THREE.Points(haloGeometry(halos), haloMat);
  coreHalos.frustumCulled = false;
  scene.add(coreHalos);

  const poolMat = new THREE.MeshBasicMaterial({ map: T.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: true });
  const poolMesh = new THREE.Mesh(qcol.build(), poolMat);
  poolMesh.renderOrder = 2;
  if (track === "city") scene.add(poolMesh);
  const streakMat = new THREE.MeshBasicMaterial({ map: T.streak, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: true, side: THREE.DoubleSide });
  const streakMesh = new THREE.Mesh(streakCol.build(), streakMat);
  streakMesh.renderOrder = 2;
  if (track === "city") scene.add(streakMesh);

  /* ---------- stars + cones ---------- */
  const starItems = sim.items.filter(it => it.kind === "star");
  const coneItems = sim.items.filter(it => it.kind === "cone");
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe15a, toneMapped: false });
  const starMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.4, 0), starMat, Math.max(1, starItems.length));
  starMesh.frustumCulled = false;
  scene.add(starMesh);
  const coneGeo = (() => {
    const parts = [];
    const body = new THREE.ConeGeometry(0.27, 0.7, 12, 1); body.translate(0, 0.38, 0);
    const cols = new Float32Array(body.attributes.position.count * 3);
    for (let i = 0; i < body.attributes.position.count; i++) {
      const y = body.attributes.position.getY(i);
      const band = y > 0.3 && y < 0.48;
      cols[i * 3] = 0.95; cols[i * 3 + 1] = band ? 0.95 : 0.3; cols[i * 3 + 2] = band ? 1.0 : 0.06;
    }
    body.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    if (body.attributes.uv) body.deleteAttribute("uv");
    parts.push(body);
    const base = new THREE.BoxGeometry(0.56, 0.05, 0.56); base.translate(0, 0.025, 0);
    const bc = new Float32Array(base.attributes.position.count * 3); for (let i = 0; i < base.attributes.position.count; i++) { bc[i * 3] = 0.16; bc[i * 3 + 1] = 0.16; bc[i * 3 + 2] = 0.2; }
    base.setAttribute("color", new THREE.BufferAttribute(bc, 3)); if (base.attributes.uv) base.deleteAttribute("uv");
    parts.push(base);
    const g = mergeGeometries(parts, false); g.computeVertexNormals(); return g;
  })();
  const coneMesh = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, emissive: 0x3a1400, emissiveIntensity: 0.5 }), Math.max(1, coneItems.length));
  coneMesh.frustumCulled = false;
  scene.add(coneMesh);

  /* ---------- cars ---------- */
  const carGeo = buildCar();
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0c1222, metalness: 0.9, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.8, side: THREE.DoubleSide });
  const headMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const wheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.36, envMapIntensity: 0.9 });
  const shadowMat = new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, opacity: track === "desert" ? 0.62 : 0.82, depthWrite: false, color: 0xffffff, fog: false });
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(TH.beam[0]) }, uOpacity: { value: TH.beam[1] } },
    vertexShader: `varying float vT; void main(){ vT = clamp((position.z - 2.3) / 11.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vT; uniform vec3 uColor; uniform float uOpacity; void main(){ float a = smoothstep(0.0, 0.22, vT) * pow(1.0 - vT, 1.7) * uOpacity; gl_FragColor = vec4(uColor * (1.0 - vT * 0.4), a); }`
  });
  const beamGeo = (() => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const c = new THREE.ConeGeometry(1.9, 11, 14, 1, true);
      c.rotateX(-Math.PI / 2);
      c.translate(sx * 0.56, 0.64, 2.3 + 5.5);
      if (c.attributes.uv) c.deleteAttribute("uv");
      parts.push(c);
    }
    return mergeGeometries(parts, false);
  })();
  const flameGeo = (() => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const c = new THREE.ConeGeometry(0.075, 0.7, 8, 1, true);
      c.rotateX(-Math.PI / 2);
      c.translate(sx * 0.42, 0.3, -2.5);
      if (c.attributes.uv) c.deleteAttribute("uv");
      parts.push(c);
    }
    return mergeGeometries(parts, false);
  })();
  const flameMat = new THREE.MeshBasicMaterial({ color: TH.flame, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

  const cars = [];
  const shadowOnlyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const carDefs = [{ paint: paintColor, player: true }, ...sim.rivals.map(r => ({ paint: r.paint, player: false, rival: r }))];
  for (const def of carDefs) {
    const group = new THREE.Group();
    const pMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(def.paint), vertexColors: true, metalness: 0.52, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 2.6, side: THREE.DoubleSide });
    const lod = def.player ? carGeo.player : carGeo.rival;
    const body = new THREE.Mesh(lod.bodyGeo, pMat); body.castShadow = !def.player; group.add(body);
    const gMat = glassMat.clone(), hMat = headMat.clone();
    const glass = new THREE.Mesh(lod.glassGeo, gMat); group.add(glass);
    const head = new THREE.Mesh(lod.headGeo, hMat); group.add(head);
    const tMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const tail = new THREE.Mesh(lod.tailGeo, tMat); group.add(tail);
    const numMesh = buildNumberMesh(def.player ? "1" : (def.rival?.num || "2"));
    numMesh.material = numMesh.material.clone();
    group.add(numMesh);
    const shadowProxy = new THREE.Mesh(carGeo.low.bodyGeo, shadowOnlyMat);
    shadowProxy.castShadow = true; shadowProxy.frustumCulled = false; shadowProxy.visible = false; group.add(shadowProxy);
    const beam = new THREE.Mesh(beamGeo, beamMat); group.add(beam);
    let flame = null;
    if (def.player) { flame = new THREE.Mesh(flameGeo, flameMat); flame.visible = false; group.add(flame); }
    scene.add(group);
    cars.push({ group, body, glass, head, tail, tMat, numMesh, shadowProxy, beam, flame, def, lod, paint: def.paint, mats: [pMat, gMat, hMat, tMat, numMesh.material], fade: 1, numWasVisible: false });
  }
  const rivalFadeAt = (r, fx, fz, rx, rz) => {
    const dx = r.x - camPos.x, dz = r.z - camPos.z;
    return rivalFade(dx * fx + dz * fz, dx * rx + dz * rz);
  };

  const wheelMesh = new THREE.InstancedMesh(carGeo.wheelLow, wheelMat, 5 * 4);
  wheelMesh.castShadow = false; wheelMesh.frustumCulled = false;
  scene.add(wheelMesh);
  const playerWheels = new THREE.InstancedMesh(carGeo.wheelHigh, wheelMat, 4);
  playerWheels.castShadow = false; playerWheels.frustumCulled = false;
  scene.add(playerWheels);
  const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.1, 5.9), shadowMat, 6);
  shadowMesh.frustumCulled = false; shadowMesh.renderOrder = 1;
  scene.add(shadowMesh);

  const dynHaloCount = 6 * 3 + starItems.length;
  const dynHaloGeo = new THREE.BufferGeometry();
  const dynPos = new Float32Array(dynHaloCount * 3), dynCol = new Float32Array(dynHaloCount * 3), dynSize = new Float32Array(dynHaloCount);
  dynHaloGeo.setAttribute("position", new THREE.BufferAttribute(dynPos, 3));
  dynHaloGeo.setAttribute("aColor", new THREE.BufferAttribute(dynCol, 3));
  dynHaloGeo.setAttribute("aSize", new THREE.BufferAttribute(dynSize, 1));
  const dynHalos = new THREE.Points(dynHaloGeo, haloMat);
  dynHalos.frustumCulled = false;
  scene.add(dynHalos);

  const headPoolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: track === "desert" ? 0xffd9a0 : 0xfff0d0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const headPool = new THREE.Mesh(new THREE.PlaneGeometry(9, 15), headPoolMat);
  headPool.rotation.x = -Math.PI / 2; headPool.renderOrder = 3;
  if (track === "city") scene.add(headPool);
  const brakePoolMat = new THREE.MeshBasicMaterial({ map: T.streak, color: 0xff2a22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const brakePool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9), brakePoolMat);
  brakePool.rotation.x = -Math.PI / 2; brakePool.renderOrder = 3;
  if (track === "city") scene.add(brakePool);
  const underMat = new THREE.MeshBasicMaterial({ map: T.glow, color: new THREE.Color(TH.glowRing), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.4), underMat);
  underglow.rotation.x = -Math.PI / 2; underglow.renderOrder = 3;
  if (TH.underglow > 0) scene.add(underglow);

  /* ---------- particles ---------- */
  const PMAX = 90;
  function makeParticles(blending) {
    const pos = new Float32Array(PMAX * 3), colr = new Float32Array(PMAX * 3), size = new Float32Array(PMAX), alpha = new Float32Array(PMAX);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(colr, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending, fog: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: `attribute float aSize; attribute vec3 aColor; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uScale / max(0.6, -mv.z), 1.0, 300.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC, a * a * vA); }`
    });
    const points = new THREE.Points(g, mat); points.frustumCulled = false;
    scene.add(points);
    return { points, mat, pos, colr, size, alpha, list: [] };
  }
  const smoke = makeParticles(THREE.NormalBlending);
  const sparks = makeParticles(THREE.AdditiveBlending);
  function emit(sys, x, y, z, vx, vy, vz, life, size, c, seed) {
    if (sys.list.length >= PMAX) return;
    sys.list.push({ x, y, z, vx, vy, vz, life, max: life, size, c, seed: seed || 0 });
  }
  function updateParticles(sys, dt) {
    for (let i = sys.list.length - 1; i >= 0; i--) {
      const p = sys.list[i]; p.life -= dt;
      if (p.life <= 0) { sys.list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += (track === "space" ? 0.1 : 1.4) * dt; p.vx *= 0.97; p.vz *= 0.97;
    }
    for (let i = 0; i < PMAX; i++) {
      const p = sys.list[i];
      if (!p) { sys.size[i] = 0; sys.alpha[i] = 0; continue; }
      const a = clamp(p.life / p.max, 0, 1);
      sys.pos[i * 3] = p.x; sys.pos[i * 3 + 1] = p.y; sys.pos[i * 3 + 2] = p.z;
      sys.colr[i * 3] = p.c[0]; sys.colr[i * 3 + 1] = p.c[1]; sys.colr[i * 3 + 2] = p.c[2];
      sys.size[i] = p.size * (1.5 - 0.5 * a); sys.alpha[i] = a * (p.a || 1);
    }
    sys.points.geometry.attributes.position.needsUpdate = true;
    sys.points.geometry.attributes.aColor.needsUpdate = true;
    sys.points.geometry.attributes.aSize.needsUpdate = true;
    sys.points.geometry.attributes.aAlpha.needsUpdate = true;
  }

  /* ---------- finish confetti ---------- */
  const CONF_N = 130;
  const confetti = (() => {
    const geo = new THREE.PlaneGeometry(0.24, 0.15);
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, CONF_N);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    const cols = [[1, 0.25, 0.55], [0.25, 0.9, 1], [1, 0.86, 0.3], [0.55, 1, 0.4], [0.75, 0.5, 1], [1, 0.55, 0.22]];
    for (let i = 0; i < CONF_N; i++) { col.setRGB(...cols[i % cols.length]); mesh.setColorAt(i, col); }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return { mesh, pieces: [], active: false, age: 0 };
  })();
  function spawnConfetti() {
    if (reduced) return;
    const p = sim.player, h = p.heading, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const r = rng(9137);
    confetti.pieces = [];
    for (let i = 0; i < CONF_N; i++) {
      const ang = r() * Math.PI * 2, rad = 1.6 + r() * 6.8, spd = 1.2 + r() * 3.2, up = 3.0 + r() * 4.8;
      confetti.pieces.push({
        x: p.x + Math.cos(ang) * rad, y: p.y + 1.4 + r() * 4.6, z: p.z + Math.sin(ang) * rad,
        vx: Math.cos(ang) * spd + fx * 1.2, vy: up, vz: Math.sin(ang) * spd + fz * 1.2,
        rx: r() * 6.28, ry: r() * 6.28, rz: r() * 6.28, sx: (r() - 0.5) * 12, sy: (r() - 0.5) * 10, sz: (r() - 0.5) * 12, ph: r() * 6.28
      });
    }
    confetti.active = true; confetti.age = 0;
    confetti.mesh.visible = true;
  }
  function updateConfetti(dt) {
    if (!confetti.active) return;
    confetti.age += dt;
    const alive = confetti.age < 4.2;
    if (!alive) { confetti.active = false; confetti.mesh.visible = false; return; }
    const k = 1 - Math.exp(-dt * 1.4);
    for (let i = 0; i < CONF_N; i++) {
      const c = confetti.pieces[i];
      c.vy -= 3.8 * dt; c.vx *= 1 - k * 0.5; c.vz *= 1 - k * 0.5; c.vy = Math.max(c.vy, -2.8);
      c.x += (c.vx + Math.sin(confetti.age * 3.1 + c.ph) * 0.9) * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      if (c.y < 0.06) { c.y = 0.06; c.vy = 0; c.vx *= 0.6; c.vz *= 0.6; c.sx *= 0.4; c.sy *= 0.4; c.sz *= 0.4; }
      c.rx += c.sx * dt; c.ry += c.sy * dt; c.rz += c.sz * dt;
      dummy.position.set(c.x, c.y, c.z); dummy.rotation.set(c.rx, c.ry, c.rz); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      confetti.mesh.setMatrixAt(i, dummy.matrix);
    }
    confetti.mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- quality ---------- */
  let qualityIdx = 2, width = 1, height = 1, dpr = 1, controller = null;
  const state = { fps: 60, calls: 0, triangles: 0, quality: "high", level: 2, renderer: glRenderer };
  function applyQuality(idx) {
    qualityIdx = clamp(idx, 0, 2);
    if (controller) controller.set(qualityIdx);
    const q = QUALITY[qualityIdx];
    dpr = Math.min(1.5, window.devicePixelRatio || 1) * q.dprScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = q.shadows;
    keyLight.castShadow = q.shadows;
    if (keyLight.shadow.mapSize.x !== q.shadowSize) {
      keyLight.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (keyLight.shadow.map) { keyLight.shadow.map.dispose(); keyLight.shadow.map = null; }
    }
    extraLampGroup.visible = q.extraLamps;
    if (midMesh) midMesh.visible = q.mid;
    if (farMesh) farMesh.visible = q.far;
    carLight.visible = q.point;
    if (applySignVisibility) applySignVisibility(q.extraSigns);
    for (const car of cars) {
      const set = qualityIdx === 0 ? carGeo.low : car.lod;
      car.body.geometry = set.bodyGeo; car.glass.geometry = set.glassGeo; car.head.geometry = set.headGeo; car.tail.geometry = set.tailGeo;
      car.shadowProxy.visible = q.shadows;
      if (qualityIdx === 0) { car.numWasVisible = car.numMesh.visible; car.numMesh.visible = false; }
      else if (!car.numWasVisible) { car.numWasVisible = true; }
      else car.numMesh.visible = true;
    }
    const wg = wheelGeometry(carGeo, qualityIdx);
    playerWheels.geometry = wg.player; wheelMesh.geometry = wg.rivals;
    state.quality = q.name; state.level = q.level;
    updateScale();
  }
  controller = createQualityController({ level: qualityIdx, apply: idx => applyQuality(idx) });
  function updateScale() {
    const scale = height * dpr * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    haloMat.uniforms.uScale.value = scale;
    smoke.mat.uniforms.uScale.value = scale;
    sparks.mat.uniforms.uScale.value = scale;
  }
  function resize(w, h) {
    width = Math.max(1, w); height = Math.max(1, h);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    applyQuality(qualityIdx);
  }

  /* ---------- render loop helpers ---------- */
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let camInit = false, time = 0, finishT = 0, countdownLights = -1, lastFrameT = 0;
  let shake = 0;

  function carPose(obj, s, offset, heading, slope, yLift = 0, roll = 0) {
    const pt = course.pointAt(s, offset);
    const bank = bankAt(s);
    const y = pt.y - Math.tan(bank) * offset + yLift;
    obj.position.set(pt.x, y, pt.z);
    const trackH = pt.heading;
    const pitch = -Math.atan(slope) * Math.cos(wrapAngle(heading - trackH));
    obj.rotation.order = "YXZ";
    obj.rotation.set(pitch, heading, -bank + roll);
    return pt;
  }

  function addEventFx(ev) {
    const p = sim.player;
    if (ev.type === "cone") {
      for (let i = 0; i < 8; i++) emit(sparks, p.x, p.y + 0.5, p.z, Math.sin(i * 2.1) * 4, 2 + (i % 3), Math.cos(i * 1.7) * 4, 0.4, 0.5, TH.sparks, i);
      shake = Math.max(shake, 0.6);
    } else if (ev.type === "bump" || ev.type === "wall") {
      for (let i = 0; i < 6; i++) emit(sparks, p.x, p.y + 0.5, p.z, Math.sin(i * 2.3 + 1) * 3.5, 1.5 + (i % 2), Math.cos(i * 1.9) * 3.5, 0.35, 0.45, [1, 0.85, 0.45], i);
      shake = Math.max(shake, ev.type === "wall" ? 0.8 : 0.5);
    } else if (ev.type === "star") {
      const pt = course.pointAt(p.s, p.offset);
      for (let i = 0; i < 8; i++) emit(sparks, pt.x, pt.y + 1.0, pt.z, Math.sin(i * 0.8) * 2.5, 1.5 + (i % 3) * 0.8, Math.cos(i * 0.8) * 2.5, 0.55, 0.55, [1, 0.88, 0.3], i);
    } else if (ev.type === "turbo") {
      shake = Math.max(shake, 0.9);
    } else if (ev.type === "perfect") {
      for (let i = 0; i < 7; i++) emit(sparks, p.x + Math.sin(i * 1.1) * 0.9, p.y + 1.1, p.z + Math.cos(i * 1.1) * 0.9, Math.sin(i * 1.9) * 2.4, 1.6 + (i % 3) * 0.7, Math.cos(i * 1.9) * 2.4, 0.5, 0.5, [0.6, 1.0, 0.45], i);
    } else if (ev.type === "finish") {
      spawnConfetti();
      shake = Math.max(shake, 0.35);
    }
  }

  function update(dt, events, paused, real = 0) {
    time += dt;
    skyMat.uniforms.uTime.value = time;
    const p = sim.player, ratio = clamp(p.speed / phys.TOP, 0, 1.35), boost = p.boost > 0;
    const h = p.heading, fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);

    for (const ev of events || []) addEventFx(ev);

    cars.forEach((car, i) => {
      const isP = car.def.player;
      const c = isP ? p : sim.rivals[i - 1];
      const s = isP ? p.s : c.s, off = isP ? p.offset : c.offset, hd = isP ? p.heading : c.heading;
      const slope = course.slope(s);
      const fade = isP ? 1 : rivalFadeAt(c, fx, fz, rx, rz);
      if (qualityIdx === 0 && car.numMesh.visible) { car.numWasVisible = true; car.numMesh.visible = false; }
      if (fade !== car.fade) {
        car.fade = fade;
        for (const m of car.mats) { m.opacity = fade; m.transparent = fade < 0.999; }
        car.group.visible = fade > 0.03;
      }
      if (!car.group.visible) return;
      const lean = isP ? (p.steer * 0.06 + p.lateral * 0.004) : (Math.atan2(c.offset - (c.prevOffset ?? c.offset), 0.4) * 0.5);
      carPose(car.group, s, off, hd, slope, 0.02, reduced ? 0 : clamp(lean, -0.09, 0.09));
      car.tMat.color.setScalar(isP ? (p.brake ? 1.7 : 0.5) : (c.brake ? 1.55 : 0.14));
      car.beam.visible = isP && track !== "desert";
      if (car.flame) {
        car.flame.visible = boost;
        if (boost) { const f = 0.8 + 0.35 * Math.sin(time * 43 + i); car.flame.scale.set(1, 1, f); }
      }
    });

    const pPos = tmp.set(p.x, p.y, p.z);

    if (!paused) {
      const wheelPositions = [[0.87, 1.42, 1], [-0.87, 1.42, 1], [0.87, -1.4, 0], [-0.87, -1.4, 0]];
      for (let i = 0; i < 6; i++) {
        const isP = i === 0, c = isP ? p : sim.rivals[i - 1];
        const s = isP ? p.s : c.s, off = isP ? p.offset : c.offset, hd = isP ? p.heading : c.heading, slope = course.slope(s);
        const pt = course.pointAt(s, off), bank = bankAt(s);
        const pitch = -Math.atan(slope) * Math.cos(wrapAngle(hd - pt.heading));
        const steer = isP ? p.steerAngle * 0.48 : Math.atan2(c.offset - (c.prevOffset ?? c.offset), 0.4) * 0.4;
        const spin = isP ? p.wheelSpin : c.wheelSpin;
        const lift = -Math.tan(bank) * off;
        const fade = isP ? 1 : rivalFadeAt(c, fx, fz, rx, rz);
        for (let w = 0; w < 4; w++) {
          const [lx, lz, front] = wheelPositions[w];
          const cy = Math.cos(hd), sy = Math.sin(hd);
          const wx = pt.x + lx * cy + lz * sy, wz = pt.z - lx * sy + lz * cy;
          dummy.position.set(wx, pt.y + lift + 0.37 + 0.02, wz);
          dummy.rotation.order = "YXZ";
          dummy.rotation.set(spin, hd + (front ? steer : 0), -bank);
          const ws = fade > 0.03 ? 1 : 0.001;
          dummy.scale.set((lx < 0 ? -1 : 1) * ws, ws, ws);
          dummy.updateMatrix();
          if (isP) playerWheels.setMatrixAt(w, dummy.matrix);
          else wheelMesh.setMatrixAt((i - 1) * 4 + w, dummy.matrix);
        }
        dummy.position.set(pt.x, pt.y + lift + 0.045, pt.z);
        dummy.rotation.order = "YXZ";
        dummy.rotation.set(-Math.PI / 2 + pitch, hd, -bank);
        dummy.scale.setScalar(fade > 0.03 ? 1 : 0.001);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(i, dummy.matrix);
      }
      wheelMesh.instanceMatrix.needsUpdate = true;
      playerWheels.instanceMatrix.needsUpdate = true;
      shadowMesh.instanceMatrix.needsUpdate = true;

      const lap = p.lapsCompleted;
      for (let i = 0; i < starItems.length; i++) {
        const it = starItems[i], gone = it.collectedLap === lap;
        if (gone) { dummy.position.set(0, -999, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.rotation.set(0, 0, 0); }
        else {
          const pt = course.pointAt(it.s, it.offset);
          dummy.position.set(pt.x, pt.y - Math.tan(bankAt(it.s)) * it.offset + 1.0 + Math.sin(time * 3 + it.id) * 0.16, pt.z);
          dummy.rotation.set(0, time * 2.2 + it.id, 0.2);
          dummy.scale.set(1, 1.35, 1);
        }
        dummy.updateMatrix();
        starMesh.setMatrixAt(i, dummy.matrix);
      }
      starMesh.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < coneItems.length; i++) {
        const it = coneItems[i];
        if (it.gone) { dummy.position.set(0, -999, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.rotation.set(0, 0, 0); }
        else {
          const pt = course.pointAt(it.s, it.offset);
          dummy.position.set(pt.x, pt.y - Math.tan(bankAt(it.s)) * it.offset + 0.02, pt.z);
          dummy.rotation.set(0, it.s, 0); dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        coneMesh.setMatrixAt(i, dummy.matrix);
      }
      coneMesh.instanceMatrix.needsUpdate = true;

      let hi = 0;
      const putHalo = (x, y, z, size, c0, c1, c2) => {
        dynPos[hi * 3] = x; dynPos[hi * 3 + 1] = y; dynPos[hi * 3 + 2] = z;
        dynCol[hi * 3] = c0; dynCol[hi * 3 + 1] = c1; dynCol[hi * 3 + 2] = c2; dynSize[hi] = size; hi++;
      };
      for (let i = 0; i < 6; i++) {
        const isP = i === 0, c = isP ? p : sim.rivals[i - 1];
        const hd = isP ? p.heading : c.heading, cy = Math.cos(hd), sy = Math.sin(hd);
        const x = isP ? p.x : c.x, y = isP ? p.y : c.y, z = isP ? p.z : c.z;
        const b = isP ? p.brake : c.brake;
        const hf = isP ? 1 : rivalFadeAt(c, fx, fz, rx, rz);
        const headSize = isP ? 1.05 : 0.6, tailSize = isP ? (b ? 2.6 : 1.15) : (b ? 2.2 : 0.32);
        const tailCol = b ? [1.0, 0.16, 0.08] : (isP ? [0.85, 0.07, 0.06] : [0.55, 0.05, 0.05]);
        for (const lx of [-0.56, 0.56]) putHalo(x + lx * cy + 2.2 * sy, y + 0.64, z - lx * sy + 2.2 * cy, headSize * hf, 0.75, 0.88, 1.0);
        putHalo(x - 1.72 * sy, y + 0.9, z - 1.72 * cy, tailSize * hf, tailCol[0], tailCol[1], tailCol[2]);
      }
      for (let i = 0; i < starItems.length; i++) {
        const it = starItems[i], gone = it.collectedLap === lap;
        if (gone) { putHalo(0, -999, 0, 0.01, 0, 0, 0); continue; }
        const pt = course.pointAt(it.s, it.offset);
        putHalo(pt.x, pt.y - Math.tan(bankAt(it.s)) * it.offset + 1.0, pt.z, 4.6 + 0.6 * Math.sin(time * 5 + it.id), 1.0, 0.82, 0.28);
      }
      dynHaloGeo.attributes.position.needsUpdate = true;
      dynHaloGeo.attributes.aColor.needsUpdate = true;
      dynHaloGeo.attributes.aSize.needsUpdate = true;

      if (track === "city") {
        const ahead = course.pointAt(p.s + 7.5, p.offset * 0.4), ah = ahead.heading;
        headPool.position.set(ahead.x, ahead.y - Math.tan(bankAt(p.s + 7.5)) * p.offset * 0.4 + 0.05, ahead.z);
        headPool.rotation.set(-Math.PI / 2, 0, -ah);
        headPool.material.opacity = 0.38 + 0.1 * Math.sin(time * 20);
        const behind = course.pointAt(p.s - 4.2, p.offset), bh = behind.heading;
        brakePool.position.set(behind.x, behind.y - Math.tan(bankAt(p.s - 4.2)) * p.offset + 0.06, behind.z);
        brakePool.rotation.set(-Math.PI / 2, 0, -bh);
        brakePoolMat.opacity = p.brake ? 0.6 : (p.boost > 0 ? 0.35 : 0);
        if (p.boost > 0) brakePoolMat.color.setRGB(1.0, 0.5, 0.18); else brakePoolMat.color.setRGB(1.0, 0.14, 0.1);
      }
      if (TH.underglow > 0) {
        underglow.position.set(p.x, p.y - Math.tan(bankAt(p.s)) * p.offset + 0.055, p.z);
        underglow.rotation.set(-Math.PI / 2, 0, -p.heading);
        underglow.material.opacity = TH.underglow + 0.12 * Math.sin(time * 4);
      }

      const q = QUALITY[qualityIdx];
      const emitChance = dt * 60 * q.particles;
      if ((p.slide || p.offroad) && Math.random() < emitChance * 0.9) {
        const cy = Math.cos(p.heading), sy = Math.sin(p.heading);
        for (const sx of [-0.87, 0.87]) {
          emit(smoke, p.x + sx * cy - 1.4 * sy, p.y + 0.25, p.z - sx * sy - 1.4 * cy, (Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2, 0.65 + Math.random() * 0.35, 1.3 + Math.random() * 0.7, p.offroad ? TH.smoke[1] : TH.smoke[0], Math.random());
        }
      }
      if (boost && Math.random() < emitChance * 1.2) {
        for (const sx of [-0.47, 0.47]) emit(sparks, p.x + sx * Math.cos(p.heading) - 2.4 * Math.sin(p.heading), p.y + 0.32, p.z - sx * Math.sin(p.heading) - 2.4 * Math.cos(p.heading), -fx * 3 + (Math.random() - 0.5), 0.5 + Math.random(), -fz * 3 + (Math.random() - 0.5), 0.3, 0.7, TH.sparks, Math.random());
      }
      updateParticles(smoke, dt);
      updateParticles(sparks, dt);
      updateConfetti(dt);

      if (themeUpdate) themeUpdate(dt, time, p);

      /* camera */
      const targetDist = 6.5 + ratio * 1.1, targetHeight = 2.22 + ratio * 0.16;
      const pLift = -Math.tan(bankAt(p.s)) * p.offset, pY = p.y + pLift;
      let desiredPos, desiredLook;
      if (p.wait > 0) {
        const t = clamp(p.wait / 3, 0, 1);
        const ang = h + 0.62 + (1 - t) * (Math.PI - 0.62);
        const rad = 7.0 - (1 - t) * 0.5;
        desiredPos = tmp2.set(p.x + Math.sin(ang) * rad, pY + 1.35 + (1 - t) * 0.3, p.z + Math.cos(ang) * rad);
        desiredLook = new THREE.Vector3(p.x, pY + 0.72, p.z);
      } else if (p.over) {
        finishT += dt;
        const t = clamp(finishT / 2.4, 0, 1), e = 1 - (1 - t) * (1 - t);
        const ang = h + Math.PI + (0.62 - Math.PI) * e + Math.max(0, finishT - 2.4) * 0.12;
        const rad = 8.6 - 2.6 * e, hy = 2.7 - 0.85 * e + Math.max(0, finishT - 2.4) * 0.05;
        desiredPos = tmp2.set(p.x + Math.sin(ang) * rad, pY + hy, p.z + Math.cos(ang) * rad);
        desiredLook = new THREE.Vector3(p.x, pY + 0.72, p.z);
      } else {
        const th = course.heading(p.s), tfx = Math.sin(th), tfz = Math.cos(th);
        desiredPos = tmp2.set(p.x - fx * targetDist, pY + targetHeight, p.z - fz * targetDist);
        desiredLook = new THREE.Vector3(p.x + tfx * (6.0 + ratio * 4.5), pY + 0.95, p.z + tfz * (6.0 + ratio * 4.5));
      }
      if (!camInit) { camPos.copy(desiredPos); camLook.copy(desiredLook); camInit = true; }
      const k = 1 - Math.exp(-dt * (p.wait > 0 ? 3.2 : p.over ? 2.5 : 10.5));
      camPos.lerp(desiredPos, k);
      camLook.lerp(desiredLook, 1 - Math.exp(-dt * 9));
      shake = Math.max(0, shake - dt * 2.6);
      const sh = reduced ? 0 : shake * 0.09 + (boost ? 0.025 : 0) * ratio;
      camera.position.set(camPos.x + Math.sin(time * 53) * sh, camPos.y + Math.sin(time * 61 + 1) * sh, camPos.z + Math.cos(time * 47) * sh);
      const bankRoll = bankAt(p.s);
      const roll = reduced ? 0 : -p.steer * 0.045 - p.lateral * 0.003 - bankRoll * 0.55;
      camera.up.set(Math.cos(p.heading) * Math.sin(roll), Math.cos(roll), -Math.sin(p.heading) * Math.sin(roll));
      camera.lookAt(camLook);
      const targetFov = p.over ? 54 : 58 + ratio * 15 + (boost ? 5 : 0);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
      sky.position.set(camera.position.x, 0, camera.position.z);

      carLight.position.set(p.x, p.y - Math.tan(bankAt(p.s)) * p.offset + 1.6, p.z);
      keyLight.target.position.set(p.x + fx * 6 + TH.key.off[0], p.y + TH.key.off[1], p.z + fz * 6 + TH.key.off[2]);
      keyLight.position.set(p.x + TH.key.pos[0], p.y + TH.key.pos[1], p.z + TH.key.pos[2]);
      keyLight.target.updateMatrixWorld();
      rim.target.position.set(p.x + TH.rim.off[0], p.y + TH.rim.off[1], p.z + TH.rim.off[2]);
      rim.position.set(p.x + TH.rim.pos[0], p.y + TH.rim.pos[1], p.z + TH.rim.pos[2]);
      rim.target.updateMatrixWorld();
      carLight.intensity = TH.carLight[1];

      const lightsOn = p.wait > 0 ? Math.ceil(p.wait) : 0;
      if (lightsOn !== countdownLights) {
        countdownLights = lightsOn;
        for (let i = 0; i < 3; i++) {
          if (p.wait <= 0) startLightMats[i].color.setRGB(0.2, 2.2, 0.5);
          else if (i < Math.min(3, 4 - lightsOn)) startLightMats[i].color.setRGB(2.4, 0.15, 0.12);
          else startLightMats[i].color.setRGB(0.25, 0.04, 0.04);
        }
      }
    }

    if (real > 0 && !paused) {
      controller.frame(real);
      state.fps = controller.state.fps;
    }
  }

  function render(dt, events, paused) {
    const now = performance.now();
    let real = lastFrameT ? (now - lastFrameT) / 1000 : 0;
    if (real > 2) real = 0;
    lastFrameT = now;
    update(dt, events, paused, real);
    renderer.render(scene, camera);
    state.calls = renderer.info.render.calls;
    state.triangles = renderer.info.render.triangles;
  }

  function dispose() {
    scene.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); }
      }
    });
    for (const k in T) { const v = T[k]; if (Array.isArray(v)) v.forEach(t => t.dispose && t.dispose()); else if (v && v.dispose) v.dispose(); }
    carGeo.dispose();
    if (keyLight.shadow.map) keyLight.shadow.map.dispose();
    releaseRenderer(renderer);
  }

  return {
    render, resize, dispose, applyQuality,
    get quality() { return qualityIdx; },
    setQuality: applyQuality,
    state,
    get info() { return themeInfo; },
    renderer, scene, camera,
    glRenderer
  };
}
