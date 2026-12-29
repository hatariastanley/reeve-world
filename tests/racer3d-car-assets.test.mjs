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
  let off = 12, json = null, binLength = 0;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(data));
    else if (type === 0x004e4942) binLength = len;
    off += 8 + len;
  }
  assert.ok(json, `${file} has a JSON chunk`);
  assert.ok(binLength > 0, `${file} has a BIN chunk`);
  return { buf, json };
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

test("car model is oriented with headlights at +Z, taillights at -Z and wheels centred on the ground line", () => {
  const pl = readGlb("car-player.glb").json;
  const bounds = name => {
    const p = pl.meshes.find(m => m.name === name).primitives[0];
    return pl.accessors[p.attributes.POSITION];
  };
  const body = bounds("Body"), head = bounds("Head"), tail = bounds("Tail"), wheel = bounds("WheelHigh"), glass = bounds("Glass");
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
  assert.match(assets, /assets\/car-player\.glb|car-player\.glb/);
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
