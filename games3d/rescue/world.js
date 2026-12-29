import * as THREE from "../vendor/three.min.js";
import { cellCenter, islandInfo, waveHeight, waveSlope, roughAt, SIM_CONST } from "./sim.js";

const { CELL, WAVES } = SIM_CONST;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const C = hex => new THREE.Color(hex);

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
function rockGeo(r, x, y, z, color, seed = 1) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position, rr = rnd(seed);
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + rr() * 0.36;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  g.translate(x, y, z);
  return paint(g, color);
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
  for (let i = 0; i < 160; i++) {
    const x = rr() * 128, y = rr() * 128, r = 1 + rr() * 4;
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
function numberAtlas() {
  const c = makeCanvas(512, 512), ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 512);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let n = 1; n <= 24; n++) {
    const col = (n - 1) % 6, row = Math.floor((n - 1) / 6);
    const cx = col * 85.33 + 42.67, cy = row * 128 + 64;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(cx, cy, 40, 0, 7); ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = "#082033"; ctx.stroke();
    ctx.fillStyle = "#082033";
    ctx.font = "900 62px Nunito, system-ui, sans-serif";
    ctx.fillText(String(n), cx, cy + 4);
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
        shore = Math.max(shore, clamp(1 - d / 13, 0, 1));
        shallow = Math.max(shallow, clamp(1 - d / 42, 0, 1));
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
  float detail = 1.0 - smoothstep(80.0, 420.0, distCam);
  vec2 rip = vec2(
    cos(p.x * 0.83 + p.y * 0.41 + uTime * 1.7) + 0.6 * cos(p.x * 0.37 - p.y * 0.63 + uTime * 1.1),
    cos(p.y * 0.77 - p.x * 0.33 - uTime * 1.5) + 0.6 * cos(p.y * 0.31 + p.x * 0.53 + uTime * 0.9)
  );
  vec2 rip2 = vec2(
    cos(p.x * 2.3 - p.y * 1.7 + uTime * 2.6) + 0.5 * cos(p.x * 4.1 + p.y * 2.9 - uTime * 3.4),
    cos(p.y * 2.1 + p.x * 1.9 - uTime * 2.2) + 0.5 * cos(p.y * 3.7 - p.x * 2.3 + uTime * 3.1)
  );
  vec3 N = normalize(vNormal + vec3(-rip.x - rip2.x * 0.55, 0.0, -rip.y - rip2.y * 0.55) * (0.12 + rough * 0.09) * detail);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.02 + 0.56 * pow(1.0 - ndv, 4.0);
  vec3 R = reflect(-V, N);
  float ry = clamp(R.y, 0.0, 1.0);
  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.32, ry));
  sky = mix(sky, uZenith, smoothstep(0.2, 0.85, ry));
  float sd = max(dot(R, uSunDir), 0.0);
  sky += uSunColor * (pow(sd, 120.0) * 0.35 + pow(sd, 18.0) * 0.08);
  vec3 body = mix(uDeep, uShallow, clamp(shallow * 0.85 + 0.34, 0.0, 1.0));
  body = mix(body, uWaveColor, smoothstep(0.35, 1.5, vWaveH) * 0.2);
  vec3 col = mix(body, sky, fres);
  vec3 H = normalize(uSunDir + V);
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, 420.0) * 3.8 + pow(nh, 60.0) * 0.08;
  float sparkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(p.x * 5.3 + p.y * 4.7 + uTime * 6.0), 2.0);
  col += uSunColor * spec * sparkle;
  float band = smoothstep(0.72, 1.0, shore + 0.13 * sin(p.x * 0.41 + p.y * 0.33 + uTime * 1.9) + 0.07 * sin(p.x * 1.1 - uTime * 2.4));
  float crest = smoothstep(0.55, 1.35, vWaveH) * rough;
  float churn = rough * (0.1 + 0.08 * sin(p.x * 0.57 + p.y * 0.49 + uTime * 3.1));
  float foam = clamp(max(band * 0.42, max(crest * 0.85, churn)), 0.0, 1.0);
  col = mix(col, uFoam, foam * 0.62);
  vec2 bd = p - uBoatPos.xz;
  float along = dot(bd, uBoatDir);
  float across = abs(dot(bd, vec2(-uBoatDir.y, uBoatDir.x)));
  float pool = smoothstep(1.0, 0.0, length(vec2(across / 7.5, (along - 22.0) / 19.0))) * step(0.0, along) * uSearch;
  col += vec3(1.0, 0.95, 0.8) * pool * (0.16 + 0.14 * fres);
  col += vec3(0.55, 0.62, 0.8) * uFlash * 0.16;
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
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.82, h));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uGlow * pow(sd, 14.0) * 0.18;
  col += uSunColor * pow(sd, 180.0) * 0.8;
  col += uSunColor * smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.55, sd) * 1.1;
  col += vec3(0.55, 0.62, 0.8) * uFlash * 0.35;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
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
const RAIN_VERT = `
attribute float aSpeed;
attribute float aLen;
uniform float uTime;
uniform vec3 uCenter;
uniform float uHeight;
varying float vA;
void main() {
  vec3 p = position;
  float y = mod(p.y - uTime * aSpeed, uHeight);
  vec3 world = vec3(uCenter.x + p.x + y * 0.16, y - 4.0, uCenter.z + p.z + y * 0.05);
  world.y += position.y * 0.0;
  vA = 0.55;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;
const RAIN_FRAG = `
uniform vec3 uColor;
varying float vA;
void main() {
  gl_FragColor = vec4(uColor, vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createWorld({ canvas, reduceMotion, onContextLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 2600);
  const clock = { t: 0 };
  const disposables = [];
  const track = obj => { disposables.push(obj); return obj; };
  const tex = t => { track(t); return t; };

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
  const search = new THREE.SpotLight(0xfff2c8, 0, 150, 0.42, 0.55, 1.1);
  scene.add(search);
  scene.add(search.target);
  const harbourLight = new THREE.PointLight(0xffd28a, 0, 70, 1.6);
  scene.add(harbourLight);

  const skyGroup = new THREE.Group();
  scene.add(skyGroup);
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: C("#0d5a8a") }, uMid: { value: C("#2f93c4") }, uHorizon: { value: C("#8fd8ee") }, uGlow: { value: C("#fff2b0") },
      uSunDir: { value: V3(0, 0.5, -1).normalize() }, uSunColor: { value: C("#fffbe6") }, uSunSize: { value: 0.0006 }, uFlash: { value: 0 }
    }
  });
  const skyMesh = new THREE.Mesh(track(new THREE.SphereGeometry(1900, 32, 18)), track(skyMat));
  skyMesh.renderOrder = -10;
  skyGroup.add(skyMesh);

  const starGeo = new THREE.BufferGeometry();
  {
    const rr = rnd(17), pos = [];
    for (let i = 0; i < 320; i++) {
      const a = rr() * Math.PI * 2, y = 0.08 + rr() * 0.92, r = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * r * 1750, y * 1750, Math.sin(a) * r * 1750);
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const stars = new THREE.Points(track(starGeo), track(starMat));
  skyGroup.add(stars);

  const cloudTex = tex(cloudTexture());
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

  let mapTex = tex(shoreTexture(0, { map: ".".repeat(36) }));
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
      uFog: { value: 0.0016 }, uFlash: { value: 0 }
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
  let beamMesh = null, beamMat = null, lighthousePos = V3(0, 0, 0);
  let swimmers = null, buoys = null, labels = null, buoyGlow = null;
  let boat = null, tug = null, wake = null, spray = null, rain = null, bolt = null;
  let gulls = null, headlands = null;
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

  function disposeMission() {
    missionDisposables.forEach(o => { try { o.dispose && o.dispose(); } catch {} });
    missionDisposables = [];
    while (mission.children.length) mission.remove(mission.children[0]);
    if (boat) { scene.remove(boat); boat = null; }
    if (tug) { scene.remove(tug); tug = null; }
    boatParts = {};
    terrainBase = terrainDetail = terrainHigh = emissiveMesh = null;
    beamMesh = beamMat = null;
    swimmers = buoys = labels = buoyGlow = null;
    wake = spray = rain = bolt = gulls = headlands = null;
    swimmerVis = [];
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

  function islandColor(type, h, t, peak, th, rr) {
    const c = new THREE.Color();
    const sand = th.sand, grass = th.grass[0], grass2 = th.grass[1], rock = th.rock[0], rock2 = th.rock[1];
    if (type === 3) {
      c.copy(sand).lerp(rock2, 0.18 + 0.25 * rr());
      if (h < 0.3) c.lerp(rock2, 0.35);
    } else if (type === 1) {
      if (h < 1.5) c.copy(sand).lerp(rock, 0.08 * rr());
      else c.copy(grass).lerp(grass2, 0.25 + 0.5 * rr());
      if (h > peak * 0.72) c.lerp(rock, 0.35);
    } else if (type === 2) {
      c.copy(rock).lerp(rock2, 0.15 + 0.35 * rr());
      if (h > peak * 0.55) c.lerp(grass2, 0.35);
    } else {
      if (h < 1.2) c.copy(sand).lerp(rock, 0.15);
      else if (h < peak * 0.42) c.copy(rock).lerp(rock2, 0.15 + 0.35 * rr());
      else c.copy(grass).lerp(grass2, 0.2 + 0.55 * rr());
    }
    const k = 0.86 + rr() * 0.24;
    c.multiplyScalar(k);
    return c;
  }

  function buildIsland(level, cell, th, baseParts, detailParts, sceneryParts, emParts) {
    const info = islandInfo(level, cell), p = cellCenter(cell), rr = rnd(Math.floor(info.seed * 1e9) + cell * 131 + level * 17);
    const { type, radius } = info;
    const segs = 20, rings = 7;
    const peak = [8.2, 4.2, 5.8, 1.15][type] * (0.82 + 0.36 * rr());
    const edge = radius * (0.94 + 0.08 * rr());
    const pos = [], col = [], idx = [];
    const hAt = (t, a) => {
      if (type === 3) return Math.max(-0.5, peak * (1 - t * t) * 0.85 + 0.12);
      if (type === 1) return peak * Math.pow(1 - t, 1.35) * (0.86 + 0.14 * Math.sin(a * 4 + info.seed * 9));
      return peak * Math.pow(1 - t, 1.08) * (0.8 + 0.2 * Math.sin(a * 3 + info.seed * 11)) + (rr() - 0.5) * 0.35 * t;
    };
    const c0 = islandColor(type, peak, 0, peak, th, rr);
    pos.push(0, peak * (type === 3 ? 0.85 : 1), 0); col.push(c0.r, c0.g, c0.b);
    for (let r = 1; r <= rings; r++) {
      const t = r / rings;
      for (let s = 0; s < segs; s++) {
        const a = s / segs * Math.PI * 2;
        const wob = 1 + 0.12 * Math.sin(a * 3 + info.seed * 12) + 0.06 * Math.sin(a * 5 + info.seed * 23);
        const rad = edge * t * wob;
        let h = hAt(t, a);
        if (r === rings) h = -0.8;
        pos.push(Math.cos(a) * rad, h, Math.sin(a) * rad);
        const c = islandColor(type, h, t, peak, th, rr);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + (s + 1) % segs, 1 + s);
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * segs, b0 = 1 + r * segs;
      for (let s = 0; s < segs; s++) {
        const s1 = (s + 1) % segs;
        idx.push(a0 + s, b0 + s1, b0 + s, a0 + s, a0 + s1, b0 + s1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ng = g.toNonIndexed();
    g.dispose();
    ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
    ng.translate(p.x, 0, p.z);
    baseParts.push(ng);

    const boulders = type === 3 ? 4 : 3 + Math.floor(rr() * 3);
    for (let i = 0; i < boulders; i++) {
      const a = rr() * Math.PI * 2, rad = edge * (0.72 + rr() * 0.35), br = 0.7 + rr() * 1.8;
      const bx = p.x + Math.cos(a) * rad, bz = p.z + Math.sin(a) * rad;
      const by = type === 3 ? 0.25 + rr() * 0.5 : 0.4 + rr() * 1.2;
      sceneryParts.push(rockGeo(br, bx, by, bz, th.rock[1].clone().lerp(th.rock[0], rr() * 0.5), Math.floor(rr() * 1e6)));
    }
    if (type === 0 || type === 1) {
      const trees = type === 0 ? 3 + Math.floor(rr() * 3) : 2 + Math.floor(rr() * 2);
      for (let i = 0; i < trees; i++) {
        const a = rr() * Math.PI * 2, t = 0.18 + rr() * 0.42;
        const rad = edge * t, tx = p.x + Math.cos(a) * rad, tz = p.z + Math.sin(a) * rad;
        const ty = Math.max(0.4, hAt(t, a) - 0.15);
        const sc = 0.75 + rr() * 0.7;
        const trunk = cyl(0.18 * sc, 0.28 * sc, 2.2 * sc, 6, tx, ty + 1.1 * sc, tz, "#6b4423");
        sceneryParts.push(trunk);
        const leaf1 = th.grass[0].clone().lerp(th.grass[1], rr() * 0.5);
        const leaf2 = th.grass[1].clone().multiplyScalar(0.85 + rr() * 0.25);
        sceneryParts.push(cone(1.5 * sc, 2.6 * sc, 7, tx, ty + 2.8 * sc, tz, leaf1));
        sceneryParts.push(cone(1.15 * sc, 2.2 * sc, 7, tx, ty + 4.1 * sc, tz, leaf2));
        if (type === 1) {
          sceneryParts.push(cone(0.95 * sc, 1.9 * sc, 7, tx + 0.2, ty + 5.1 * sc, tz - 0.1, leaf1));
        }
      }
      if (rr() < 0.72) {
        const a = rr() * Math.PI * 2, t = 0.28 + rr() * 0.25, rad = edge * t;
        const hx = p.x + Math.cos(a) * rad, hz = p.z + Math.sin(a) * rad, hy = Math.max(0.6, hAt(t, a));
        const ry = rr() * Math.PI;
        const wall = rr() < 0.5 ? "#f4ead8" : "#e8d9c0";
        sceneryParts.push(box(3.2, 2.3, 2.6, hx, hy + 1.15, hz, wall, ry));
        const roof = new THREE.ConeGeometry(2.6, 1.7, 4);
        roof.rotateY(Math.PI / 4 + ry); roof.translate(hx, hy + 3.1, hz);
        sceneryParts.push(paint(roof, rr() < 0.5 ? "#c94f3d" : "#b84434"));
        emParts.push(box(0.55, 0.55, 0.08, hx + Math.sin(ry) * 1.32, hy + 1.35, hz + Math.cos(ry) * 1.32, "#ffd98a", ry));
      }
    }
    if (type === 2) {
      for (let i = 0; i < 2; i++) {
        const a = rr() * Math.PI * 2, rad = edge * (0.2 + rr() * 0.3);
        const tx = p.x + Math.cos(a) * rad, tz = p.z + Math.sin(a) * rad;
        sceneryParts.push(cone(0.9 + rr() * 0.5, 2.4 + rr() * 1.6, 6, tx, peak * 0.7 + 1.2, tz, th.grass[1].clone().multiplyScalar(0.8)));
      }
    }
  }

  function buildHarbour(level, bay, th, baseParts, detailParts, highParts, emParts) {
    const home = cellCenter(bay.home);
    const px = home.x + 17, pz0 = home.z + 6;
    for (let i = 0; i < 10; i++) {
      detailParts.push(box(2.8, 0.22, 3.1, px, 1.25, pz0 - i * 3.1, i % 2 ? "#9b7a52" : "#8a6b46"));
    }
    for (let i = 0; i < 6; i++) {
      const z = pz0 - i * 6.2;
      detailParts.push(cyl(0.2, 0.24, 3.4, 6, px - 1.4, 0.4, z, "#5d452c"));
      detailParts.push(cyl(0.2, 0.24, 3.4, 6, px + 1.4, 0.4, z, "#5d452c"));
      if (i < 5) {
        detailParts.push(cyl(0.08, 0.1, 2.2, 5, px + 1.4, 2.4, z, "#3b3f45"));
        emParts.push(cyl(0.22, 0.22, 0.35, 8, px + 1.4, 3.6, z, "#ffe2a0"));
      }
    }
    baseParts.push(rockGeo(5.4, px, 0.8, pz0 - 31.5, th.rock[1].clone().lerp(th.rock[0], 0.3), 78));
    detailParts.push(box(6.4, 3.6, 4.8, px, 3.1, pz0 - 31.5, "#f1e6d2"));
    const roof = new THREE.ConeGeometry(4.6, 2.4, 4);
    roof.rotateY(Math.PI / 4); roof.translate(px, 6.1, pz0 - 31.5);
    detailParts.push(paint(roof, "#c44a38"));
    detailParts.push(box(1.4, 2.2, 0.12, px - 1.2, 2.4, pz0 - 29.08, "#3d5a6b"));
    emParts.push(box(1.1, 0.9, 0.1, px + 1.5, 3.6, pz0 - 29.08, "#ffd98a"));
    emParts.push(box(1.1, 0.9, 0.1, px + 1.5, 3.6, pz0 - 33.92, "#ffd98a"));

    const lx = home.x - 23, lz = home.z - 18;
    lighthousePos.set(lx, 0, lz);
    baseParts.push(rockGeo(4.2, lx, 1.0, lz, th.rock[1].clone().lerp(th.rock[0], 0.35), 77));
    detailParts.push(cyl(1.9, 2.4, 1.6, 12, lx, 2.8, lz, "#d8d2c4"));
    detailParts.push(cyl(1.55, 1.9, 3.4, 12, lx, 5.3, lz, "#f6f2e8"));
    detailParts.push(cyl(1.4, 1.55, 2.8, 12, lx, 8.4, lz, "#c9483a"));
    detailParts.push(cyl(1.2, 1.4, 2.6, 12, lx, 11.1, lz, "#f6f2e8"));
    detailParts.push(cyl(1.6, 1.6, 0.28, 12, lx, 12.5, lz, "#3a4048"));
    detailParts.push(cyl(1.0, 1.0, 1.4, 10, lx, 13.3, lz, "#ffe9a8"));
    detailParts.push(cone(1.3, 1.3, 10, lx, 14.6, lz, "#c9483a"));
    emParts.push(cyl(1.02, 1.02, 1.1, 10, lx, 13.3, lz, "#fff0b8"));
    const beamGeo = new THREE.ConeGeometry(3.4, 85, 16, 1, true);
    beamGeo.translate(0, -42.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const bmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uColor: { value: th.orbGlow.clone() }, uOpacity: { value: 0.3 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main() { float a = uOpacity * pow(clamp(vUv.y, 0.0, 1.0), 1.7); gl_FragColor = vec4(uColor, a); }`
    });
    const b1 = new THREE.Mesh(beamGeo, bmat);
    const b2 = new THREE.Mesh(beamGeo, bmat);
    b2.rotation.y = Math.PI;
    const beam = new THREE.Group();
    beam.add(b1, b2);
    beam.position.set(lx, 13.3, lz);
    mission.add(beam);
    mtrack(beamGeo); mtrack(bmat);
    beamMesh = beam; beamMat = bmat;
    beamMesh.userData.mat = bmat;
    harbourLight.position.set(lx, 12, lz);
  }

  function buildHeadlands(th) {
    const parts = [], rr = rnd(53 + level * 7);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rr() * 0.35, rad = 620 + rr() * 420;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const w = 120 + rr() * 220, h = 14 + rr() * 26, d = 90 + rr() * 140;
      const g = new THREE.ConeGeometry(w * 0.5, h, 9, 2);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const px = p.getX(k), pz = p.getZ(k);
        const kk = 0.82 + 0.36 * Math.sin(px * 0.05 + pz * 0.07 + i);
        p.setXYZ(k, px * kk, p.getY(k), pz * kk);
      }
      g.computeVertexNormals();
      g.scale(1, 1, d / w);
      g.rotateY(rr() * Math.PI);
      g.translate(x, h * 0.38 - 3, z);
      parts.push(paint(g, th.headland.clone().lerp(th.headland2, rr() * 0.7)));
    }
    const merged = merge(parts);
    if (!merged) return;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
    const mesh = new THREE.Mesh(merged, mat);
    mesh.frustumCulled = false;
    mission.add(mesh);
    mtrack(merged); mtrack(mat);
    headlands = mesh;
  }

  function buildClouds(th) {
    const rr = rnd(71 + level * 3), n = 14;
    const centers = [], corners = [], uvs = [], sizes = [], ops = [], idx = [];
    for (let i = 0; i < n; i++) {
      const a = rr() * Math.PI * 2, rad = 260 + rr() * 520, y = 75 + rr() * 120;
      const cx = Math.cos(a) * rad, cz = Math.sin(a) * rad;
      const size = 160 + rr() * 200, op = (1.1 + rr() * 0.7) * (th.cloudAlpha || 0.4);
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
    const n = 8;
    const geo = new THREE.BufferGeometry();
    const pos = [-1.4, 0, 0, 0, 0.15, 0.5, 0, 0, -0.5, 1.4, 0, 0, 0, 0.15, 0.5, 0, 0, -0.5];
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0xf4f7fb, side: THREE.DoubleSide, fog: true });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false;
    mission.add(mesh);
    mtrack(geo); mtrack(mat);
    gulls = mesh;
    gulls.userData.seeds = Array.from({ length: n }, (_, i) => ({ r: 35 + (i * 17) % 60, h: 16 + (i * 7) % 22, sp: 0.25 + (i % 5) * 0.07, ph: i * 1.7, cx: cellCenter(bay.home).x + ((i * 53) % 120) - 60, cz: cellCenter(bay.home).z - 30 - ((i * 29) % 90) }));
  }

  function buildSwimmers(level, bay, th) {
    const targets = bay.targets;
    const n = Math.max(1, targets.length);
    const mk = (geo, mat, count) => { const m = new THREE.InstancedMesh(geo, mat, count); m.frustumCulled = false; mission.add(m); mtrack(geo); mtrack(mat); return m; };
    const bodyGeo = new THREE.CapsuleGeometry(0.34, 0.62, 4, 8);
    const headGeo = new THREE.SphereGeometry(0.27, 10, 8);
    const jacketGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.62, 10);
    const ringGeo = new THREE.TorusGeometry(0.78, 0.19, 8, 16); ringGeo.rotateX(Math.PI / 2);
    const armGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.62, 6); armGeo.translate(0, 0.31, 0);
    const lightGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1f4f78, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf2c39a, roughness: 0.75 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.55, emissive: 0x3a1400, emissiveIntensity: 0.35 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffc23d, roughness: 0.5, emissive: 0x3a2600, emissiveIntensity: 0.3 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0xf2c39a, roughness: 0.75 });
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    swimmers = {
      n, targets: targets.slice(),
      body: mk(bodyGeo, bodyMat, n), head: mk(headGeo, headMat, n), jacket: mk(jacketGeo, jacketMat, n),
      ring: mk(ringGeo, ringMat, n), arm: mk(armGeo, armMat, n), light: mk(lightGeo, lightMat, n)
    };
    swimmerVis = targets.map((cell, i) => ({ cell, state: "wait", climb: 0, from: null, phase: i * 1.9, deck: i }));
  }

  function buildBuoys() {
    const max = 28;
    const bodyGeo = new THREE.CylinderGeometry(0.34, 0.62, 1.9, 8);
    const topGeo = new THREE.SphereGeometry(0.38, 8, 6);
    const glowGeo = new THREE.SphereGeometry(0.62, 8, 6);
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const topMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false });
    const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; mission.add(m); mtrack(geo); mtrack(mat); return m; };
    buoys = { body: mk(bodyGeo, bodyMat), top: mk(topGeo, topMat), glow: mk(glowGeo, glowMat), max };
    const atlas = mtex(numberAtlas());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 4 * 3), 3));
    geo.setAttribute("aCorner", new THREE.BufferAttribute(new Float32Array(max * 4 * 2), 2));
    geo.setAttribute("aUv", new THREE.BufferAttribute(new Float32Array(max * 4 * 2), 2));
    geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    geo.setAttribute("aOpacity", new THREE.BufferAttribute(new Float32Array(max * 4), 1));
    const idx = [];
    for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      vertexShader: BILLBOARD_VERT, fragmentShader: LABEL_FRAG, transparent: true, depthWrite: false, fog: false,
      uniforms: { uMap: { value: atlas }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) } }
    });
    labels = new THREE.Mesh(geo, mat);
    labels.frustumCulled = false;
    mission.add(labels);
    mtrack(geo); mtrack(mat);
    labels.userData.max = max;
  }

  function buildBoat(th) {
    boat = new THREE.Group();
    boat.rotation.order = "YXZ";
    scene.add(boat);
    const hullParts = [], glassParts = [], detailParts = [], lightParts = [];
    const orange = "#e8542f", white = "#f4f6f8", dark = "#26323c", grey = "#8b98a3", wood = "#a67c52";
    const hull = new THREE.BufferGeometry();
    const stations = [
      { z: -4.7, w: 0.12, keel: 0.55, deck: 1.15 },
      { z: -3.8, w: 0.95, keel: 0.25, deck: 1.05 },
      { z: -2.4, w: 1.5, keel: 0.0, deck: 1.0 },
      { z: -0.6, w: 1.68, keel: 0.0, deck: 1.0 },
      { z: 1.4, w: 1.62, keel: 0.05, deck: 1.0 },
      { z: 3.2, w: 1.45, keel: 0.18, deck: 1.02 },
      { z: 4.4, w: 1.3, keel: 0.35, deck: 1.05 }
    ];
    const hp = [], hc = [], hi = [];
    const colLower = C(orange), colUpper = C(white), colStripe = C("#1d2a34");
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i];
      const pts = [
        [-s.w, s.deck, s.z], [-s.w * 0.86, 0.35, s.z], [-s.w * 0.45, -s.keel + 0.15, s.z],
        [0, -s.keel, s.z],
        [s.w * 0.45, -s.keel + 0.15, s.z], [s.w * 0.86, 0.35, s.z], [s.w, s.deck, s.z]
      ];
      for (let k = 0; k < pts.length; k++) {
        hp.push(...pts[k]);
        const c = k === 0 || k === pts.length - 1 ? colUpper : (k === 1 || k === pts.length - 2 ? colUpper : colLower);
        hc.push(c.r, c.g, c.b);
      }
    }
    const stride = 7;
    for (let i = 0; i < stations.length - 1; i++) {
      for (let k = 0; k < stride - 1; k++) {
        const a = i * stride + k, b = a + 1, c = a + stride, d = c + 1;
        hi.push(a, b, c, b, d, c);
      }
    }
    hull.setAttribute("position", new THREE.Float32BufferAttribute(hp, 3));
    hull.setAttribute("color", new THREE.Float32BufferAttribute(hc, 3));
    hull.setIndex(hi);
    hull.computeVertexNormals();
    const hullNI = hull.toNonIndexed(); hull.dispose();
    hullNI.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(hullNI.attributes.position.count * 2), 2));
    hullParts.push(hullNI);
    hullParts.push(box(2.9, 0.16, 8.4, 0, 1.06, 0.1, white));
    hullParts.push(box(2.5, 1.05, 0.35, 0, 0.55, 4.42, orange));
    hullParts.push(box(2.56, 0.24, 0.38, 0, 0.95, 4.42, white));
    hullParts.push(box(2.2, 0.12, 0.7, 0, 0.28, 4.75, "#d9dde1"));
    hullParts.push(box(2.5, 0.12, 1.2, 0, 1.16, 3.6, "#d9dde1"));
    hullParts.push(box(1.9, 0.5, 2.2, 0, 1.35, 3.2, dark));
    hullParts.push(box(2.2, 0.2, 0.35, 0, 1.12, -4.55, dark));

    hullParts.push(box(2.15, 1.55, 2.5, 0, 2.0, 0.35, white));
    hullParts.push(box(2.25, 0.18, 2.7, 0, 2.85, 0.35, "#e6eaee"));
    hullParts.push(box(2.2, 0.28, 2.55, 0, 1.42, 0.35, orange));
    hullParts.push(box(1.75, 0.95, 1.5, 0, 3.3, 0.9, white));
    hullParts.push(box(1.85, 0.14, 1.65, 0, 3.82, 0.9, "#dfe4e8"));
    hullParts.push(box(1.9, 0.16, 0.5, 0, 1.18, 2.0, "#d9dde1"));
    hullParts.push(box(1.9, 0.16, 0.5, 0, 1.18, 3.0, "#d9dde1"));
    hullParts.push(box(0.12, 0.55, 0.12, -0.8, 1.45, 2.0, grey));
    hullParts.push(box(0.12, 0.55, 0.12, 0.8, 1.45, 2.0, grey));
    hullParts.push(box(0.12, 0.55, 0.12, -0.8, 1.45, 3.0, grey));
    hullParts.push(box(0.12, 0.55, 0.12, 0.8, 1.45, 3.0, grey));
    const wind = new THREE.BoxGeometry(1.85, 0.72, 0.08);
    wind.rotateX(-0.32); wind.translate(0, 2.35, -0.92);
    glassParts.push(paint(wind, "#17364d"));
    glassParts.push(box(0.08, 0.62, 1.55, -1.09, 2.28, 0.35, "#17364d"));
    glassParts.push(box(0.08, 0.62, 1.55, 1.09, 2.28, 0.35, "#17364d"));
    glassParts.push(box(1.5, 0.5, 0.08, 0, 3.32, 0.14, "#17364d"));
    glassParts.push(box(0.08, 0.5, 1.1, -0.89, 3.32, 0.9, "#17364d"));
    glassParts.push(box(0.08, 0.5, 1.1, 0.89, 3.32, 0.9, "#17364d"));
    glassParts.push(box(1.35, 0.55, 0.08, 0, 2.25, 1.62, "#17364d"));
    glassParts.push(box(0.08, 0.55, 0.9, -1.09, 2.25, 1.0, "#17364d"));
    glassParts.push(box(0.08, 0.55, 0.9, 1.09, 2.25, 1.0, "#17364d"));

    for (let i = 0; i < 6; i++) {
      const z = -4.2 + i * 1.45, w = i < 2 ? 0.7 + i * 0.35 : 1.55;
      detailParts.push(cyl(0.045, 0.045, 0.85, 5, -w, 1.55, z, grey));
      detailParts.push(cyl(0.045, 0.045, 0.85, 5, w, 1.55, z, grey));
    }
    detailParts.push(cyl(0.05, 0.05, 3.1, 5, -1.5, 1.6, -3.9, grey, 0, 0.18));
    detailParts.push(cyl(0.05, 0.05, 3.1, 5, 1.5, 1.6, -3.9, grey, 0, -0.18));
    detailParts.push(cyl(0.05, 0.05, 0.9, 5, -1.5, 3.1, -3.9, grey, 0, Math.PI / 2));
    detailParts.push(cyl(0.05, 0.05, 0.9, 5, 1.5, 3.1, -3.9, grey, 0, Math.PI / 2));
    detailParts.push(cyl(0.07, 0.09, 2.4, 6, 0, 4.9, 0.9, grey));
    detailParts.push(box(1.5, 0.12, 0.18, 0, 5.55, 0.9, "#e8edf1"));
    detailParts.push(cyl(0.04, 0.04, 1.6, 5, -0.55, 6.0, 0.9, "#3a444d"));
    detailParts.push(cyl(0.04, 0.04, 1.2, 5, 0.55, 5.8, 0.9, "#3a444d"));
    detailParts.push(cyl(0.06, 0.06, 1.1, 5, 0.95, 3.2, -0.9, "#3a444d"));
    const ring = new THREE.TorusGeometry(0.42, 0.12, 8, 14);
    ring.translate(-1.16, 2.0, 0.9); ring.rotateY(Math.PI / 2);
    detailParts.push(paint(ring, "#ff8a2a"));
    for (let i = 0; i < 3; i++) detailParts.push(cyl(0.16, 0.16, 0.55, 8, i === 1 ? 1.68 : -1.68, 0.95, -1.2 + i * 1.5, "#1e2a33"));
    detailParts.push(box(0.06, 0.9, 0.06, 0, 6.6, 0.9, "#d8dde2"));
    const flag = new THREE.BufferGeometry();
    flag.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.45, 0, 0.8, -0.22, 0], 3));
    flag.computeVertexNormals();
    detailParts.push(paint(flag, "#ff5a3c"));
    detailParts.push(cyl(0.12, 0.12, 0.35, 8, 0, 5.55, 0.9, "#2b333a"));

    const sphere = (r, x, y, z, color, sy = 1) => {
      const g = new THREE.SphereGeometry(r, 10, 8);
      g.scale(1, sy, 1); g.translate(x, y, z);
      return paint(g, color);
    };
    const crew = (x, z, jacket, helmet) => {
      detailParts.push(cyl(0.24, 0.28, 0.78, 8, x, 1.62, z, jacket));
      detailParts.push(sphere(0.22, x, 2.16, z, "#f0c39c"));
      detailParts.push(sphere(0.25, x, 2.23, z, helmet, 0.62));
      detailParts.push(cyl(0.075, 0.075, 0.58, 6, x + 0.3, 1.78, z - 0.1, jacket, 0.5, 0.5));
      detailParts.push(cyl(0.075, 0.075, 0.58, 6, x - 0.3, 1.78, z - 0.1, jacket, 0.5, 0.5));
    };
    crew(-0.55, 2.35, "#ffb02e", "#f4f6f8");
    crew(0.55, 2.75, "#ff7a1a", "#f4f6f8");
    const ring2 = new THREE.TorusGeometry(0.36, 0.1, 8, 14);
    ring2.translate(1.16, 2.0, 0.9); ring2.rotateY(Math.PI / 2);
    detailParts.push(paint(ring2, "#ff8a2a"));

    lightParts.push(box(1.1, 0.16, 0.28, 0, 3.98, 0.9, "#2f6bff"));
    lightParts.push(sphere(0.12, -1.1, 2.2, -0.6, "#ff3b30"));
    lightParts.push(sphere(0.12, 1.1, 2.2, -0.6, "#35e06a"));
    lightParts.push(sphere(0.13, 0, 6.35, 0.9, "#fff4c4"));
    lightParts.push(sphere(0.11, 0, 6.05, 0.9, "#fff4c4"));
    lightParts.push(sphere(0.16, 0, 4.15, -1.0, "#fff4c4"));
    lightParts.push(box(0.9, 0.08, 0.08, 0, 3.9, 0.9, "#fff4c4"));

    const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08, side: THREE.DoubleSide });
    const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.55, emissive: 0x0a1c2c, emissiveIntensity: 0.5 });
    const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const hullMesh = new THREE.Mesh(merge(hullParts), hullMat);
    const glassMesh = new THREE.Mesh(merge(glassParts), glassMat);
    const detailMesh = new THREE.Mesh(merge(detailParts), detailMat);
    const lightMesh = new THREE.Mesh(merge(lightParts), lightMat);
    for (const m of [hullMesh, glassMesh, detailMesh]) { m.castShadow = true; m.receiveShadow = true; boat.add(m); }
    boat.add(lightMesh);
    const radar = new THREE.Mesh(mtrack(new THREE.BoxGeometry(1.3, 0.1, 0.22)), mtrack(new THREE.MeshStandardMaterial({ color: 0xe8edf1, roughness: 0.4 })));
    radar.position.set(0, 5.72, 0.9);
    boat.add(radar);
    boatParts = { hullMesh, glassMesh, detailMesh, lightMesh, radar, hullMat, glassMat, detailMat, lightMat };
    mtrack(hullMesh.geometry); mtrack(glassMesh.geometry); mtrack(detailMesh.geometry); mtrack(lightMesh.geometry);
    mtrack(hullMat); mtrack(glassMat); mtrack(detailMat); mtrack(lightMat);
    mtrack(radar.geometry); mtrack(radar.material);

    const coneGeo = new THREE.ConeGeometry(5.5, 34, 16, 1, true);
    coneGeo.translate(0, -17, 0); coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(0, 4.1, -1.0);
    boat.add(cone);
    mtrack(coneGeo); mtrack(coneMat);
    boatParts.cone = cone; boatParts.coneMat = coneMat;

    const tugGroup = new THREE.Group();
    const tp = [];
    tp.push(box(2.6, 1.1, 5.2, 0, 0.55, 0, "#f2b134"));
    tp.push(box(2.2, 0.25, 5.0, 0, 1.15, 0, "#3b3f45"));
    tp.push(box(1.7, 1.5, 1.9, 0, 2.0, 0.7, "#f4f6f8"));
    tp.push(box(1.8, 0.18, 2.0, 0, 2.82, 0.7, "#c9483a"));
    tp.push(cyl(0.32, 0.38, 1.5, 8, 0, 3.4, 1.2, "#2b333a"));
    tp.push(cyl(0.34, 0.34, 0.25, 8, 0, 4.2, 1.2, "#c9483a"));
    tp.push(box(1.2, 0.55, 0.08, 0, 2.15, -0.28, "#17364d"));
    const tugMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    const tugMesh = new THREE.Mesh(merge(tp), tugMat);
    tugMesh.castShadow = true;
    tugGroup.add(tugMesh);
    const tugLight = new THREE.Mesh(mtrack(new THREE.SphereGeometry(0.18, 8, 6)), mtrack(new THREE.MeshBasicMaterial({ color: 0xfff2b0 })));
    tugLight.position.set(0, 3.2, 0.7);
    tugGroup.add(tugLight);
    tugGroup.visible = false;
    scene.add(tugGroup);
    mtrack(tugMesh.geometry); mtrack(tugMat); mtrack(tugLight.geometry); mtrack(tugLight.material);
    tug = tugGroup;
  }

  function buildWake(th) {
    const N = 48;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(N * 2), 1));
    geo.setAttribute("aUv", new THREE.BufferAttribute(new Float32Array(N * 2 * 2), 2));
    const idx = [];
    for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    const ftex = mtex(foamTexture());
    const mat = new THREE.ShaderMaterial({
      vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uMap: { value: ftex }, uColor: { value: th.foam.clone() } }
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mission.add(mesh);
    mtrack(geo); mtrack(mat);
    wake = { mesh, geo, N, pts: [], acc: 0, mat };
  }

  function buildSpray(th) {
    const N = 120;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(N), 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(new Float32Array(N), 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute float aSize; attribute float aAlpha; varying float vA;
        void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * 320.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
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
      uniforms: { uMap: { value: mtex(sprayTexture()) }, uColor: { value: th.foam.clone() } }
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    mission.add(pts);
    mtrack(geo); mtrack(mat);
    spray = { pts, geo, N, parts: [], acc: 0 };
  }

  function buildRain(th) {
    const N = 900;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 2 * 3), spd = new Float32Array(N * 2), len = new Float32Array(N * 2);
    const rr = rnd(123);
    for (let i = 0; i < N; i++) {
      const x = (rr() - 0.5) * 120, z = (rr() - 0.5) * 120, y = rr() * 60, s = 28 + rr() * 22;
      for (let k = 0; k < 2; k++) {
        pos[(i * 2 + k) * 3] = x; pos[(i * 2 + k) * 3 + 1] = y; pos[(i * 2 + k) * 3 + 2] = z;
        spd[i * 2 + k] = s; len[i * 2 + k] = k ? 1.6 : 0;
      }
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(spd, 1));
    geo.setAttribute("aLen", new THREE.BufferAttribute(len, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute float aSpeed; attribute float aLen; uniform float uTime; uniform vec3 uCenter; uniform float uHeight; varying float vA;
        void main() {
          vec3 p = position;
          float y = mod(p.y - uTime * aSpeed, uHeight);
          vec3 world = vec3(uCenter.x + p.x + y * 0.16, y - 3.0 + aLen, uCenter.z + p.z + y * 0.05);
          vA = 0.42;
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
      uniforms: { uTime: { value: 0 }, uCenter: { value: V3() }, uHeight: { value: 60 }, uColor: { value: C("#cfe6f5") } }
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;
    mission.add(lines);
    mtrack(geo); mtrack(mat);
    rain = { lines, geo, mat, N };
  }

  function buildBolt(th) {
    const geo = new THREE.BufferGeometry();
    const pts = [];
    const rr = rnd(311);
    let x = 0, y = 0;
    for (let i = 0; i < 6; i++) {
      const nx = x + (rr() - 0.5) * 16, ny = y - 9 - rr() * 7;
      pts.push(x, y, 0, nx, ny, 0);
      x = nx; y = ny;
    }
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const line = new THREE.LineSegments(geo, mat);
    line.position.set(-260, 78, -720);
    line.visible = false;
    mission.add(line);
    mtrack(geo); mtrack(mat);
    bolt = line;
  }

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
    skyU.uSunSize.value = themeName === "night" ? 0.0007 : 0.00038;
    skyU.uFlash.value = 0;
    starMat.opacity = raw.stars || 0;
    stars.visible = (raw.stars || 0) > 0.04;
    cloudMat.uniforms.uTint.value.copy(th.cloud);
    const wu = waterMat.uniforms;
    wu.uAmp.value = SIM_CONST.AMP_SCALE[themeName] || 1;
    wu.uDeep.value.copy(th.seaDeep); wu.uShallow.value.copy(th.seaShallow);
    wu.uHorizon.value.copy(th.horizon); wu.uZenith.value.copy(th.zenith); wu.uMid.value.copy(th.mid);
    wu.uSunDir.value.copy(sunDir); wu.uSunColor.value.copy(th.orb);
    wu.uFoam.value.copy(th.foam); wu.uWaveColor.value.copy(th.wave);
    wu.uFlash.value = 0;
    wu.uSearch.value = 0;
    fogDensity = themeName === "storm" ? 0.0034 : themeName === "night" ? 0.0022 : 0.0015;
    wu.uFog.value = fogDensity;
    scene.fog = new THREE.FogExp2(th.horizon.getHex(), fogDensity);
    sun.color.copy(th.orb);
    sun.intensity = themeName === "day" ? 2.4 : themeName === "dawn" ? 1.9 : themeName === "storm" ? 1.0 : 0.75;
    hemi.color.copy(th.horizon).lerp(th.mid, 0.55); hemi.groundColor.copy(th.seaDeep);
    hemi.intensity = themeName === "day" ? 1.0 : themeName === "dawn" ? 0.8 : themeName === "storm" ? 0.65 : 0.55;
    searchOn = themeName === "night" ? 1 : themeName === "storm" ? 0.55 : 0;
    search.intensity = searchOn * 90;
    search.color.set(0xfff2c8);
    harbourLight.intensity = themeName === "night" ? 55 : themeName === "dawn" ? 18 : themeName === "storm" ? 20 : 0;
    harbourLight.color.set(0xffd28a);
    renderer.toneMappingExposure = themeName === "night" ? 1.25 : themeName === "storm" ? 1.0 : 1.08;
    if (boatParts.glassMat) boatParts.glassMat.emissiveIntensity = themeName === "night" ? 1.4 : 0.5;
    if (boatParts.coneMat) boatParts.coneMat.opacity = searchOn * 0.16;
    if (beamMesh) {
      beamMesh.visible = !!raw.beam && themeName !== "dawn";
      beamMesh.userData.mat.uniforms.uOpacity.value = themeName === "night" ? 0.24 : 0.08;
      beamMesh.userData.mat.uniforms.uColor.value.copy(th.orbGlow);
    }
    if (rain) {
      rain.lines.visible = raw.rain > 0;
      rain.mat.uniforms.uColor.value.copy(C("#cfe6f5"));
    }
    if (bolt) { bolt.visible = false; bolt.material.opacity = 0; }
    if (gulls) gulls.visible = !!raw.gulls;
    flash = 0; boltLife = 0; lightningIn = 4 + Math.random() * 4;
  }

  function RESCUE_THEMES() {
    const R = globalThis.window && globalThis.window.RESCUE;
    return R && R._test && R._test.themes ? R._test.themes : {};
  }

  function setMission(levelIdx, bayObj, metaObj) {
    disposeMission();
    applyTheme(levelIdx, bayObj, metaObj);
    const th = theme;
    if (mapTex) mapTex.dispose();
    mapTex = tex(shoreTexture(levelIdx, bayObj));
    waterMat.uniforms.uMap.value = mapTex;
    const baseParts = [], detailParts = [], sceneryParts = [], emParts = [];
    for (let c = 0; c < 36; c++) if (bayObj.map[c] === "#") buildIsland(levelIdx, c, th, baseParts, detailParts, sceneryParts, emParts);
    buildHarbour(levelIdx, bayObj, th, baseParts, detailParts, sceneryParts, emParts);
    const baseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    const baseMesh = new THREE.Mesh(merge(baseParts), baseMat);
    baseMesh.castShadow = true; baseMesh.receiveShadow = true;
    mission.add(baseMesh);
    mtrack(baseMesh.geometry); mtrack(baseMat);
    terrainBase = baseMesh;
    const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    const detailMesh = new THREE.Mesh(merge(detailParts), detailMat);
    detailMesh.castShadow = true; detailMesh.receiveShadow = true;
    mission.add(detailMesh);
    mtrack(detailMesh.geometry); mtrack(detailMat);
    terrainDetail = detailMesh;
    const sceneryMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
    const sceneryMesh = new THREE.Mesh(merge(sceneryParts), sceneryMat);
    sceneryMesh.castShadow = true; sceneryMesh.receiveShadow = true;
    mission.add(sceneryMesh);
    mtrack(sceneryMesh.geometry); mtrack(sceneryMat);
    terrainHigh = sceneryMesh;
    const emMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const emMesh = new THREE.Mesh(merge(emParts), emMat);
    mission.add(emMesh);
    mtrack(emMesh.geometry); mtrack(emMat);
    emissiveMesh = emMesh;
    buildHeadlands(th);
    buildClouds(th);
    buildGulls(th);
    buildSwimmers(levelIdx, bayObj, th);
    buildBuoys();
    buildBoat(th);
    buildWake(th);
    buildSpray(th);
    buildRain(th);
    buildBolt(th);
    setPlan([], []);
    boatState = { x: cellCenter(bayObj.home).x, z: cellCenter(bayObj.home).z, heading: 0, speed: 0, steer: 0, throttle: 0, y: 0, pitch: 0, roll: 0 };
    camPos.set(boatState.x, 14, boatState.z + 34);
    camLook.set(boatState.x, 2, boatState.z - 10);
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
      for (const m of [boatParts.hullMesh, boatParts.glassMesh, boatParts.detailMesh]) { m.castShadow = q >= 2; m.receiveShadow = q >= 2; }
    }
    if (gulls) gulls.count = q >= 2 ? 8 : q === 1 ? 5 : 2;
    if (cloudGeo) cloudGeo.setDrawRange(0, (q >= 2 ? 14 : q === 1 ? 9 : 5) * 6);
    if (rain) rain.geo.setDrawRange(0, (q >= 2 ? 900 : q === 1 ? 500 : 220) * 2);
    if (stars) starGeo.setDrawRange(0, q >= 2 ? 320 : q === 1 ? 200 : 100);
    if (spray) spray.geo.setDrawRange(0, q >= 2 ? 120 : q === 1 ? 70 : 36);
    if (wake) wake.N = q >= 2 ? 48 : q === 1 ? 34 : 24;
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
    const deckSpots = [[-0.7, 1.25, 2.2], [0.7, 1.25, 2.2], [-0.55, 1.25, 3.3], [0.55, 1.25, 3.3]];
    for (let i = 0; i < swimmers.n; i++) {
      const vis = swimmerVis[i];
      if (!vis) continue;
      let x, y, z, yaw, scale = 1, armWave = 0, lightPulse = 0;
      if (vis.state === "wait") {
        const p = cellCenter(vis.cell);
        const h = waveHeight(p.x, p.z, t, boatState.ampScale || 1, roughAt(bay, p.x, p.z));
        x = p.x; z = p.z; y = h + 0.15;
        const dx = boatState.x - x, dz = boatState.z - z;
        yaw = Math.atan2(dx, -dz);
        armWave = 1;
        lightPulse = 0.6 + 0.4 * Math.sin(t * 4 + vis.phase);
      } else {
        if (vis.state === "climb") {
          vis.climb = Math.min(1, vis.climb + dt / 0.85);
          const k = vis.climb, e = k * k * (3 - 2 * k);
          const spot = deckSpots[vis.deck % deckSpots.length];
          const tx = boatState.x + rx * spot[0] + fx * spot[2];
          const tz = boatState.z + rz * spot[0] + fz * spot[2];
          const ty = boatState.y + spot[1];
          x = lerp(vis.from.x, tx, e); z = lerp(vis.from.z, tz, e);
          y = lerp(vis.from.y, ty, e) + Math.sin(e * Math.PI) * 1.6;
          yaw = Math.atan2(tx - vis.from.x, -(tz - vis.from.z));
          armWave = 0.5;
          if (vis.climb >= 1) vis.state = "aboard";
        } else {
          const spot = deckSpots[vis.deck % deckSpots.length];
          x = boatState.x + rx * spot[0] + fx * spot[2];
          z = boatState.z + rz * spot[0] + fz * spot[2];
          y = boatState.y + spot[1] + Math.sin(t * 2.2 + vis.phase) * 0.03;
          yaw = -boatState.heading;
          armWave = 0.25 + 0.15 * Math.sin(t * 1.5 + vis.phase);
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
    for (let i = 0; i < n; i++) {
      const b = list[i], p = cellCenter(b.cell);
      const h = waveHeight(p.x, p.z, t, boatState.ampScale || 1, roughAt(bay, p.x, p.z));
      const y = h + 0.55 + Math.sin(t * 2 + i) * 0.12;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(Math.sin(t * 1.3 + i) * 0.08, 0, Math.cos(t * 1.1 + i) * 0.08);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      buoys.body.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y + 1.15, p.z);
      dummy.updateMatrix();
      buoys.top.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y + 1.2, p.z);
      const pulse = 0.85 + 0.25 * Math.sin(t * 3.5 + i);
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
        pos[(base + k) * 3] = p.x; pos[(base + k) * 3 + 1] = y + 2.9; pos[(base + k) * 3 + 2] = p.z;
        corner[(base + k) * 2] = k === 0 || k === 3 ? -1 : 1;
        corner[(base + k) * 2 + 1] = k < 2 ? -1 : 1;
        if (b.hint) { uv[(base + k) * 2] = 0.02; uv[(base + k) * 2 + 1] = 0.02; }
        else {
          const num = Math.min(24, b.num), c = (num - 1) % 6, r = Math.floor((num - 1) / 6);
          uv[(base + k) * 2] = (c + (k === 1 || k === 2 ? 0.92 : 0.08)) / 6;
          uv[(base + k) * 2 + 1] = 1 - (r + (k < 2 ? 0.92 : 0.08)) / 4;
        }
        size[base + k] = b.hint || homeBuoy ? 0 : 3.2;
        op[base + k] = b.hint || homeBuoy ? 0 : 1;
      }
    }
    for (const k of ["body", "top", "glow"]) { buoys[k].instanceMatrix.needsUpdate = true; if (buoys[k].instanceColor) buoys[k].instanceColor.needsUpdate = true; }
    labelGeo.attributes.position.needsUpdate = true;
    labelGeo.attributes.aCorner.needsUpdate = true;
    labelGeo.attributes.aUv.needsUpdate = true;
    labelGeo.attributes.aSize.needsUpdate = true;
    labelGeo.attributes.aOpacity.needsUpdate = true;
    labelGeo.setDrawRange(0, n * 6);
  }

  function updateWake(dt, t) {
    if (!wake) return;
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    wake.acc += dt;
    const moving = boatState.speed > 1.2;
    if (moving && wake.acc > 0.055) {
      wake.acc = 0;
      const sx = boatState.x - fx * 4.2, sz = boatState.z - fz * 4.2;
      wake.pts.unshift({ x: sx, z: sz, rx, rz, age: 0, w: 0.9 + boatState.speed * 0.05 });
      if (wake.pts.length > wake.N) wake.pts.pop();
    }
    for (const p of wake.pts) p.age += dt;
    while (wake.pts.length && wake.pts[wake.pts.length - 1].age > 3.4) wake.pts.pop();
    const pos = wake.geo.attributes.position.array, alpha = wake.geo.attributes.aAlpha.array, uv = wake.geo.attributes.aUv.array;
    const n = wake.pts.length;
    for (let i = 0; i < wake.N; i++) {
      const p = wake.pts[Math.min(i, Math.max(0, n - 1))];
      const a = i < n ? clamp(1 - p.age / 3.4, 0, 1) : 0;
      const w = p ? p.w + p.age * 1.1 : 1;
      const px = p ? p.x : boatState.x, pz = p ? p.z : boatState.z;
      const y = waveHeight(px, pz, t, boatState.ampScale || 1, roughAt(bay, px, pz)) + 0.12;
      const rx2 = p ? p.rx : rx, rz2 = p ? p.rz : rz;
      pos[i * 6] = px - rx2 * w; pos[i * 6 + 1] = y; pos[i * 6 + 2] = pz - rz2 * w;
      pos[i * 6 + 3] = px + rx2 * w; pos[i * 6 + 4] = y; pos[i * 6 + 5] = pz + rz2 * w;
      alpha[i * 2] = alpha[i * 2 + 1] = a * 0.46;
      uv[i * 4] = 0; uv[i * 4 + 1] = p ? p.age * 0.55 : 0;
      uv[i * 4 + 2] = 1; uv[i * 4 + 3] = p ? p.age * 0.55 : 0;
    }
    wake.geo.attributes.position.needsUpdate = true;
    wake.geo.attributes.aAlpha.needsUpdate = true;
    wake.geo.attributes.aUv.needsUpdate = true;
    wake.geo.setDrawRange(0, Math.max(0, (Math.min(n, wake.N) - 1) * 6));
  }

  function updateSpray(dt, t) {
    if (!spray) return;
    spray.acc += dt;
    const fx = Math.sin(boatState.heading), fz = -Math.cos(boatState.heading);
    const rx = Math.cos(boatState.heading), rz = Math.sin(boatState.heading);
    if (boatState.speed > 4.5 && spray.acc > 0.045) {
      spray.acc = 0;
      const count = boatState.speed > 9 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const bx = boatState.x + fx * 4.1 + rx * side * 0.9, bz = boatState.z + fz * 4.1 + rz * side * 0.9;
        const y = waveHeight(bx, bz, t, boatState.ampScale || 1, roughAt(bay, bx, bz)) + 0.5;
        spray.parts.push({
          x: bx, y, z: bz,
          vx: fx * (1.5 + Math.random() * 2) + rx * side * (1.2 + Math.random() * 2.2),
          vy: 1.8 + Math.random() * 2.4,
          vz: fz * (1.5 + Math.random() * 2) + rz * side * (1.2 + Math.random() * 2.2),
          life: 0.55 + Math.random() * 0.45, max: 1, size: 0.5 + Math.random() * 0.7
        });
      }
      if (spray.parts.length > spray.N) spray.parts.splice(0, spray.parts.length - spray.N);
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
        size[i] = p.size * (0.6 + (1 - p.life / p.max) * 0.8);
        alpha[i] = clamp(p.life / p.max, 0, 1) * 0.85;
      } else { pos[i * 3] = 0; pos[i * 3 + 1] = -100; pos[i * 3 + 2] = 0; size[i] = 0; alpha[i] = 0; }
    }
    spray.geo.attributes.position.needsUpdate = true;
    spray.geo.attributes.aSize.needsUpdate = true;
    spray.geo.attributes.aAlpha.needsUpdate = true;
  }

  function updateBoat(dt, t, sim) {
    if (!boat) return;
    const x = sim ? sim.x : boatState.x, z = sim ? sim.z : boatState.z;
    const heading = sim ? sim.heading : boatState.heading;
    const speed = sim ? sim.speed : boatState.speed;
    const steer = sim ? (sim._steer || 0) : 0;
    const amp = SIM_CONST.AMP_SCALE[themeName] || 1;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    const rx = Math.cos(heading), rz = Math.sin(heading);
    const hC = waveHeight(x, z, t, amp, roughAt(bay, x, z));
    const hB = waveHeight(x + fx * 4.3, z + fz * 4.3, t, amp, roughAt(bay, x + fx * 4.3, z + fz * 4.3));
    const hS = waveHeight(x - fx * 4.3, z - fz * 4.3, t, amp, roughAt(bay, x - fx * 4.3, z - fz * 4.3));
    const hR = waveHeight(x + rx * 1.6, z + rz * 1.6, t, amp, roughAt(bay, x + rx * 1.6, z + rz * 1.6));
    const hL = waveHeight(x - rx * 1.6, z - rz * 1.6, t, amp, roughAt(bay, x - rx * 1.6, z - rz * 1.6));
    const targetY = hC + 0.12;
    const targetPitch = Math.atan2(hB - hS, 8.6) * 0.85 + clamp((sim ? sim._accel || 0 : 0) * 0.012, -0.06, 0.08);
    const targetRoll = Math.atan2(hR - hL, 3.2) * 0.7 - steer * clamp(speed / 12, 0, 1) * 0.2;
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
    if (boatParts.radar) boatParts.radar.rotation.y += dt * 2.2;
    if (boatParts.coneMat) boatParts.coneMat.opacity = searchOn * (0.12 + 0.04 * Math.sin(t * 2.1));
    search.position.set(x + fx * 3.5, boatState.y + 4.2, z + fz * 3.5);
    search.target.position.set(x + fx * 34, 0, z + fz * 34);
    search.intensity = searchOn * 90;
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

  function updateCamera(dt, t, mode, sim) {
    const x = boatState.x, z = boatState.z, heading = boatState.heading;
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    let wantPos, wantLook;
    if (mode === "orbit") {
      const a = reduceMotion ? 0.6 : t * 0.07;
      const rad = 30;
      wantPos = V3(x + Math.sin(a) * rad, 11 + (reduceMotion ? 0 : Math.sin(t * 0.3) * 0.6), z + Math.cos(a) * rad);
      wantLook = V3(x, 2.2, z);
    } else {
      const back = 15.5 + clamp(boatState.speed / 12, 0, 1) * 2.5;
      wantPos = V3(x - fx * back, 7.2 + clamp(boatState.speed / 12, 0, 1) * 0.6, z - fz * back);
      wantLook = V3(x + fx * 10, 1.7, z + fz * 10);
      if (!reduceMotion) {
        wantPos.x += Math.sin(t * 0.7) * 0.35;
        wantPos.y += Math.sin(t * 1.1) * 0.18;
      }
    }
    for (let c = 0; c < 36; c++) {
      if (bay.map[c] !== "#") continue;
      const p = cellCenter(c), r = islandInfo(level, c).radius + 4;
      const dx = wantPos.x - p.x, dz = wantPos.z - p.z, d = Math.hypot(dx, dz);
      if (d < r) {
        const k = (r - d) / Math.max(1, r);
        wantPos.x += (dx / Math.max(1, d)) * (r - d);
        wantPos.z += (dz / Math.max(1, d)) * (r - d);
        wantPos.y += k * 8;
      }
    }
    const wh = waveHeight(wantPos.x, wantPos.z, t, boatState.ampScale || 1, roughAt(bay, wantPos.x, wantPos.z));
    wantPos.y = Math.max(wantPos.y, wh + 2.4);
    const kp = 1 - Math.exp(-dt * (mode === "orbit" ? 1.6 : 3.4));
    const kl = 1 - Math.exp(-dt * (mode === "orbit" ? 2.2 : 5.2));
    camPos.lerp(wantPos, kp);
    camLook.lerp(wantLook, kl);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (!reduceMotion && mode !== "orbit") {
      camera.rotateZ(boatState.roll * 0.12);
      camera.rotateX(boatState.pitch * 0.08);
    }
    camera.updateMatrixWorld();
    skyGroup.position.copy(camera.position);
    cloudMat.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    cloudMat.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
    labels.material.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
    labels.material.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
  }

  function update(dt, t, sim, mode) {
    clock.t = t;
    const amp = SIM_CONST.AMP_SCALE[themeName] || 1;
    waterMat.uniforms.uTime.value = t;
    waterMat.uniforms.uCenter.value.set(boatState.x, boatState.z);
    waterMesh.position.set(boatState.x, 0, boatState.z);
    skyMat.uniforms.uFlash.value = flash;
    waterMat.uniforms.uFlash.value = flash;
    if (themeName === "storm" && !reduceMotion) {
      lightningIn -= dt;
      if (lightningIn <= 0) {
        lightningIn = 6 + Math.random() * 6;
        flash = 0.55; boltLife = 0.22;
        if (bolt) { bolt.visible = true; bolt.material.opacity = 0.8; bolt.position.x = (Math.random() - 0.5) * 520; bolt.position.z = -680 - Math.random() * 120; }
      }
    }
    if (flash > 0) flash = Math.max(0, flash - dt * 2.4);
    if (boltLife > 0) { boltLife -= dt; if (bolt && boltLife <= 0) bolt.visible = false; }
    if (beamMesh && beamMesh.visible) beamMesh.rotation.y = t * 0.55;
    if (gulls && gulls.visible) {
      const dummy = new THREE.Object3D(), seeds = gulls.userData.seeds;
      for (let i = 0; i < gulls.count; i++) {
        const s = seeds[i], a = t * s.sp + s.ph;
        const x = s.cx + Math.cos(a) * s.r, z = s.cz + Math.sin(a) * s.r, y = s.h + Math.sin(t * 0.8 + i) * 2.2;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, -a + Math.PI / 2, Math.sin(t * 0.6 + i) * 0.25);
        dummy.scale.set(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 5.5 + i * 1.3)), 1);
        dummy.updateMatrix();
        gulls.setMatrixAt(i, dummy.matrix);
      }
      gulls.instanceMatrix.needsUpdate = true;
    }
    if (rain && rain.lines.visible) {
      rain.mat.uniforms.uTime.value = t;
      rain.mat.uniforms.uCenter.value.set(camera.position.x, 0, camera.position.z);
    }
    cloudGroup.rotation.y = t * 0.0025;
    updateBoat(dt, t, sim);
    updateSwimmers(dt, t, sim);
    updateBuoys(t);
    updateWake(dt, t);
    updateSpray(dt, t);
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
    vis.from = { x: p.x, y: waveHeight(p.x, p.z, clock.t, boatState.ampScale || 1, roughAt(bay, p.x, p.z)) + 0.15, z: p.z };
  }
  function setSwimmerReset() {
    for (const v of swimmerVis) { v.state = "wait"; v.climb = 0; v.from = null; }
  }
  function setSearch(on) { searchOn = on; }

  function dispose() {
    disposeMission();
    if (waterMesh) { try { waterMesh.geometry.dispose(); } catch {} }
    disposables.forEach(o => { try { o.dispose && o.dispose(); } catch {} });
    disposables.length = 0;
    try { renderer.dispose(); } catch {}
    try { renderer.forceContextLoss(); } catch {}
  }

  return {
    renderer, scene, camera,
    setMission, setPlan, setQuality, resize, update, render, getStats,
    triggerTug, endTug, setSwimmerPicked, setSwimmerReset, setSearch, dispose,
    get theme() { return themeName; },
    get boat() { return boatState; },
    get lighthouse() { return lighthousePos; },
    setBoatSteer(s) { boatState._steer = s; },
    setBoatAccel(a) { boatState._accel = a; }
  };
}
