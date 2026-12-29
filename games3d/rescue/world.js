import * as THREE from "../vendor/three.min.js";
import { cellCenter, islandInfo, islandRadius, waveHeight, waveSlope, roughAt, SIM_CONST, ISLAND_COLLISION_SCALE } from "./sim.js";
import { harbourLayout } from "./harbour.js";

const { CELL, WAVES } = SIM_CONST;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const C = hex => new THREE.Color(hex);

const hashN = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const c000 = hashN(ix, iy, iz), c100 = hashN(ix + 1, iy, iz), c010 = hashN(ix, iy + 1, iz), c110 = hashN(ix + 1, iy + 1, iz);
  const c001 = hashN(ix, iy, iz + 1), c101 = hashN(ix + 1, iy, iz + 1), c011 = hashN(ix, iy + 1, iz + 1), c111 = hashN(ix + 1, iy + 1, iz + 1);
  const x00 = lerp(c000, c100, ux), x10 = lerp(c010, c110, ux), x01 = lerp(c001, c101, ux), x11 = lerp(c011, c111, ux);
  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz) * 2 - 1;
}
const fbm = (x, y, z) => noise3(x, y, z) * 0.6 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.12;

function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = color instanceof THREE.Color ? color : C(color);
  const n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function merge(parts) {
  const clean = parts.filter(Boolean);
  if (!clean.length) return null;
  const g = clean.length === 1 ? clean[0] : THREE.mergeGeometries(clean, false);
  if (clean.length > 1) clean.forEach(p => p.dispose());
  return g;
}
function box(w, h, d, x, y, z, color, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return paint(g, color);
}
function cyl(rt, rb, h, seg, x, y, z, color, rx = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, color);
}
function cone(r, h, seg, x, y, z, color, rx = 0, rz = 0) {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return paint(g, color);
}
function sphere(r, x, y, z, color, sx = 1, sy = 1, sz = 1, seg = 12) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)));
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, color);
}
function tube(points, radius, color, seg = 22, rad = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V3(p[0], p[1], p[2])), closed);
  const g = new THREE.TubeGeometry(curve, seg, radius, rad, closed);
  return paint(g, color);
}
function flatTri(a, b, c, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
  g.computeVertexNormals();
  return paint(g, color);
}
function smoothRock(r, x, y, z, color, seed = 1, opts = {}) {
  const { wet = null, sx = 1, sy = 0.82, sz = 1, detail = 12, rough = 0.24, wetLine = 0.95 } = opts;
  const g = new THREE.SphereGeometry(r, detail, Math.max(7, Math.round(detail * 0.72)));
  const p = g.attributes.position, n = p.count;
  const ox = (seed % 17) * 0.37, oy = ((seed * 7) % 13) * 0.41, oz = ((seed * 13) % 19) * 0.29;
  const c0 = color instanceof THREE.Color ? color : C(color);
  const cw = wet ? (wet instanceof THREE.Color ? wet : C(wet)) : c0;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const vx = p.getX(i) / r, vy = p.getY(i) / r, vz = p.getZ(i) / r;
    const d = 1 + rough * fbm(vx * 1.5 + ox, vy * 1.5 + oy, vz * 1.5 + oz) + rough * 0.4 * noise3(vx * 3.6 + oz, vy * 3.6 + ox, vz * 3.6 + oy);
    const px = vx * r * d * sx, py = vy * r * d * sy, pz = vz * r * d * sz;
    p.setXYZ(i, px, py, pz);
    const wy = y + py;
    const wetK = wet ? clamp(1 - (wy - 0.05) / wetLine, 0, 1) : 0;
    const shade = 0.84 + 0.22 * hashN(vx * 7 + ox, vy * 7 + oy, vz * 7 + oz);
    const c = c0.clone().lerp(cw, wetK).multiplyScalar(shade);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const uv = g.attributes.uv;
  if (uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.4, uv.getY(i) * 1.6);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.translate(x, y, z);
  const ng = g.toNonIndexed();
  g.dispose();
  return ng;
}
function roundedRectRing(hw, f, b, r, y, segs = 3) {
  const pts = [];
  const corners = [
    { cx: -hw + r, cz: f + r, a0: Math.PI, a1: Math.PI * 1.5 },
    { cx: hw - r, cz: f + r, a0: Math.PI * 1.5, a1: Math.PI * 2 },
    { cx: hw - r, cz: b - r, a0: 0, a1: Math.PI * 0.5 },
    { cx: -hw + r, cz: b - r, a0: Math.PI * 0.5, a1: Math.PI }
  ];
  for (const c of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = c.a0 + (c.a1 - c.a0) * (i / segs);
      pts.push([c.cx + Math.cos(a) * r, y, c.cz + Math.sin(a) * r]);
    }
  }
  return pts;
}
function loftRings(rings, colors, capColor) {
  const n = rings[0].length, pos = [], col = [], idx = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r], c = colors[r] instanceof THREE.Color ? colors[r] : C(colors[r]);
    for (const p of ring) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = r * n, b0 = (r + 1) * n;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      idx.push(a0 + k, a0 + k1, b0 + k1, a0 + k, b0 + k1, b0 + k);
    }
  }
  if (capColor) {
    const top = rings[rings.length - 1], base = pos.length / 3, c = capColor instanceof THREE.Color ? capColor : C(capColor);
    let cx = 0, cy = 0, cz = 0;
    for (const p of top) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= n; cy /= n; cz /= n;
    pos.push(cx, cy, cz); col.push(c.r, c.g, c.b);
    const r0 = (rings.length - 1) * n;
    for (let k = 0; k < n; k++) idx.push(base, r0 + k, r0 + (k + 1) % n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const ng = g.toNonIndexed();
  g.dispose();
  ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
  return ng;
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
function cloudTexture() {
  const c = makeCanvas(256, 128), ctx = c.getContext("2d"), rr = rnd(91);
  for (let i = 0; i < 26; i++) {
    const x = 34 + rr() * 188, y = 54 + (rr() - 0.5) * 46, r = 18 + rr() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.85)");
    g.addColorStop(0.55, "rgba(255,255,255,0.38)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function foamTexture() {
  const c = makeCanvas(128, 128), ctx = c.getContext("2d"), rr = rnd(37);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 190; i++) {
    const x = rr() * 128, y = rr() * 128, r = 1 + rr() * 4.5;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + rr() * 0.55})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function sprayTexture() {
  const c = makeCanvas(64, 64), ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.4, "rgba(235,250,255,0.55)");
  g.addColorStop(1, "rgba(235,250,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function glowTexture() {
  const c = makeCanvas(64, 64), ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,255,255,0.78)");
  g.addColorStop(0.55, "rgba(255,255,255,0.24)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function foamRingTexture() {
  const c = makeCanvas(256, 256), ctx = c.getContext("2d"), rr = rnd(55);
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const a = rr() * Math.PI * 2;
    const r = 98 + (rr() - 0.5) * 36 + 7 * Math.sin(a * 7);
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    const rad = 2 + rr() * 8;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${0.3 + rr() * 0.5})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function rockTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext("2d"), img = ctx.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let val = 0.78 + 0.14 * fbm(u * 7, v * 7, 0.4) + 0.08 * fbm(u * 19, v * 19, 1.7);
      const crack = Math.abs(fbm(u * 4.2, v * 4.2, 2.3));
      if (crack < 0.055) val *= 0.62 + crack * 3.5;
      const grain = (hashN(x * 0.9, y * 0.9, 3.1) - 0.5) * 0.1;
      const k = clamp((val + grain) * 255, 0, 255);
      const i = (y * S + x) * 4;
      d[i] = k; d[i + 1] = k; d[i + 2] = k; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function islandTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext("2d"), img = ctx.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const w = (k, ph) => Math.sin(Math.PI * 2 * (u * k + v * (k % 3)) + ph);
      let val = 0.82 + 0.1 * w(3, 0.4) * Math.sin(Math.PI * 2 * v * 2 + 1.1) + 0.07 * w(5, 1.7) + 0.05 * w(9, 2.6);
      val += 0.06 * Math.sin(Math.PI * 2 * (u * 13 - v * 11) + 4 * Math.sin(Math.PI * 2 * v * 3));
      val += (hashN(x * 0.7, y * 0.7, 5.3) - 0.5) * 0.09;
      const k = clamp(val * 255, 0, 255);
      const i = (y * S + x) * 4;
      d[i] = k; d[i + 1] = k; d[i + 2] = k; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function teakTexture() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext("2d"), img = ctx.createImageData(S, S), d = img.data;
  const rr = rnd(63), tones = Array.from({ length: 8 }, () => 0.86 + rr() * 0.26);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const plank = Math.floor(u * 8), pu = u * 8 - plank;
      let base = tones[plank];
      if (pu < 0.055 || pu > 0.945) base *= 0.42;
      const grain = 0.08 * Math.sin(Math.PI * 2 * (u * 22 + 0.3 * Math.sin(Math.PI * 2 * v * 3 + plank)) + plank) + 0.05 * Math.sin(Math.PI * 2 * v * 9 + plank * 2.1);
      const val = clamp((base + grain) * 255, 0, 255);
      const r = clamp(val * 0.86, 0, 255), g = clamp(val * 0.63, 0, 255), b = clamp(val * 0.4, 0, 255);
      const i = (y * S + x) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function woodTexture() {
  const S = 128, c = makeCanvas(S, S), ctx = c.getContext("2d"), img = ctx.createImageData(S, S), d = img.data;
  const rr = rnd(47), tones = Array.from({ length: 6 }, () => 0.75 + rr() * 0.3);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const plank = Math.floor(v * 6), pv = v * 6 - plank;
      let base = tones[plank];
      if (pv < 0.07 || pv > 0.93) base *= 0.45;
      const grain = 0.07 * Math.sin(Math.PI * 2 * (v * 16 + 0.25 * Math.sin(Math.PI * 2 * u * 3 + plank))) + 0.04 * Math.sin(Math.PI * 2 * u * 8 + plank);
      const val = clamp((base + grain) * 255, 0, 255);
      const i = (y * S + x) * 4;
      d[i] = clamp(val * 0.66, 0, 255); d[i + 1] = clamp(val * 0.5, 0, 255); d[i + 2] = clamp(val * 0.34, 0, 255); d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function decalTexture() {
  const c = makeCanvas(1024, 256), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 1024, 256);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const draw = (text, x, y, size, stroke, fill) => {
    ctx.font = `900 ${size}px Nunito, "Arial Black", Arial, sans-serif`;
    ctx.lineWidth = size * 0.16;
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  };
  draw("COAST", 185, 108, 28, "#0d2233", "#ffffff");
  draw("RESCUE", 185, 150, 62, "#0d2233", "#ffffff");
  ctx.fillStyle = "#ff8a2a"; ctx.fillRect(50, 182, 270, 9);
  draw("COAST RESCUE", 540, 114, 32, "#0d2233", "#ffffff");
  draw("HARBOUR UNIT 3", 540, 148, 17, "#0d2233", "#ffd166");
  draw("COAST RESCUE", 870, 112, 34, "#0d2233", "#ffffff");
  draw("HARBOUR UNIT 3", 870, 154, 19, "#0d2233", "#ffd166");
  ctx.fillStyle = "#ff8a2a"; ctx.fillRect(790, 178, 160, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function numberAtlas() {
  const c = makeCanvas(480, 320), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 480, 320);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let n = 1; n <= 24; n++) {
    const col = (n - 1) % 6, row = Math.floor((n - 1) / 6);
    const cx = col * 80 + 40, cy = row * 80 + 40;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(cx, cy, 35, 0, 7); ctx.fill();
    ctx.lineWidth = 5.5; ctx.strokeStyle = "#082033"; ctx.stroke();
    ctx.fillStyle = "#082033";
    ctx.font = "900 54px Nunito, system-ui, sans-serif";
    ctx.fillText(String(n), cx, cy + 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function shoreTexture(level, bay) {
  const N = 128, data = new Uint8Array(N * N * 4);
  const islands = [];
  for (let c = 0; c < 36; c++) if (bay.map[c] === "#") { const p = cellCenter(c), info = islandInfo(level, c); islands.push({ x: p.x, z: p.z, r: info.radius }); }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = -150 + (i + 0.5) / N * 300, z = -150 + (j + 0.5) / N * 300;
      let shore = 0, shallow = 0;
      for (const isl of islands) {
        const d = Math.hypot(x - isl.x, z - isl.z) - isl.r;
        if (d < 0) { shore = 1; shallow = 1; break; }
        shore = Math.max(shore, clamp(1 - d / 14, 0, 1));
        shallow = Math.max(shallow, clamp(1 - d / 44, 0, 1));
      }
      const col = clamp(Math.floor((x + 150) / CELL), 0, 5), row = clamp(Math.floor((z + 150) / CELL), 0, 5);
      const rough = bay.map[row * 6 + col] === "~" ? 1 : 0;
      const k = (j * N + i) * 4;
      data[k] = Math.round(shore * 255);
      data[k + 1] = Math.round(rough * 255);
      data[k + 2] = Math.round(shallow * 255);
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const WATER_VERT = `
uniform float uTime;
uniform float uAmp;
uniform vec2 uCenter;
uniform vec4 uWaves[5];
uniform float uOmega[5];
uniform sampler2D uMap;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vWaveH;
varying float vRough;
void main() {
  vec2 local = position.xz;
  vec2 world = local + uCenter;
  vec2 uv = (world + 150.0) / 300.0;
  float rough = texture2D(uMap, clamp(uv, 0.002, 0.998)).g;
  float fade = 1.0 - smoothstep(220.0, 720.0, length(local));
  float amp = uAmp * (1.0 + rough * 0.9) * fade;
  float h = 0.0;
  vec2 grad = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    vec4 w = uWaves[i];
    float ph = dot(w.xy, world) - uOmega[i] * uTime + w.w;
    h += w.z * (sin(ph) + 0.18 * sin(2.0 * ph + 0.7));
    grad += w.z * (cos(ph) + 0.36 * cos(2.0 * ph + 0.7)) * w.xy;
  }
  h *= amp;
  grad *= amp;
  vWorld = vec3(world.x, h, world.y);
  vNormal = normalize(vec3(-grad.x, 1.0, -grad.y));
  vWaveH = h;
  vRough = rough;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
const WATER_FRAG = `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFoam;
uniform vec3 uWaveColor;
uniform vec3 uBoatPos;
uniform vec2 uBoatDir;
uniform float uSearch;
uniform float uFog;
uniform float uFlash;
uniform float uNight;
uniform float uStorm;
uniform sampler2D uMap;
varying vec3 vWorld;
varying vec3 vNormal;
varying float vWaveH;
varying float vRough;
void main() {
  vec2 p = vWorld.xz;
  vec2 uv = (p + 150.0) / 300.0;
  vec4 map = texture2D(uMap, clamp(uv, 0.002, 0.998));
  float shore = map.r, rough = map.g, shallow = map.b;
  float distCam = length(cameraPosition - vWorld);
  float detail = 1.0 - smoothstep(90.0, 480.0, distCam);
  vec2 rip = vec2(
    cos(p.x * 0.83 + p.y * 0.41 + uTime * 1.7) + 0.6 * cos(p.x * 0.37 - p.y * 0.63 + uTime * 1.1),
    cos(p.y * 0.77 - p.x * 0.33 - uTime * 1.5) + 0.6 * cos(p.y * 0.31 + p.x * 0.53 + uTime * 0.9)
  );
  vec2 rip2 = vec2(
    cos(p.x * 2.3 - p.y * 1.7 + uTime * 2.6) + 0.5 * cos(p.x * 4.1 + p.y * 2.9 - uTime * 3.4),
    cos(p.y * 2.1 + p.x * 1.9 - uTime * 2.2) + 0.5 * cos(p.y * 3.7 - p.x * 2.3 + uTime * 3.1)
  );
  float chop = 0.09 + rough * 0.22 + uStorm * 0.12;
  vec3 N = normalize(vNormal + vec3(-rip.x - rip2.x * 0.55, 0.0, -rip.y - rip2.y * 0.55) * chop * detail);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.58 * pow(1.0 - ndv, 4.0);
  vec3 R = reflect(-V, N);
  float ry = clamp(R.y, 0.0, 1.0);
  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.32, ry));
  sky = mix(sky, uZenith, smoothstep(0.2, 0.85, ry));
  float sd = max(dot(R, uSunDir), 0.0);
  sky += uSunColor * (pow(sd, 120.0) * 0.35 + pow(sd, 18.0) * 0.08);
  vec3 body = mix(uDeep, uShallow, clamp(shallow * 0.85 + 0.34, 0.0, 1.0));
  body = mix(body, uWaveColor, smoothstep(0.35, 1.5, vWaveH) * 0.22);
  body = mix(body, uDeep * 0.72, rough * 0.28 + uStorm * 0.12);
  vec3 col = mix(body, sky, fres);
  vec3 H = normalize(uSunDir + V);
  float nh = max(dot(N, H), 0.0);
  float sparkle = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(p.x * 6.3 + p.y * 4.9 + uTime * 5.0 + 1.7 * sin(p.x * 1.9 - p.y * 2.3)), 3.0);
  float spec = (pow(nh, 520.0) * 1.25 + pow(nh, 90.0) * 0.02) * (1.0 - 0.55 * uStorm);
  spec += uNight * (pow(nh, 180.0) * 1.1 + pow(nh, 40.0) * 0.06) * (0.7 + 0.3 * sparkle);
  col += uSunColor * spec * sparkle;
  vec2 toCam = normalize(cameraPosition.xz - p);
  vec2 toMoon = normalize(uSunDir.xz + vec2(0.0001));
  float align = pow(max(dot(toCam, toMoon), 0.0), 9.0);
  float moonGlint = uNight * align * (0.3 + 0.7 * pow(0.5 + 0.5 * sin(p.x * 2.9 + p.y * 2.3 + uTime * 2.1), 3.0));
  col += uSunColor * moonGlint * 0.26;
  float band = smoothstep(0.72, 1.0, shore + 0.13 * sin(p.x * 0.41 + p.y * 0.33 + uTime * 1.9) + 0.07 * sin(p.x * 1.1 - uTime * 2.4));
  float crestNoise = 0.55 + 0.45 * sin(p.x * 0.9 + p.y * 0.7 + uTime * 1.4) * sin(p.y * 1.1 - p.x * 0.6 - uTime * 1.1);
  float crest = smoothstep(0.72 + 0.5 * uStorm, 1.4 + 0.85 * uStorm, vWaveH) * (0.16 + rough * 0.9 + uStorm * 0.26) * crestNoise;
  float wn = sin(p.x * 0.29 + p.y * 0.17 + uTime * 1.1) * sin(p.y * 0.33 - p.x * 0.13 - uTime * 0.8);
  float wn2 = sin(p.x * 0.71 - p.y * 0.43 + uTime * 2.3) * sin(p.y * 0.57 + p.x * 0.21 - uTime * 1.7);
  float whitecap = smoothstep(0.25, 0.7, wn + 0.5 * wn2 + vWaveH * 0.16);
  float breakLine = smoothstep(0.72, 0.94, sin(dot(p, vec2(0.23, 0.19)) + uTime * 1.9 + 2.2 * sin(p.x * 0.07 + p.y * 0.05)));
  float roughFoam = rough * (whitecap * 0.95 + breakLine * 0.45 + 0.12);
  float stormFoam = uStorm * (0.16 * smoothstep(0.55, 0.95, wn2 + 0.35 * whitecap) * (0.4 + 0.6 * crestNoise) + 0.012);
  float churn = rough * 0.16 * (0.5 + 0.5 * sin(p.x * 0.57 + p.y * 0.49 + uTime * 3.1));
  float foam = clamp(max(max(band * 0.5, crest * 0.9), max(roughFoam, max(stormFoam, churn))), 0.0, 1.0);
  float foamTex = 0.75 + 0.25 * sin(p.x * 2.1 + p.y * 1.7 + uTime * 1.3);
  col = mix(col, uFoam, foam * (0.6 - 0.1 * uStorm) * foamTex);
  vec2 bd = p - uBoatPos.xz;
  float along = dot(bd, uBoatDir);
  float across = abs(dot(bd, vec2(-uBoatDir.y, uBoatDir.x)));
  float poolBeam = smoothstep(3.0, 8.0, along) * (1.0 - smoothstep(26.0, 46.0, along));
  float poolW = 3.2 + along * 0.36;
  float pool = poolBeam * exp(-pow(across / poolW, 2.0) * 1.5) * uSearch;
  col += vec3(1.0, 0.93, 0.78) * pool * (0.34 + 0.22 * fres + 0.08 * sin(p.x * 1.7 + p.y * 1.3 + uTime * 2.0));
  col += vec3(0.55, 0.62, 0.8) * uFlash * 0.18;
  float fog = 1.0 - exp(-distCam * uFog);
  col = mix(col, uHorizon, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const SKY_FRAG = `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunSize;
uniform float uFlash;
uniform float uMoon;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.82, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uGlow * pow(sd, 14.0) * 0.18;
  col += uGlow * pow(sd, 48.0) * uMoon * 0.28;
  col += uSunColor * pow(sd, 180.0) * 0.8;
  float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.8, sd);
  float maria = 1.0 - uMoon * 0.16 * (0.5 + 0.5 * sin(d.x * 52.0 + d.z * 17.0) * sin(d.y * 46.0 - d.x * 21.0));
  col += uSunColor * disc * (1.1 + uMoon * 0.5) * maria;
  col += uSunColor * smoothstep(1.0 - uSunSize * 0.55, 1.0 - uSunSize * 0.2, sd) * uMoon * 0.35;
  col += vec3(0.55, 0.62, 0.8) * uFlash * 0.35;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const ENV_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const ENV_FRAG = `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSeaDeep;
uniform vec3 uSeaShallow;
uniform float uBoost;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
  sky = mix(sky, uZenith, smoothstep(0.2, 0.86, h));
  vec3 sea = mix(uSeaDeep, uSeaShallow, smoothstep(-0.55, 0.0, h));
  vec3 col = mix(sea, sky, smoothstep(-0.025, 0.025, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uGlow * pow(sd, 10.0) * 0.25;
  col += uSunColor * (pow(sd, 260.0) * 8.0 + pow(sd, 22.0) * 0.55 + pow(sd, 5.0) * 0.12);
  gl_FragColor = vec4(col * uBoost, 1.0);
}
`;
const BILLBOARD_VERT = `
attribute vec2 aCorner;
attribute vec2 aUv;
attribute float aSize;
attribute float aOpacity;
uniform vec3 uRight;
uniform vec3 uUp;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vec3 world = position + uRight * aCorner.x * aSize + uUp * aCorner.y * aSize * 0.5;
  vUv = aUv; vOpacity = aOpacity;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;
const CLOUD_FRAG = `
uniform sampler2D uMap;
uniform vec3 uTint;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vec4 t = texture2D(uMap, vUv);
  gl_FragColor = vec4(uTint * t.rgb, t.a * vOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const LABEL_FRAG = `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.02) discard;
  gl_FragColor = vec4(t.rgb, t.a * vOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const GLOW_VERT = `
attribute vec2 aCorner;
attribute float aSize;
attribute float aOpacity;
attribute vec3 aColor;
uniform vec3 uRight;
uniform vec3 uUp;
varying vec2 vUv;
varying float vOpacity;
varying vec3 vColor;
void main() {
  vec3 world = position + uRight * aCorner.x * aSize + uUp * aCorner.y * aSize;
  vUv = aCorner * 0.5 + 0.5;
  vOpacity = aOpacity; vColor = aColor;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;
const GLOW_FRAG = `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vOpacity;
varying vec3 vColor;
void main() {
  float a = texture2D(uMap, vUv).a * vOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const WAKE_VERT = `
attribute float aAlpha;
attribute vec2 aUv;
varying float vAlpha;
varying vec2 vUv;
void main() {
  vAlpha = aAlpha; vUv = aUv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const WAKE_FRAG = `
uniform sampler2D uMap;
uniform vec3 uColor;
varying float vAlpha;
varying vec2 vUv;
void main() {
  float a = texture2D(uMap, vUv).a * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const BEAM_VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const BEAM_FRAG = `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.7);
  float along = pow(clamp(vUv.y, 0.0, 1.0), 2.1);
  float a = uOpacity * along * edge;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor, a);
}
`;
const FOAM_RING_VERT = `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FOAM_RING_FRAG = `
uniform sampler2D uMap;
uniform vec3 uColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  float a = texture2D(uMap, vUv).a;
  a *= 0.72 + 0.28 * sin(uTime * 1.7 + vWorld.x * 0.12 + vWorld.z * 0.09);
  a *= uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function disposeInstanced(roots) {
  const seen = new Set();
  for (const root of roots) {
    if (!root) continue;
    root.traverse(o => {
      if (!o.isInstancedMesh || seen.has(o)) return;
      seen.add(o);
      try { o.dispose(); } catch {}
    });
  }
}

export function releaseTexture(texture) {
  if (!texture) return;
  try { texture.dispose && texture.dispose(); } catch {}
  try { if ("image" in texture) texture.image = null; } catch {}
}

export function pushAwayFromSwimmers(x, z, pending, clearance) {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of pending || []) {
      const p = cellCenter(c);
      let dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d < clearance) {
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        x = p.x + dx / d * clearance;
        z = p.z + dz / d * clearance;
      }
    }
  }
  return { x, z };
}

export function releaseRenderer(renderer) {
  try { renderer.dispose(); } catch {}
  try {
    const gl = renderer.getContext && renderer.getContext();
    if (!gl || !gl.isContextLost || !gl.isContextLost()) renderer.forceContextLoss();
  } catch {}
}

export function createWorld({ canvas, reduceMotion, onContextLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.4, 2600);
  const clock = { t: 0 };
  const disposables = [];
  const track = obj => { disposables.push(obj); return obj; };
  const tex = t => { track(t); return t; };

  const rockTex = tex(rockTexture());
  const islandTex = tex(islandTexture());
  const teakTex = tex(teakTexture());
  const woodTex = tex(woodTexture());
  const decalTex = tex(decalTexture());
  const glowTex = tex(glowTexture());
  const foamRingTex = tex(foamRingTexture());
  const cloudTex = tex(cloudTexture());
  const sprayTex = tex(sprayTexture());
  const foamTex = tex(foamTexture());
  const numberTex = tex(numberAtlas());

  const hemi = new THREE.HemisphereLight(0xbfe4ff, 0x0a2a3a, 0.8);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -70; sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0008;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  scene.add(fill);
  scene.add(fill.target);
  const search = new THREE.SpotLight(0xfff2c8, 0, 120, 0.36, 0.75, 1.0);
  scene.add(search);
  scene.add(search.target);
  const harbourLight = new THREE.PointLight(0xffd28a, 0, 90, 1.5);
  scene.add(harbourLight);
  const boatLamp = new THREE.PointLight(0xffd6a0, 0, 18, 2);
  scene.add(boatLamp);

  const envScene = new THREE.Scene();
  const envMat = new THREE.ShaderMaterial({
    vertexShader: ENV_VERT, fragmentShader: ENV_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: C("#0d5a8a") }, uMid: { value: C("#2f93c4") }, uHorizon: { value: C("#8fd8ee") },
      uGlow: { value: C("#fff2b0") }, uSunDir: { value: V3(0, 0.5, -1).normalize() }, uSunColor: { value: C("#fffbe6") },
      uSeaDeep: { value: C("#064a68") }, uSeaShallow: { value: C("#0f7f9c") }, uBoost: { value: 1.35 }
    }
  });
  const envMesh = new THREE.Mesh(track(new THREE.SphereGeometry(40, 32, 20)), track(envMat));
  envScene.add(envMesh);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null, envTheme = null;
  function updateEnv() {
    if (envRT) { envRT.dispose(); envRT = null; }
    try {
      envRT = pmrem.fromScene(envScene, 0.03, 0.1, 100);
      scene.environment = envRT.texture;
    } catch { scene.environment = null; }
  }

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: C("#0d5a8a") }, uMid: { value: C("#2f93c4") }, uHorizon: { value: C("#8fd8ee") }, uGlow: { value: C("#fff2b0") },
      uSunDir: { value: V3(0, 0.5, -1).normalize() }, uSunColor: { value: C("#fffbe6") }, uSunSize: { value: 0.0006 }, uFlash: { value: 0 }, uMoon: { value: 0 }
    }
  });
  const skyMesh = new THREE.Mesh(track(new THREE.SphereGeometry(1900, 32, 18)), track(skyMat));
  skyMesh.renderOrder = -10;
  skyGroup.add(skyMesh);

  const starGeo = new THREE.BufferGeometry();
  {
    const rr = rnd(17), pos = [];
    for (let i = 0; i < 380; i++) {
      const a = rr() * Math.PI * 2, y = 0.08 + rr() * 0.92, r = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * r * 1750, y * 1750, Math.sin(a) * r * 1750);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = new THREE.Points(track(starGeo), track(starMat));
  skyGroup.add(stars);

  const cloudMat = new THREE.ShaderMaterial({
    vertexShader: BILLBOARD_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false, fog: false,
    uniforms: { uMap: { value: cloudTex }, uTint: { value: C("#ffffff") }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) } }
  });
  const cloudGeo = new THREE.BufferGeometry();
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  const cloudMesh = new THREE.Mesh(track(cloudGeo), track(cloudMat));
  cloudMesh.frustumCulled = false;
  cloudGroup.add(cloudMesh);

  let mapTex = shoreTexture(0, { map: ".".repeat(36) });
  function releaseMapTexture() {
    if (!mapTex) return;
    releaseTexture(mapTex);
    mapTex = null;
  }
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, fog: false,
    uniforms: {
      uTime: { value: 0 }, uAmp: { value: 1 }, uCenter: { value: new THREE.Vector2() },
      uWaves: { value: WAVES.map(w => new THREE.Vector4(w.dx * w.k, w.dz * w.k, w.amp, w.ph)) },
      uOmega: { value: WAVES.map(w => w.omega) },
      uMap: { value: mapTex },
      uDeep: { value: C("#064a68") }, uShallow: { value: C("#0f7f9c") }, uHorizon: { value: C("#8fd8ee") },
      uZenith: { value: C("#0d5a8a") }, uMid: { value: C("#2f93c4") }, uSunDir: { value: V3(0, 0.5, -1).normalize() },
      uSunColor: { value: C("#fffbe6") }, uFoam: { value: C("#ffffff") }, uWaveColor: { value: C("#c8f6ff") },
      uBoatPos: { value: V3(0, 0, 0) }, uBoatDir: { value: new THREE.Vector2(0, -1) }, uSearch: { value: 0 },
      uFog: { value: 0.0016 }, uFlash: { value: 0 }, uNight: { value: 0 }, uStorm: { value: 0 }
    }
  });
  let waterGeo = null, waterMesh = null;
  function buildWater(rings, segs) {
    if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); }
    const pos = [], idx = [];
    pos.push(0, 0, 0);
    const r0 = 0.8, rMax = 1650;
    for (let i = 1; i <= rings; i++) {
      const r = r0 * Math.pow(rMax / r0, (i - 1) / (rings - 1));
      for (let s = 0; s < segs; s++) {
        const a = s / segs * Math.PI * 2;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + (s + 1) % segs, 1 + s);
    for (let i = 1; i < rings; i++) {
      const a0 = 1 + (i - 1) * segs, b0 = 1 + i * segs;
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs;
        idx.push(a0 + s, b0 + s1, b0 + s, a0 + s, a0 + s1, b0 + s1);
      }
    }
    waterGeo = new THREE.BufferGeometry();
    waterGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    waterGeo.setIndex(idx);
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.userData.rings = rings; waterMesh.userData.segs = segs;
    waterMesh.frustumCulled = false;
    waterMesh.renderOrder = -5;
    scene.add(waterMesh);
  }
  buildWater(48, 56);

  const mission = new THREE.Group();
  scene.add(mission);
  let missionDisposables = [];
  const mtrack = o => { missionDisposables.push(o); return o; };
  const mtex = t => { mtrack(t); return t; };
  let level = 0, bay = null, meta = null, theme = null, themeName = "day";
  let terrainBase = null, terrainDetail = null, terrainHigh = null, emissiveMesh = null;
  let beamMesh = null, beamMat = null, lighthousePos = V3(0, 0, 0), beamOrigin = V3(0, 0, 0);
  let foamRingMesh = null, foamRingMat = null, foamRings = [];
  let glowMesh = null, glowGeo = null, glowMat = null, glowData = null, staticGlows = [], boatGlows = [];
  let harbourSolids = [], pierSeg = null;
  let swimmers = null, buoys = null, labels = null;
  let boat = null, tug = null, wake = null, bowWave = null, spray = null, rain = null, bolt = null;
  let gulls = null, headlands = null, dolphins = null, sailboat = null, confetti = null;
  let boatParts = {};
  let quality = 1;
  let boatState = { x: 0, z: 0, heading: 0, speed: 0, steer: 0, throttle: 0, y: 0, pitch: 0, roll: 0 };
  let camPos = V3(0, 12, 160), camLook = V3(0, 0, 120);
  let planCells = [], hintCells = [];
  let swimmerVis = [];
  let tugState = { active: false, t: 0, x: 0, z: 0 };
  let flash = 0, lightningIn = 5, boltLife = 0;
  let searchOn = 0;
  let fogDensity = 0.0016;
  let sunDir = V3(0, 0.5, -1).normalize();
  let pod = { active: false, t: 0, next: 7, side: 1, x: 0, z: 0, heading: 0, members: [] };
  let sailAngle = 0.6;
  let confettiParts = [];
  let cheer = 0, hornTimer = 0, homeGlow = 0, cheerBurst = false;

  function visAmp() {
    const a = SIM_CONST.AMP_SCALE[themeName] || 1;
    return themeName === "storm" ? a * 1.18 : a;
  }

  function disposeMission() {
    disposeInstanced([mission, boat, tug]);
    missionDisposables.forEach(o => { try { o.dispose && o.dispose(); } catch {} });
    missionDisposables = [];
    while (mission.children.length) mission.remove(mission.children[0]);
    if (boat) { scene.remove(boat); boat = null; }
    if (tug) { scene.remove(tug); tug = null; }
    boatParts = {};
    terrainBase = terrainDetail = terrainHigh = emissiveMesh = null;
    beamMesh = beamMat = null;
    foamRingMesh = foamRingMat = null; foamRings = [];
    glowMesh = glowGeo = glowMat = glowData = null; staticGlows = []; boatGlows = [];
    harbourSolids = []; pierSeg = null;
    swimmers = buoys = labels = null;
    wake = bowWave = spray = rain = bolt = gulls = headlands = dolphins = sailboat = confetti = null;
    swimmerVis = [];
    pod = { active: false, t: 0, next: 7, side: 1, x: 0, z: 0, heading: 0, members: [] };
    confettiParts = [];
    cheer = 0; hornTimer = 0; homeGlow = 0; cheerBurst = false;
  }

  function themeColors(th) {
    return {
      ...th,
      zenith: C(th.sky[0]), mid: C(th.sky[1]), horizon: C(th.sky[2]), glow: C(th.sky[3]),
      seaShallow: C(th.sea[0]), seaDeep: C(th.sea[1]), orb: C(th.orb), orbGlow: C(th.orbGlow),
      cloud: C(th.cloud), rock: [C(th.rock[0]), C(th.rock[1])], grass: [C(th.grass[0]), C(th.grass[1])],
      sand: C(th.sand), foam: C(th.foam), accent: C(th.accent), accent2: C(th.accent2),
      wave: C(th.wave), waterGlow: C(th.waterGlow), headland: C(th.headland), headland2: C(th.headland2)
    };
  }

  function addGlow(x, y, z, color, size, opacities) {
    staticGlows.push({ x, y, z, color: color instanceof THREE.Color ? color : C(color), size, op: opacities });
  }
  function addFoamRing(x, z, r) {
    foamRings.push({ x, z, r });
  }

  function islandColor(type, h, peak, th, rr, a) {
    const c = new THREE.Color();
    const sand = th.sand, grass = th.grass[0], grass2 = th.grass[1], rock = th.rock[0], rock2 = th.rock[1];
    const n = rr();
    if (h < 0.35) {
      c.copy(rock2).lerp(rock, 0.25 + 0.2 * n);
      if (type === 3 || type === 0) c.lerp(sand.clone().multiplyScalar(0.72), 0.55);
    } else if (type === 3) {
      c.copy(sand).lerp(rock2, 0.06 + 0.12 * n);
      if (h > 1.35) c.lerp(grass, 0.35 + 0.25 * n);
    } else if (type === 2) {
      if (h > peak * 0.72) c.copy(grass).lerp(grass2, 0.2 + 0.5 * n);
      else c.copy(rock).lerp(rock2, 0.15 + 0.4 * n);
      if (h < 1.4) c.lerp(sand, 0.18);
    } else if (type === 1) {
      if (h < 1.1) c.copy(sand).lerp(rock, 0.12 + 0.2 * n);
      else c.copy(grass).lerp(grass2, 0.2 + 0.5 * n);
      if (h > peak * 0.7) c.lerp(rock, 0.28 + 0.2 * n);
    } else {
      if (h < 1.0) c.copy(sand).lerp(rock, 0.1 + 0.14 * n);
      else c.copy(grass).lerp(grass2, 0.2 + 0.55 * n);
      if (h > peak * 0.74) c.lerp(rock, 0.22);
    }
    const k = 0.88 + rr() * 0.2;
    c.multiplyScalar(k);
    return c;
  }

  function buildIsland(level, cell, th, baseParts, detailParts, sceneryParts, emParts) {
    const info = islandInfo(level, cell), p = cellCenter(cell), rr = rnd(Math.floor(info.seed * 1e9) + cell * 131 + level * 17);
    const { type, radius } = info;
    const segs = 36, rings = 14;
    const peak = [8.6, 6.4, 7.8, 2.3][type] * (0.86 + 0.28 * rr());
    const edge = radius * (0.95 + 0.07 * rr());
    const seedA = info.seed * 17.3 + cell * 0.7;
    const cliffA = rr() * Math.PI * 2;
    const shapeAt = a => {
      let s = 1 + 0.09 * Math.sin(a * 2 + seedA) + 0.055 * Math.sin(a * 3 + seedA * 1.7) + 0.035 * Math.sin(a * 5 + seedA * 2.3);
      if (type === 1 || type === 2) s -= 0.07 * Math.max(0, Math.cos(a - cliffA)) ** 2;
      if (type === 0 || type === 1) s -= 0.08 * Math.exp(-((Math.sin((a - cliffA - 1.3) * 0.5)) ** 2) * 18);
      return s;
    };
    const hAt = (t, a) => {
      let h;
      if (type === 3) {
        h = peak * Math.pow(1 - t, 1.2) * (0.72 + 0.28 * Math.sin(a * 2.3 + seedA));
        h = Math.max(h, 0.28 + 0.16 * Math.sin(a * 3 + seedA * 2));
        h *= 1 - smooth(0.78, 1.0, t) * 0.75;
      } else if (type === 2) {
        const plateau = 1 - smooth(0.4, 0.86, t);
        const cliff = Math.max(0, Math.cos(a - cliffA));
        h = peak * plateau * (0.78 + 0.22 * Math.sin(a * 3 + seedA)) * (1 + 0.18 * cliff);
        h += 0.55 * fbm(Math.cos(a) * 1.4 + seedA, Math.sin(a) * 1.4, t * 2.2) * (1 - t * 0.6);
        h *= 1 - smooth(0.86, 1.0, t) * 0.7;
      } else if (type === 1) {
        const cliff = Math.max(0, Math.cos(a - cliffA));
        h = peak * Math.pow(1 - t * t, 0.95) * (0.84 + 0.16 * Math.sin(a * 3 + seedA));
        h += cliff * 1.6 * (1 - smooth(0.55, 0.95, t));
        h *= 1 - smooth(0.86, 1.0, t) * 0.8;
      } else {
        h = peak * Math.pow(1 - t * t, 1.05) * (0.86 + 0.14 * Math.sin(a * 3 + seedA));
        h += 0.45 * fbm(Math.cos(a) * 1.6 + seedA, Math.sin(a) * 1.6, t * 2.4) * t;
        h = lerp(h, 0.34 + 0.08 * Math.sin(a * 4 + seedA), smooth(0.74, 0.97, t));
      }
      return Math.max(h, -0.9);
    };
    const pos = [], col = [], uv = [], idx = [];
    const addVert = (lx, ly, lz, h, t, a) => {
      pos.push(p.x + lx, ly, p.z + lz);
      const c = islandColor(type, h, peak, th, rr, a);
      if (ly < 0.45) c.lerp(th.rock[1], clamp(1 - ly / 0.45, 0, 1) * 0.55);
      col.push(c.r, c.g, c.b);
      uv.push(lx / (radius * 1.6) + 0.5, lz / (radius * 1.6) + 0.5);
    };
    const top = hAt(0, 0);
    addVert(0, top, 0, top, 0, 0);
    for (let r = 1; r <= rings; r++) {
      const t = r / rings;
      for (let s = 0; s < segs; s++) {
        const a = s / segs * Math.PI * 2;
        const rad = edge * t * shapeAt(a);
        const h = r === rings ? -1.4 : hAt(t, a);
        addVert(Math.cos(a) * rad, h, Math.sin(a) * rad, h, t, a);
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + (s + 1) % segs);
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * segs, b0 = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs;
        idx.push(a0 + s, b0 + s, b0 + s1, a0 + s, b0 + s1, a0 + s1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ng = g.toNonIndexed();
    g.dispose();
    baseParts.push(ng);
    addFoamRing(p.x, p.z, edge * 1.42);

    const boulders = type === 3 ? 5 : 4 + Math.floor(rr() * 4);
    for (let i = 0; i < boulders; i++) {
      const a = rr() * Math.PI * 2, rad = edge * (0.78 + rr() * 0.24), br = 0.7 + rr() * 1.7;
      const bx = p.x + Math.cos(a) * rad, bz = p.z + Math.sin(a) * rad;
      const by = type === 3 ? 0.18 + rr() * 0.35 : 0.3 + rr() * 0.9;
      baseParts.push(smoothRock(br, bx, by, bz, th.rock[1].clone().lerp(th.rock[0], 0.25 + rr() * 0.4), Math.floor(rr() * 1e6), { wet: th.rock[1].clone().multiplyScalar(0.45), sy: 0.78, detail: 10 }));
    }
    if (type === 2) {
      const stacks = 2 + Math.floor(rr() * 3);
      for (let i = 0; i < stacks; i++) {
        const a = cliffA + (rr() - 0.5) * 1.6, rad = edge * (0.92 + rr() * 0.14), sr = 1.4 + rr() * 1.5, sh = 3.4 + rr() * 3.8;
        const sx = p.x + Math.cos(a) * rad, sz = p.z + Math.sin(a) * rad;
        baseParts.push(smoothRock(sr, sx, 0.4, sz, th.rock[1].clone().lerp(th.rock[0], 0.3 + rr() * 0.35), Math.floor(rr() * 1e6), { wet: th.rock[1].clone().multiplyScalar(0.4), sy: sh / sr * 0.5 + 0.3, detail: 11, rough: 0.28 }));
        addFoamRing(sx, sz, sr * 2.5);
      }
    }
    if (type === 0 || type === 1 || type === 3) {
      const palmIsland = type === 3 || (type === 0 && rr() < 0.45);
      const trees = type === 3 ? 3 + Math.floor(rr() * 2) : type === 1 ? 4 + Math.floor(rr() * 3) : 3 + Math.floor(rr() * 3);
      for (let i = 0; i < trees; i++) {
        const a = rr() * Math.PI * 2, t = 0.16 + rr() * 0.44;
        const rad = edge * t * shapeAt(a), tx = p.x + Math.cos(a) * rad, tz = p.z + Math.sin(a) * rad;
        const ty = hAt(t, a);
        if (ty < 0.55) continue;
        const sc = 0.8 + rr() * 0.65;
        if (palmIsland) {
          const lean = (rr() - 0.5) * 1.4, la = rr() * Math.PI * 2;
          const pts = [];
          for (let k = 0; k <= 4; k++) { const u = k / 4; pts.push([tx + Math.cos(la) * lean * u * u * 1.5, ty - 0.2 + u * 3.6 * sc, tz + Math.sin(la) * lean * u * u * 1.5]); }
          sceneryParts.push(tube(pts, 0.16 * sc, "#7a5634", 8, 6));
          const topP = pts[4];
          for (let f = 0; f < 7; f++) {
            const fa = f / 7 * Math.PI * 2 + rr() * 0.4, fl = (1.6 + rr() * 0.7) * sc;
            const tipX = topP[0] + Math.cos(fa) * fl, tipZ = topP[2] + Math.sin(fa) * fl, tipY = topP[1] - 0.5 - rr() * 0.5;
            const midX = topP[0] + Math.cos(fa) * fl * 0.55, midZ = topP[2] + Math.sin(fa) * fl * 0.55, midY = topP[1] + 0.32;
            const px2 = -Math.sin(fa) * 0.34 * sc, pz2 = Math.cos(fa) * 0.34 * sc;
            const leafA = flatTri([topP[0] - px2, topP[1], topP[2] - pz2], [midX - px2 * 0.8, midY, midZ - pz2 * 0.8], [midX + px2 * 0.8, midY, midZ + pz2 * 0.8], th.grass[0].clone().lerp(th.grass[1], 0.25));
            const leafB = flatTri([topP[0] + px2, topP[1], topP[2] + pz2], [midX + px2 * 0.8, midY, midZ + pz2 * 0.8], [midX - px2 * 0.8, midY, midZ - pz2 * 0.8], th.grass[1].clone().multiplyScalar(0.95));
            const leafC = flatTri([midX - px2 * 0.8, midY, midZ - pz2 * 0.8], [tipX, tipY, tipZ], [midX + px2 * 0.8, midY, midZ + pz2 * 0.8], th.grass[0].clone().lerp(th.grass[1], 0.45));
            sceneryParts.push(leafA, leafB, leafC);
          }
        } else {
          sceneryParts.push(cyl(0.16 * sc, 0.26 * sc, 2.2 * sc, 7, tx, ty + 1.05 * sc, tz, "#684424"));
          const leaf1 = th.grass[0].clone().lerp(th.grass[1], rr() * 0.45);
          const leaf2 = th.grass[1].clone().multiplyScalar(0.82 + rr() * 0.22);
          sceneryParts.push(cone(1.5 * sc, 2.5 * sc, 9, tx, ty + 2.7 * sc, tz, leaf1));
          sceneryParts.push(cone(1.18 * sc, 2.2 * sc, 9, tx, ty + 3.95 * sc, tz, leaf2));
          sceneryParts.push(cone(0.82 * sc, 1.8 * sc, 8, tx, ty + 5.05 * sc, tz, leaf1.clone().multiplyScalar(0.92)));
        }
      }
      const houses = type === 3 ? (rr() < 0.55 ? 1 : 0) : (rr() < 0.75 ? 1 : 0) + (type === 0 && rr() < 0.3 ? 1 : 0);
      for (let hI = 0; hI < houses; hI++) {
        const a = rr() * Math.PI * 2, t = 0.26 + rr() * 0.22, rad = edge * t * shapeAt(a);
        const hx = p.x + Math.cos(a) * rad, hz = p.z + Math.sin(a) * rad, hy = Math.max(0.55, hAt(t, a) - 0.2);
        const ry = a + Math.PI * 0.5 + (rr() - 0.5) * 0.5;
        buildHouse(hx, hy, hz, ry, 0.9 + rr() * 0.25, th, rr, sceneryParts, emParts);
      }
    }
    if (type === 2) {
      for (let i = 0; i < 2; i++) {
        const a = rr() * Math.PI * 2, rad = edge * (0.2 + rr() * 0.3);
        const tx = p.x + Math.cos(a) * rad, tz = p.z + Math.sin(a) * rad;
        sceneryParts.push(cone(0.9 + rr() * 0.5, 2.4 + rr() * 1.6, 7, tx, peak * 0.72 + 1.2, tz, th.grass[1].clone().multiplyScalar(0.8)));
      }
    }
    if (type === 0 || type === 3) {
      if (rr() < 0.55) {
        const a = cliffA + Math.PI + (rr() - 0.5) * 0.8;
        buildJetty(p.x + Math.cos(a) * edge * 0.86, p.z + Math.sin(a) * edge * 0.86, a, 4.2 + rr() * 1.6, th, detailParts);
      }
    }
  }

  function buildHouse(hx, hy, hz, ry, sc, th, rr, sceneryParts, emParts) {
    const local = [], emLocal = [];
    const w = 3.3 * sc, d = 2.7 * sc, wallH = 2.3 * sc;
    const wallC = rr() < 0.5 ? "#f2e7d3" : rr() < 0.5 ? "#e9d9bd" : "#dfe6e8";
    const roofC = rr() < 0.55 ? "#c44a38" : "#3c566c";
    const trim = "#4b5a66";
    local.push(box(w + 0.25, 0.35 * sc, d + 0.25, 0, 0.18 * sc, 0, "#8c8f8e"));
    local.push(box(w, wallH, d, 0, 0.35 * sc + wallH * 0.5, 0, wallC));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) local.push(box(0.16, wallH, 0.16, sx * w * 0.5, 0.35 * sc + wallH * 0.5, sz * d * 0.5, trim));
    const roofBase = 0.35 * sc + wallH, ridgeH = 1.55 * sc;
    const slope = Math.atan2(ridgeH, w * 0.5), panelW = Math.hypot(w * 0.5, ridgeH) + 0.28 * sc;
    for (const sx of [-1, 1]) {
      const g = new THREE.BoxGeometry(panelW, 0.16 * sc, d + 0.5 * sc);
      g.rotateZ(-sx * slope);
      g.translate(sx * w * 0.25, roofBase + ridgeH * 0.5 + 0.06, 0);
      local.push(paint(g, roofC));
    }
    for (const sz of [-1, 1]) {
      const gable = flatTri([-w * 0.5, roofBase, sz * d * 0.5], [w * 0.5, roofBase, sz * d * 0.5], [0, roofBase + ridgeH, sz * d * 0.5], wallC);
      local.push(gable);
      const g2 = flatTri([w * 0.5, roofBase, sz * d * 0.5], [-w * 0.5, roofBase, sz * d * 0.5], [0, roofBase + ridgeH, sz * d * 0.5], wallC);
      local.push(g2);
    }
    local.push(box(0.5 * sc, 1.6 * sc, 0.5 * sc, w * 0.28, roofBase + ridgeH * 0.55, -d * 0.18, "#9a8f83"));
    local.push(box(0.62 * sc, 0.16 * sc, 0.62 * sc, w * 0.28, roofBase + ridgeH * 0.55 + 0.82 * sc, -d * 0.18, "#6f6a64"));
    local.push(box(0.72 * sc, 1.55 * sc, 0.1 * sc, -w * 0.18, 0.35 * sc + 0.78 * sc, d * 0.5 + 0.03, "#4a3a2c"));
    local.push(box(0.16 * sc, 0.16 * sc, 0.1 * sc, -w * 0.18 + 0.26 * sc, 0.35 * sc + 0.78 * sc, d * 0.5 + 0.09, "#d9c27a"));
    const winW = 0.62 * sc, winH = 0.62 * sc, winY = 0.35 * sc + 1.35 * sc;
    for (const sx of [-0.3, 0.3]) {
      const wx = sx * w, wz = d * 0.5 + 0.04;
      local.push(box(winW + 0.16 * sc, winH + 0.16 * sc, 0.07 * sc, wx, winY, wz, "#f6f2e8"));
      emLocal.push(box(winW, winH, 0.05 * sc, wx, winY, wz + 0.04 * sc, "#ffd98a"));
      emLocal.push(box(winW * 0.08, winH, 0.06 * sc, wx, winY, wz + 0.05 * sc, "#6b5a44"));
      emLocal.push(box(winW, winH * 0.08, 0.06 * sc, wx, winY, wz + 0.05 * sc, "#6b5a44"));
      addGlow(hx + Math.cos(ry) * wx + Math.sin(ry) * (wz + 0.1), hy + winY, hz - Math.sin(ry) * wx + Math.cos(ry) * (wz + 0.1), "#ffd48a", 1.4 * sc, { day: 0.06, dawn: 0.4, storm: 0.55, night: 0.8 });
    }
    for (const sx of [-1, 1]) {
      const wx = sx * (w * 0.5 + 0.04), wz = 0;
      local.push(box(0.07 * sc, winH + 0.14 * sc, winW + 0.14 * sc, wx, winY, wz, "#f6f2e8"));
      emLocal.push(box(0.05 * sc, winH, winW, wx + sx * 0.04 * sc, winY, wz, "#ffd98a"));
    }
    for (const g of local) { g.rotateY(ry); g.translate(hx, hy, hz); sceneryParts.push(g); }
    for (const g of emLocal) { g.rotateY(ry); g.translate(hx, hy, hz); emParts.push(g); }
  }

  function buildJetty(x, z, angle, len, th, detailParts) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const planks = 5;
    for (let i = 0; i < planks; i++) {
      const px = x + dx * (i + 0.5) * (len / planks), pz = z + dz * (i + 0.5) * (len / planks);
      detailParts.push(box(1.5, 0.14, len / planks * 0.86, px, 0.52, pz, i % 2 ? "#a68256" : "#927048", angle + Math.PI / 2));
    }
    for (const s of [-0.7, 0.7]) {
      for (let i = 0; i < 3; i++) {
        const u = (i + 0.4) / 3, px = x + dx * u * len - dz * s, pz = z + dz * u * len + dx * s;
        detailParts.push(cyl(0.1, 0.13, 1.5, 6, px, 0.25, pz, "#5c452e"));
      }
    }
  }

  function buildHarbour(level, bay, th, baseParts, detailParts, highParts, emParts) {
    const layout = harbourLayout(bay.home);
    const home = layout.home;
    const px = layout.pier.x, pzS = layout.pier.z0, pzN = layout.pier.z1;
    const pierLen = pzS - pzN, nPlanks = 6, step = pierLen / nPlanks;
    harbourSolids = [];
    pierSeg = { x: px, z0: pzS, z1: pzN, r: 4.2 };
    for (let i = 0; i < nPlanks; i++) {
      const z = pzS - (i + 0.5) * step;
      detailParts.push(box(2.9, 0.2, step * 0.88, px, 1.25, z, i % 2 ? "#9b7a52" : "#8a6b46"));
      detailParts.push(box(3.0, 0.08, 0.12, px, 1.36, z + step * 0.44, "#5e4930"));
    }
    const postZ = [0, 1, 2, 3].map(i => lerp(pzS - 0.8, pzN + 0.8, i / 3));
    for (let i = 0; i < postZ.length; i++) {
      const z = postZ[i];
      for (const s of [-1.45, 1.45]) {
        detailParts.push(cyl(0.2, 0.26, 4.4, 7, px + s, 0.5, z, "#5d452c"));
        detailParts.push(cyl(0.26, 0.26, 0.18, 7, px + s, 2.72, z, "#3d2f20"));
      }
      detailParts.push(box(2.9, 0.14, 0.14, px, 2.15, z, "#6b5236"));
      if (i < postZ.length - 1) {
        detailParts.push(cyl(0.07, 0.09, 2.6, 6, px + 1.45, 2.9, z, "#343b42"));
        detailParts.push(box(0.5, 0.16, 0.5, px + 1.45, 4.24, z, "#343b42"));
        emParts.push(cyl(0.24, 0.28, 0.42, 10, px + 1.45, 4.04, z, "#ffe2a0"));
        addGlow(px + 1.45, 4.04, z, "#ffd28a", 2.0, { day: 0.06, dawn: 0.5, storm: 0.65, night: 0.9 });
      }
    }
    for (let i = 0; i < postZ.length - 1; i++) {
      const z0 = postZ[i], z1 = postZ[i + 1];
      for (const s of [-1.45, 1.45]) {
        const pts = [];
        for (let k = 0; k <= 4; k++) { const u = k / 4; pts.push([px + s, 2.55 - Math.sin(u * Math.PI) * 0.35, lerp(z0, z1, u)]); }
        detailParts.push(tube(pts, 0.045, "#d9c9a2", 10, 5));
      }
    }
    const brx = layout.boathouse.x, brz = layout.boathouse.z;
    harbourSolids.push({ x: brx, z: brz, r: 8.0 });
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 0.3, rr2 = (2.8 + (i % 2) * 1.2) * 0.8;
      baseParts.push(smoothRock((3.4 + (i % 3) * 0.6) * 0.8, brx + Math.cos(a) * rr2, 0.35, brz + Math.sin(a) * rr2, th.rock[1].clone().lerp(th.rock[0], 0.3), 700 + i, { wet: th.rock[1].clone().multiplyScalar(0.42), sy: 0.72, detail: 11 }));
    }
    addFoamRing(brx, brz, layout.boathouse.foamR);
    detailParts.push(box(6.4, 0.7, 4.8, brx, 1.95, brz, "#8a8378"));
    detailParts.push(box(6.2, 3.2, 4.6, brx, 3.9, brz, "#e8d9bd"));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) detailParts.push(box(0.26, 3.3, 0.26, brx + sx * 3.05, 3.9, brz + sz * 2.25, "#5b4630"));
    for (let i = 0; i < 7; i++) detailParts.push(box(0.1, 3.1, 0.08, brx - 2.55 + i * 0.85, 3.9, brz + 2.32, "#c8b592"));
    const roofBase = 5.5, ridge = 2.0, slope = Math.atan2(ridge, 3.2), pw = Math.hypot(3.2, ridge) + 0.5;
    for (const sx of [-1, 1]) {
      const g = new THREE.BoxGeometry(pw, 0.22, 5.6);
      g.rotateZ(-sx * slope);
      g.translate(brx + sx * 1.6, roofBase + ridge * 0.5 + 0.08, brz);
      detailParts.push(paint(g, "#c44a38"));
    }
    for (const sz of [-1, 1]) {
      const zf = brz + sz * 2.3;
      detailParts.push(flatTri([brx - 3.1, roofBase, zf], [brx + 3.1, roofBase, zf], [brx, roofBase + ridge, zf], "#e8d9bd"));
      detailParts.push(flatTri([brx + 3.1, roofBase, zf], [brx - 3.1, roofBase, zf], [brx, roofBase + ridge, zf], "#e8d9bd"));
    }
    detailParts.push(box(0.8, 2.6, 0.8, brx + 1.8, roofBase + 1.3, brz - 1.2, "#9a8f83"));
    detailParts.push(box(0.95, 0.2, 0.95, brx + 1.8, roofBase + 2.68, brz - 1.2, "#6f6a64"));
    const doorZ = brz + 2.34;
    detailParts.push(box(1.9, 2.4, 0.14, brx - 0.9, 3.45, doorZ, "#33495c"));
    detailParts.push(box(2.1, 0.18, 0.2, brx - 0.9, 4.72, doorZ, "#f1e6d2"));
    const ringG = new THREE.TorusGeometry(0.42, 0.13, 8, 16);
    ringG.translate(brx + 1.55, 3.55, doorZ + 0.12);
    detailParts.push(paint(ringG, "#ff8a2a"));
    for (const sx of [-0.55, 0.55]) {
      const wx = brx + sx * 2.0 + 1.4, wy = 4.25, wz = brz + 2.34;
      detailParts.push(box(1.25, 1.15, 0.1, wx, wy, wz, "#f6f2e8"));
      emParts.push(box(1.0, 0.9, 0.08, wx, wy, wz + 0.06, "#ffd98a"));
      emParts.push(box(0.07, 0.9, 0.09, wx, wy, wz + 0.07, "#6b5a44"));
      emParts.push(box(1.0, 0.07, 0.09, wx, wy, wz + 0.07, "#6b5a44"));
      addGlow(wx, wy, wz + 0.3, "#ffd48a", 2.1, { day: 0.06, dawn: 0.45, storm: 0.6, night: 0.9 });
    }
    const signMat = mtrack(new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, depthWrite: false, roughness: 0.45, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const signGeo = new THREE.PlaneGeometry(3.4, 1.7);
    {
      const uv = signGeo.attributes.uv;
      const su0 = 720 / 1024, su1 = 1020 / 1024, sv0 = 1 - 205 / 256, sv1 = 1 - 55 / 256;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(su0, su1, uv.getX(i)), lerp(sv0, sv1, uv.getY(i)));
    }
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(brx - 0.9, 5.15, doorZ + 0.18);
    mission.add(sign);
    mtrack(signGeo);

    const lx = layout.lighthouse.x, lz = layout.lighthouse.z;
    lighthousePos.set(lx, 0, lz);
    harbourSolids.push({ x: lx, z: lz, r: 8.8 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + 0.2, rr2 = (2.6 + (i % 3) * 1.2) * 0.8, sr = (2.8 + (i % 3) * 0.9) * 0.8;
      baseParts.push(smoothRock(sr, lx + Math.cos(a) * rr2, 0.3 + (i % 2) * 0.25, lz + Math.sin(a) * rr2, th.rock[1].clone().lerp(th.rock[0], 0.25 + (i % 3) * 0.12), 770 + i, { wet: th.rock[1].clone().multiplyScalar(0.4), sy: 0.68, detail: 12, rough: 0.28 }));
    }
    baseParts.push(smoothRock(4.6 * 0.8, lx, 0.7, lz, th.rock[1].clone().lerp(th.rock[0], 0.38), 780, { wet: th.rock[1].clone().multiplyScalar(0.4), sy: 0.62, detail: 13, rough: 0.22 }));
    addFoamRing(lx, lz, layout.lighthouse.foamR);
    detailParts.push(cyl(2.55, 2.85, 1.5, 28, lx, 1.95, lz, "#c9c1ae"));
    detailParts.push(cyl(2.75, 2.75, 0.26, 28, lx, 2.66, lz, "#8f8b80"));
    const towerBands = [
      [2.02, 2.02, 2.8, 4.6, "#22384a"],
      [1.84, 2.02, 4.6, 7.4, "#f7f3e8"],
      [1.64, 1.84, 7.4, 9.9, "#cf4b3b"],
      [1.48, 1.64, 9.9, 11.8, "#f7f3e8"],
      [1.38, 1.48, 11.8, 12.9, "#cf4b3b"],
      [1.34, 1.38, 12.9, 13.35, "#f7f3e8"]
    ];
    for (const [rt, rb, y0, y1, col] of towerBands) detailParts.push(cyl(rt, rb, y1 - y0, 36, lx, (y0 + y1) * 0.5, lz, col));
    const hx = home.x - lx, hz = home.z - lz, hd = Math.hypot(hx, hz) || 1, ddx = hx / hd, ddz = hz / hd;
    const doorA = Math.atan2(ddx, ddz);
    const doorG = new THREE.BoxGeometry(0.95, 1.75, 0.22);
    doorG.translate(0, 0, 2.1);
    doorG.rotateY(doorA);
    doorG.translate(lx, 3.55, lz);
    detailParts.push(paint(doorG, "#2a3f52"));
    const arch = new THREE.CylinderGeometry(0.475, 0.475, 0.22, 14, 1, false, 0, Math.PI);
    arch.rotateZ(Math.PI / 2); arch.rotateY(doorA + Math.PI / 2); arch.translate(lx + Math.sin(doorA) * 2.1, 4.42, lz + Math.cos(doorA) * 2.1);
    detailParts.push(paint(arch, "#2a3f52"));
    for (const off of [1.15, -1.15, 2.4]) {
      const wa = doorA + off, wx = lx + Math.sin(wa) * 1.78, wz = lz + Math.cos(wa) * 1.78, wy = 7.0 + (off > 2 ? 2.4 : 0);
      const wg = new THREE.BoxGeometry(0.42, 0.72, 0.14);
      wg.translate(0, 0, 1.72); wg.rotateY(wa); wg.translate(lx, wy, lz);
      detailParts.push(paint(wg, "#22384a"));
      const eg = new THREE.BoxGeometry(0.3, 0.56, 0.06);
      eg.translate(0, 0, 1.82); eg.rotateY(wa); eg.translate(lx, wy, lz);
      emParts.push(paint(eg, "#ffe0a0"));
      addGlow(wx, wy, wz, "#ffd48a", 1.5, { day: 0.05, dawn: 0.35, storm: 0.5, night: 0.85 });
    }
    detailParts.push(cyl(2.25, 2.25, 0.28, 32, lx, 13.05, lz, "#3d4650"));
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      detailParts.push(cyl(0.045, 0.045, 1.05, 6, lx + Math.cos(a) * 2.12, 13.65, lz + Math.sin(a) * 2.12, "#2d353c"));
    }
    for (const yy of [13.95, 14.15]) {
      const tr = new THREE.TorusGeometry(2.12, 0.05, 6, 36);
      tr.rotateX(Math.PI / 2); tr.translate(lx, yy, lz);
      highParts.push(paint(tr, "#39434c"));
    }
    detailParts.push(cyl(1.26, 1.34, 0.5, 24, lx, 13.42, lz, "#f1ede2"));
    const lampGlassGeo = new THREE.CylinderGeometry(1.04, 1.08, 1.55, 28, 1, true);
    lampGlassGeo.translate(lx, 14.45, lz);
    const lampGlassMat = mtrack(new THREE.MeshPhysicalMaterial({ color: 0xbfe4ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.34, envMapIntensity: 2.2, emissive: 0xffd27a, emissiveIntensity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    const lampGlass = new THREE.Mesh(lampGlassGeo, lampGlassMat);
    mission.add(lampGlass);
    mtrack(lampGlassGeo);
    lampGlass.userData.mat = lampGlassMat;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      detailParts.push(cyl(0.045, 0.045, 1.58, 6, lx + Math.cos(a) * 1.07, 14.45, lz + Math.sin(a) * 1.07, "#2d353c"));
    }
    for (const yy of [13.68, 15.22]) {
      const tr = new THREE.TorusGeometry(1.07, 0.045, 6, 28);
      tr.rotateX(Math.PI / 2); tr.translate(lx, yy, lz);
      highParts.push(paint(tr, "#2d353c"));
    }
    emParts.push(cyl(0.42, 0.5, 0.9, 14, lx, 14.45, lz, "#fff3c4"));
    emParts.push(sphere(0.56, lx, 14.45, lz, "#fff8dc", 1, 1, 1, 12));
    const dome = new THREE.SphereGeometry(1.42, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.scale(1, 0.82, 1); dome.translate(lx, 15.28, lz);
    detailParts.push(paint(dome, "#cf4b3b"));
    detailParts.push(cyl(1.48, 1.48, 0.14, 24, lx, 15.3, lz, "#3a424a"));
    detailParts.push(cyl(0.05, 0.07, 1.3, 6, lx, 16.4, lz, "#39434c"));
    detailParts.push(sphere(0.17, lx, 17.1, lz, "#39434c", 1, 1, 1, 8));
    beamOrigin.set(lx, 14.45, lz);
    addGlow(lx, 14.45, lz, "#fff2c0", 8.5, { day: 0.1, dawn: 0.55, storm: 0.8, night: 1.0 });
    const beamGeo = new THREE.ConeGeometry(9.5, 120, 28, 1, true);
    beamGeo.translate(0, -60, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beam2 = beamGeo.clone();
    beam2.rotateY(Math.PI);
    const beamMerged = merge([beamGeo, beam2]);
    const bmat = mtrack(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: th.orbGlow.clone() }, uOpacity: { value: 0.3 } },
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG
    }));
    const beam = new THREE.Mesh(beamMerged, bmat);
    beam.position.copy(beamOrigin);
    beam.frustumCulled = false;
    mission.add(beam);
    mtrack(beamMerged);
    beamMesh = beam; beamMat = bmat;
    beamMesh.userData.mat = bmat;
    harbourLight.position.set(lx, 13.5, lz);
  }

  function buildHeadlands(th) {
    const parts = [], rr = rnd(53 + level * 7);
    for (let layer = 0; layer < 2; layer++) {
      const n = layer === 0 ? 16 : 14, rad0 = layer === 0 ? 520 : 900, rad1 = layer === 0 ? 760 : 1250;
      const baseCol = th.headland.clone().lerp(th.horizon, layer === 0 ? 0.18 : 0.45);
      const topCol = th.headland2.clone().lerp(th.horizon, layer === 0 ? 0.25 : 0.55);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rr() * 0.4, rad = lerp(rad0, rad1, rr());
        const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
        const w = (layer === 0 ? 110 : 180) + rr() * (layer === 0 ? 160 : 260);
        const h = (layer === 0 ? 16 : 28) + rr() * (layer === 0 ? 24 : 36);
        const d = w * (0.55 + rr() * 0.5);
        const g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
        const p = g.attributes.position, col = new Float32Array(p.count * 3);
        for (let k = 0; k < p.count; k++) {
          const px = p.getX(k), py = p.getY(k), pz = p.getZ(k);
          const bump = 1 + 0.16 * fbm(px * 2.2 + i * 1.7, pz * 2.2, layer + 0.4) + 0.08 * Math.sin(px * 5 + i);
          p.setXYZ(k, px * w * 0.5 * bump, py * h * bump, pz * d * 0.5 * bump);
          const c = baseCol.clone().lerp(topCol, clamp(py, 0, 1));
          col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
        }
        g.setAttribute("color", new THREE.BufferAttribute(col, 3));
        g.computeVertexNormals();
        g.rotateY(rr() * Math.PI);
        g.translate(x, -2, z);
        parts.push(g.toNonIndexed());
        g.dispose();
      }
    }
    const merged = merge(parts);
    if (!merged) return;
    const mat = mtrack(new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }));
    const mesh = new THREE.Mesh(merged, mat);
    mesh.frustumCulled = false;
    mission.add(mesh);
    mtrack(merged);
    headlands = mesh;
  }

  function buildClouds(th) {
    const rr = rnd(71 + level * 3), n = 16;
    const centers = [], corners = [], uvs = [], sizes = [], ops = [], idx = [];
    for (let i = 0; i < n; i++) {
      const a = rr() * Math.PI * 2, rad = 240 + rr() * 560, y = 65 + rr() * 135;
      const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      const size = 150 + rr() * 230, op = (1.05 + rr() * 0.75) * (th.cloudAlpha || 0.4);
      const base = centers.length / 3;
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [x, y2] of cs) {
        centers.push(cx, y, cz);
        corners.push(x, y2);
        uvs.push(x * 0.5 + 0.5, y2 * 0.5 + 0.5);
        sizes.push(size); ops.push(op);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    cloudGeo.dispose();
    cloudGeo.setAttribute("position", new THREE.Float32BufferAttribute(centers, 3));
    cloudGeo.setAttribute("aCorner", new THREE.Float32BufferAttribute(corners, 2));
    cloudGeo.setAttribute("aUv", new THREE.Float32BufferAttribute(uvs, 2));
    cloudGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
    cloudGeo.setAttribute("aOpacity", new THREE.Float32BufferAttribute(ops, 1));
    cloudGeo.setIndex(idx);
    cloudGeo.setDrawRange(0, n * 6);
    cloudMat.uniforms.uTint.value.copy(th.cloud);
  }

  function buildGulls(th) {
    if (!th.gulls) return;
    const n = 10;
    const body = [
      [0, 0, -0.75, 0.06], [0, 0, 0.7, 0.06], [-0.08, 0, 0, 0.12], [0.08, 0, 0, 0.12]
    ];
    const wingL = [
      [-0.06, 0.02, -0.15, 0.05], [-1.35, 0.1, -0.35, 0.02], [-1.5, 0.04, 0.05, 0.02],
      [-0.06, 0.02, 0.2, 0.05], [-1.35, 0.1, -0.35, 0.02], [-1.5, 0.04, 0.05, 0.02],
      [-0.06, 0.02, 0.2, 0.05], [-1.5, 0.04, 0.05, 0.02], [-1.15, 0.06, 0.38, 0.02]
    ];
    const wingR = wingL.map(v => [-v[0], v[1], v[2], v[3]]);
    const tris = [
      [-0.07, 0, -0.7, 0.09], [0, 0.1, -0.55, 0.12], [0.07, 0, -0.7, 0.09],
      [-0.07, 0, -0.7, 0.09], [0.07, 0, -0.7, 0.09], [0, 0, 0.05, 0.16],
      [0, 0, 0.05, 0.16], [0.07, 0, -0.7, 0.09], [0, 0, 0.85, 0.04],
      [-0.07, 0, -0.7, 0.09], [0, 0, 0.05, 0.16], [-0.07, 0, 0.85, 0.04],
      [0.07, 0, -0.7, 0.09], [0.07, 0, 0.85, 0.04], [0, 0, 0.05, 0.16],
      [-0.07, 0, -0.7, 0.09], [-0.07, 0, 0.85, 0.04], [0, 0, 0.05, 0.16]
    ];
    const pos = [], col = [];
    const pushTri = (arr, grey) => { for (const v of arr) { pos.push(v[0], v[1], v[2]); const c = C(grey ? "#b9c6d2" : "#f7fafc"); col.push(c.r, c.g, c.b); } };
    pushTri(wingL, false); pushTri(wingR, false); pushTri(tris, false);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mat = mtrack(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true }));
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mission.add(mesh);
    mtrack(geo);
    gulls = mesh;
    const home = cellCenter(bay.home);
    gulls.userData.seeds = Array.from({ length: n }, (_, i) => ({
      r: 28 + (i * 19) % 75, h: 13 + (i * 7) % 22, sp: 0.28 + (i % 5) * 0.075, ph: i * 1.63,
      cx: home.x + ((i * 53) % 140) - 70, cz: home.z - 20 - ((i * 29) % 100), flap: 4.5 + (i % 4) * 0.7
    }));
  }

  function buildSwimmers(level, bay, th) {
    const targets = bay.targets;
    const n = Math.max(1, targets.length);
    const mk = (geo, mat, count) => { const m = new THREE.InstancedMesh(geo, mat, count); m.frustumCulled = false; mission.add(m); mtrack(geo); mtrack(mat); return m; };
    const bodyGeo = new THREE.CapsuleGeometry(0.34, 0.62, 4, 8);
    const headGeo = new THREE.SphereGeometry(0.27, 12, 9);
    const jacketGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.62, 12);
    const ringGeo = new THREE.TorusGeometry(0.78, 0.19, 8, 18); ringGeo.rotateX(Math.PI / 2);
    const armGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.62, 7); armGeo.translate(0, 0.31, 0);
    const lightGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const bodyMat = mtrack(new THREE.MeshStandardMaterial({ color: 0x1f4f78, roughness: 0.7 }));
    const headMat = mtrack(new THREE.MeshStandardMaterial({ color: 0xf2c39a, roughness: 0.75 }));
    const jacketMat = mtrack(new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5, emissive: 0x3a1400, emissiveIntensity: 0.4, envMapIntensity: 0.7 }));
    const ringMat = mtrack(new THREE.MeshStandardMaterial({ color: 0xffc23d, roughness: 0.45, emissive: 0x3a2600, emissiveIntensity: 0.35, envMapIntensity: 0.7 }));
    const armMat = mtrack(new THREE.MeshStandardMaterial({ color: 0xf2c39a, roughness: 0.75 }));
    const lightMat = mtrack(new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    swimmers = {
      n, targets: targets.slice(),
      body: mk(bodyGeo, bodyMat, n), head: mk(headGeo, headMat, n), jacket: mk(jacketGeo, jacketMat, n),
      ring: mk(ringGeo, ringMat, n), arm: mk(armGeo, armMat, n), light: mk(lightGeo, lightMat, n)
    };
    swimmerVis = targets.map((cell, i) => ({ cell, state: "wait", climb: 0, from: null, phase: i * 1.9, deck: i }));
  }

  function buildBuoys() {
    const max = 28;
    const bodyGeo = new THREE.CylinderGeometry(0.34, 0.62, 1.9, 10);
    const topGeo = new THREE.SphereGeometry(0.4, 10, 8);
    const glowGeo = new THREE.SphereGeometry(0.55, 10, 8);
    const bodyMat = mtrack(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const topMat = mtrack(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const glowMat = mtrack(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; mission.add(m); mtrack(geo); return m; };
    buoys = { body: mk(bodyGeo, bodyMat), top: mk(topGeo, topMat), glow: mk(glowGeo, glowMat), max, glowMat };
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 4 * 3), 3));
    geo.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array(max * 4 * 2), 2));
    geo.setAttribute("aUv", new THREE.BufferAttribute(new Float32Array(max * 4 * 2), 2));
    geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    geo.setAttribute("aOpacity", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    const idx = [];
    for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    geo.setIndex(idx);
    const mat = mtrack(new THREE.ShaderMaterial({
      vertexShader: BILLBOARD_VERT, fragmentShader: LABEL_FRAG, transparent: true, depthWrite: false, fog: false,
      uniforms: { uMap: { value: numberTex }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) } }
    }));
    labels = new THREE.Mesh(geo, mat);
    labels.frustumCulled = false;
    labels.renderOrder = 5;
    mission.add(labels);
    mtrack(geo);
    labels.userData.max = max;
  }

  function buildGlowMesh() {
    const max = 64;
    glowData = { max };
    glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 4 * 3), 3));
    glowGeo.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array(max * 4 * 2), 2));
    glowGeo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    glowGeo.setAttribute("aOpacity", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    glowGeo.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(max * 4 * 3), 3));
    const idx = [];
    for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    glowGeo.setIndex(idx);
    glowGeo.setDrawRange(0, 0);
    glowMat = mtrack(new THREE.ShaderMaterial({
      vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uMap: { value: glowTex }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) } }
    }));
    glowMesh = new THREE.Mesh(glowGeo, glowMat);
    glowMesh.frustumCulled = false;
    glowMesh.renderOrder = 4;
    mission.add(glowMesh);
    mtrack(glowGeo);
    {
      const c = glowGeo.attributes.aCorner.array;
      for (let i = 0; i < max; i++) {
        const b = i * 8;
        c[b] = -1; c[b + 1] = -1; c[b + 2] = 1; c[b + 3] = -1; c[b + 4] = 1; c[b + 5] = 1; c[b + 6] = -1; c[b + 7] = 1;
      }
    }
  }

  function buildHull(stationsOut) {
    const N = 17, M = 13;
    const rowsColor = ["#f4f6f8", "#1d3147", "#e8542f", "#e8542f", "#f4f6f8", "#1d3147", "#1d3147", "#1d3147", "#f4f6f8", "#e8542f", "#e8542f", "#1d3147", "#f4f6f8"];
    const pos = [], col = [], idx = [], stations = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const z = lerp(-5.15, 4.75, t);
      const wRaw = 1.48 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.97 + 0.01) * 0.5), 0.75) * (1 - 0.05 * smooth(0.65, 1, t));
      const w = Math.max(0.03, wRaw) * (0.25 + 0.75 * Math.min(1, t * 8));
      const sheer = 1.03 + 0.72 * Math.pow(1 - t, 2.1);
      const keel = -0.36 - 0.32 * Math.pow(1 - t, 1.3) + 1.55 * Math.pow(Math.max(0, 0.22 - t) / 0.22, 2.0);
      const chine = 0.06;
      const pts = [
        [-w, sheer],
        [-w * 0.985, sheer - 0.16],
        [-w * 0.93, lerp(sheer, chine, 0.4)],
        [-w * 0.86, chine + 0.22],
        [-w * 0.66, chine - 0.16],
        [-w * 0.36, lerp(chine - 0.16, keel, 0.62)],
        [0, keel],
        [w * 0.36, lerp(chine - 0.16, keel, 0.62)],
        [w * 0.66, chine - 0.16],
        [w * 0.86, chine + 0.22],
        [w * 0.93, lerp(sheer, chine, 0.4)],
        [w * 0.985, sheer - 0.16],
        [w, sheer]
      ];
      stations.push({ z, w, sheer, pts });
      for (let k = 0; k < M; k++) {
        pos.push(pts[k][0], pts[k][1], z);
        const c = C(rowsColor[k]);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < N - 1; i++) {
      for (let k = 0; k < M - 1; k++) {
        const a = i * M + k, b = a + 1, c = a + M, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const last = stations[N - 1], base = pos.length / 3;
    pos.push(0, 0.35, last.z + 0.03);
    { const c = C("#f4f6f8"); col.push(c.r, c.g, c.b); }
    for (let k = 0; k < M; k++) {
      const p = last.pts[k];
      pos.push(p[0], p[1], last.z + 0.03);
      const c = C((k >= 2 && k <= 4) || (k >= 8 && k <= 10) ? "#e8542f" : (k === 5 || k === 7 ? "#1d3147" : "#f4f6f8"));
      col.push(c.r, c.g, c.b);
    }
    for (let k = 0; k < M - 1; k++) idx.push(base, base + 1 + k, base + 2 + k);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ng = g.toNonIndexed();
    g.dispose();
    ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    if (stationsOut) stationsOut.push(...stations);
    return ng;
  }

  function buildDeck(stations) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i], y = s.sheer - 0.09;
      const row = [[-s.w * 0.88, y, s.z], [0, y + 0.04, s.z], [s.w * 0.88, y, s.z]];
      for (const p of row) { pos.push(p[0], p[1], p[2]); uv.push(p[0] / 2.6 + 0.5, p[2] / 3.8 + 0.5); }
    }
    for (let i = 0; i < stations.length - 1; i++) {
      for (let k = 0; k < 2; k++) {
        const a = i * 3 + k, b = a + 1, c = a + 3, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function buildBoat(th) {
    boat = new THREE.Group();
    boat.rotation.order = "YXZ";
    scene.add(boat);
    const hullParts = [], glassParts = [], detailParts = [], metalParts = [], lightParts = [], decalParts = [];
    const stations = [];
    const hullGeo = buildHull(stations);
    hullParts.push(hullGeo);
    const deckGeo = buildDeck(stations);
    const deckMat = mtrack(new THREE.MeshStandardMaterial({ map: teakTex, roughness: 0.58, metalness: 0.04, envMapIntensity: 0.55, side: THREE.DoubleSide }));
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    mtrack(deckGeo);

    const orange = "#e8542f", white = "#f4f6f8", navy = "#1d3147", grey = "#aeb9c2", dark = "#26323c";
    hullParts.push(box(2.8, 0.12, 8.4, 0, 1.08, 0.1, white));
    hullParts.push(box(2.72, 0.2, 0.34, 0, 0.95, 4.62, white));
    hullParts.push(box(2.78, 0.12, 0.38, 0, 0.78, 4.62, orange));
    hullParts.push(box(2.3, 0.22, 0.5, 0, 0.36, 4.9, dark));
    hullParts.push(box(1.85, 0.16, 0.7, 0, 1.14, 4.0, "#d9dde1"));

    const cabRings = [
      roundedRectRing(0.99, -1.15, 1.66, 0.24, 1.02, 3),
      roundedRectRing(0.98, -1.10, 1.63, 0.24, 1.34, 3),
      roundedRectRing(0.93, -0.86, 1.54, 0.22, 2.04, 3),
      roundedRectRing(0.86, -0.64, 1.46, 0.2, 2.62, 3),
      roundedRectRing(0.82, -0.54, 1.4, 0.18, 2.86, 3)
    ];
    hullParts.push(loftRings(cabRings, ["#e8542f", "#f4f6f8", "#f4f6f8", "#f4f6f8"], null));
    const roofRings = [
      roundedRectRing(0.9, -0.62, 1.48, 0.22, 2.86, 3),
      roundedRectRing(0.9, -0.62, 1.48, 0.22, 2.98, 3),
      roundedRectRing(0.82, -0.54, 1.4, 0.18, 3.04, 3)
    ];
    hullParts.push(loftRings(roofRings, ["#f4f6f8", "#1d3147"], "#1d3147"));

    const wsTilt = 0.337;
    const addGlass = (g) => { glassParts.push(paint(g, "#14334a")); };
    const wsPane = (w, x, ry = 0) => {
      const g = new THREE.BoxGeometry(w, 0.5, 0.05);
      g.rotateX(wsTilt);
      if (ry) g.rotateY(ry);
      g.translate(x, 2.35, -0.775);
      addGlass(g);
      const fg = new THREE.BoxGeometry(w + 0.1, 0.58, 0.06);
      fg.rotateX(wsTilt);
      if (ry) fg.rotateY(ry);
      fg.translate(x, 2.35, -0.8);
      detailParts.push(paint(fg, white));
    };
    wsPane(0.62, 0);
    wsPane(0.42, -0.47, -0.16);
    wsPane(0.42, 0.47, 0.16);
    for (const s of [-1, 1]) {
      for (const z of [0.08, 0.98]) {
        const fg = new THREE.BoxGeometry(0.06, 0.58, 0.78);
        fg.rotateZ(s * 0.13);
        fg.translate(s * 0.915, 2.34, z);
        detailParts.push(paint(fg, white));
        const g = new THREE.BoxGeometry(0.05, 0.46, 0.64);
        g.rotateZ(s * 0.13);
        g.translate(s * 0.94, 2.34, z);
        addGlass(g);
      }
    }
    {
      const fg = new THREE.BoxGeometry(1.12, 0.74, 0.06);
      fg.translate(0, 2.34, 1.52);
      detailParts.push(paint(fg, white));
      const g = new THREE.BoxGeometry(0.96, 0.58, 0.05);
      g.translate(0, 2.34, 1.55);
      addGlass(g);
      const hatch = new THREE.BoxGeometry(0.62, 0.05, 0.52);
      hatch.translate(0, 3.07, 0.38);
      addGlass(hatch);
      const hf = new THREE.BoxGeometry(0.72, 0.04, 0.62);
      hf.translate(0, 3.05, 0.38);
      detailParts.push(paint(hf, white));
      detailParts.push(box(0.08, 0.62, 0.06, 0, 1.55, 1.6, "#1d3147"));
      detailParts.push(box(1.02, 0.14, 0.08, 0, 1.2, 1.6, orange));
    }

    detailParts.push(box(1.3, 0.34, 0.5, 0, 1.98, -0.45, "#1f2b36"));
    const wheel = new THREE.TorusGeometry(0.22, 0.035, 6, 16);
    wheel.translate(0, 2.1, -0.32);
    detailParts.push(paint(wheel, "#2b3640"));
    detailParts.push(cyl(0.03, 0.03, 0.25, 6, 0, 2.0, -0.35, "#2b3640", Math.PI / 2));
    lightParts.push(box(0.55, 0.04, 0.85, 0, 2.82, 0.5, "#ffcf8a"));
    lightParts.push(box(0.08, 0.16, 0.42, -0.86, 2.22, 0.5, "#ffb46a"));
    lightParts.push(box(0.08, 0.16, 0.42, 0.86, 2.22, 0.5, "#ffb46a"));

    const crew = (x, y, z, jacket, helmet, faceZ, omitRight = false) => {
      const legY = y + 0.31;
      detailParts.push(cyl(0.09, 0.1, 0.62, 7, x - 0.12, legY, z, "#223247"));
      detailParts.push(cyl(0.09, 0.1, 0.62, 7, x + 0.12, legY, z, "#223247"));
      detailParts.push(box(0.2, 0.14, 0.3, x - 0.12, y + 0.06, z + 0.04, "#1a232c"));
      detailParts.push(box(0.2, 0.14, 0.3, x + 0.12, y + 0.06, z + 0.04, "#1a232c"));
      const torsoY = y + 0.62 + 0.36;
      detailParts.push(cyl(0.27, 0.3, 0.72, 10, x, torsoY, z, "#223247"));
      detailParts.push(cyl(0.3, 0.33, 0.58, 12, x, torsoY + 0.04, z, jacket));
      detailParts.push(cyl(0.315, 0.315, 0.075, 12, x, torsoY + 0.2, z, "#f4f1d8"));
      detailParts.push(cyl(0.325, 0.325, 0.065, 12, x, torsoY - 0.14, z, "#f4f1d8"));
      detailParts.push(box(0.4, 0.1, 0.06, x, torsoY + 0.3, z + faceZ * 0.28, "#ffb02e"));
      const shY = y + 0.62 + 0.62;
      const armL = cyl(0.08, 0.075, 0.58, 7, x - 0.34, shY - 0.14, z + faceZ * 0.04, jacket, 0.12, 0.26);
      detailParts.push(armL);
      detailParts.push(sphere(0.085, x - 0.42, shY - 0.42, z + faceZ * 0.1, "#f0c39c", 1, 1, 1, 8));
      if (!omitRight) {
        detailParts.push(cyl(0.08, 0.075, 0.58, 7, x + 0.34, shY - 0.14, z + faceZ * 0.04, jacket, 0.12, -0.26));
        detailParts.push(sphere(0.085, x + 0.42, shY - 0.42, z + faceZ * 0.1, "#f0c39c", 1, 1, 1, 8));
      }
      const headY = y + 0.62 + 0.72 + 0.22;
      detailParts.push(sphere(0.21, x, headY, z, "#f0c39c", 1, 1.08, 1, 12));
      detailParts.push(sphere(0.245, x, headY + 0.12, z, helmet, 1, 0.72, 1.02, 12));
      detailParts.push(cyl(0.265, 0.265, 0.045, 14, x, headY + 0.03, z, helmet));
      detailParts.push(box(0.3, 0.08, 0.06, x, headY + 0.06, z + faceZ * 0.2, "#1b2836"));
      detailParts.push(box(0.1, 0.11, 0.1, x, headY, z + faceZ * 0.2, "#f0c39c"));
    };
    crew(-0.42, 1.02, 3.25, "#ff8a2a", "#f7f5ee", 1, true);
    crew(0.5, 1.02, 2.55, "#ffb02e", "#d94a36", 1, false);
    crew(0, 1.12, 0.35, "#223247", "#f7f5ee", -1, false);

    for (const s of [-1, 1]) {
      const pts = [];
      for (const st of stations) pts.push([s * st.w * 1.0, st.sheer + 0.03, st.z]);
      metalParts.push(tube(pts, 0.055, "#dfe6ea", 34, 6));
    }
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i < 7; i++) {
        const t = i / 6, st = stations[Math.round(t * (stations.length - 1))];
        pts.push([s * st.w * 0.78, st.sheer + 0.55 - 0.12 * Math.sin(t * Math.PI), st.z + 0.3]);
      }
      metalParts.push(tube(pts, 0.032, "#e6edf1", 22, 5));
      metalParts.push(cyl(0.03, 0.03, 0.55, 6, pts[0][0], pts[0][1] - 0.27, pts[0][2], "#dfe6ea"));
      metalParts.push(cyl(0.03, 0.03, 0.55, 6, pts[3][0], pts[3][1] - 0.27, pts[3][2], "#dfe6ea"));
      metalParts.push(cyl(0.03, 0.03, 0.55, 6, pts[6][0], pts[6][1] - 0.27, pts[6][2], "#dfe6ea"));
    }
    for (let i = 0; i < 4; i++) {
      const z = -1.8 + i * 1.9;
      const g = new THREE.TorusGeometry(0.16, 0.055, 6, 12);
      g.rotateY(Math.PI / 2);
      g.translate(0, 3.16, z);
      metalParts.push(paint(g, "#e6edf1"));
    }
    for (const s of [-1, 1]) {
      const pts = [];
      for (const z of [-0.55, 0.2, 0.9, 1.42]) pts.push([s * 0.88, 3.16, z]);
      metalParts.push(tube(pts, 0.045, "#e6edf1", 18, 6));
      metalParts.push(cyl(0.04, 0.04, 0.34, 6, s * 0.88, 2.98, -0.55, "#e6edf1"));
      metalParts.push(cyl(0.04, 0.04, 0.34, 6, s * 0.88, 2.98, 1.42, "#e6edf1"));
    }
    for (const s of [-1, 1]) {
      const pts = [[s * 0.68, 3.02, 0.92], [s * 0.68, 3.62, 0.9], [s * 0.42, 3.98, 0.86], [0, 4.04, 0.85]];
      metalParts.push(tube(pts, 0.055, "#dfe6ea", 16, 6));
    }
    metalParts.push(cyl(0.055, 0.055, 1.42, 6, 0, 3.98, 0.85, "#dfe6ea", 0, Math.PI / 2));
    metalParts.push(cyl(0.16, 0.2, 0.32, 8, 0, 4.12, 0.85, "#39434c"));
    metalParts.push(cyl(0.035, 0.03, 1.5, 6, -0.5, 4.95, 0.85, "#2c363f", 0, -0.1));
    metalParts.push(cyl(0.03, 0.025, 1.1, 6, 0.5, 4.75, 0.85, "#2c363f", 0, 0.08));
    metalParts.push(cyl(0.02, 0.02, 0.9, 5, 0.5, 5.4, 0.85, "#2c363f"));
    detailParts.push(cyl(0.09, 0.11, 0.28, 8, 0.3, 3.96, 0.62, "#c8d0d6", Math.PI / 2));
    detailParts.push(cone(0.14, 0.34, 10, 0.3, 3.96, 0.45, "#c8d0d6", -Math.PI / 2));
    detailParts.push(cone(0.14, 0.34, 10, 0.3, 3.96, 0.45, "#b8c2ca", -Math.PI / 2));
    metalParts.push(cyl(0.04, 0.04, 1.1, 6, 0.5, 5.95, 0.85, "#dfe6ea"));
    metalParts.push(cyl(0.09, 0.09, 0.22, 8, 0.5, 5.72, 0.85, "#2d3640"));
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.42, 0.05, 0.85, -0.2, 0.02, 0, 0, 0, 0.85, -0.2, 0.02, 0.7, 0.02, 0.02], 3));
    flagGeo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1], 2));
    flagGeo.computeVertexNormals();
    detailParts.push(paint(flagGeo, "#ff7a2a"));
    flagGeo.translate(0.52, 6.3, 0.85);

    const searchG = new THREE.CylinderGeometry(0.2, 0.24, 0.42, 12);
    searchG.rotateX(Math.PI / 2);
    searchG.translate(0, 3.3, -0.5);
    metalParts.push(paint(searchG, "#dfe6ea"));
    const lensG = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 12);
    lensG.rotateX(Math.PI / 2);
    lensG.translate(0, 3.3, -0.73);
    lightParts.push(paint(lensG, "#fff4c8"));

    const addOutboard = (sx) => {
      const ox = sx * 0.62, oz = 4.94;
      detailParts.push(box(0.34, 0.52, 0.26, ox, 0.96, 4.84, "#cfd5da"));
      const cowl = new THREE.CapsuleGeometry(0.27, 0.4, 6, 12);
      cowl.rotateX(Math.PI / 2);
      cowl.scale(1.06, 1.0, 1.18);
      cowl.translate(ox, 1.2, oz + 0.14);
      detailParts.push(paint(cowl, "#1b2c40"));
      detailParts.push(box(0.48, 0.11, 0.5, ox, 1.4, oz + 0.14, "#f4f6f8"));
      detailParts.push(box(0.5, 0.06, 0.52, ox, 1.3, oz + 0.14, orange));
      detailParts.push(box(0.24, 0.82, 0.32, ox, 0.55, oz + 0.08, "#2a3642"));
      detailParts.push(box(0.19, 0.56, 0.26, ox, 0.02, oz + 0.08, "#1f2a34"));
      detailParts.push(cyl(0.115, 0.115, 0.5, 8, ox, -0.2, oz + 0.14, "#2a3642", Math.PI / 2));
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.BoxGeometry(0.05, 0.34, 0.14);
        blade.rotateX(b * 2.09);
        blade.translate(ox, -0.2, oz + 0.42);
        detailParts.push(paint(blade, "#b8c2ca"));
      }
      detailParts.push(box(0.05, 0.05, 0.48, ox + sx * 0.22, 1.02, 4.58, "#2a3642"));
      detailParts.push(cyl(0.02, 0.02, 0.32, 5, ox + sx * 0.12, 1.58, oz + 0.1, "#d9dee3", 0, sx * 0.4));
    };
    addOutboard(-1);
    addOutboard(1);
    const ladder = (s) => {
      for (const z of [4.98, 4.7]) metalParts.push(cyl(0.025, 0.025, 0.85, 6, s * 1.02, 0.62, z, "#dfe6ea"));
      for (let i = 0; i < 3; i++) metalParts.push(cyl(0.022, 0.022, 0.3, 6, s * 1.02, 0.32 + i * 0.26, 4.84, "#dfe6ea", Math.PI / 2));
    };
    ladder(1);

    for (const s of [-1, 1]) {
      for (const z of [-2.4, 3.15, 4.0]) {
        const st = stations[Math.round((z + 5.15) / 9.9 * (stations.length - 1))];
        const fx = s * (st.w + 0.16);
        const fender = new THREE.CapsuleGeometry(0.17, 0.42, 4, 10);
        fender.translate(fx, 0.55, z);
        detailParts.push(paint(fender, z > 3.6 ? "#f4f6f8" : "#ff8a2a"));
        detailParts.push(cyl(0.02, 0.02, 0.95, 5, fx, 1.15, z, "#d9d2bd"));
      }
    }
    const lifeRing = (x, y, z, ry = 0) => {
      const g = new THREE.TorusGeometry(0.38, 0.115, 8, 18);
      g.rotateY(ry);
      g.translate(x, y, z);
      detailParts.push(paint(g, "#ff7a2a"));
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        const band = new THREE.BoxGeometry(0.14, 0.27, 0.27);
        band.translate(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0);
        band.rotateY(ry);
        band.translate(x, y, z);
        detailParts.push(paint(band, "#f6f4ea"));
      }
    };
    lifeRing(-1.03, 2.15, 0.35, Math.PI / 2);
    lifeRing(1.03, 2.15, 0.35, Math.PI / 2);
    lifeRing(0, 1.58, 4.72, 0);

    detailParts.push(box(1.35, 0.14, 0.5, 0, 1.2, 4.15, "#c9b28c"));
    detailParts.push(box(0.12, 0.26, 0.44, -0.58, 1.04, 4.15, "#7c6a50"));
    detailParts.push(box(0.12, 0.26, 0.44, 0.58, 1.04, 4.15, "#7c6a50"));
    detailParts.push(box(0.72, 0.34, 0.5, 0.62, 1.29, 3.25, "#ff8a2a"));
    detailParts.push(box(0.72, 0.07, 0.52, 0.62, 1.47, 3.25, "#f4f6f8"));
    detailParts.push(box(0.62, 0.05, 0.58, -0.38, 1.11, -2.7, "#c9a874"));
    const rope = new THREE.TorusGeometry(0.26, 0.07, 6, 14);
    rope.rotateX(Math.PI / 2);
    rope.translate(-0.62, 1.16, 2.9);
    detailParts.push(paint(rope, "#d9c9a2"));
    for (const s of [-1, 1]) {
      detailParts.push(box(0.1, 0.08, 0.34, s * 1.25, 1.14, -1.6, "#d9dee3"));
      detailParts.push(box(0.1, 0.08, 0.34, s * 1.25, 1.14, 2.6, "#d9dee3"));
    }
    detailParts.push(box(0.14, 0.5, 0.14, 0, 1.3, 4.62, "#5c6670"));
    detailParts.push(box(0.34, 0.1, 0.14, 0, 1.55, 4.62, "#5c6670"));

    lightParts.push(box(1.15, 0.15, 0.26, 0, 4.08, 0.85, "#2f6bff"));
    lightParts.push(sphere(0.11, -0.99, 2.25, 0.2, "#ff3b30", 1, 1, 1, 8));
    lightParts.push(sphere(0.11, 0.99, 2.25, 0.2, "#35e06a", 1, 1, 1, 8));
    lightParts.push(sphere(0.13, 0, 6.38, 0.85, "#fff4c4", 1, 1, 1, 8));
    lightParts.push(sphere(0.1, 0, 6.08, 0.85, "#fff4c4", 1, 1, 1, 8));
    lightParts.push(sphere(0.13, 0, 1.62, 4.78, "#fff4c4", 1, 1, 1, 8));
    lightParts.push(sphere(0.09, 0, 4.0, 0.85, "#fff4c4", 1, 1, 1, 8));

    const addDecal = (w, h, x, y, z, ry, u0, u1, v0, v1) => {
      const g = new THREE.PlaneGeometry(w, h);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(u0, u1, uv.getX(i)), lerp(v0, v1, uv.getY(i)));
      g.rotateY(ry);
      g.translate(x, y, z);
      decalParts.push(g);
    };
    const dS = [10 / 1024, 360 / 1024, 1 - 196 / 256, 1 - 86 / 256];
    const dT = [380 / 1024, 700 / 1024, 1 - 172 / 256, 1 - 90 / 256];
    addDecal(2.45, 0.72, -1.43, 0.82, 1.4, -Math.PI / 2, dS[1], dS[0], dS[2], dS[3]);
    addDecal(2.45, 0.72, 1.43, 0.82, 1.4, Math.PI / 2, ...dS);
    addDecal(2.2, 0.56, 0, 0.82, 4.8, 0, ...dT);

    const hullMat = mtrack(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 1.25, side: THREE.DoubleSide }));
    const glassMat = mtrack(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.6, transparent: true, opacity: 0.78, emissive: 0xffb45e, emissiveIntensity: 0.06, depthWrite: false }));
    const detailMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.14, envMapIntensity: 0.9 }));
    const metalMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.92, envMapIntensity: 1.7 }));
    const lightMat = mtrack(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const decalMat = mtrack(new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, depthWrite: false, roughness: 0.38, metalness: 0.1, envMapIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
    const hullMesh = new THREE.Mesh(merge(hullParts), hullMat);
    const glassMesh = new THREE.Mesh(merge(glassParts), glassMat);
    const detailMesh = new THREE.Mesh(merge(detailParts), detailMat);
    const metalMesh = new THREE.Mesh(merge(metalParts), metalMat);
    const lightMesh = new THREE.Mesh(merge(lightParts), lightMat);
    const decalMesh = new THREE.Mesh(merge(decalParts), decalMat);
    for (const m of [hullMesh, detailMesh, metalMesh, deckMesh]) { m.castShadow = true; m.receiveShadow = true; boat.add(m); }
    glassMesh.castShadow = false; glassMesh.receiveShadow = false; boat.add(glassMesh);
    boat.add(lightMesh);
    boat.add(decalMesh);
    mtrack(hullMesh.geometry); mtrack(glassMesh.geometry); mtrack(detailMesh.geometry); mtrack(metalMesh.geometry); mtrack(lightMesh.geometry); mtrack(decalMesh.geometry);

    const radar = new THREE.Mesh(mtrack(new THREE.BoxGeometry(1.45, 0.12, 0.26)), mtrack(new THREE.MeshStandardMaterial({ color: 0xe8edf1, roughness: 0.32, metalness: 0.25, envMapIntensity: 1.2 })));
    radar.position.set(0, 4.36, 0.85);
    boat.add(radar);
    const radarBase = new THREE.Mesh(mtrack(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 8)), mtrack(new THREE.MeshStandardMaterial({ color: 0x2f3a44, roughness: 0.4, metalness: 0.5 })));
    radarBase.position.set(0, 4.2, 0.85);
    boat.add(radarBase);

    const waveArmGeo = (() => {
      const parts = [];
      parts.push(cyl(0.085, 0.08, 0.52, 7, 0, 0.26, 0, "#ff8a2a"));
      parts.push(cyl(0.092, 0.092, 0.07, 8, 0, 0.2, 0, "#f4f1d8"));
      parts.push(sphere(0.1, 0, 0.57, 0, "#f0c39c", 1, 1, 1, 8));
      return merge(parts);
    })();
    const waveArmMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.8 }));
    const waveArm = new THREE.Mesh(waveArmGeo, waveArmMat);
    waveArm.position.set(-0.42 + 0.36, 2.32, 3.25);
    waveArm.rotation.z = 2.75;
    boat.add(waveArm);
    mtrack(waveArmGeo);

    const coneGeo = new THREE.ConeGeometry(3.4, 34, 22, 1, true);
    coneGeo.translate(0, -17, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = mtrack(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: C("#fff0c8") }, uOpacity: { value: 0 } },
      vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG
    }));
    const searchCone = new THREE.Mesh(coneGeo, coneMat);
    searchCone.position.set(0, 3.3, -0.7);
    searchCone.visible = false;
    searchCone.frustumCulled = false;
    boat.add(searchCone);
    mtrack(coneGeo);

    boatGlows = [];
    const anchor = (x, y, z, color, size, op, ahead = false) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      boat.add(o);
      boatGlows.push({ obj: o, color: C(color), size, op, ahead });
    };
    anchor(-0.99, 2.25, 0.2, "#ff3b30", 1.25, { day: 0.12, dawn: 0.4, storm: 0.7, night: 0.95 });
    anchor(0.99, 2.25, 0.2, "#35e06a", 1.25, { day: 0.12, dawn: 0.4, storm: 0.7, night: 0.95 });
    anchor(0, 6.38, 0.85, "#fff4c4", 1.25, { day: 0.08, dawn: 0.35, storm: 0.7, night: 0.8 });
    anchor(0, 1.62, 4.78, "#fff4c4", 1.0, { day: 0.06, dawn: 0.3, storm: 0.6, night: 0.85 });
    anchor(0, 3.1, 0.5, "#ffc07a", 1.1, { day: 0, dawn: 0.12, storm: 0.2, night: 0.3 });
    anchor(0, 0.9, -22, "#fff0c8", 2.4, { day: 0, dawn: 0.45, storm: 0.65, night: 0.8 }, true);

    boatParts = {
      hullMesh, glassMesh, deckMesh, detailMesh, metalMesh, lightMesh, decalMesh, radar, radarBase, waveArm, cone: searchCone, coneMat,
      hullMat, glassMat, deckMat, detailMat, metalMat, lightMat, decalMat, waveArmMat
    };
    mtrack(waveArmMat);

    const tugGroup = new THREE.Group();
    const tp = [];
    const tugHull = new THREE.BufferGeometry();
    const tSt = [[-3.0, 0.2], [-2.3, 1.1], [-1.0, 1.55], [0.8, 1.55], [2.4, 1.4], [3.0, 1.2]];
    const tPos = [], tCol = [], tIdx = [], tM = 7;
    for (let i = 0; i < tSt.length; i++) {
      const [z, w] = tSt[i], sheer = 1.15, keel = -0.45;
      const pts = [[-w, sheer], [-w * 0.9, 0.25], [-w * 0.45, keel + 0.15], [0, keel], [w * 0.45, keel + 0.15], [w * 0.9, 0.25], [w, sheer]];
      for (let k = 0; k < tM; k++) { tPos.push(pts[k][0], pts[k][1], z); const c = C(k === 0 || k === tM - 1 ? "#3b3f45" : k === 1 || k === tM - 2 ? "#3b3f45" : "#f2b134"); tCol.push(c.r, c.g, c.b); }
    }
    for (let i = 0; i < tSt.length - 1; i++) for (let k = 0; k < tM - 1; k++) { const a = i * tM + k, b = a + 1, c = a + tM, d = c + 1; tIdx.push(a, b, c, b, d, c); }
    tugHull.setAttribute("position", new THREE.Float32BufferAttribute(tPos, 3));
    tugHull.setAttribute("color", new THREE.Float32BufferAttribute(tCol, 3));
    tugHull.setIndex(tIdx); tugHull.computeVertexNormals();
    const tugHullNI = tugHull.toNonIndexed(); tugHull.dispose();
    tugHullNI.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(tugHullNI.attributes.position.count * 2), 2));
    tp.push(tugHullNI);
    tp.push(box(2.6, 0.18, 4.8, 0, 1.2, 0, "#3b3f45"));
    tp.push(box(1.8, 1.55, 2.0, 0, 2.0, 0.5, "#f4f6f8"));
    tp.push(box(1.9, 0.2, 2.1, 0, 2.86, 0.5, "#c9483a"));
    tp.push(box(1.4, 0.55, 0.06, 0, 2.25, -0.52, "#17364d"));
    tp.push(cyl(0.32, 0.38, 1.5, 10, 0, 3.4, 0.9, "#2b333a"));
    tp.push(cyl(0.34, 0.34, 0.24, 10, 0, 4.2, 0.9, "#c9483a"));
    for (let i = 0; i < 5; i++) { const t = new THREE.TorusGeometry(0.26, 0.1, 6, 12); t.rotateY(Math.PI / 2); t.translate(i % 2 ? 1.55 : -1.55, 0.85, -1.5 + i * 0.8); tp.push(paint(t, "#222a31")); }
    const tugMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, envMapIntensity: 1.1 }));
    const tugMesh = new THREE.Mesh(merge(tp), tugMat);
    tugMesh.castShadow = true;
    tugGroup.add(tugMesh);
    const tugLight = new THREE.Mesh(mtrack(new THREE.SphereGeometry(0.18, 8, 6)), mtrack(new THREE.MeshBasicMaterial({ color: 0xfff2b0 })));
    tugLight.position.set(0, 3.25, 0.4);
    tugGroup.add(tugLight);
    tugGroup.visible = false;
    scene.add(tugGroup);
    mtrack(tugMesh.geometry); mtrack(tugLight.geometry);
    tug = tugGroup;
  }

  function buildWake(th) {
    const N = 56, STRIPS = 3;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * STRIPS * 2 * 3), 3));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(N * STRIPS * 2), 1));
    geo.setAttribute("aUv", new THREE.BufferAttribute(new Float32Array(N * STRIPS * 2 * 2), 2));
    const idx = [];
    for (let s = 0; s < STRIPS; s++) {
      for (let i = 0; i < N - 1; i++) {
        const a = (s * N + i) * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, b, c, b, d, c);
      }
    }
    geo.setIndex(idx);
    const mat = mtrack(new THREE.ShaderMaterial({
      vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uMap: { value: foamTex }, uColor: { value: th.foam.clone() } }
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mission.add(mesh);
    mtrack(geo);
    wake = { mesh, geo, N, strips: STRIPS, pts: [], armPts: [], acc: 0, mat, life: 3.6 };
  }

  function buildBowWave(th) {
    const SEG = 18;
    const geo = new THREE.BufferGeometry();
    const pos = [], uv = [], alpha = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, a = lerp(-1.15, 1.15, u);
      const sinA = Math.sin(a), cosA = Math.cos(a);
      pos.push(sinA * 1.05, 0.16, -4.25 - cosA * 1.0);
      pos.push(sinA * 2.35, 0.1, -4.25 - cosA * 2.35);
      uv.push(u * 2.2, 0.02); uv.push(u * 2.2, 0.5);
      alpha.push(0.9, 0);
    }
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("aAlpha", new THREE.Float32BufferAttribute(alpha, 1));
    geo.setIndex(idx);
    const mat = mtrack(new THREE.ShaderMaterial({
      vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uMap: { value: foamTex }, uColor: { value: th.foam.clone() } }
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.visible = false;
    boat.add(mesh);
    mtrack(geo);
    bowWave = { mesh, geo, mat, SEG, base: new Float32Array(alpha) };
  }

  function buildSpray(th) {
    const N = 180;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(N), 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(N), 1));
    const mat = mtrack(new THREE.ShaderMaterial({
      vertexShader: `
        attribute float aSize; attribute float aAlpha; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * 420.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uColor; varying float vA;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          if (t.a * vA < 0.01) discard;
          gl_FragColor = vec4(uColor, t.a * vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
      uniforms: { uMap: { value: sprayTex }, uColor: { value: th.foam.clone() } }
    }));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    mission.add(pts);
    mtrack(geo);
    spray = { pts, geo, N, parts: [], acc: 0 };
  }

  function buildRain(th) {
    const N = 1400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 2 * 3), spd = new Float32Array(N * 2), len = new Float32Array(N * 2);
    const rr = rnd(123);
    for (let i = 0; i < N; i++) {
      const x = (rr() - 0.5) * 110, z = (rr() - 0.5) * 110, y = rr() * 62, s = 30 + rr() * 24;
      for (let k = 0; k < 2; k++) {
        pos[(i * 2 + k) * 3] = x; pos[(i * 2 + k) * 3 + 1] = y; pos[(i * 2 + k) * 3 + 2] = z;
        spd[i * 2 + k] = s; len[i * 2 + k] = k ? 2.2 + rr() * 1.8 : 0;
      }
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(spd, 1));
    geo.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
    const mat = mtrack(new THREE.ShaderMaterial({
      vertexShader: `
        attribute float aSpeed; attribute float aLen; uniform float uTime; uniform vec3 uCenter; uniform float uHeight; varying float vA;
        void main() {
          vec3 p = position;
          float y = mod(p.y - uTime * aSpeed, uHeight);
          vec3 world = vec3(uCenter.x + p.x + y * 0.24, y - 3.0 + aLen, uCenter.z + p.z + y * 0.08);
          vA = 0.52;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vA;
        void main() {
          gl_FragColor = vec4(uColor, vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uCenter: { value: V3() }, uHeight: { value: 62 }, uColor: { value: C("#d9ecfa") } }
    }));
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    mission.add(lines);
    mtrack(geo);
    rain = { lines, geo, mat, N };
  }

  function buildBolt(th) {
    const geo = new THREE.BufferGeometry();
    const pts = [], rr = rnd(311);
    let x = 0, y = 0;
    for (let i = 0; i < 7; i++) {
      const nx = x + (rr() - 0.5) * 20, ny = y - 9 - rr() * 8;
      pts.push(x, y, 0, nx, ny, 0);
      x = nx; y = ny;
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const mat = mtrack(new THREE.LineBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const line = new THREE.LineSegments(geo, mat);
    line.position.set(-260, 88, -720);
    line.visible = false;
    mission.add(line);
    mtrack(geo);
    bolt = line;
  }

  function buildDolphinGeo() {
    const st = [
      [1.28, 0.028, 0.02], [1.16, 0.07, 0.02], [1.0, 0.15, 0.015], [0.78, 0.28, 0.01],
      [0.5, 0.4, 0], [0.2, 0.47, 0], [-0.1, 0.5, 0], [-0.38, 0.47, 0.01],
      [-0.6, 0.4, 0.02], [-0.76, 0.29, 0.015], [-0.87, 0.18, 0], [-0.98, 0.12, -0.03],
      [-1.12, 0.108, -0.055], [-1.24, 0.088, -0.07], [-1.3, 0.038, -0.07]
    ];
    const M = 12, pos = [], col = [], idx = [];
    const top = C("#5b9fc4"), mid = C("#7bb8d4"), belly = C("#edf8fc");
    for (const [z, r, cy] of st) {
      for (let k = 0; k < M; k++) {
        const a = k / M * Math.PI * 2, sa = Math.sin(a);
        pos.push(Math.cos(a) * r * 0.86, sa * r + cy, z);
        const t = smooth(-0.68, 0.42, sa);
        const c = t < 0.5 ? belly.clone().lerp(mid, t * 2) : mid.clone().lerp(top, (t - 0.5) * 2);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < st.length - 1; i++) {
      for (let k = 0; k < M; k++) {
        const k1 = (k + 1) % M, a = i * M + k, b = i * M + k1, c = (i + 1) * M + k, d = (i + 1) * M + k1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const tailC = pos.length / 3;
    pos.push(0, 0.02, 1.32); col.push(mid.r, mid.g, mid.b);
    for (let k = 0; k < M; k++) idx.push(tailC, (k + 1) % M, k);
    const noseC = pos.length / 3;
    pos.push(0, -0.07, -1.32); col.push(belly.r, belly.g, belly.b);
    const lastRing = (st.length - 1) * M;
    for (let k = 0; k < M; k++) idx.push(noseC, lastRing + k, lastRing + (k + 1) % M);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const bodyNI = g.toNonIndexed(); g.dispose();
    bodyNI.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bodyNI.attributes.position.count * 2), 2));
    const parts = [bodyNI];
    const finBase = C("#4789ae"), finMid = C("#5da4c8"), finTip = C("#84c4df"), finLight = C("#a8dbee");
    const fp = [], fc = [];
    const tri = (a, b, c, ca, cb, cc) => {
      fp.push(...a, ...b, ...c);
      fc.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    };
    const addFin = () => {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3));
      fg.setAttribute("color", new THREE.Float32BufferAttribute(fc, 3));
      fg.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(fp.length / 3 * 2).fill(0), 2));
      fg.computeVertexNormals();
      parts.push(fg);
    };
    const A = [0, 0.4, -0.22], B = [0, 0.61, -0.05], Cc = [0, 0.77, 0.21], D = [0, 0.74, 0.34], E = [0, 0.57, 0.41], F = [0, 0.4, 0.43];
    tri(A, B, Cc, finBase, finMid, finTip);
    tri(A, Cc, D, finBase, finTip, finTip);
    tri(A, D, E, finBase, finTip, finMid);
    tri(A, E, F, finBase, finMid, finBase);
    const flipper = sx => {
      const P0 = [sx * 0.3, -0.08, -0.38], P1 = [sx * 0.5, -0.2, -0.18], P2 = [sx * 0.76, -0.38, 0.04];
      const P3 = [sx * 0.74, -0.45, 0.18], P4 = [sx * 0.5, -0.32, 0.1], P5 = [sx * 0.32, -0.18, -0.04];
      tri(P0, P1, P2, finBase, finMid, finLight);
      tri(P0, P2, P3, finBase, finLight, finTip);
      tri(P0, P3, P4, finBase, finTip, finMid);
      tri(P0, P4, P5, finBase, finMid, finBase);
    };
    flipper(1); flipper(-1);
    const fluke = sx => {
      const C0 = [0, 0.015, 1.02], R1 = [sx * 0.18, 0.015, 1.07], R2 = [sx * 0.37, 0.015, 1.15], R3 = [sx * 0.46, 0.015, 1.29];
      const R4 = [sx * 0.38, 0.015, 1.41], R5 = [sx * 0.18, 0.015, 1.37], R6 = [0, 0.015, 1.25];
      tri(C0, R1, R2, finBase, finMid, finTip);
      tri(C0, R2, R3, finBase, finTip, finLight);
      tri(C0, R3, R4, finBase, finLight, finTip);
      tri(C0, R4, R5, finBase, finTip, finMid);
      tri(C0, R5, R6, finBase, finMid, finBase);
    };
    fluke(1); fluke(-1);
    addFin();
    for (const sx of [-1, 1]) {
      parts.push(sphere(0.046, sx * 0.224, 0.105, -0.79, "#143247", 1, 1, 0.85, 10));
      parts.push(sphere(0.017, sx * 0.252, 0.123, -0.808, "#f4fcff", 1, 1, 0.75, 8));
      const pts = [
        [sx * 0.075, -0.075, -1.25], [sx * 0.095, -0.065, -1.13], [sx * 0.112, -0.045, -1.02],
        [sx * 0.135, -0.01, -0.92], [sx * 0.17, 0.025, -0.84]
      ];
      parts.push(tube(pts, 0.016, "#1b3b52", 10, 5));
    }
    return merge(parts);
  }

  function buildDolphins(th) {
    const geo = mtrack(buildDolphinGeo());
    const mat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.02, envMapIntensity: 0.75, side: THREE.DoubleSide }));
    const n = 6;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mission.add(mesh);
    dolphins = mesh;
    pod.members = Array.from({ length: n }, (_, i) => ({
      along: (i - (n - 1) / 2) * 1.8 + (i % 2) * 0.6,
      lateral: (i % 3 - 1) * 1.6 + (i % 2) * 0.45,
      period: 2.2 + (i % 3) * 0.32,
      phase: i * 0.21 + (i % 2) * 0.13,
      height: 1.75 + (i % 3) * 0.32,
      scale: 0.9 + (i % 3) * 0.09,
      lastJump: -1
    }));
  }

  function buildSailboatGeo() {
    const parts = [];
    const st = [[-3.3, 0.05, 0.55], [-2.6, 0.55, 0.45], [-1.6, 0.95, 0.4], [-0.3, 1.05, 0.38], [1.0, 1.0, 0.38], [2.3, 0.85, 0.42], [3.2, 0.72, 0.48]];
    const M = 7, pos = [], col = [], idx = [];
    for (let i = 0; i < st.length; i++) {
      const [z, w, sheer] = st[i], keel = -0.45;
      const pts = [[-w, sheer], [-w * 0.9, 0.1], [-w * 0.45, keel + 0.1], [0, keel], [w * 0.45, keel + 0.1], [w * 0.9, 0.1], [w, sheer]];
      for (let k = 0; k < M; k++) {
        pos.push(pts[k][0], pts[k][1], z);
        const c = C(k === 0 || k === M - 1 ? "#f4f6f8" : k === 1 || k === M - 2 ? "#22384a" : "#f4f6f8");
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = a + 1, c = a + M, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const ng = g.toNonIndexed(); g.dispose();
    ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    parts.push(ng);
    parts.push(box(1.35, 0.55, 1.7, 0, 0.8, 0.3, "#f4f6f8"));
    parts.push(box(1.4, 0.12, 1.8, 0, 1.1, 0.3, "#22384a"));
    parts.push(box(1.0, 0.3, 0.06, 0, 0.85, -0.56, "#17364d"));
    parts.push(cyl(0.075, 0.1, 8.6, 8, 0, 5.0, -0.2, "#d9dee3"));
    parts.push(cyl(0.06, 0.06, 3.5, 6, 0, 1.75, 1.45, "#d9dee3", Math.PI / 2));
    const sail = (pts, color) => {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      sg.setAttribute("uv", new THREE.Float32BufferAttribute(new Array(pts.length / 3 * 2).fill(0), 2));
      sg.computeVertexNormals();
      parts.push(paint(sg, color));
    };
    const main = [];
    const masts = [[0, 9.2, -0.2], [0, 5.4, -0.2], [0, 1.85, -0.2]], boom = [[0, 5.4, 3.2], [0, 1.85, 3.2]], belly = [[0.55, 5.3, 1.3], [0.7, 3.5, 1.5]];
    const quad = (a, b, c, d, e, f) => { main.push(...a, ...b, ...e, ...b, ...d, ...e, ...a, ...e, ...f, ...e, ...c, ...f); };
    quad([0, 9.2, -0.2], [0, 1.85, -0.2], [0.62, 3.5, 1.5], [0.5, 5.4, 3.2], [0.55, 5.4, 1.2], [0, 1.85, 3.2]);
    sail(main, "#fbf7e8");
    const jib = [[0, 8.8, -0.2], [0, 1.15, -3.1], [0, 1.3, -0.5], [0.5, 4.6, -1.5], [0.55, 2.8, -1.7], [0.5, 4.8, -1.2]];
    sail([...jib.slice(0, 3), ...jib.slice(0, 3), ...jib.slice(3, 6)].flat(), "#fbf7e8");
    const flag = new THREE.BufferGeometry();
    flag.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.45, 0, 0.7, -0.2, 0], 3));
    flag.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2));
    flag.computeVertexNormals();
    const flagP = paint(flag, "#e8542f");
    flagP.translate(0, 9.35, -0.2);
    parts.push(flagP);
    return merge(parts);
  }

  function buildSailboat(th) {
    const geo = mtrack(buildSailboatGeo());
    const mat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.7, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mission.add(mesh);
    sailboat = mesh;
  }

  function buildConfetti() {
    const max = 120;
    const geo = mtrack(new THREE.PlaneGeometry(0.26, 0.14));
    const mat = mtrack(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.frustumCulled = false;
    mesh.count = max;
    mission.add(mesh);
    confetti = mesh;
    confettiParts = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0, scale: 1 }));
    const dummy = new THREE.Object3D();
    dummy.position.set(0, -100, 0); dummy.scale.set(0, 0, 0); dummy.updateMatrix();
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
    confetti.userData.colors = ["#ffd166", "#ff7a59", "#5fe6e0", "#fff6e0", "#ff9ecb", "#b6f36b"].map(c => C(c));
    const white = C("#ffd166");
    for (let i = 0; i < max; i++) mesh.setColorAt(i, white);
    mesh.instanceColor.needsUpdate = true;
  }

  function RESCUE_THEMES() {
    const R = globalThis.window && globalThis.window.RESCUE;
    return R && R._test && R._test.themes ? R._test.themes : {};
  }

  let harbourBase = 0;

  function applyTheme(levelIdx, bayObj, metaObj) {
    level = levelIdx; bay = bayObj; meta = metaObj;
    themeName = meta.theme;
    theme = themeColors(RESCUE_THEMES()[themeName]);
    const th = theme;
    const raw = RESCUE_THEMES()[themeName];
    sunDir.set(0.22 + (raw.orbX - 0.5) * 0.8, 0.18 + (1 - raw.orbY) * 0.95, -1).normalize();
    const skyU = skyMat.uniforms;
    skyU.uZenith.value.copy(th.zenith); skyU.uMid.value.copy(th.mid); skyU.uHorizon.value.copy(th.horizon); skyU.uGlow.value.copy(th.orbGlow);
    skyU.uSunDir.value.copy(sunDir); skyU.uSunColor.value.copy(th.orb);
    skyU.uSunSize.value = themeName === "night" ? 0.00135 : themeName === "storm" ? 0.00055 : 0.00042;
    skyU.uMoon.value = themeName === "night" ? 1 : 0;
    skyU.uFlash.value = 0;
    starMat.opacity = raw.stars || 0;
    starMat.size = themeName === "night" ? 2.9 : 2.4;
    stars.visible = (raw.stars || 0) > 0.04;
    cloudMat.uniforms.uTint.value.copy(th.cloud);
    const wu = waterMat.uniforms;
    wu.uAmp.value = visAmp();
    wu.uDeep.value.copy(th.seaDeep); wu.uShallow.value.copy(th.seaShallow);
    wu.uHorizon.value.copy(th.horizon); wu.uZenith.value.copy(th.zenith); wu.uMid.value.copy(th.mid);
    wu.uSunDir.value.copy(sunDir); wu.uSunColor.value.copy(th.orb);
    wu.uFoam.value.copy(th.foam); wu.uWaveColor.value.copy(th.wave);
    wu.uFlash.value = 0;
    wu.uSearch.value = 0;
    wu.uNight.value = themeName === "night" ? 1 : 0;
    wu.uStorm.value = themeName === "storm" ? 1 : 0;
    fogDensity = themeName === "storm" ? 0.0032 : themeName === "night" ? 0.0021 : 0.0015;
    wu.uFog.value = fogDensity;
    scene.fog = new THREE.FogExp2(th.horizon.getHex(), fogDensity);
    const eu = envMat.uniforms;
    eu.uZenith.value.copy(th.zenith); eu.uMid.value.copy(th.mid); eu.uHorizon.value.copy(th.horizon);
    eu.uGlow.value.copy(th.orbGlow); eu.uSunDir.value.copy(sunDir); eu.uSunColor.value.copy(th.orb);
    eu.uSeaDeep.value.copy(th.seaDeep); eu.uSeaShallow.value.copy(th.seaShallow);
    eu.uBoost.value = themeName === "day" ? 1.5 : themeName === "dawn" ? 1.3 : themeName === "storm" ? 0.95 : 0.8;
    if (envTheme !== themeName || !envRT) { updateEnv(); envTheme = themeName; }
    scene.environmentIntensity = themeName === "day" ? 0.95 : themeName === "dawn" ? 0.85 : themeName === "storm" ? 0.6 : 0.65;
    sun.color.copy(th.orb);
    sun.intensity = themeName === "day" ? 2.5 : themeName === "dawn" ? 1.9 : themeName === "storm" ? 0.9 : 0.8;
    hemi.color.copy(th.horizon).lerp(th.mid, 0.55); hemi.groundColor.copy(th.seaDeep);
    hemi.intensity = themeName === "day" ? 1.0 : themeName === "dawn" ? 0.85 : themeName === "storm" ? 0.72 : 0.64;
    fill.color.set(themeName === "day" ? 0xfff4e0 : themeName === "dawn" ? 0xffd9b8 : themeName === "storm" ? 0xbcd6ea : 0xbfd6ff);
    fill.intensity = themeName === "day" ? 0.55 : themeName === "dawn" ? 0.8 : themeName === "storm" ? 1.35 : 1.6;
    searchOn = themeName === "night" ? 1 : themeName === "storm" ? 0.65 : themeName === "dawn" ? 0.25 : 0;
    search.intensity = searchOn * 170;
    search.color.set(0xfff2c8);
    harbourBase = themeName === "night" ? 90 : themeName === "dawn" ? 30 : themeName === "storm" ? 38 : 0;
    harbourLight.intensity = harbourBase;
    harbourLight.color.set(0xffd28a);
    boatLamp.intensity = themeName === "night" ? 4.2 : themeName === "storm" ? 2.8 : themeName === "dawn" ? 1.4 : 0;
    renderer.toneMappingExposure = themeName === "night" ? 1.22 : themeName === "storm" ? 1.05 : 1.07;
    if (boatParts.glassMat) {
      boatParts.glassMat.emissiveIntensity = themeName === "night" ? 0.8 : themeName === "storm" ? 0.22 : themeName === "dawn" ? 0.16 : 0.05;
      boatParts.glassMat.opacity = themeName === "night" ? 0.6 : 0.78;
    }
    if (boatParts.coneMat) boatParts.coneMat.uniforms.uOpacity.value = searchOn * 0.2;
    if (boatParts.cone) boatParts.cone.visible = searchOn > 0.02;
    if (beamMesh) {
      beamMesh.visible = !!raw.beam;
      beamMat.uniforms.uOpacity.value = themeName === "night" ? 0.62 : themeName === "dawn" ? 0.24 : themeName === "storm" ? 0.34 : 0.12;
      beamMat.uniforms.uColor.value.copy(themeName === "night" ? th.orbGlow : th.orb).lerp(C("#ffffff"), themeName === "night" ? 0.15 : 0.35);
    }
    if (rain) {
      rain.lines.visible = raw.rain > 0;
      rain.mat.uniforms.uColor.value.set(0xd9ecfa);
    }
    if (bolt) { bolt.visible = false; bolt.material.opacity = 0; }
    if (gulls) gulls.visible = !!raw.gulls;
    if (foamRingMat) { foamRingMat.uniforms.uColor.value.copy(th.foam); foamRingMat.uniforms.uOpacity.value = themeName === "night" ? 0.7 : 0.9; }
    if (wake) wake.mat.uniforms.uColor.value.copy(th.foam);
    if (bowWave) bowWave.mat.uniforms.uColor.value.copy(th.foam);
    if (spray) spray.pts.material.uniforms.uColor.value.copy(th.foam);
    pod.active = false; pod.t = 0; pod.next = 7;
    flash = 0; boltLife = 0; lightningIn = 4 + Math.random() * 4;
  }

  function setMission(levelIdx, bayObj, metaObj) {
    disposeMission();
    applyTheme(levelIdx, bayObj, metaObj);
    const th = theme;
    releaseMapTexture();
    mapTex = shoreTexture(levelIdx, bayObj);
    waterMat.uniforms.uMap.value = mapTex;
    const baseParts = [], detailParts = [], sceneryParts = [], emParts = [], highParts = [];
    for (let c = 0; c < 36; c++) if (bayObj.map[c] === "#") buildIsland(levelIdx, c, th, baseParts, detailParts, sceneryParts, emParts);
    buildHarbour(levelIdx, bayObj, th, baseParts, detailParts, highParts, emParts);
    const baseMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, map: islandTex, bumpMap: islandTex, bumpScale: 0.55, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.5 }));
    const baseMesh = new THREE.Mesh(merge(baseParts), baseMat);
    baseMesh.castShadow = true; baseMesh.receiveShadow = true;
    mission.add(baseMesh);
    mtrack(baseMesh.geometry);
    terrainBase = baseMesh;
    const detailMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06, side: THREE.DoubleSide, envMapIntensity: 0.65 }));
    const detailMesh = new THREE.Mesh(merge(detailParts), detailMat);
    detailMesh.castShadow = true; detailMesh.receiveShadow = true;
    mission.add(detailMesh);
    mtrack(detailMesh.geometry);
    terrainDetail = detailMesh;
    const sceneryMat = mtrack(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.5 }));
    const sceneryMesh = new THREE.Mesh(merge(sceneryParts), sceneryMat);
    sceneryMesh.castShadow = true; sceneryMesh.receiveShadow = true;
    mission.add(sceneryMesh);
    mtrack(sceneryMesh.geometry);
    terrainHigh = sceneryMesh;
    const emMat = mtrack(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const emMesh = new THREE.Mesh(merge(emParts), emMat);
    mission.add(emMesh);
    mtrack(emMesh.geometry);
    emissiveMesh = emMesh;
    if (foamRings.length) {
      const fparts = [];
      for (const f of foamRings) {
        const g = new THREE.PlaneGeometry(f.r * 2.62, f.r * 2.62);
        g.rotateX(-Math.PI / 2);
        g.translate(f.x, 0.07, f.z);
        fparts.push(g);
      }
      const fgeo = merge(fparts);
      foamRingMat = mtrack(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false,
        uniforms: { uMap: { value: foamRingTex }, uColor: { value: th.foam.clone() }, uTime: { value: 0 }, uOpacity: { value: 0.9 } },
        vertexShader: FOAM_RING_VERT, fragmentShader: FOAM_RING_FRAG
      }));
      foamRingMesh = new THREE.Mesh(fgeo, foamRingMat);
      foamRingMesh.frustumCulled = false;
      foamRingMesh.renderOrder = 1;
      mission.add(foamRingMesh);
      mtrack(fgeo);
    }
    buildHeadlands(th);
    buildClouds(th);
    buildGulls(th);
    buildSwimmers(levelIdx, bayObj, th);
    buildBuoys();
    buildGlowMesh();
    buildBoat(th);
    buildWake(th);
    buildBowWave(th);
    buildSpray(th);
    buildRain(th);
    buildBolt(th);
    buildDolphins(th);
    buildSailboat(th);
    buildConfetti();
    setPlan([], []);
    boatState = { x: cellCenter(bayObj.home).x, z: cellCenter(bayObj.home).z, heading: 0, speed: 0, steer: 0, throttle: 0, y: 0, pitch: 0, roll: 0 };
    sailAngle = 0.6;
    camPos.set(boatState.x + Math.sin(0.6) * 24, 9.0, boatState.z + Math.cos(0.6) * 24);
    camLook.set(boatState.x, 2.3, boatState.z);
    applyTheme(levelIdx, bayObj, metaObj);
    applyQuality();
  }

  function setPlan(cells, hints) {
    planCells = cells ? cells.slice() : [];
    hintCells = hints ? hints.slice() : [];
  }

  function applyQuality() {
    const q = quality;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 1.5);
    const scale = q >= 2 ? 1 : q === 1 ? 0.84 : 0.68;
    renderer.setPixelRatio(Math.min(1.5, dpr * scale));
    const rings = q >= 2 ? 64 : q === 1 ? 48 : 36;
    const segs = q >= 2 ? 72 : q === 1 ? 56 : 44;
    if (!waterMesh || waterMesh.userData.rings !== rings || waterMesh.userData.segs !== segs) {
      buildWater(rings, segs);
      waterMesh.userData.rings = rings; waterMesh.userData.segs = segs;
    }
    renderer.shadowMap.enabled = q >= 2;
    sun.castShadow = q >= 2;
    if (terrainBase) { terrainBase.castShadow = q >= 2; terrainBase.receiveShadow = q >= 2; }
    if (terrainDetail) { terrainDetail.visible = true; terrainDetail.castShadow = q >= 2; terrainDetail.receiveShadow = q >= 2; }
    if (terrainHigh) { terrainHigh.visible = true; terrainHigh.castShadow = q >= 2; terrainHigh.receiveShadow = q >= 2; }
    if (boatParts.hullMesh) {
      for (const m of [boatParts.hullMesh, boatParts.deckMesh, boatParts.detailMesh, boatParts.metalMesh]) { m.castShadow = q >= 2; m.receiveShadow = q >= 2; }
    }
    if (gulls) gulls.count = q >= 2 ? 10 : q === 1 ? 7 : 4;
    if (cloudGeo) cloudGeo.setDrawRange(0, (q >= 2 ? 16 : q === 1 ? 9 : 5) * 6);
    if (rain) rain.geo.setDrawRange(0, (q >= 2 ? 1400 : q === 1 ? 900 : 520) * 2);
    if (stars) starGeo.setDrawRange(0, q >= 2 ? 380 : q === 1 ? 220 : 100);
    if (spray) spray.geo.setDrawRange(0, q >= 2 ? 180 : q === 1 ? 110 : 64);
  }

  function setQuality(q) {
    q = clamp(q, 0, 2);
    if (q === quality) return;
    const shadowChange = (quality >= 2) !== (q >= 2);
    quality = q;
    applyQuality();
    if (shadowChange) scene.traverse(o => { if (o.material && o.material.needsUpdate !== undefined) o.material.needsUpdate = true; });
  }

  function resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function updateSwimmers(dt, t, sim) {
    if (!swimmers) return;
    const dummy = new THREE.Object3D();
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    const deckSpots = [[-0.72, 1.06, 1.95], [0.72, 1.06, 3.85], [-0.72, 1.06, 3.85], [0.72, 1.06, 1.95]];
    const amp = visAmp();
    for (let i = 0; i < swimmers.n; i++) {
      const vis = swimmerVis[i];
      if (!vis) continue;
      let x, y, z, yaw, scale = 1, armWave = 0, lightPulse = 0;
      if (vis.state === "wait") {
        const p = cellCenter(vis.cell);
        const h = waveHeight(p.x, p.z, t, amp, roughAt(bay, p.x, p.z));
        x = p.x; z = p.z; y = h + 0.15;
        const dx = boatState.x - x, dz = boatState.z - z;
        yaw = Math.atan2(dx, -dz);
        armWave = 1;
        lightPulse = 0.65 + 0.4 * Math.sin(t * 4 + vis.phase);
      } else {
        if (vis.state === "climb") {
          vis.climb = Math.min(1, vis.climb + dt / 0.85);
          const k = vis.climb, e = k * k * (3 - 2 * k);
          const spot = deckSpots[vis.deck % deckSpots.length];
          const tx = boatState.x + rx * spot[0] + fx * spot[2];
          const tz = boatState.z + rz * spot[0] + fz * spot[2];
          const ty = boatState.y + spot[1];
          x = lerp(vis.from.x, tx, e); z = lerp(vis.from.z, tz, e);
          y = lerp(vis.from.y, ty, e) + Math.sin(e * Math.PI) * 1.8;
          yaw = Math.atan2(tx - vis.from.x, -(tz - vis.from.z));
          armWave = 0.6;
          if (vis.climb >= 1) vis.state = "aboard";
        } else {
          const spot = deckSpots[vis.deck % deckSpots.length];
          x = boatState.x + rx * spot[0] + fx * spot[2];
          z = boatState.z + rz * spot[0] + fz * spot[2];
          y = boatState.y + spot[1] + Math.sin(t * 2.2 + vis.phase) * 0.03;
          yaw = -boatState.heading;
          armWave = 0.3 + 0.2 * Math.sin(t * 1.5 + vis.phase);
          lightPulse = 0;
        }
      }
      const bob = vis.state === "wait" ? Math.sin(t * 2.4 + vis.phase) * 0.12 : 0;
      const set = (mesh, px, py, pz, sx = 1, sy = 1, sz = 1, rot = 0) => {
        dummy.position.set(px, py + bob, pz);
        dummy.rotation.set(0, yaw, rot);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      };
      set(swimmers.body, x, y + 0.45, z);
      set(swimmers.head, x, y + 1.05, z);
      set(swimmers.jacket, x, y + 0.58, z);
      set(swimmers.ring, x, y + 0.08, z, 1, 1, 1, Math.sin(t * 1.7 + vis.phase) * 0.12);
      const wave = Math.sin(t * 6.2 + vis.phase) * 0.75 * armWave;
      dummy.position.set(x + rx * 0.38, y + 0.85, z + rz * 0.38);
      dummy.rotation.set(0, yaw, 0);
      dummy.rotateZ(2.2 + wave);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      swimmers.arm.setMatrixAt(i, dummy.matrix);
      set(swimmers.light, x, y + 0.35, z, lightPulse, lightPulse, lightPulse);
    }
    for (const k of ["body", "head", "jacket", "ring", "arm", "light"]) swimmers[k].instanceMatrix.needsUpdate = true;
  }

  function updateBuoys(t) {
    if (!buoys) return;
    const dummy = new THREE.Object3D();
    const list = [];
    for (let i = 0; i < planCells.length; i++) list.push({ cell: planCells[i], num: i + 1, hint: false });
    for (let i = 0; i < hintCells.length; i++) list.push({ cell: hintCells[i], num: 0, hint: true });
    const n = Math.min(list.length, buoys.max);
    buoys.body.count = n; buoys.top.count = n; buoys.glow.count = n;
    const labelGeo = labels.geometry;
    const pos = labelGeo.attributes.position.array, corner = labelGeo.attributes.aCorner.array, uv = labelGeo.attributes.aUv.array, size = labelGeo.attributes.aSize.array, op = labelGeo.attributes.aOpacity.array;
    const col = new THREE.Color();
    const amp = visAmp();
    const waitCells = new Set();
    if (swimmers) for (const v of swimmerVis) if (v.state === "wait") waitCells.add(v.cell);
    for (let i = 0; i < n; i++) {
      const b = list[i], p = cellCenter(b.cell), hideBuoy = waitCells.has(b.cell);
      const h = waveHeight(p.x, p.z, t, amp, roughAt(bay, p.x, p.z));
      const y = h + 0.55 + Math.sin(t * 2 + i) * 0.12;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(Math.sin(t * 1.3 + i) * 0.08, 0, Math.cos(t * 1.1 + i) * 0.08);
      dummy.scale.set(hideBuoy ? 0 : 1, hideBuoy ? 0 : 1, hideBuoy ? 0 : 1);
      dummy.updateMatrix();
      buoys.body.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y + 1.15, p.z);
      dummy.updateMatrix();
      buoys.top.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y + 1.2, p.z);
      const pulse = hideBuoy ? 0 : 0.82 + 0.22 * Math.sin(t * 3.5 + i);
      dummy.scale.set(pulse, pulse, pulse);
      dummy.updateMatrix();
      buoys.glow.setMatrixAt(i, dummy.matrix);
      const lastPlan = !b.hint && i === planCells.length - 1;
      const homeBuoy = lastPlan && bay && b.cell === bay.home;
      col.set(b.hint ? "#ffd166" : (lastPlan ? "#7ef0d4" : "#ffb347"));
      buoys.body.setColorAt(i, col);
      buoys.top.setColorAt(i, col);
      buoys.glow.setColorAt(i, col);
      const base = i * 4;
      for (let k = 0; k < 4; k++) {
        pos[(base + k) * 3] = p.x; pos[(base + k) * 3 + 1] = y + 2.55; pos[(base + k) * 3 + 2] = p.z;
        corner[(base + k) * 2] = k === 0 || k === 3 ? -0.5 : 0.5;
        corner[(base + k) * 2 + 1] = k < 2 ? -1 : 1;
        if (b.hint) { uv[(base + k) * 2] = 0.02; uv[(base + k) * 2 + 1] = 0.02; }
        else {
          const num = Math.min(24, b.num), c = (num - 1) % 6, r = Math.floor((num - 1) / 6);
          uv[(base + k) * 2] = (c + (k === 1 || k === 2 ? 0.92 : 0.08)) / 6;
          uv[(base + k) * 2 + 1] = 1 - (r + (k < 2 ? 0.92 : 0.08)) / 4;
        }
        const camD = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
        const show = !hideBuoy && !b.hint && !homeBuoy && camD > 15;
        size[base + k] = show ? 1.7 : 0;
        op[base + k] = show ? 1 : 0;
      }
    }
    for (const k of ["body", "top", "glow"]) { buoys[k].instanceMatrix.needsUpdate = true; if (buoys[k].instanceColor) buoys[k].instanceColor.needsUpdate = true; }
    labelGeo.attributes.position.needsUpdate = true;
    labelGeo.attributes.aCorner.needsUpdate = true;
    labelGeo.attributes.aUv.needsUpdate = true;
    labelGeo.attributes.aSize.needsUpdate = true;
    labelGeo.attributes.aOpacity.needsUpdate = true;
    labelGeo.setDrawRange(0, n * 6);
    buoys.glowMat.opacity = themeName === "night" ? 0.24 : themeName === "storm" ? 0.18 : 0.12;
  }

  function updateGlows(t) {
    if (!glowMesh || !glowData) return;
    const max = glowData.max;
    const pos = glowGeo.attributes.position.array, size = glowGeo.attributes.aSize.array, op = glowGeo.attributes.aOpacity.array, col = glowGeo.attributes.aColor.array;
    let n = 0;
    const put = (x, y, z, color, s, o) => {
      if (n >= max) return;
      const base = n * 4;
      for (let k = 0; k < 4; k++) {
        pos[(base + k) * 3] = x; pos[(base + k) * 3 + 1] = y; pos[(base + k) * 3 + 2] = z;
        size[base + k] = s; op[base + k] = o;
        col[(base + k) * 3] = color.r; col[(base + k) * 3 + 1] = color.g; col[(base + k) * 3 + 2] = color.b;
      }
      n++;
    };
    const boost = 1 + homeGlow * 0.85;
    for (let i = 0; i < staticGlows.length; i++) {
      const g = staticGlows[i];
      const baseOp = g.op ? (g.op[themeName] ?? 0.5) : 0.5;
      const pulse = 0.9 + 0.1 * Math.sin(t * 2.2 + i * 1.7);
      const isLamp = g.size > 6;
      put(g.x, g.y, g.z, g.color, g.size * (isLamp ? 1 + 0.06 * Math.sin(t * 1.4) : 1), clamp(baseOp * pulse * boost, 0, 1.4));
    }
    const amp = visAmp();
    const waitCells = new Set();
    if (swimmers) for (const v of swimmerVis) if (v.state === "wait") waitCells.add(v.cell);
    const list = [];
    for (let i = 0; i < planCells.length; i++) list.push({ cell: planCells[i], hint: false, idx: i });
    for (let i = 0; i < hintCells.length; i++) list.push({ cell: hintCells[i], hint: true, idx: i });
    for (let i = 0; i < list.length; i++) {
      const b = list[i], p = cellCenter(b.cell);
      if (waitCells.has(b.cell)) continue;
      const y = waveHeight(p.x, p.z, t, amp, roughAt(bay, p.x, p.z)) + 2.05;
      const lastPlan = !b.hint && b.idx === planCells.length - 1;
      const c = b.hint ? C("#ffd166") : lastPlan ? C("#7ef0d4") : C("#ffb347");
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.6 + i * 1.3);
      const baseOp = themeName === "night" ? 0.7 : themeName === "storm" ? 0.5 : 0.4;
      put(p.x, y, p.z, c, 1.35 + pulse * 0.4, baseOp * (0.72 + 0.28 * pulse));
    }
    const tmp = V3();
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    for (const g of boatGlows) {
      const baseOp = g.op ? (g.op[themeName] ?? 0.4) : 0.4;
      if (g.ahead) {
        if (searchOn < 0.02) continue;
        const ax = boatState.x + fx * 22, az = boatState.z + fz * 22;
        const ay = waveHeight(ax, az, t, visAmp(), roughAt(bay, ax, az)) + 0.8;
        put(ax, ay, az, g.color, g.size, clamp(baseOp * (0.85 + 0.15 * Math.sin(t * 2.2)) * boost, 0, 1.1));
        continue;
      }
      g.obj.getWorldPosition(tmp);
      put(tmp.x, tmp.y, tmp.z, g.color, g.size, clamp(baseOp * boost, 0, 1.3));
    }
    if (sailboat) {
      const op = themeName === "night" ? 0.85 : themeName === "storm" ? 0.5 : themeName === "dawn" ? 0.35 : 0.15;
      put(sailboat.position.x, sailboat.position.y + 9.4, sailboat.position.z, C("#ffe1a0"), 2.2, op);
    }
    glowGeo.attributes.position.needsUpdate = true;
    glowGeo.attributes.aSize.needsUpdate = true;
    glowGeo.attributes.aOpacity.needsUpdate = true;
    glowGeo.attributes.aColor.needsUpdate = true;
    glowGeo.setDrawRange(0, n * 6);
    glowMesh.visible = n > 0;
  }

  function updateWake(dt, t) {
    if (!wake) return;
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    wake.acc += dt;
    const moving = boatState.speed > 1.1;
    if (moving && wake.acc > 0.05) {
      wake.acc = 0;
      const sp = boatState.speed;
      wake.pts.unshift({ x: boatState.x - fx * 4.9, z: boatState.z - fz * 4.9, rx, rz, age: 0, sp });
      wake.armPts.unshift({ x: boatState.x + fx * 4.25, z: boatState.z + fz * 4.25, rx, rz, age: 0, sp });
      if (wake.pts.length > wake.N) wake.pts.pop();
      if (wake.armPts.length > wake.N) wake.armPts.pop();
    }
    for (const p of wake.pts) p.age += dt;
    for (const p of wake.armPts) p.age += dt;
    while (wake.pts.length && wake.pts[wake.pts.length - 1].age > wake.life) wake.pts.pop();
    while (wake.armPts.length && wake.armPts[wake.armPts.length - 1].age > wake.life) wake.armPts.pop();
    const N = wake.N, S = wake.strips;
    const pos = wake.geo.attributes.position.array, alpha = wake.geo.attributes.aAlpha.array, uv = wake.geo.attributes.aUv.array;
    const amp = visAmp();
    for (let s = 0; s < S; s++) {
      const src = s === 0 ? wake.pts : wake.armPts;
      const side = s === 1 ? -1 : 1;
      const n = src.length;
      for (let i = 0; i < N; i++) {
        const p = src[Math.min(i, Math.max(0, n - 1))];
        const active = i < n;
        const age = p ? p.age : wake.life;
        const fade = active ? clamp(1 - age / wake.life, 0, 1) : 0;
        let cx, cz, w, a;
        if (s === 0) {
          cx = p ? p.x : boatState.x; cz = p ? p.z : boatState.z;
          w = 1.1 + age * 1.75;
          a = fade * 0.66;
        } else {
          const lat = 0.85 + age * 2.15;
          cx = p ? p.x + p.rx * side * lat : boatState.x;
          cz = p ? p.z + p.rz * side * lat : boatState.z;
          w = 0.36 + age * 0.72;
          a = fade * 0.62;
        }
        const rx2 = p ? p.rx : rx, rz2 = p ? p.rz : rz;
        const y = waveHeight(cx, cz, t, amp, roughAt(bay, cx, cz)) + 0.11;
        const base = (s * N + i) * 2;
        pos[base * 3] = cx - rx2 * w; pos[base * 3 + 1] = y; pos[base * 3 + 2] = cz - rz2 * w;
        pos[(base + 1) * 3] = cx + rx2 * w; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = cz + rz2 * w;
        alpha[base] = alpha[base + 1] = a;
        const v = age * 0.55;
        uv[base * 2] = 0; uv[base * 2 + 1] = v;
        uv[(base + 1) * 2] = 1; uv[(base + 1) * 2 + 1] = v;
      }
    }
    wake.geo.attributes.position.needsUpdate = true;
    wake.geo.attributes.aAlpha.needsUpdate = true;
    wake.geo.attributes.aUv.needsUpdate = true;
  }

  function updateBowWave(dt, t) {
    if (!bowWave) return;
    const rough = roughAt(bay, boatState.x, boatState.z);
    const sf = clamp((boatState.speed - 1.2) / 8, 0, 1) * (0.62 + (themeName === "storm" ? 0.32 : 0) + rough * 0.2);
    if (sf <= 0.02) { bowWave.mesh.visible = false; return; }
    bowWave.mesh.visible = true;
    const alpha = bowWave.geo.attributes.aAlpha.array;
    const pulse = 1 + 0.08 * Math.sin(t * 5.5);
    for (let i = 0; i < bowWave.base.length; i++) alpha[i] = bowWave.base[i] * sf * pulse;
    bowWave.geo.attributes.aAlpha.needsUpdate = true;
  }

  function emitSpray(x, y, z, vx, vy, vz, size, life) {
    if (!spray) return;
    spray.parts.push({ x, y, z, vx, vy, vz, life, max: life, size });
    if (spray.parts.length > spray.N) spray.parts.splice(0, spray.parts.length - spray.N);
  }

  function updateSpray(dt, t) {
    if (!spray) return;
    spray.acc += dt;
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    const rough = roughAt(bay, boatState.x, boatState.z);
    const storm = themeName === "storm" ? 1 : 0;
    if (boatState.speed > 3.2 && spray.acc > 0.032) {
      spray.acc = 0;
      const count = (boatState.speed > 8 ? 3 : 2) + (storm ? 2 : 0) + (rough ? 1 : 0);
      for (let i = 0; i < count; i++) {
        if (i % 3 === 2) {
          const side = Math.random() < 0.5 ? -1 : 1;
          const bx = boatState.x - fx * 5.05 + rx * side * 0.55, bz = boatState.z - fz * 5.05 + rz * side * 0.55;
          const by = waveHeight(bx, bz, t, visAmp(), rough) + 0.2;
          emitSpray(bx, by, bz, -fx * (2.2 + Math.random() * 2.2) + rx * side * 0.5, 1.2 + Math.random() * 1.8, -fz * (2.2 + Math.random() * 2.2) + rz * side * 0.5, 0.45 + Math.random() * 0.6, 0.45 + Math.random() * 0.4);
        } else {
          const side = Math.random() < 0.5 ? -1 : 1;
          const fwd = 4.0 + Math.random() * 0.9;
          const bx = boatState.x + fx * fwd + rx * side * (0.75 + Math.random() * 0.5), bz = boatState.z + fz * fwd + rz * side * (0.75 + Math.random() * 0.5);
          const by = waveHeight(bx, bz, t, visAmp(), rough) + 0.35;
          const boost = 1 + storm * 0.55 + rough * 0.25;
          emitSpray(bx, by, bz, fx * (1.6 + Math.random() * 2.2) + rx * side * (1.3 + Math.random() * 2.3) * boost, (1.7 + Math.random() * 2.3) * boost, fz * (1.6 + Math.random() * 2.2) + rz * side * (1.3 + Math.random() * 2.3) * boost, (0.5 + Math.random() * 0.75) * (1 + storm * 0.25), 0.5 + Math.random() * 0.5);
        }
      }
    }
    for (let i = spray.parts.length - 1; i >= 0; i--) {
      const p = spray.parts[i];
      p.vy -= 6.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
      if (p.life <= 0) spray.parts.splice(i, 1);
    }
    const pos = spray.geo.attributes.position.array, size = spray.geo.attributes.aSize.array, alpha = spray.geo.attributes.aAlpha.array;
    for (let i = 0; i < spray.N; i++) {
      const p = spray.parts[i];
      if (p) {
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        size[i] = p.size * (0.65 + (1 - p.life / p.max) * 0.9);
        alpha[i] = clamp(p.life / p.max, 0, 1) * 0.92;
      } else { pos[i * 3] = 0; pos[i * 3 + 1] = -100; pos[i * 3 + 2] = 0; size[i] = 0; alpha[i] = 0; }
    }
    spray.geo.attributes.position.needsUpdate = true;
    spray.geo.attributes.aSize.needsUpdate = true;
    spray.geo.attributes.aAlpha.needsUpdate = true;
  }

  function updateDolphins(dt, t, sim) {
    if (!dolphins || !pod.members.length) return;
    const pending = sim && sim.pending ? sim.pending : [];
    const nearSwimmer = pending.some(c => {
      const p = cellCenter(c);
      return Math.hypot(boatState.x - p.x, boatState.z - p.z) < 34;
    });
    if (!pod.active) {
      if (nearSwimmer) { dolphins.count = 0; return; }
      if (sim && boatState.speed > 0.8 && pending && !sim.finished) {
        pod.next -= dt;
        if (pod.next <= 0) {
          const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
          const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
          const islandGap = (x, z) => {
            let best = 999;
            for (let c = 0; c < 36; c++) if (bay.map[c] === "#") { const p = cellCenter(c); best = Math.min(best, Math.hypot(x - p.x, z - p.z) - islandRadius(level, c)); }
            return best;
          };
          const swimmerGap = (x, z) => {
            let best = Infinity;
            for (const c of pending) { const p = cellCenter(c); best = Math.min(best, Math.hypot(x - p.x, z - p.z)); }
            return best;
          };
          const candidate = side => {
            const baseX = boatState.x + rx * side * 14 + fx * 4, baseZ = boatState.z + rz * side * 14 + fz * 4;
            const away = pushAwayFromSwimmers(baseX, baseZ, pending, 24);
            return { side, x: away.x, z: away.z, sw: swimmerGap(away.x, away.z), island: islandGap(away.x, away.z) };
          };
          const opts = [candidate(-1), candidate(1)].filter(c => c.sw >= 22 && c.island > 2);
          if (!opts.length) { pod.next = 1.5; return; }
          opts.sort((a, b) => (b.island - a.island) || (b.sw - a.sw));
          const pick = opts[0];
          pod.side = pick.side; pod.x = pick.x; pod.z = pick.z;
          pod.t = 0; pod.active = true; pod.heading = boatState.heading;
          for (const m of pod.members) m.lastJump = -1;
        }
      }
      dolphins.count = 0;
      return;
    }
    if (nearSwimmer) { pod.active = false; pod.next = 4; dolphins.count = 0; return; }
    pod.t += dt;
    if (pod.t > 11.5) {
      pod.active = false; pod.next = 16 + Math.random() * 10; dolphins.count = 0;
      return;
    }
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    let tx = boatState.x + rx * pod.side * 13.5 + fx * 3.5;
    let tz = boatState.z + rz * pod.side * 13.5 + fz * 3.5;
    for (let c = 0; c < 36; c++) {
      if (bay.map[c] !== "#") continue;
      const p = cellCenter(c), r = islandRadius(level, c) * ISLAND_COLLISION_SCALE + 9;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      if (d < r && d > 0.01) { tx = p.x + dx / d * r; tz = p.z + dz / d * r; }
    }
    const pushed = pushAwayFromSwimmers(tx, tz, pending, 24);
    tx = pushed.x; tz = pushed.z;
    const k = 1 - Math.exp(-dt * 1.7);
    pod.x += (tx - pod.x) * k; pod.z += (tz - pod.z) * k;
    pod.heading = boatState.heading;
    const count = Math.min(pod.members.length, quality >= 2 ? 6 : quality === 1 ? 5 : 4);
    dolphins.count = count;
    const dummy = new THREE.Object3D();
    const amp = visAmp();
    for (let i = 0; i < count; i++) {
      const m = pod.members[i];
      let px = pod.x + fx * m.along + rx * m.lateral;
      let pz = pod.z + fz * m.along + rz * m.lateral;
      const away = pushAwayFromSwimmers(px, pz, pending, 16);
      px = away.x; pz = away.z;
      const u = ((pod.t / m.period) + m.phase) % 1;
      const jumpFrac = 0.62;
      let y = -8, pitch = 0, scale = 0;
      if (u < jumpFrac) {
        const kk = u / jumpFrac, arc = Math.sin(kk * Math.PI);
        const baseH = waveHeight(px, pz, t, amp, 0);
        y = baseH + arc * m.height - 0.22;
        pitch = Math.cos(kk * Math.PI) * 0.68;
        scale = m.scale * (0.82 + 0.18 * smooth(0, 0.12, kk));
        const jumpIdx = Math.floor(pod.t / m.period + m.phase);
        if (jumpIdx !== m.lastJump) {
          m.lastJump = jumpIdx;
          if (kk < 0.2) for (let s = 0; s < 5; s++) emitSpray(px + (Math.random() - 0.5) * 0.8, baseH + 0.1, pz + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 2.2, 1.4 + Math.random() * 2.0, (Math.random() - 0.5) * 2.2, 0.35 + Math.random() * 0.5, 0.4 + Math.random() * 0.35);
          if (kk > 0.82) for (let s = 0; s < 4; s++) emitSpray(px + (Math.random() - 0.5) * 0.7, baseH + 0.1, pz + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 1.8, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.8, 0.3 + Math.random() * 0.45, 0.35 + Math.random() * 0.3);
        }
      }
      dummy.position.set(px, y, pz);
      dummy.rotation.set(pitch, -pod.heading + Math.sin(t * 0.9 + i) * 0.08, Math.sin(t * 2.1 + i) * 0.08);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      dolphins.setMatrixAt(i, dummy.matrix);
    }
    dolphins.instanceMatrix.needsUpdate = true;
  }

  function updateSailboat(dt, t) {
    if (!sailboat) return;
    sailAngle += dt * 0.011;
    const R = 265;
    const x = Math.cos(sailAngle) * R, z = Math.sin(sailAngle) * R;
    const h = waveHeight(x, z, t, 0.8, 0) * 0.35;
    sailboat.position.set(x, h + 0.05, z);
    const dx = -Math.sin(sailAngle), dz = Math.cos(sailAngle);
    sailboat.rotation.set(Math.sin(t * 0.7) * 0.04, -Math.atan2(dx, -dz), 0.12 + Math.sin(t * 0.5) * 0.035);
  }

  function updateGulls(t) {
    if (!gulls || !gulls.visible) return;
    const dummy = new THREE.Object3D(), seeds = gulls.userData.seeds;
    const home = cellCenter(bay.home);
    for (let i = 0; i < gulls.count; i++) {
      const s = seeds[i], a = t * s.sp + s.ph;
      const x = s.cx + Math.cos(a) * s.r + Math.sin(t * 0.13 + i) * 6;
      const z = s.cz + Math.sin(a) * s.r * 0.8;
      const y = s.h + Math.sin(t * 0.8 + i) * 2.2;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, -a + Math.PI / 2, Math.sin(t * 0.6 + i) * 0.28);
      dummy.scale.set(1.5, 1.5 * (0.35 + 0.65 * Math.abs(Math.sin(t * s.flap + i * 1.3))), 1.5);
      dummy.updateMatrix();
      gulls.setMatrixAt(i, dummy.matrix);
    }
    gulls.instanceMatrix.needsUpdate = true;
  }

  function spawnConfetti(x, y, z, count, power) {
    if (!confetti) return;
    const colors = confetti.userData.colors;
    let spawned = 0;
    for (let i = 0; i < confettiParts.length && spawned < count; i++) {
      const p = confettiParts[i];
      if (p.life > 0) continue;
      const a = Math.random() * Math.PI * 2, r = Math.random() * 1.8;
      p.x = x + Math.cos(a) * r; p.y = y + Math.random() * 1.2; p.z = z + Math.sin(a) * r;
      p.vx = (Math.random() - 0.5) * power; p.vy = 3.0 + Math.random() * power * 0.85; p.vz = (Math.random() - 0.5) * power;
      p.rx = Math.random() * 6.28; p.ry = Math.random() * 6.28; p.rz = Math.random() * 6.28;
      p.sx = (Math.random() - 0.5) * 9; p.sy = (Math.random() - 0.5) * 9; p.sz = (Math.random() - 0.5) * 9;
      p.life = p.max = 2.6 + Math.random() * 1.8;
      p.scale = 0.9 + Math.random() * 0.8;
      confetti.setColorAt(i, colors[Math.floor(Math.random() * colors.length)]);
      spawned++;
    }
    if (spawned) confetti.instanceColor.needsUpdate = true;
  }

  function updateConfetti(dt) {
    if (!confetti) return;
    const dummy = new THREE.Object3D();
    let any = false;
    for (let i = 0; i < confettiParts.length; i++) {
      const p = confettiParts[i];
      if (p.life > 0) {
        any = true;
        p.life -= dt;
        p.vy -= 3.6 * dt;
        p.vx *= 1 - 0.9 * dt; p.vz *= 1 - 0.9 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rx += p.sx * dt; p.ry += p.sy * dt; p.rz += p.sz * dt;
        const sc = p.life > 0 ? p.scale * clamp(p.life / 0.5, 0, 1) : 0;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0, 0, 0);
      }
      dummy.updateMatrix();
      confetti.setMatrixAt(i, dummy.matrix);
    }
    confetti.instanceMatrix.needsUpdate = true;
    confetti.visible = any;
  }

  function updateBoat(dt, t, sim) {
    if (!boat) return;
    const x = sim ? sim.x : boatState.x, z = sim ? sim.z : boatState.z;
    const heading = sim ? sim.heading : boatState.heading;
    const speed = sim ? sim.speed : boatState.speed;
    const steer = sim ? (sim._steer || 0) : 0;
    const amp = visAmp();
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    const rx = Math.cos(heading), rz = Math.sin(heading);
    const rough = roughAt(bay, x, z);
    const hC = waveHeight(x, z, t, amp, rough);
    const hB = waveHeight(x + fx * 4.3, z + fz * 4.3, t, amp, roughAt(bay, x + fx * 4.3, z + fz * 4.3));
    const hS = waveHeight(x - fx * 4.3, z - fz * 4.3, t, amp, roughAt(bay, x - fx * 4.3, z - fz * 4.3));
    const hR = waveHeight(x + rx * 1.5, z + rz * 1.5, t, amp, roughAt(bay, x + rx * 1.5, z + rz * 1.5));
    const hL = waveHeight(x - rx * 1.5, z - rz * 1.5, t, amp, roughAt(bay, x - rx * 1.5, z - rz * 1.5));
    const targetY = hC + 0.12;
    const targetPitch = Math.atan2(hB - hS, 8.6) * 0.85 + clamp((sim ? sim._accel || 0 : 0) * 0.012, -0.06, 0.08);
    const targetRoll = Math.atan2(hR - hL, 3.0) * 0.65 - steer * clamp(speed / 12, 0, 1) * 0.22;
    const k = 1 - Math.exp(-dt * 7);
    boatState.x = x; boatState.z = z; boatState.heading = heading; boatState.speed = speed;
    boatState.y = lerp(boatState.y || targetY, targetY, k);
    boatState.pitch = lerp(boatState.pitch, targetPitch, k);
    boatState.roll = lerp(boatState.roll, targetRoll, k);
    boatState.ampScale = amp;
    boat.position.set(x, boatState.y, z);
    boat.rotation.y = -heading;
    boat.rotation.x = boatState.pitch;
    boat.rotation.z = boatState.roll;
    boat.updateMatrixWorld();
    if (boatParts.radar) boatParts.radar.rotation.y += dt * 2.5;
    if (boatParts.waveArm) {
      const targetZ = cheer > 0 ? 0.3 + Math.sin(t * 9.5) * 0.5 : 2.75;
      boatParts.waveArm.rotation.z = lerp(boatParts.waveArm.rotation.z, targetZ, 1 - Math.exp(-dt * 9));
      boatParts.waveArm.rotation.x = cheer > 0 ? -0.3 : 0.1;
    }
    cheer = Math.max(0, cheer - dt);
    hornTimer = Math.max(0, hornTimer - dt);
    homeGlow = Math.max(0, homeGlow - dt * 0.22);
    const tmp = V3();
    tmp.set(0, 3.3, -0.75); boat.localToWorld(tmp);
    search.position.copy(tmp);
    search.target.position.set(x + fx * 34, boatState.y + 0.9, z + fz * 34);
    search.target.updateMatrixWorld();
    search.intensity = searchOn * 170 * (1 + homeGlow * 0.25);
    tmp.set(0, 3.5, 2.3); boat.localToWorld(tmp);
    boatLamp.position.copy(tmp);
    harbourLight.intensity = harbourBase * (1 + homeGlow * 0.95);
    waterMat.uniforms.uBoatPos.value.set(x, 0, z);
    waterMat.uniforms.uBoatDir.value.set(fx, fz);
    waterMat.uniforms.uSearch.value = searchOn;
    if (tug && tugState.active) {
      tug.visible = true;
      const dx = x - tugState.x, dz = z - tugState.z, d = Math.hypot(dx, dz);
      if (d > 14) { tugState.x += dx / d * Math.min(d - 14, 14 * dt); tugState.z += dz / d * Math.min(d - 14, 14 * dt); }
      const th = waveHeight(tugState.x, tugState.z, t, amp, 0);
      tug.position.set(tugState.x, th + 0.1, tugState.z);
      tug.rotation.y = Math.atan2(dx, -dz);
      tug.rotation.z = Math.sin(t * 1.8) * 0.05;
    } else if (tug) tug.visible = false;
  }

  function resolveCam(pos, t) {
    for (let c = 0; c < 36; c++) {
      if (bay.map[c] !== "#") continue;
      const p = cellCenter(c), r = islandRadius(level, c) * ISLAND_COLLISION_SCALE + 4.6;
      const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz);
      if (d < r) {
        const k = (r - d) / Math.max(1, d);
        pos.x += dx * k; pos.z += dz * k;
        pos.y = Math.max(pos.y, 5.4);
      }
    }
    for (const o of harbourSolids) {
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz);
      if (d < o.r) {
        const k = (o.r - d) / Math.max(1, d);
        pos.x += dx * k; pos.z += dz * k;
        pos.y = Math.max(pos.y, 4.4);
      }
    }
    if (pierSeg) {
      const zc = clamp(pos.z, pierSeg.z1, pierSeg.z0);
      const dx = pos.x - pierSeg.x, dz = pos.z - zc, d = Math.hypot(dx, dz);
      if (d < pierSeg.r) {
        const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
        pos.x = pierSeg.x + nx * pierSeg.r;
        pos.z = zc + nz * pierSeg.r;
        pos.y = Math.max(pos.y, 3.8);
      }
    }
    const wh = waveHeight(pos.x, pos.z, t, visAmp(), roughAt(bay, pos.x, pos.z));
    pos.y = Math.max(pos.y, wh + 2.3);
  }

  function updateCamera(dt, t, mode, sim) {
    const x = boatState.x, z = boatState.z, heading = boatState.heading;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    const rx = Math.cos(heading), rz = Math.sin(heading);
    let wantPos, wantLook;
    if (mode === "orbit") {
      const a = reduceMotion ? 0.6 : t * 0.06;
      const rad = 24;
      wantPos = V3(x + Math.sin(a) * rad, 9.0 + (reduceMotion ? 0 : Math.sin(t * 0.3) * 0.5), z + Math.cos(a) * rad);
      wantLook = V3(x, 2.3, z);
    } else {
      const sp = clamp(boatState.speed / 12, 0, 1);
      const back = 13.0 + sp * 2.2;
      const height = 6.4 + sp * 0.7;
      const side = 1.9 + sp * 0.4;
      wantPos = V3(x - fx * back + rx * side, height, z - fz * back + rz * side);
      wantLook = V3(x + fx * 10.2 - rx * 0.6, 1.45, z + fz * 10.2 - rz * 0.6);
      if (!reduceMotion) {
        wantPos.x += Math.sin(t * 0.7) * 0.22;
        wantPos.y += Math.sin(t * 1.1) * 0.12;
      }
    }
    resolveCam(wantPos, t);
    const kp = 1 - Math.exp(-dt * (mode === "orbit" ? 1.6 : 3.2));
    const kl = 1 - Math.exp(-dt * (mode === "orbit" ? 2.2 : 5.0));
    camPos.lerp(wantPos, kp);
    camLook.lerp(wantLook, kl);
    resolveCam(camPos, t);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (!reduceMotion && mode !== "orbit") {
      camera.rotateZ(boatState.roll * 0.1);
      camera.rotateX(boatState.pitch * 0.06);
    }
    camera.updateMatrixWorld();
    skyGroup.position.copy(camera.position);
    cloudMat.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    cloudMat.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    labels.material.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    labels.material.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    glowMat.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    glowMat.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    fill.position.set(camera.position.x, camera.position.y + 6, camera.position.z);
    fill.target.position.set(x, 1.6, z);
    fill.target.updateMatrixWorld();
  }

  function update(dt, t, sim, mode) {
    clock.t = t;
    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uCenter.value.set(boatState.x, boatState.z);
    waterMesh.position.set(boatState.x, 0, boatState.z);
    skyMat.uniforms.uFlash.value = flash;
    waterMat.uniforms.uFlash.value = flash;
    if (foamRingMat) foamRingMat.uniforms.uTime.value = t;
    if (themeName === "storm" && !reduceMotion) {
      lightningIn -= dt;
      if (lightningIn <= 0) {
        lightningIn = 6 + Math.random() * 6;
        flash = 0.55; boltLife = 0.22;
        if (bolt) { bolt.visible = true; bolt.material.opacity = 0.95; bolt.position.x = (Math.random() - 0.5) * 520; bolt.position.z = -680 - Math.random() * 120; }
      }
    }
    if (flash > 0) flash = Math.max(0, flash - dt * 2.4);
    if (boltLife > 0) { boltLife -= dt; if (bolt && boltLife <= 0) bolt.visible = false; }
    if (beamMesh && beamMesh.visible) beamMesh.rotation.y = t * 0.55;
    if (rain && rain.lines.visible) {
      rain.mat.uniforms.uTime.value = t;
      rain.mat.uniforms.uCenter.value.set(camera.position.x, 0, camera.position.z);
    }
    cloudGroup.rotation.y = t * 0.0025;
    updateBoat(dt, t, sim);
    updateSwimmers(dt, t, sim);
    updateBuoys(t);
    updateGlows(t);
    updateWake(dt, t);
    updateBowWave(dt, t);
    updateSpray(dt, t);
    updateDolphins(dt, t, sim);
    updateSailboat(dt, t);
    updateGulls(t);
    updateConfetti(dt);
    updateCamera(dt, t, mode, sim);
    sun.position.set(boatState.x + sunDir.x * 120, sunDir.y * 120 + 20, boatState.z + sunDir.z * 120);
    sun.target.position.set(boatState.x, 0, boatState.z);
    sun.target.updateMatrixWorld();
  }

  function render() {
    renderer.render(scene, camera);
  }

  function getStats() {
    return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  }

  function triggerTug(x, z) {
    tugState.active = true; tugState.t = 0;
    const dx = x - boatState.x, dz = z - boatState.z, d = Math.hypot(dx, dz) || 1;
    tugState.x = x + dx / d * 55 + 20; tugState.z = z + dz / d * 55 + 20;
  }
  function endTug() { tugState.active = false; if (tug) tug.visible = false; }
  function setSwimmerPicked(cell) {
    const vis = swimmerVis.find(v => v.cell === cell && v.state === "wait");
    if (!vis) return;
    const p = cellCenter(cell);
    vis.state = "climb"; vis.climb = 0;
    vis.from = { x: p.x, y: waveHeight(p.x, p.z, clock.t, visAmp(), roughAt(bay, p.x, p.z)) + 0.15, z: p.z };
    cheer = Math.max(cheer, 2.8);
    for (let i = 0; i < 8; i++) emitSpray(p.x + (Math.random() - 0.5) * 1.4, vis.from.y + 0.1, p.z + (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 2.4, 1.5 + Math.random() * 2.0, (Math.random() - 0.5) * 2.4, 0.4 + Math.random() * 0.5, 0.4 + Math.random() * 0.35);
  }
  function setSwimmerReset() {
    for (const v of swimmerVis) { v.state = "wait"; v.climb = 0; v.from = null; }
    cheer = 0; homeGlow = 0; hornTimer = 0;
    confettiParts.forEach(p => { p.life = 0; });
  }
  function setSearch(on) { searchOn = on; }
  function celebrate(big = false) {
    cheer = Math.max(cheer, big ? 7 : 4.5);
    homeGlow = 1;
    if (boatState && confetti) {
      const n = big ? 100 : 44;
      spawnConfetti(boatState.x, boatState.y + 3.6, boatState.z, Math.floor(n * 0.55), 7.5);
      if (bay) { const home = cellCenter(bay.home); spawnConfetti(home.x + 14, 6.6, home.z - 12, Math.floor(n * 0.45), 8.5); }
    }
  }
  function horn() {
    hornTimer = 0.9;
    cheer = Math.max(cheer, 1.4);
    if (!spray || !boat) return;
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    for (let i = 0; i < 12; i++) {
      const side = (Math.random() - 0.5) * 0.5;
      emitSpray(boatState.x + fx * 0.4 + rx * 0.3 + side, boatState.y + 4.05, boatState.z + fz * 0.4 + rz * 0.3, fx * (2.4 + Math.random() * 2.4) + rx * (Math.random() - 0.5) * 1.6, 1.0 + Math.random() * 1.4, fz * (2.4 + Math.random() * 2.4) + rz * (Math.random() - 0.5) * 1.6, 0.45 + Math.random() * 0.5, 0.6 + Math.random() * 0.4);
    }
  }

  function dispose() {
    disposeMission();
    releaseMapTexture();
    if (waterMesh) { try { waterMesh.geometry.dispose(); } catch {} }
    if (envRT) { try { envRT.dispose(); } catch {} envRT = null; }
    try { pmrem.dispose(); } catch {}
    disposables.forEach(o => { try { o.dispose && o.dispose(); } catch {} });
    disposables.length = 0;
    releaseRenderer(renderer);
  }

  return {
    renderer, scene, camera,
    setMission, setPlan, setQuality, resize, update, render, getStats,
    triggerTug, endTug, setSwimmerPicked, setSwimmerReset, setSearch, celebrate, horn, dispose,
    get theme() { return themeName; },
    get boat() { return boatState; },
    get lighthouse() { return lighthousePos; },
    setBoatSteer(s) { boatState._steer = s; },
    setBoatAccel(a) { boatState._accel = a; }
  };
}
