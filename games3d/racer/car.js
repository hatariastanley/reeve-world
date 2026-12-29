import * as THREE from "../vendor/three.min.js";
import { mergeGeometries } from "../vendor/three.min.js";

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

  return { bodyGeo, glassGeo, headGeo, tailGeo, wheelGeo };
}
