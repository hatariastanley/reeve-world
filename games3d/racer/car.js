import * as THREE from "../vendor/three.min.js";
import { mergeGeometries, GLTFLoader } from "../vendor/three.min.js";

const CAR_ASSETS = { player: "./assets/car-player.glb", rival: "./assets/car-rival.glb", low: "./assets/car-low.glb" };
let numState = null;

function cloneGeo(g) {
  const c = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a.clone());
  if (g.index) c.setIndex(g.index.clone());
  c.computeBoundingBox(); c.computeBoundingSphere();
  return c;
}

function copyGeo(dst, src) {
  dst.dispose();
  for (const k of Object.keys(dst.attributes)) dst.deleteAttribute(k);
  for (const [k, a] of Object.entries(src.attributes)) dst.setAttribute(k, a);
  dst.setIndex(src.index || null);
  dst.clearGroups();
  dst.boundingBox = null; dst.boundingSphere = null;
  dst.computeBoundingBox(); dst.computeBoundingSphere();
  dst.needsUpdate = true;
}

function numberMaterial(st) {
  if (st.mat) return st.mat;
  const canvas = document.createElement("canvas");
  canvas.width = 384; canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 384, 256);
  for (let i = 0; i < 6; i++) {
    const cx = (i % 3) * 128 + 64, cy = Math.floor(i / 3) * 128 + 64;
    ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fillStyle = "#f6f4ee"; ctx.fill();
    ctx.lineWidth = 9; ctx.strokeStyle = "#15151c"; ctx.stroke();
    ctx.fillStyle = "#111116"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 78px 'Arial Black', Arial, sans-serif";
    ctx.fillText(String(i + 1), cx, cy + 4);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  st.mat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.12, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
  return st.mat;
}

function makeNumberGeo(idx, st) {
  const pos = [], uv = [], idxArr = [];
  const col = idx % 3, row = Math.floor(idx / 3);
  const uAt = a => (col + a) / 3;
  const vAt = b => 1 - (row + 1 - b) / 2;
  const grid = (cols, rows, fn) => {
    const base = pos.length / 3;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const a = c / cols, b = r / rows;
      const p = fn(a, b);
      pos.push(p[0], p[1], p[2]); uv.push(uAt(a), vAt(b));
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i0 = base + r * (cols + 1) + c, i1 = i0 + 1, i2 = i0 + cols + 1, i3 = i2 + 1;
      idxArr.push(i0, i2, i1, i1, i2, i3);
    }
  };
  const roofY = (x, z) => 1.118 - 0.06 * Math.pow(x / 0.26, 2) - 0.05 * Math.pow(z + 0.25, 2) + 0.008;
  grid(4, 4, (a, b) => {
    const x = (0.5 - a) * 0.52, z = -0.13 + (b - 0.5) * 0.52;
    return [x, roofY(x, z), z];
  });
  const doorX = (y, z) => 0.993 - 0.38 * Math.pow(y - 0.55, 2) - 0.04 * Math.pow(z - 0.1, 2);
  grid(4, 4, (a, b) => {
    const z = 0.1 + (0.5 - a) * 0.36, y = 0.57 + (b - 0.5) * 0.36;
    return [doorX(y, z), y, z];
  });
  grid(4, 4, (a, b) => {
    const z = 0.1 + (a - 0.5) * 0.36, y = 0.57 + (b - 0.5) * 0.36;
    return [-doorX(y, z), y, z];
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idxArr);
  geo.computeBoundingSphere();
  st.geos.add(geo);
  return geo;
}

export function buildNumberMesh(num) {
  const st = numState;
  const n = Math.min(6, Math.max(1, parseInt(String(num).replace(/\D/g, ""), 10) || 1));
  const mesh = new THREE.Mesh(makeNumberGeo(n - 1, st), numberMaterial(st));
  mesh.visible = st.loaded;
  mesh.renderOrder = 2;
  st.meshes.push(mesh);
  return mesh;
}

const DARK = [0.045, 0.048, 0.062], CARBON = [0.075, 0.08, 0.1], PAINT = [1, 1, 1];

function colorize(geo, col) {
  const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = col[0]; arr[i * 3 + 1] = col[1]; arr[i * 3 + 2] = col[2]; }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  if (geo.attributes.uv) geo.deleteAttribute("uv");
  return geo;
}

function cr(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
}

function loft(stations, ringFn, colorFn, sub = 5) {
  const rings = [];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[Math.max(0, i - 1)], b = stations[i], c = stations[i + 1], d = stations[Math.min(stations.length - 1, i + 2)];
    const steps = i === stations.length - 2 ? sub + 1 : sub;
    for (let k = 0; k < steps; k++) {
      const t = k / sub, s = b.map((v, j) => cr(a[j], v, c[j], d[j], t));
      rings.push(ringFn(s));
    }
  }
  const M = rings[0].length, pos = [], col = [], idx = [];
  for (const ring of rings) for (const p of ring) {
    pos.push(p.x, p.y, p.z);
    const c = colorFn(p);
    col.push(c[0], c[1], c[2]);
  }
  for (let r = 0; r < rings.length - 1; r++) for (let m = 0; m < M; m++) {
    const a = r * M + m, b = r * M + (m + 1) % M, c = (r + 1) * M + m, d = (r + 1) * M + (m + 1) % M;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function bodyRing(s) {
  const [z, w, yb, yt] = s, ym = (yb + yt) / 2, h = yt - yb;
  const pts = [
    [w * 0.84, yb + 0.015], [w * 0.985, yb + 0.10], [w, ym - 0.03], [w * 0.975, yt - h * 0.22],
    [w * 0.86, yt - 0.035], [w * 0.55, yt + 0.02], [0, yt + 0.035], [-w * 0.55, yt + 0.02],
    [-w * 0.86, yt - 0.035], [-w * 0.975, yt - h * 0.22], [-w, ym - 0.03], [-w * 0.985, yb + 0.10],
    [-w * 0.84, yb + 0.015], [-w * 0.5, yb - 0.01], [0, yb - 0.015], [w * 0.5, yb - 0.01]
  ];
  return pts.map(([x, y]) => new THREE.Vector3(x, y, z));
}

function cabinRing(s) {
  const [z, w, yb, yt] = s, h = yt - yb;
  const pts = [
    [w, yb], [w * 0.985, yb + h * 0.42], [w * 0.82, yb + h * 0.8], [w * 0.46, yt - 0.015], [0, yt],
    [-w * 0.46, yt - 0.015], [-w * 0.82, yb + h * 0.8], [-w * 0.985, yb + h * 0.42], [-w, yb], [0, yb - 0.01]
  ];
  return pts.map(([x, y]) => new THREE.Vector3(x, y, z));
}

function roofRing(s) {
  const [z, w, yb, yt] = s, h = yt - yb;
  const pts = [[w, yb], [w * 0.72, yb + h * 0.72], [w * 0.3, yt], [-w * 0.3, yt], [-w * 0.72, yb + h * 0.72], [-w, yb], [-w * 0.7, yb - 0.02], [w * 0.7, yb - 0.02]];
  return pts.map(([x, y]) => new THREE.Vector3(x, y, z));
}

function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0, col = DARK) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
  g.translate(x, y, z);
  return colorize(g, col);
}

function cyl(rt, rb, h, seg, x, y, z, rz = Math.PI / 2, col = DARK) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.rotateZ(rz); g.translate(x, y, z);
  return colorize(g, col);
}

export function buildCar() {
  const bodyStations = [
    [-2.28, 0.66, 0.4, 0.74], [-2.14, 0.87, 0.31, 0.84], [-1.82, 0.96, 0.25, 0.9], [-1.36, 0.99, 0.23, 0.9],
    [-0.8, 0.97, 0.21, 0.84], [-0.2, 0.95, 0.21, 0.78], [0.4, 0.94, 0.21, 0.73], [0.95, 0.93, 0.21, 0.69],
    [1.45, 0.91, 0.22, 0.64], [1.85, 0.86, 0.24, 0.57], [2.12, 0.75, 0.28, 0.49], [2.28, 0.58, 0.33, 0.41]
  ];
  const bodyCol = p => p.y < 0.235 ? DARK : PAINT;
  const parts = [loft(bodyStations, bodyRing, bodyCol, 4)];

  const cabinStations = [
    [-1.46, 0.6, 0.82, 0.9], [-1.08, 0.71, 0.8, 1.06], [-0.56, 0.73, 0.78, 1.2], [0.0, 0.72, 0.76, 1.22],
    [0.42, 0.74, 0.73, 1.09], [0.82, 0.78, 0.69, 0.83], [1.02, 0.76, 0.66, 0.66]
  ];
  const glassGeo = loft(cabinStations, cabinRing, () => [1, 1, 1], 4);
  glassGeo.computeVertexNormals();

  const roofStations = [[-0.98, 0.36, 1.13, 1.17], [-0.55, 0.52, 1.205, 1.245], [0.0, 0.53, 1.215, 1.255], [0.2, 0.44, 1.13, 1.17]];
  parts.push(loft(roofStations, roofRing, () => PAINT, 4));

  parts.push(box(1.86, 0.055, 0.5, 0, 0.155, 2.02, 0, 0, 0, CARBON));
  parts.push(box(0.09, 0.12, 0.55, 0.93, 0.18, 2.0, 0, 0, 0, CARBON));
  parts.push(box(0.09, 0.12, 0.55, -0.93, 0.18, 2.0, 0, 0, 0, CARBON));
  parts.push(box(1.62, 0.17, 0.34, 0, 0.27, -2.18, 0, 0, 0, CARBON));
  parts.push(box(0.11, 0.1, 2.3, 0.93, 0.14, 0.0, 0, 0, 0, CARBON));
  parts.push(box(0.11, 0.1, 2.3, -0.93, 0.14, 0.0, 0, 0, 0, CARBON));
  parts.push(box(0.07, 0.32, 0.14, 0.58, 0.98, -1.9, 0, 0, 0, CARBON));
  parts.push(box(0.07, 0.32, 0.14, -0.58, 0.98, -1.9, 0, 0, 0, CARBON));
  parts.push(box(1.8, 0.05, 0.42, 0, 1.16, -1.98, -0.12, 0, 0, CARBON));
  parts.push(box(0.045, 0.22, 0.48, 0.9, 1.15, -1.98, -0.12, 0, 0, PAINT));
  parts.push(box(0.045, 0.22, 0.48, -0.9, 1.15, -1.98, -0.12, 0, 0, PAINT));
  parts.push(box(0.2, 0.075, 0.14, 1.0, 0.83, 0.42, 0, 0, 0, PAINT));
  parts.push(box(0.2, 0.075, 0.14, -1.0, 0.83, 0.42, 0, 0, 0, PAINT));
  parts.push(box(0.07, 0.05, 0.14, 0.91, 0.8, 0.42, 0, 0, 0, CARBON));
  parts.push(box(0.07, 0.05, 0.14, -0.91, 0.8, 0.42, 0, 0, 0, CARBON));
  parts.push(box(0.09, 0.2, 0.7, 0.945, 0.56, -0.65, 0, 0, 0.12, CARBON));
  parts.push(box(0.09, 0.2, 0.7, -0.945, 0.56, -0.65, 0, 0, -0.12, CARBON));
  parts.push(box(1.05, 0.15, 0.08, 0, 0.31, 2.25, 0, 0, 0, CARBON));
  for (const sx of [-1, 1]) {
    parts.push(cyl(0.46, 0.46, 0.05, 22, sx * 0.945, 0.37, 1.42, Math.PI / 2, DARK));
    parts.push(cyl(0.46, 0.46, 0.05, 22, sx * 0.945, 0.37, -1.4, Math.PI / 2, DARK));
    parts.push(cyl(0.075, 0.085, 0.22, 12, sx * 0.36, 0.32, -2.29, Math.PI / 2, [0.22, 0.23, 0.28]));
    parts.push(cyl(0.075, 0.085, 0.22, 12, sx * 0.58, 0.32, -2.29, Math.PI / 2, [0.22, 0.23, 0.28]));
  }
  const bodyGeo = mergeGeometries(parts, false);
  bodyGeo.computeVertexNormals();

  const headParts = [];
  for (const sx of [-1, 1]) {
    headParts.push(box(0.38, 0.055, 0.09, sx * 0.52, 0.53, 2.14, 0, sx * 0.22, 0, [1.7, 1.9, 2.3]));
    headParts.push(box(0.34, 0.035, 0.07, sx * 0.6, 0.47, 2.19, 0, sx * 0.25, 0, [1.4, 1.7, 2.2]));
  }
  const headGeo = mergeGeometries(headParts, false);

  const tailParts = [];
  tailParts.push(box(1.46, 0.06, 0.06, 0, 0.74, -2.295, 0, 0, 0, [1.9, 0.1, 0.08]));
  tailParts.push(box(0.09, 0.16, 0.06, 0.66, 0.66, -2.295, 0, 0, 0, [1.4, 0.08, 0.07]));
  tailParts.push(box(0.09, 0.16, 0.06, -0.66, 0.66, -2.295, 0, 0, 0, [1.4, 0.08, 0.07]));
  tailParts.push(box(0.5, 0.03, 0.05, 0, 1.21, -2.16, 0, 0, 0, [1.7, 0.1, 0.08]));
  const tailGeo = mergeGeometries(tailParts, false);

  const wheelParts = [];
  const tire = new THREE.CylinderGeometry(0.36, 0.36, 0.29, 24, 1);
  tire.rotateZ(Math.PI / 2); wheelParts.push(colorize(tire, [0.022, 0.022, 0.028]));
  const rim = new THREE.CylinderGeometry(0.235, 0.235, 0.305, 20, 1);
  rim.rotateZ(Math.PI / 2); wheelParts.push(colorize(rim, [0.62, 0.66, 0.76]));
  for (const sx of [-1, 1]) {
    const hub = new THREE.CylinderGeometry(0.085, 0.085, 0.325, 12, 1);
    hub.rotateZ(Math.PI / 2); hub.translate(sx * 0.0, 0, 0); wheelParts.push(colorize(hub, [0.16, 0.17, 0.22]));
    for (let k = 0; k < 5; k++) {
      const a = k * Math.PI * 2 / 5;
      const spoke = new THREE.BoxGeometry(0.02, 0.42, 0.075);
      spoke.rotateX(a); spoke.translate(sx * 0.16, 0, 0);
      wheelParts.push(colorize(spoke, [0.09, 0.1, 0.13]));
    }
  }
  const wheelGeo = mergeGeometries(wheelParts, false);
  wheelGeo.computeVertexNormals();

  const player = { bodyGeo, glassGeo, headGeo, tailGeo };
  const rival = { bodyGeo: cloneGeo(bodyGeo), glassGeo: cloneGeo(glassGeo), headGeo: cloneGeo(headGeo), tailGeo: cloneGeo(tailGeo) };
  const low = { bodyGeo: cloneGeo(bodyGeo), glassGeo: cloneGeo(glassGeo), headGeo: cloneGeo(headGeo), tailGeo: cloneGeo(tailGeo) };
  const wheelHigh = wheelGeo, wheelLow = cloneGeo(wheelGeo);

  const st = { mat: null, loaded: false, disposed: false, meshes: [], geos: new Set() };
  numState = st;

  const loader = new GLTFLoader();
  const load = key => new Promise((res, rej) => loader.load(new URL(CAR_ASSETS[key], import.meta.url).href, res, undefined, rej));
  Promise.all([load("player"), load("rival"), load("low")]).then(([pl, rv, lo]) => {
    if (st.disposed) return;
    const maps = [
      [pl, { Body: player.bodyGeo, Glass: player.glassGeo, Head: player.headGeo, Tail: player.tailGeo, WheelHigh: wheelHigh }],
      [rv, { Body: rival.bodyGeo, Glass: rival.glassGeo, Head: rival.headGeo, Tail: rival.tailGeo }],
      [lo, { Body: low.bodyGeo, Glass: low.glassGeo, Head: low.headGeo, Tail: low.tailGeo, WheelLow: wheelLow }]
    ];
    const found = maps.map(([gltf, map]) => {
      const meshes = new Map();
      gltf.scene.traverse(o => { if (o.isMesh && o.name) meshes.set(o.name, o); });
      for (const name of Object.keys(map)) if (!meshes.has(name)) throw new Error("missing " + name);
      return [map, meshes];
    });
    for (const [map, meshes] of found) for (const [name, dst] of Object.entries(map)) copyGeo(dst, meshes.get(name).geometry);
    st.loaded = true;
    for (const m of st.meshes) m.visible = true;
  }).catch(() => {});

  function dispose() {
    if (st.disposed) return;
    st.disposed = true;
    const geos = new Set([wheelHigh, wheelLow]);
    for (const set of [player, rival, low]) for (const k of ["bodyGeo", "glassGeo", "headGeo", "tailGeo"]) geos.add(set[k]);
    for (const g of geos) g.dispose();
    for (const g of st.geos) g.dispose();
    if (st.mat) { if (st.mat.map) st.mat.map.dispose(); st.mat.dispose(); }
  }

  return { player, rival, low, wheelHigh, wheelLow, wheelGeo: wheelHigh, dispose };
}
