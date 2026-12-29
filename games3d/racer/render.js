import * as THREE from "../vendor/three.min.js";
import { mergeGeometries } from "../vendor/three.min.js";
import { makeTextures } from "./textures.js";
import { buildCar, buildNumberMesh } from "./car.js";
import { PHYS } from "./sim.js";

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapAngle = a => { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a < -Math.PI) a += Math.PI * 2; return a; };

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

export function createRenderer(canvas, sim, opts = {}) {
  const course = sim.course, S = course.samples, N = course.count, L = course.length, ds = course.ds;
  const paint = PAINT[opts.paint] || PAINT.red;
  const reduced = !!opts.reduced;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false, stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const gl = renderer.getContext();
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  const glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x120a2a, 0.0040);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.25, 1500);
  camera.position.set(0, 3, -8);
  const T = makeTextures();
  scene.environment = T.env;
  scene.environmentIntensity = 1.0;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  function surface(s, off, lift = 0) {
    const h = course.heading(s), x = course.elevation(s);
    const c = course.pointAt(s, off);
    return new THREE.Vector3(c.x, x + lift, c.z);
  }

  function ribbonGeo(offA, offB, yA, yB, colorFn, uvFn, step = 2, flip = false) {
    const pos = [], colr = [], uv = [], idx = [];
    const count = Math.round(N / step);
    for (let k = 0; k < count; k++) {
      const i0 = (k * step) % N, i1 = ((k + 1) * step) % N;
      const s0 = i0 * ds, s1 = k === count - 1 ? L : i1 * ds;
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
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime;
      float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 top = vec3(0.006, 0.005, 0.032);
        vec3 mid = vec3(0.052, 0.026, 0.16);
        vec3 hor = vec3(0.30, 0.07, 0.34);
        vec3 col = mix(mid, top, smoothstep(0.1, 0.8, h));
        col = mix(hor, col, smoothstep(-0.03, 0.2, h));
        float az = atan(d.z, d.x);
        float cityGlow = pow(max(0.0, 1.0 - abs(h) * 9.0), 2.0) * (0.45 + 0.55 * noise(vec2(az * 3.0, 1.7)));
        col += vec3(1.0, 0.2, 0.55) * cityGlow * 0.34;
        col += vec3(0.16, 0.5, 1.0) * pow(max(0.0, 1.0 - abs(h + 0.03) * 11.0), 3.0) * (0.2 + 0.3 * noise(vec2(az * 2.1 + 4.0, 0.3)));
        vec2 sp = d.xz / max(0.12, d.y + 0.3) * 34.0;
        vec2 cell = floor(sp), f = fract(sp) - 0.5;
        float sr = hash(cell);
        float star = step(0.982, sr) * smoothstep(0.4, 0.0, length(f)) * smoothstep(0.04, 0.24, h);
        col += vec3(0.85, 0.9, 1.0) * star * (0.5 + 0.5 * sin(uTime * 2.2 + sr * 60.0)) * 1.1;
        float cl = noise(d.xz * 2.6 + vec2(uTime * 0.003, 0.0)) * 0.65 + noise(d.xz * 6.2) * 0.35;
        col += vec3(0.3, 0.14, 0.46) * smoothstep(0.5, 0.86, cl) * smoothstep(0.0, 0.2, h) * (1.0 - smoothstep(0.22, 0.6, h)) * 0.55;
        vec3 moonDir = normalize(vec3(-0.42, 0.42, 0.35));
        float md = max(0.0, dot(d, moonDir));
        col += vec3(0.82, 0.88, 1.0) * smoothstep(0.9988, 0.9996, md) * 2.4;
        col += vec3(0.32, 0.42, 0.9) * pow(md, 70.0) * 0.5;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 18), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- lights ---------- */
  const hemi = new THREE.HemisphereLight(0x6a5ee0, 0x160e2c, 0.62);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xa9bcff, 1.35);
  const rim = new THREE.DirectionalLight(0x9fb6ff, 1.0);
  scene.add(rim); scene.add(rim.target);
  moon.position.set(-40, 90, 50);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -26; moon.shadow.camera.right = 26; moon.shadow.camera.top = 26; moon.shadow.camera.bottom = -26;
  moon.shadow.camera.near = 10; moon.shadow.camera.far = 190;
  moon.shadow.bias = -0.0012;
  scene.add(moon); scene.add(moon.target);
  const carLight = new THREE.PointLight(0xffd9b0, 55, 34, 2);
  scene.add(carLight);

  /* ---------- road ---------- */
  const lamps = [];
  {
    const r = rng(9917);
    for (let k = 0; ; k++) {
      const s = 22 + k * 34;
      if (s > L - 16) break;
      const side = k % 2 ? 1 : -1, hw = course.halfWidth(s);
      lamps.push({ s, side, off: side * (hw + 2.3), color: [1.0, 0.8, 0.52], extra: k % 2 === 1 });
    }
  }

  const roadMat = new THREE.MeshStandardMaterial({
    map: T.asphalt, vertexColors: true, roughness: 0.27, metalness: 0.78,
    roughnessMap: T.rough, envMapIntensity: 2.1, color: 0xffffff
  });
  {
    const g = ribbonGeo(
      s => -course.halfWidth(s), s => course.halfWidth(s), 0, 0,
      (s, off) => {
        const e = Math.abs(off) / Math.max(1, course.halfWidth(s));
        const wet = 0.86 + 0.14 * Math.sin(s * 0.11) * Math.sin(s * 0.037 + 1.3);
        const edge = 1 - 0.22 * e * e;
        return [0.82 * wet * edge, 0.86 * wet * edge, 1.12 * wet * edge];
      },
      (s, side) => [side, s / 13],
      2
    );
    const road = new THREE.Mesh(g, roadMat);
    road.receiveShadow = true;
    scene.add(road);
  }

  /* ---------- kerbs, runoff, ground, barriers ---------- */
  {
    const kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.2, emissive: 0x2a0f22, emissiveIntensity: 0.5, envMapIntensity: 0.7 });
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) - 0.05), s => side * (course.halfWidth(s) + 1.05),
        s => 0.0, s => 0.07,
        (s, off) => {
          const stripe = Math.floor(s / 4.2) % 2;
          return stripe ? [0.95, 0.9, 0.98] : [0.92, 0.13, 0.2];
        },
        (s, u) => [u, s / 5], 2, side < 0
      );
      const m = new THREE.Mesh(g, kerbMat);
      scene.add(m);
    }
    const runMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25, envMapIntensity: 0.5 });
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) + 1.05), s => side * (course.halfWidth(s) + 3.6),
        0.0, 0.02,
        (s, off, edge) => {
          const v = edge ? 0.2 : 0.13;
          const line = Math.floor(s / 8) % 2 ? 1.0 : 0.8;
          return [v * 0.72 * line, v * 0.76 * line, v * 1.15 * line];
        },
        (s, u) => [u * 2, s / 8], 2, side > 0
      );
      scene.add(new THREE.Mesh(g, runMat));
    }
    const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.05, envMapIntensity: 0.25 });
    {
      let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity;
      for (let i = 0; i < N; i++) { gx0 = Math.min(gx0, S.xs[i]); gx1 = Math.max(gx1, S.xs[i]); gz0 = Math.min(gz0, S.zs[i]); gz1 = Math.max(gz1, S.zs[i]); }
      const margin = 150, cell = 8;
      gx0 -= margin; gx1 += margin; gz0 -= margin; gz1 += margin;
      const nx = Math.ceil((gx1 - gx0) / cell), nz = Math.ceil((gz1 - gz0) / cell);
      const pos = [], colr = [], idx = [];
      const gr = rng(7731);
      for (let iz = 0; iz <= nz; iz++) {
        for (let ix = 0; ix <= nx; ix++) {
          const x = gx0 + ix * cell, z = gz0 + iz * cell;
          let bd = Infinity, by = 0, low = Infinity;
          for (let k = 0; k < N; k += 2) {
            const dx = x - S.xs[k], dz = z - S.zs[k], d2 = dx * dx + dz * dz;
            if (d2 < bd) { bd = d2; by = S.ys[k]; }
            if (d2 < 196) { const lim = S.ys[k] - 0.12; if (lim < low) low = lim; }
          }
          const d = Math.sqrt(bd);
          let y = by - 0.12 - 0.08 * clamp(d - 12, 0, 30);
          if (low < y) y = low;
          pos.push(x, y, z);
          const t = clamp((d - 12) / 70, 0, 1), v = 0.88 + gr() * 0.24;
          colr.push((0.036 - 0.02 * t) * v, (0.031 - 0.017 * t) * v, (0.072 - 0.032 * t) * v);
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
    const wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45, envMapIntensity: 0.8, side: THREE.DoubleSide });
    const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const g = ribbonGeo(
        s => side * (course.halfWidth(s) + 3.62), s => side * (course.halfWidth(s) + 3.62),
        0.0, 1.02,
        (s, off, top) => {
          if (top) return [0.16, 0.17, 0.27];
          const p = Math.floor(s / 5) % 2 ? 1.0 : 0.86;
          return [0.1 * p, 0.11 * p, 0.2 * p];
        },
        (s, u) => [s / 6, u], 2, side > 0
      );
      scene.add(new THREE.Mesh(g, wallMat));
      const ng = ribbonGeo(
        s => side * (course.halfWidth(s) + 3.56), s => side * (course.halfWidth(s) + 3.56),
        1.03, 1.14,
        (s) => {
          const seg = Math.floor(s / 38) % 2;
          const p = 0.8 + 0.2 * Math.sin(s * 0.5);
          return seg ? [0.24 * p, 1.25 * p, 1.4 * p] : [1.4 * p, 0.3 * p, 0.92 * p];
        },
        (s, u) => [s / 6, u], 2, side > 0
      );
      scene.add(new THREE.Mesh(ng, neonMat));
    }
  }

  /* ---------- markings + racing guide + start line ---------- */
  {
    const q = quadCollector();
    const white = [0.92, 0.94, 1.0], dim = [0.62, 0.66, 0.82];
    for (const side of [-1, 1]) {
      for (let s = 0; s < L - 1; s += 2) {
        const o = side * (course.halfWidth(s) - 0.42);
        roadQuad(q, s, s + 2.02, o - 0.09, o + 0.09, 0.022, dim);
      }
    }
    for (let s = 0; s < L - 4; s += 10) roadQuad(q, s + 1, s + 4.4, -0.08, 0.08, 0.022, white);
    for (let row = 0; row < 2; row++) for (let c = 0; c < 12; c++) {
      const o0 = -course.halfWidth(0) + 0.6 + c * (course.halfWidth(0) * 2 - 1.2) / 12;
      const o1 = o0 + (course.halfWidth(0) * 2 - 1.2) / 12;
      const s0 = -3.2 + row * 1.6, s1 = s0 + 1.6;
      const cc = (c + row) % 2 ? [0.95, 0.95, 1.0] : [0.04, 0.04, 0.07];
      roadQuad(q, s0, s1, o0, o1, 0.024, cc);
    }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(q.build(), mat);
    scene.add(m);

    const guideMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const gg = ribbonGeo(
      s => course.racingOffset(s) - 0.19, s => course.racingOffset(s) + 0.19, 0.03, 0.03,
      (s) => { if (Math.floor(s / 5) % 2) return [0, 0, 0]; const p = 0.7 + 0.3 * Math.sin(s * 0.22); return [0.14 * p, 0.8 * p, 1.0 * p]; },
      (s, u) => [u, s / 4], 2
    );
    const guide = new THREE.Mesh(gg, guideMat);
    scene.add(guide);
    scene.userData.guideMat = guideMat;
  }

  /* ---------- wet pools and reflection streaks ---------- */
  const pools = quadCollector(), streaks = quadCollector();
  function addPool(s, off, len, wid, c, lift = 0.035) {
    const p = surface(s, off, lift), h = course.heading(s), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const mk = (df, dr) => new THREE.Vector3(p.x + fx * df * len / 2 + rx * dr * wid / 2, p.y, p.z + fz * df * len / 2 + rz * dr * wid / 2);
    pools.add(mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1), c);
  }
  function addStreak(s, off, len, wid, c) {
    const p = surface(s, off, 0.032), h = course.heading(s), fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    const mk = (df, dr) => new THREE.Vector3(p.x - fx * df * len + rx * dr * wid / 2, p.y, p.z - fz * df * len + rz * dr * wid / 2);
    streaks.add(mk(0, -1), mk(0, 1), mk(1, 1), mk(1, -1), c, [[0, 1], [1, 1], [1, 0], [0, 0]]);
  }
  for (const lamp of lamps) {
    addPool(lamp.s, lamp.off * 0.72, 17, 13, [0.95, 0.62, 0.28]);
    addStreak(lamp.s, lamp.off * 0.55, 12, 2.8, [0.8, 0.52, 0.22]);
  }

  /* ---------- lamps ---------- */
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c3e, roughness: 0.45, metalness: 0.75, envMapIntensity: 0.9 });
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false });
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(0xffc98a) }, uOpacity: { value: 0.1 } },
    vertexShader: `attribute float aT; varying float vT; varying vec3 vN; varying vec3 vV; void main(){ vT = aT; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vT; varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uOpacity;
      void main(){ float rim = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (1.0 - vT) * (0.28 + 0.72 * rim) * uOpacity; gl_FragColor = vec4(uColor * (0.5 + 0.8 * (1.0 - vT)), a); }`
  });
  const halos = { pos: [], col: [], size: [] };
  function addHalo(p, size, c) { halos.pos.push(p.x, p.y, p.z); halos.col.push(c[0], c[1], c[2]); halos.size.push(size); }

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
    const poleMesh = new THREE.InstancedMesh(poleGeo, lampPoleMat, list.length);
    const headMesh = new THREE.InstancedMesh(headGeo, lampHeadMat, list.length);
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
      const m = new THREE.Matrix4().makeTranslation(hx, hy - 0.1, hz);
      cg.applyMatrix4(m);
      coneParts.push(cg);
      addHalo(new THREE.Vector3(hx, hy, hz), 6.5, [1.0, 0.82, 0.55]);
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
  const coreLamps = lamps.filter(l => !l.extra), extraLamps = lamps.filter(l => l.extra);
  scene.add(buildLampSet(coreLamps));
  const extraLampGroup = buildLampSet(extraLamps);
  scene.add(extraLampGroup);

  /* ---------- signs + reflections ---------- */
  const signs = [];
  {
    const r = rng(4242);
    let k = 0;
    for (let s = 70; s < L - 40; s += 88) {
      const side = k % 2 ? 1 : -1, hw = course.halfWidth(s);
      const ti = k % T.signs.length;
      signs.push({ s, off: side * (hw + 4.9), y: 5.6 + r() * 1.6, w: 5.4, h: 2.0, ti, color: [[1, 0.25, 0.65], [0.2, 0.9, 1], [1, 0.86, 0.3], [0.5, 1, 0.35], [0.7, 0.48, 1], [1, 0.52, 0.22]][ti], side, extra: k % 3 === 2 });
      addStreak(s, side * (hw + 2.2), 17, 5.0, [[1.15, 0.28, 0.7], [0.22, 1.0, 1.15], [1.05, 0.86, 0.3], [0.52, 1.05, 0.36], [0.78, 0.48, 1.15], [1.1, 0.55, 0.22]][ti]);
      k++;
    }
    for (let k2 = 0; k2 < 6; k2++) {
      const s = 130 + k2 * 230, side = k2 % 2 ? -1 : 1, hw = course.halfWidth(s);
      const ti = (k2 + 2) % T.signs.length;
      signs.push({ s, off: side * (hw + 7.5), y: 10.5, w: 3.4, h: 6.6, ti, color: [[1, 0.25, 0.65], [0.2, 0.9, 1], [1, 0.86, 0.3], [0.5, 1, 0.35], [0.7, 0.48, 1], [1, 0.52, 0.22]][ti], side, big: true, extra: true });
    }
  }
  const signGroups = T.signs.map((texture, ti) => {
    const list = signs.filter(sg => sg.ti === ti);
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide }), list.length);
    mesh.frustumCulled = false;
    mesh.userData.extra = [];
    list.forEach((sg, i) => {
      const p = surface(sg.s, sg.off, sg.y), h = course.heading(sg.s);
      dummy.position.copy(p);
      dummy.rotation.set(0, h + Math.PI + sg.side * -0.34, 0);
      dummy.scale.set(sg.w, sg.h, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      addHalo(p.clone().add(new THREE.Vector3(0, 0, 0)), sg.big ? 10 : 7.5, sg.color);
      if (sg.extra) mesh.userData.extra.push(i);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  });
  function applySignVisibility(showExtras) {
    for (const mesh of signGroups) {
      const ex = mesh.userData.extra;
      if (!ex.length) continue;
      const list = signs.filter(sg => sg.ti === signGroups.indexOf(mesh));
      if (showExtras) list.forEach((sg, i) => { const p = surface(sg.s, sg.off, sg.y), h = course.heading(sg.s); dummy.position.copy(p); dummy.rotation.set(0, h + Math.PI + sg.side * -0.34, 0); dummy.scale.set(sg.w, sg.h, 1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      else ex.forEach(i => { dummy.position.set(0, -999, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
      mesh.instanceMatrix.needsUpdate = true;
    }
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
      const mid = Math.floor((g.from + g.to) / 2);
      for (const f of [0.15, 0.42, 0.7, 0.95]) {
        const i = Math.round(mix(g.from, g.to, f)), s = i * ds;
        list.push({ s: s - 5, side: -g.sign, sign: g.sign });
      }
    }
    if (list.length) {
      const geo = new THREE.PlaneGeometry(2.6, 1.3);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: T.chevron, toneMapped: false, side: THREE.DoubleSide }), list.length);
      mesh.frustumCulled = false;
      list.forEach((c, i) => {
        const hw = course.halfWidth(c.s), p = surface(c.s, c.side * (hw + 3.1), 1.55), h = course.heading(c.s);
        dummy.position.copy(p);
        dummy.rotation.set(0, h + Math.PI + c.side * -0.25, 0);
        dummy.scale.set(c.sign > 0 ? -1 : 1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        addHalo(p, 4.5, [1.0, 0.82, 0.25]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
    }
  }

  /* ---------- gantry ---------- */
  let startLightMats = [];
  {
    const g = new THREE.Group();
    const hw = course.halfWidth(0), base = surface(0, 0, 0), h0 = course.heading(0);
    g.position.set(base.x, base.y, base.z);
    g.rotation.y = h0;
    const metal = new THREE.MeshStandardMaterial({ color: 0x23263a, roughness: 0.4, metalness: 0.8, envMapIntensity: 1 });
    const addBox = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
    for (const sx of [-1, 1]) {
      addBox(0.55, 6.9, 0.55, sx * (hw + 1.5), 3.45, 0, metal);
      addBox(0.12, 6.4, 0.12, sx * (hw + 1.22), 3.4, 0.22, new THREE.MeshBasicMaterial({ color: sx > 0 ? 0x33f0ff : 0xff3ea5, toneMapped: false }));
    }
    addBox(2 * hw + 3.6, 0.72, 0.6, 0, 6.85, 0, metal);
    addBox(2 * hw + 3.2, 0.12, 0.16, 0, 6.44, 0.36, new THREE.MeshBasicMaterial({ color: 0xff3ea5, toneMapped: false }));
    addBox(2 * hw + 3.2, 0.08, 0.14, 0, 7.24, 0.34, new THREE.MeshBasicMaterial({ color: 0x33f0ff, toneMapped: false }));
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw + 1.2, 1.55), new THREE.MeshBasicMaterial({ map: T.banner, toneMapped: false }));
    banner.position.set(0, 5.7, 0.36); g.add(banner);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x330808, toneMapped: false });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), mat);
      light.position.set((i - 1) * 0.8, 6.1, 0.45);
      g.add(light); startLightMats.push(mat);
    }
    scene.add(g);
    addHalo(surface(0, 0, 6.2), 16, [1, 0.35, 0.7]);
    addHalo(surface(0, -(hw + 1.5), 6.4), 8, [1, 0.35, 0.7]);
    addHalo(surface(0, hw + 1.5, 6.4), 8, [0.25, 0.9, 1]);
    addStreak(0, 0, 18, 12, [1.0, 0.28, 0.62]);
  }

  /* ---------- buildings ---------- */
  const buildingMat = new THREE.MeshStandardMaterial({ color: 0x14172c, roughness: 0.85, metalness: 0.15, envMapIntensity: 0.35 });
  buildingMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying float vBSeed; varying float vHCoord; varying float vSide;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 bwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        vWPos = bwp.xyz;
        vec3 bsc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        float blh = abs(normal.x) > 0.5 ? transformed.z * bsc.z : transformed.x * bsc.x;
        vHCoord = blh + instanceMatrix[3].x * 0.713 + instanceMatrix[3].z * 0.317;
        vSide = step(abs(normal.y), 0.5);
        vBSeed = mod(floor(abs(instanceMatrix[3].x) * 0.731 + abs(instanceMatrix[3].z) * 0.417), 97.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying float vBSeed; varying float vHCoord; varying float vSide;")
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
          float lit = step(0.52, r);
          vec3 wc = mix(vec3(1.0, 0.68, 0.34), vec3(0.4, 0.78, 1.0), step(0.84, r2));
          wc = mix(wc, vec3(1.0, 0.34, 0.72), step(0.94, r2));
          float glow = 0.3 + 0.7 * fract(r * 5.1);
          float dcam = length(vWPos - cameraPosition);
          float near = 1.0 - smoothstep(60.0, 260.0, dcam);
          float band = smoothstep(3.3, 3.5, vWPos.y) * (1.0 - smoothstep(4.6, 4.8, vWPos.y)) * side;
          float bs = fract(seed * 3.71);
          vec3 bc = mix(vec3(1.0, 0.22, 0.62), vec3(0.18, 0.85, 1.0), step(0.5, bs));
          bc = mix(bc, vec3(1.0, 0.72, 0.28), step(0.78, bs));
          totalEmissiveRadiance += wc * win * lit * glow * side * (0.3 + 0.95 * near) * 0.95 + bc * band * 0.6 * step(0.3, bs) * (0.4 + 0.6 * near);
          diffuseColor.rgb *= mix(0.45, 1.0, side) * (1.0 - 0.4 * win * side);
        }`);
  };
  function buildBuildingSet(list, seed) {
    const r = rng(seed);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.InstancedMesh(geo, buildingMat, list.length);
    mesh.frustumCulled = false;
    list.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rot, 0);
      dummy.scale.set(b.dx, b.h, b.dz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const tint = 0.75 + r() * 0.5;
      col.setRGB(tint * (0.8 + r() * 0.3), tint * (0.8 + r() * 0.25), tint * (1.0 + r() * 0.2));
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
        nearB.push({ x: p.x, y: y + h / 2 - 3, z: p.z, dx, h: h + 5, dz, rot: course.heading(s) + (r() - 0.5) * 0.12 });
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
      const x = -30 + Math.cos(a) * rad, z = 140 + Math.sin(a) * rad * 0.85, rr = Math.hypot(dx, dz) / 2;
      let clear = true;
      for (let k = 0; k < N; k += 12) if (Math.hypot(x - S.xs[k], z - S.zs[k]) < 90) { clear = false; break; }
      if (!clear || !fits(x, z, rr)) continue;
      placed.push({ x, z, r: rr });
      farB.push({ x, y: h / 2 - 4, z, dx, h: h + 8, dz, rot: r() * 0.5 });
    }
  }
  const nearMesh = buildBuildingSet(nearB, 11), midMesh = buildBuildingSet(midB, 12), farMesh = buildBuildingSet(farB, 13);
  scene.add(nearMesh, midMesh, farMesh);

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
    vertexShader: `attribute float aSize; attribute vec3 aColor; varying vec3 vC; uniform float uScale;
      void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(aSize * uScale / max(0.6, -mv.z), 1.0, 460.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.02, d); a *= a; gl_FragColor = vec4(vC * a, a); }`
  });
  const coreHaloList = { pos: [], col: [], size: [] };
  for (let i = 0; i < halos.pos.length; i += 3) { coreHaloList.pos.push(halos.pos[i], halos.pos[i + 1], halos.pos[i + 2]); coreHaloList.col.push(halos.col[i], halos.col[i + 1], halos.col[i + 2]); coreHaloList.size.push(halos.size[i / 3]); }
  const coreHalos = new THREE.Points(haloGeometry(coreHaloList), haloMat);
  coreHalos.frustumCulled = false;
  scene.add(coreHalos);

  const poolMat = new THREE.MeshBasicMaterial({ map: T.glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: true });
  const poolMesh = new THREE.Mesh(pools.build(), poolMat);
  poolMesh.renderOrder = 2;
  scene.add(poolMesh);
  const streakMat = new THREE.MeshBasicMaterial({ map: T.streak, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: true, side: THREE.DoubleSide });
  const streakMesh = new THREE.Mesh(streaks.build(), streakMat);
  streakMesh.renderOrder = 2;
  scene.add(streakMesh);

  /* ---------- stars + cones ---------- */
  const starItems = sim.items.filter(it => it.kind === "star");
  const coneItems = sim.items.filter(it => it.kind === "cone");
  const starMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshBasicMaterial({ color: 0xffe15a, toneMapped: false }), Math.max(1, starItems.length));
  starMesh.frustumCulled = false;
  scene.add(starMesh);
  const coneGeo = (() => {
    const parts = [];
    const body = new THREE.ConeGeometry(0.27, 0.7, 12, 1); body.translate(0, 0.38, 0);
    const cols = new Float32Array(body.attributes.position.count * 3);
    for (let i = 0; i < body.attributes.position.count; i++) {
      const y = body.attributes.position.getY(i);
      const band = y > 0.3 && y < 0.48;
      cols[i * 3] = band ? 0.95 : 0.95; cols[i * 3 + 1] = band ? 0.95 : 0.3; cols[i * 3 + 2] = band ? 1.0 : 0.06;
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
  const shadowMat = new THREE.MeshBasicMaterial({ map: T.shadow, transparent: true, opacity: 0.82, depthWrite: false, color: 0xffffff, fog: false });
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(0xbfd8ff) }, uOpacity: { value: 0.1 } },
    vertexShader: `varying float vT; void main(){ vT = clamp((position.z - 2.2) / 12.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vT; uniform vec3 uColor; uniform float uOpacity; void main(){ float a = pow(1.0 - vT, 1.7) * uOpacity; gl_FragColor = vec4(uColor * (1.0 - vT * 0.4), a); }`
  });
  const beamGeo = (() => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const c = new THREE.ConeGeometry(2.1, 12, 12, 1, true);
      c.rotateX(Math.PI / 2 + 0.06);
      c.translate(sx * 0.56, 0.64, 2.2 + 6.0);
      if (c.attributes.uv) c.deleteAttribute("uv");
      parts.push(c);
    }
    return mergeGeometries(parts, false);
  })();
  const flameGeo = (() => {
    const parts = [];
    for (const sx of [-1, 1]) {
      const c = new THREE.ConeGeometry(0.11, 1.0, 8, 1, true);
      c.rotateX(-Math.PI / 2);
      c.translate(sx * 0.42, 0.3, -2.4);
      if (c.attributes.uv) c.deleteAttribute("uv");
      parts.push(c);
    }
    return mergeGeometries(parts, false);
  })();
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

  const cars = [];
  const carDefs = [{ paint, player: true }, ...sim.rivals.map(r => ({ paint: r.paint, player: false, rival: r }))];
  for (const def of carDefs) {
    const group = new THREE.Group();
    const pMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(def.paint), vertexColors: true, metalness: 0.52, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.07, envMapIntensity: 2.6, side: THREE.DoubleSide });
    const g = def.player ? carGeo.player : carGeo.rival;
    const body = new THREE.Mesh(g.bodyGeo, pMat); body.castShadow = true; group.add(body);
    const glass = new THREE.Mesh(g.glassGeo, glassMat); group.add(glass);
    const head = new THREE.Mesh(g.headGeo, headMat); group.add(head);
    const tMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const tail = new THREE.Mesh(g.tailGeo, tMat); group.add(tail);
    group.add(buildNumberMesh(def.player ? "1" : (def.rival?.num || "2")));
    const beam = new THREE.Mesh(beamGeo, beamMat); group.add(beam);
    let flame = null;
    if (def.player) { flame = new THREE.Mesh(flameGeo, flameMat); flame.visible = false; group.add(flame); }
    scene.add(group);
    cars.push({ group, body, glass, head, tail, tMat, beam, flame, def, paint: def.paint });
  }

  const wheelMesh = new THREE.InstancedMesh(carGeo.wheelGeo, wheelMat, 6 * 4);
  wheelMesh.castShadow = true; wheelMesh.frustumCulled = false;
  scene.add(wheelMesh);
  const shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.1, 5.9), shadowMat, 6);
  shadowMesh.frustumCulled = false; shadowMesh.renderOrder = 1;
  scene.add(shadowMesh);

  const carHaloList = { pos: [], col: [], size: [] };
  const dynHaloCount = 6 * 3 + starItems.length;
  const dynHaloGeo = new THREE.BufferGeometry();
  const dynPos = new Float32Array(dynHaloCount * 3), dynCol = new Float32Array(dynHaloCount * 3), dynSize = new Float32Array(dynHaloCount);
  dynHaloGeo.setAttribute("position", new THREE.BufferAttribute(dynPos, 3));
  dynHaloGeo.setAttribute("aColor", new THREE.BufferAttribute(dynCol, 3));
  dynHaloGeo.setAttribute("aSize", new THREE.BufferAttribute(dynSize, 1));
  const dynHalos = new THREE.Points(dynHaloGeo, haloMat);
  dynHalos.frustumCulled = false;
  scene.add(dynHalos);

  const headPoolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: 0xfff0d0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const headPool = new THREE.Mesh(new THREE.PlaneGeometry(9, 15), headPoolMat);
  headPool.rotation.x = -Math.PI / 2; headPool.renderOrder = 3;
  scene.add(headPool);
  const brakePoolMat = new THREE.MeshBasicMaterial({ map: T.streak, color: 0xff2a22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const brakePool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9), brakePoolMat);
  brakePool.rotation.x = -Math.PI / 2; brakePool.renderOrder = 3;
  scene.add(brakePool);
  const underMat = new THREE.MeshBasicMaterial({ map: T.glow, color: new THREE.Color(paint), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const underglow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.4), underMat);
  underglow.rotation.x = -Math.PI / 2; underglow.renderOrder = 3;
  scene.add(underglow);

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
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy += 1.4 * dt; p.vx *= 0.97; p.vz *= 0.97;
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

  /* ---------- quality ---------- */
  let qualityIdx = 2, width = 1, height = 1, dpr = 1;
  const state = { fps: 60, calls: 0, triangles: 0, quality: "high", level: 2, renderer: glRenderer };
  function applyQuality(idx) {
    qualityIdx = clamp(idx, 0, 2);
    const q = QUALITY[qualityIdx];
    dpr = Math.min(1.5, window.devicePixelRatio || 1) * q.dprScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = q.shadows;
    moon.castShadow = q.shadows;
    if (moon.shadow.mapSize.x !== q.shadowSize) {
      moon.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null; }
    }
    extraLampGroup.visible = q.extraLamps;
    midMesh.visible = q.mid;
    farMesh.visible = q.far;
    carLight.visible = q.point;
    applySignVisibility(q.extraSigns);
    for (const car of cars) {
      const set = qualityIdx === 0 ? carGeo.low : (car.def.player ? carGeo.player : carGeo.rival);
      car.body.geometry = set.bodyGeo; car.glass.geometry = set.glassGeo; car.head.geometry = set.headGeo; car.tail.geometry = set.tailGeo;
    }
    wheelMesh.geometry = qualityIdx === 0 ? carGeo.wheelLow : carGeo.wheelHigh;
    state.quality = q.name; state.level = q.level;
    updateScale();
  }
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
  let camInit = false, time = 0, finishT = 0, frameAcc = 0, frameN = 0, cooldown = 0, goodStreak = 0, countdownLights = -1, lastFrameT = 0;
  let shake = 0;

  function carPose(obj, s, offset, heading, slope, yLift = 0, roll = 0) {
    const pt = course.pointAt(s, offset);
    const y = pt.y + yLift;
    obj.position.set(pt.x, y, pt.z);
    const trackH = pt.heading;
    const pitch = -Math.atan(slope) * Math.cos(wrapAngle(heading - trackH));
    obj.rotation.order = "YXZ";
    obj.rotation.set(pitch, heading, roll);
    return pt;
  }

  function addEventFx(ev) {
    const p = sim.player;
    if (ev.type === "cone") {
      for (let i = 0; i < 8; i++) emit(sparks, p.x, p.y + 0.5, p.z, Math.sin(i * 2.1) * 4, 2 + (i % 3), Math.cos(i * 1.7) * 4, 0.4, 0.5, [1, 0.55, 0.15], i);
      shake = Math.max(shake, 0.6);
    } else if (ev.type === "bump" || ev.type === "wall") {
      for (let i = 0; i < 6; i++) emit(sparks, p.x, p.y + 0.5, p.z, Math.sin(i * 2.3 + 1) * 3.5, 1.5 + (i % 2), Math.cos(i * 1.9) * 3.5, 0.35, 0.45, [1, 0.85, 0.45], i);
      shake = Math.max(shake, ev.type === "wall" ? 0.8 : 0.5);
    } else if (ev.type === "star") {
      const pt = course.pointAt(p.s, p.offset);
      for (let i = 0; i < 8; i++) emit(sparks, pt.x, pt.y + 1.0, pt.z, Math.sin(i * 0.8) * 2.5, 1.5 + (i % 3) * 0.8, Math.cos(i * 0.8) * 2.5, 0.55, 0.55, [1, 0.88, 0.3], i);
    } else if (ev.type === "turbo") {
      shake = Math.max(shake, 0.9);
    }
  }

  function update(dt, events, paused, real = 0) {
    time += dt;
    skyMat.uniforms.uTime.value = time;
    const p = sim.player, ratio = clamp(p.speed / PHYS.TOP, 0, 1.35), boost = p.boost > 0;
    const h = p.heading, fx = Math.sin(h), fz = Math.cos(h);

    for (const ev of events || []) addEventFx(ev);

    cars.forEach((car, i) => {
      const isP = car.def.player;
      const c = isP ? p : sim.rivals[i - 1];
      const s = isP ? p.s : c.s, off = isP ? p.offset : c.offset, hd = isP ? p.heading : c.heading;
      const slope = course.slope(s);
      const lean = isP ? (p.steer * 0.06 + p.lateral * 0.004) : (Math.atan2(c.offset - (c.prevOffset ?? c.offset), 0.4) * 0.5);
      carPose(car.group, s, off, hd, slope, 0.02, reduced ? 0 : clamp(lean, -0.09, 0.09));
      car.tMat.color.setScalar(isP ? (p.brake ? 1.75 : 0.55) : (c.brake ? 1.65 : 0.55));
      car.beam.visible = isP;
      if (car.flame) {
        car.flame.visible = boost;
        if (boost) { const f = 0.8 + 0.35 * Math.sin(time * 43 + i); car.flame.scale.set(1, 1, f); }
      }
    });

    const pSlope = course.slope(p.s);
    const pPos = tmp.set(p.x, p.y, p.z);

    if (!paused) {
      const wheelPositions = [[0.87, 1.42, 1], [-0.87, 1.42, 1], [0.87, -1.4, 0], [-0.87, -1.4, 0]];
      for (let i = 0; i < 6; i++) {
        const isP = i === 0, c = isP ? p : sim.rivals[i - 1];
        const s = isP ? p.s : c.s, off = isP ? p.offset : c.offset, hd = isP ? p.heading : c.heading, slope = course.slope(s);
        const pt = course.pointAt(s, off);
        const pitch = -Math.atan(slope) * Math.cos(wrapAngle(hd - pt.heading));
        const steer = isP ? p.steerAngle * 0.48 : Math.atan2(c.offset - (c.prevOffset ?? c.offset), 0.4) * 0.4;
        const spin = isP ? p.wheelSpin : c.wheelSpin;
        for (let w = 0; w < 4; w++) {
          const [lx, lz, front] = wheelPositions[w];
          const cy = Math.cos(hd), sy = Math.sin(hd);
          const wx = pt.x + lx * cy + lz * sy, wz = pt.z - lx * sy + lz * cy;
          dummy.position.set(wx, pt.y + 0.37 + 0.02, wz);
          dummy.rotation.order = "YXZ";
          dummy.rotation.set(spin, hd + (front ? steer : 0), 0);
          dummy.scale.set(lx < 0 ? -1 : 1, 1, 1);
          dummy.updateMatrix();
          wheelMesh.setMatrixAt(i * 4 + w, dummy.matrix);
        }
        dummy.position.set(pt.x, pt.y + 0.045, pt.z);
        dummy.rotation.order = "YXZ";
        dummy.rotation.set(-Math.PI / 2 + pitch, hd, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(i, dummy.matrix);
      }
      wheelMesh.instanceMatrix.needsUpdate = true;
      shadowMesh.instanceMatrix.needsUpdate = true;

      // stars & cones
      const lap = p.lapsCompleted;
      for (let i = 0; i < starItems.length; i++) {
        const it = starItems[i], gone = it.collectedLap === lap;
        if (gone) {
          dummy.position.set(0, -999, 0); dummy.scale.set(0.001, 0.001, 0.001); dummy.rotation.set(0, 0, 0);
        } else {
          const pt = course.pointAt(it.s, it.offset);
          dummy.position.set(pt.x, pt.y + 1.0 + Math.sin(time * 3 + it.id) * 0.16, pt.z);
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
          dummy.position.set(pt.x, pt.y + 0.02, pt.z);
          dummy.rotation.set(0, it.s, 0); dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        coneMesh.setMatrixAt(i, dummy.matrix);
      }
      coneMesh.instanceMatrix.needsUpdate = true;

      // dynamic halos: car lights + stars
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
        for (const lx of [-0.56, 0.56]) putHalo(x + lx * cy + 2.18 * sy, y + 0.64, z - lx * sy + 2.18 * cy, 1.7, 0.75, 0.88, 1.0);
        putHalo(x - 1.68 * sy, y + 0.94, z - 1.68 * cy, b ? 3.8 : 1.7, 1.0, b ? 0.14 : 0.07, 0.07);
      }
      for (let i = 0; i < starItems.length; i++) {
        const it = starItems[i], gone = it.collectedLap === lap;
        if (gone) { putHalo(0, -999, 0, 0.01, 0, 0, 0); continue; }
        const pt = course.pointAt(it.s, it.offset);
        putHalo(pt.x, pt.y + 1.0, pt.z, 4.6 + 0.6 * Math.sin(time * 5 + it.id), 1.0, 0.82, 0.28);
      }
      dynHaloGeo.attributes.position.needsUpdate = true;
      dynHaloGeo.attributes.aColor.needsUpdate = true;
      dynHaloGeo.attributes.aSize.needsUpdate = true;

      // player light pool + brake pool + underglow
      const ahead = course.pointAt(p.s + 7.5, p.offset * 0.4), ah = ahead.heading;
      headPool.position.set(ahead.x, ahead.y + 0.05, ahead.z);
      headPool.rotation.set(-Math.PI / 2, 0, -ah);
      headPool.material.opacity = 0.38 + 0.1 * Math.sin(time * 20);
      const behind = course.pointAt(p.s - 4.2, p.offset), bh = behind.heading;
      brakePool.position.set(behind.x, behind.y + 0.06, behind.z);
      brakePool.rotation.set(-Math.PI / 2, 0, -bh);
      brakePoolMat.opacity = p.brake ? 0.6 : (p.boost > 0 ? 0.35 : 0);
      if (p.boost > 0) brakePoolMat.color.setRGB(1.0, 0.5, 0.18); else brakePoolMat.color.setRGB(1.0, 0.14, 0.1);
      underglow.position.set(p.x, p.y + 0.055, p.z);
      underglow.rotation.set(-Math.PI / 2, 0, -p.heading);
      underglow.material.opacity = 0.35 + 0.12 * Math.sin(time * 4);

      // exhaust / tire smoke
      const q = QUALITY[qualityIdx];
      const emitChance = dt * 60 * q.particles;
      if ((p.slide || p.offroad) && Math.random() < emitChance * 0.9) {
        const cy = Math.cos(p.heading), sy = Math.sin(p.heading);
        for (const sx of [-0.87, 0.87]) {
          emit(smoke, p.x + sx * cy - 1.4 * sy, p.y + 0.25, p.z - sx * sy - 1.4 * cy, (Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2, 0.65 + Math.random() * 0.35, 1.3 + Math.random() * 0.7, p.offroad ? [0.6, 0.48, 0.32] : [0.55, 0.56, 0.68], Math.random());
        }
      }
      if (boost && Math.random() < emitChance * 1.2) {
        for (const sx of [-0.47, 0.47]) emit(sparks, p.x + sx * Math.cos(p.heading) - 2.4 * Math.sin(p.heading), p.y + 0.32, p.z - sx * Math.sin(p.heading) - 2.4 * Math.cos(p.heading), -fx * 3 + (Math.random() - 0.5), 0.5 + Math.random(), -fz * 3 + (Math.random() - 0.5), 0.3, 0.7, [1.0, 0.55, 0.18], Math.random());
      }
      updateParticles(smoke, dt);
      updateParticles(sparks, dt);

      // camera
      const targetDist = 6.5 + ratio * 1.1, targetHeight = 2.22 + ratio * 0.16;
      let desiredPos, desiredLook;
      if (p.wait > 0) {
        const t = clamp(p.wait / 3, 0, 1);
        const ang = h + 0.62 + (1 - t) * (Math.PI - 0.62);
        const rad = 7.0 - (1 - t) * 0.5;
        desiredPos = tmp2.set(p.x + Math.sin(ang) * rad, p.y + 1.35 + (1 - t) * 0.3, p.z + Math.cos(ang) * rad);
        desiredLook = new THREE.Vector3(p.x, p.y + 0.72, p.z);
      } else if (p.over) {
        finishT += dt;
        const ang = h + Math.PI + finishT * 0.55;
        desiredPos = tmp2.set(p.x + Math.sin(ang) * 8.5, p.y + 2.6 + finishT * 0.2, p.z + Math.cos(ang) * 8.5);
        desiredLook = new THREE.Vector3(p.x, p.y + 0.8, p.z);
      } else {
        desiredPos = tmp2.set(p.x - fx * targetDist, p.y + targetHeight, p.z - fz * targetDist);
        desiredLook = new THREE.Vector3(p.x + fx * (6.0 + ratio * 4.5), p.y + 0.95, p.z + fz * (6.0 + ratio * 4.5));
      }
      if (!camInit) { camPos.copy(desiredPos); camLook.copy(desiredLook); camInit = true; }
      const k = 1 - Math.exp(-dt * (p.wait > 0 ? 3.2 : p.over ? 2.5 : 7.5));
      camPos.lerp(desiredPos, k);
      camLook.lerp(desiredLook, 1 - Math.exp(-dt * 9));
      shake = Math.max(0, shake - dt * 2.6);
      const sh = reduced ? 0 : shake * 0.09 + (boost ? 0.025 : 0) * ratio;
      camera.position.set(camPos.x + Math.sin(time * 53) * sh, camPos.y + Math.sin(time * 61 + 1) * sh, camPos.z + Math.cos(time * 47) * sh);
      const roll = reduced ? 0 : -p.steer * 0.045 - p.lateral * 0.003;
      camera.up.set(Math.sin(roll), Math.cos(roll), 0);
      camera.lookAt(camLook);
      const targetFov = 58 + ratio * 15 + (boost ? 5 : 0);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
      sky.position.set(camera.position.x, 0, camera.position.z);

      carLight.position.set(p.x, p.y + 1.6, p.z);
      moon.target.position.set(p.x + fx * 6, p.y, p.z + fz * 6);
      moon.position.set(p.x - 35, p.y + 70, p.z + 42);
      moon.target.updateMatrixWorld();
      rim.target.position.set(p.x, p.y + 0.7, p.z);
      rim.position.set(p.x - fx * 26 + 12, p.y + 18, p.z - fz * 26 + 8);
      rim.target.updateMatrixWorld();
      carLight.intensity = 55;

      // start lights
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

    // adaptive quality
    if (real > 0 && !paused) {
      frameAcc += real; frameN++; cooldown -= real;
      if (frameN >= 24 || frameAcc >= 0.75) {
        const avg = frameAcc / frameN; frameAcc = 0; frameN = 0;
        state.fps = Math.round(1 / Math.max(0.001, avg));
        if (cooldown <= 0) {
          if (avg > 1 / 38 && qualityIdx > 0) { applyQuality(qualityIdx - 1); cooldown = 1.6; goodStreak = 0; }
          else if (avg < 1 / 56 && qualityIdx < 2) { goodStreak++; if (goodStreak >= 2) { applyQuality(qualityIdx + 1); cooldown = 2.2; goodStreak = 0; } }
          else goodStreak = 0;
        }
      }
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
    if (moon.shadow.map) moon.shadow.map.dispose();
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch {}
  }

  return {
    render, resize, dispose, applyQuality,
    get quality() { return qualityIdx; },
    setQuality: applyQuality,
    state,
    renderer, scene, camera,
    glRenderer
  };
}
