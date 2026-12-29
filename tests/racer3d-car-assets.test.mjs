import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetDir = path.join(root, "games3d/racer/assets");
const FILES = ["car-player.glb", "car-rival.glb", "car-low.glb"];

function readGlb(file) {
  const buf = fs.readFileSync(path.join(assetDir, file));
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${file} magic`);
  assert.equal(buf.readUInt32LE(4), 2, `${file} glTF version`);
  assert.equal(buf.readUInt32LE(8), buf.length, `${file} length`);
  let off = 12, json = null, binStart = -1, binLength = 0;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data));
    else if (type === 0x004e4942) { binStart = off + 8; binLength = len; }
    off += 8 + len;
  }
  assert.ok(json, `${file} has a JSON chunk`);
  assert.ok(binLength > 0 && binStart >= 0, `${file} has a BIN chunk`);
  return { buf, json, binStart };
}

const COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(glb, index) {
  const acc = glb.json.accessors[index], bv = glb.json.bufferViews[acc.bufferView];
  const cs = COMP_SIZE[acc.componentType], comps = COMPS[acc.type];
  const stride = bv.byteStride || cs * comps;
  const base = glb.binStart + (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const dv = new DataView(glb.buf.buffer, glb.buf.byteOffset, glb.buf.byteLength);
  const data = new Float64Array(acc.count * comps);
  for (let i = 0; i < acc.count; i++) for (let k = 0; k < comps; k++) {
    const o = base + i * stride + k * cs;
    let v;
    if (acc.componentType === 5126) v = dv.getFloat32(o, true);
    else if (acc.componentType === 5125) v = dv.getUint32(o, true);
    else if (acc.componentType === 5123) v = dv.getUint16(o, true);
    else if (acc.componentType === 5121) v = dv.getUint8(o);
    else if (acc.componentType === 5122) v = dv.getInt16(o, true);
    else if (acc.componentType === 5120) v = dv.getInt8(o);
    else throw new Error(`unsupported componentType ${acc.componentType}`);
    data[i * comps + k] = v;
  }
  return { comps, data, count: acc.count };
}

function meshTris(json, name) {
  const mesh = (json.meshes || []).find(m => m.name === name);
  assert.ok(mesh, `mesh ${name}`);
  let tris = 0;
  for (const p of mesh.primitives) {
    assert.equal(p.mode ?? 4, 4, `${name} triangles`);
    assert.ok(Number.isInteger(p.indices), `${name} indexed`);
    tris += json.accessors[p.indices].count / 3;
  }
  return tris;
}

function primAttr(json, meshName, attr) {
  const mesh = (json.meshes || []).find(m => m.name === meshName);
  assert.ok(mesh, `mesh ${meshName}`);
  return mesh.primitives.map(p => p.attributes[attr]);
}

function normalStats(glb, meshName) {
  const mesh = glb.json.meshes.find(m => m.name === meshName);
  const prim = mesh.primitives[0];
  const pos = accessor(glb, prim.attributes.POSITION), nrm = accessor(glb, prim.attributes.NORMAL), ind = accessor(glb, prim.indices);
  let bad = 0;
  for (let i = 0; i < nrm.count; i++) {
    const x = nrm.data[i * 3], y = nrm.data[i * 3 + 1], z = nrm.data[i * 3 + 2];
    const l = Math.hypot(x, y, z);
    if (!Number.isFinite(l) || Math.abs(l - 1) > 1e-3) bad++;
  }
  let dotSum = 0, cnt = 0, neg = 0;
  for (let t = 0; t < ind.data.length; t += 3) {
    const a = ind.data[t] * 3, b = ind.data[t + 1] * 3, c = ind.data[t + 2] * 3;
    const ux = pos.data[b] - pos.data[a], uy = pos.data[b + 1] - pos.data[a + 1], uz = pos.data[b + 2] - pos.data[a + 2];
    const vx = pos.data[c] - pos.data[a], vy = pos.data[c + 1] - pos.data[a + 1], vz = pos.data[c + 2] - pos.data[a + 2];
    let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const fl = Math.hypot(fx, fy, fz);
    if (fl < 1e-12) continue;
    fx /= fl; fy /= fl; fz /= fl;
    for (const id of [a, b, c]) {
      const d = nrm.data[id] * fx + nrm.data[id + 1] * fy + nrm.data[id + 2] * fz;
      dotSum += d; cnt++; if (d < 0) neg++;
    }
  }
  return { bad, avgDot: dotSum / cnt, negFrac: neg / cnt };
}

function posBounds(json, name) {
  const p = json.meshes.find(m => m.name === name).primitives[0];
  return json.accessors[p.attributes.POSITION];
}

test("CarConcept car assets exist, stay under 3 MB total and contain no textures or materials", () => {
  let total = 0;
  for (const f of FILES) {
    const full = path.join(assetDir, f);
    assert.ok(fs.existsSync(full), `${f} exists`);
    const { buf, json } = readGlb(f);
    total += buf.length;
    assert.equal((json.textures || []).length, 0, `${f} has no textures`);
    assert.equal((json.images || []).length, 0, `${f} has no images`);
    assert.equal((json.materials || []).length, 0, `${f} has no materials`);
    assert.equal((json.samplers || []).length, 0, `${f} has no samplers`);
    for (const m of json.meshes) for (const p of m.primitives) {
      assert.ok(!("TEXCOORD_0" in p.attributes), `${f} ${m.name} has no UVs`);
      assert.ok(p.attributes.POSITION !== undefined && p.attributes.NORMAL !== undefined, `${f} ${m.name} has position and normal`);
    }
  }
  assert.ok(total <= 3 * 1024 * 1024, `assets total ${(total / 1024).toFixed(0)} KB is under 3 MB`);
});

test("car LOD triangle budgets: player 45k-60k, rival 8k-14k, low 2k-4k", () => {
  const pl = readGlb("car-player.glb").json, rv = readGlb("car-rival.glb").json, lo = readGlb("car-low.glb").json;
  const wheelHigh = meshTris(pl, "WheelHigh");
  const wheelLow = meshTris(lo, "WheelLow");
  const bodySum = (j, wheel) => meshTris(j, "Body") + meshTris(j, "Glass") + meshTris(j, "Head") + meshTris(j, "Tail") + 4 * wheel;
  const player = bodySum(pl, wheelHigh), rival = bodySum(rv, wheelHigh), low = bodySum(lo, wheelLow);
  assert.ok(player >= 45000 && player <= 60000, `player ${player} tris`);
  assert.ok(rival >= 8000 && rival <= 14000, `rival ${rival} tris`);
  assert.ok(low >= 2000 && low <= 4000, `low ${low} tris`);
  for (const [name, j, wheelName] of [["player", pl, "WheelHigh"], ["rival", rv, null], ["low", lo, "WheelLow"]]) {
    for (const part of ["Body", "Glass", "Head", "Tail"]) assert.ok(meshTris(j, part) > 0, `${name} ${part} has triangles`);
    assert.ok(primAttr(j, "Body", "COLOR_0").length > 0, `${name} Body has vertex colours`);
    assert.ok(primAttr(j, "Head", "COLOR_0").length > 0, `${name} Head has vertex colours`);
    assert.ok(primAttr(j, "Tail", "COLOR_0").length > 0, `${name} Tail has vertex colours`);
    assert.ok(!primAttr(j, "Glass", "COLOR_0").some(Boolean), `${name} Glass has no vertex colours`);
    if (wheelName) assert.ok(primAttr(j, wheelName, "COLOR_0").length > 0, `${name} ${wheelName} has vertex colours`);
  }
});

test("wheels are project-made geometry: solid tyre, ten-spoke rim, disc and caliper within near/far limits", () => {
  const pl = readGlb("car-player.glb"), lo = readGlb("car-low.glb");
  const wh = meshTris(pl.json, "WheelHigh"), wl = meshTris(lo.json, "WheelLow");
  assert.ok(wh <= 1600 && wh >= 900, `near wheel ${wh} tris`);
  assert.ok(wl <= 300 && wl >= 150, `far wheel ${wl} tris`);
  for (const [glb, name] of [[pl, "WheelHigh"], [lo, "WheelLow"]]) {
    const b = posBounds(glb.json, name);
    assert.ok(Math.abs(b.max[1] - 0.36) < 0.02 && Math.abs(b.min[1] + 0.36) < 0.02, `${name} radius in Y`);
    assert.ok(Math.abs(b.max[2] - 0.36) < 0.02 && Math.abs(b.min[2] + 0.36) < 0.02, `${name} radius in Z`);
    assert.ok(b.max[0] - b.min[0] > 0.25 && b.max[0] - b.min[0] < 0.34, `${name} width`);
    const col = accessor(glb, glb.json.meshes.find(m => m.name === name).primitives[0].attributes.COLOR_0);
    let dark = 0, bright = 0, red = 0;
    for (let i = 0; i < col.count; i++) {
      const r = col.data[i * 3], g = col.data[i * 3 + 1], b = col.data[i * 3 + 2];
      if (Math.max(r, g, b) < 0.05) dark++;
      if (r > 0.55 && g > 0.55 && b > 0.6) bright++;
      if (r > 0.6 && g < 0.15 && b < 0.15) red++;
    }
    assert.ok(dark > 20, `${name} has dark tyre vertices`);
    assert.ok(bright > 20, `${name} has bright rim vertices`);
    assert.ok(red > 0, `${name} has a red brake caliper`);
    const ns = normalStats(glb, name);
    assert.equal(ns.bad, 0, `${name} normals are unit length`);
    assert.ok(ns.avgDot > 0.85, `${name} normals agree with faces (${ns.avgDot.toFixed(3)})`);
  }
});

test("body normals are recomputed cleanly for every LOD", () => {
  for (const [file, threshold] of [["car-player.glb", 0.9], ["car-rival.glb", 0.8], ["car-low.glb", 0.65]]) {
    const glb = readGlb(file);
    for (const mesh of ["Body", "Glass", "Head", "Tail"]) {
      const ns = normalStats(glb, mesh);
      assert.equal(ns.bad, 0, `${file} ${mesh} normals are unit length`);
      assert.ok(ns.avgDot > threshold, `${file} ${mesh} normals agree with faces (${ns.avgDot.toFixed(3)} > ${threshold})`);
    }
  }
});

test("rear has a full-width light bar, blank plate recess, diffuser and twin exhausts", () => {
  const pl = readGlb("car-player.glb");
  const body = posBounds(pl.json, "Body"), tail = posBounds(pl.json, "Tail");
  assert.ok(tail.max[0] - tail.min[0] > 1.5, `light bar spans the rear (${(tail.max[0] - tail.min[0]).toFixed(2)} m)`);
  assert.ok(tail.max[1] < 1.0 && tail.min[1] > 0.85, "light bar sits under the rear glass");
  assert.ok(tail.min[2] < -1.6 && tail.max[2] < 0, "light bar faces rear -Z");
  assert.ok(body.min[2] < -2.04, `diffuser, plate recess and exhausts extend behind the bumper (${body.min[2]})`);
  const tailCol = accessor(pl, pl.json.meshes.find(m => m.name === "Tail").primitives[0].attributes.COLOR_0);
  for (let i = 0; i < tailCol.count; i++) assert.ok(tailCol.data[i * 3] > 1.5 && tailCol.data[i * 3 + 1] < 0.25, "light bar is bright red");
  const bodyCol = accessor(pl, pl.json.meshes.find(m => m.name === "Body").primitives[0].attributes.COLOR_0);
  let dark = 0, steel = 0;
  for (let i = 0; i < bodyCol.count; i++) {
    const r = bodyCol.data[i * 3], g = bodyCol.data[i * 3 + 1], b = bodyCol.data[i * 3 + 2];
    if (Math.max(r, g, b) < 0.12) dark++;
    if (r > 0.3 && r < 0.65 && g > 0.3 && g < 0.65 && b > 0.35 && b < 0.7) steel++;
  }
  assert.ok(dark > 100, "bezel, plate frame and diffuser have dark trim vertices");
  assert.ok(steel > 20, "twin exhausts have steel vertices");
});

test("car model is oriented with headlights at +Z, taillights at -Z and wheels centred on the ground line", () => {
  const pl = readGlb("car-player.glb").json;
  const body = posBounds(pl, "Body"), head = posBounds(pl, "Head"), tail = posBounds(pl, "Tail"), wheel = posBounds(pl, "WheelHigh"), glass = posBounds(pl, "Glass");
  assert.ok(body.min[0] < -0.9 && body.max[0] > 0.9, "body is wide");
  assert.ok(body.min[1] > 0 && body.max[1] > 1.0 && body.max[1] < 1.3, "body sits above the road at car height");
  assert.ok(body.min[2] < -1.9 && body.max[2] > 2.2, "body spans front to rear");
  assert.ok(head.max[2] > 1.5, `headlights at front +Z (${head.max[2]})`);
  assert.ok(tail.min[2] < -1.5 && tail.max[2] < 0, `taillights at rear -Z (${tail.max[2]})`);
  assert.ok(Math.abs(wheel.min[1] + 0.36) < 0.02 && Math.abs(wheel.max[1] - 0.36) < 0.02, "wheel radius fits the racer");
  assert.ok(Math.abs(wheel.min[2] + 0.36) < 0.02 && Math.abs(wheel.max[2] - 0.36) < 0.02, "wheel radius fits in Z");
  assert.ok(glass.min[1] > 0.7 && glass.max[1] < 1.2, "glass is in the canopy band");
});

test("credits.html and ASSETS.md attribute the Car Concept model under CC BY 4.0", () => {
  const credits = fs.readFileSync(path.join(root, "credits.html"), "utf8");
  assert.match(credits, /Car Concept/);
  assert.match(credits, /Eric Chadwick/);
  assert.match(credits, /Darmstadt Graphics Group GmbH/);
  assert.match(credits, /CC BY 4\.0/);
  assert.match(credits, /https:\/\/creativecommons\.org\/licenses\/by\/4\.0\//);
  assert.match(credits, /modified/i);
  assert.match(credits, /logo/i);
  const assets = fs.readFileSync(path.join(root, "games3d/racer/ASSETS.md"), "utf8");
  assert.match(assets, /Car Concept/);
  assert.match(assets, /Eric Chadwick/);
  assert.match(assets, /CC BY 4\.0/);
  assert.match(assets, /car-player\.glb/);
  assert.match(assets, /Wheels are modelled for this project/i);
  assert.match(assets, /light bar/i);
});

test("car.js loads the three GLBs by relative URL, keeps the procedural fallback and disposes its resources", () => {
  const src = fs.readFileSync(path.join(root, "games3d/racer/car.js"), "utf8");
  for (const f of FILES) assert.ok(src.includes(`./assets/${f}`), `references ${f}`);
  assert.ok(src.includes("GLTFLoader"), "uses the vendored GLTFLoader");
  assert.ok(src.includes("buildNumberMesh"), "builds number decals");
  assert.ok(/\.catch\(/.test(src), "has a load failure fallback");
  assert.ok(/dispose\(\)/.test(src), "exposes dispose");
  assert.ok(!/https?:\/\//.test(src), "car.js uses no absolute URLs");
  const render = fs.readFileSync(path.join(root, "games3d/racer/render.js"), "utf8");
  assert.ok(render.includes("buildNumberMesh"), "render.js adds car numbers");
  assert.ok(render.includes("carGeo.low") && render.includes("carGeo.wheelLow"), "render.js swaps low LOD geometry");
  assert.ok(render.includes("carGeo.dispose()"), "render.js disposes car resources on stop");
});
