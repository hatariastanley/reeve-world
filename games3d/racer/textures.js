import * as THREE from "../vendor/three.min.js";

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}

function tex(c, repeatX = false, repeatY = false, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  return t;
}

const css = c => `rgb(${Math.round(Math.min(1, c[0]) * 255)},${Math.round(Math.min(1, c[1]) * 255)},${Math.round(Math.min(1, c[2]) * 255)})`;

export function makeKerbTexture(colA, colB, aniso = 8) {
  const c = canvas(64, 128), g = c.getContext("2d");
  g.fillStyle = css(colA); g.fillRect(0, 0, 64, 64);
  g.fillStyle = css(colB); g.fillRect(0, 64, 64, 64);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},${(0.03 + Math.random() * 0.07).toFixed(3)})`;
    g.fillRect(Math.random() * 64, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  g.fillStyle = "rgba(0,0,0,.42)"; g.fillRect(0, 61, 64, 4); g.fillRect(0, 124, 64, 4);
  g.fillStyle = "rgba(0,0,0,.30)"; g.fillRect(0, 0, 3, 128); g.fillRect(61, 0, 3, 128);
  g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(4, 0, 2, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}

function noiseFill(ctx, w, h, base, dots, alpha) {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < dots; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 1.8 + 0.3;
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${(Math.random() * alpha).toFixed(3)})`;
    ctx.fillRect(x, y, r, r);
  }
}

export function makeTextures(opts = {}) {
  const aniso = opts.aniso || 8;
  const T = {};
  const rnd = (() => { let a = 0x1f3d5b79; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();

  {
    const c = canvas(256, 512), g = c.getContext("2d");
    g.fillStyle = "#2a2c3c"; g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 48; i++) {
      const x = rnd() * 256, y = rnd() * 512, w = 30 + rnd() * 90, h = 24 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, w);
      const dark = rnd() < 0.5;
      gr.addColorStop(0, dark ? "rgba(18,19,28,.42)" : "rgba(72,76,96,.34)");
      gr.addColorStop(1, dark ? "rgba(18,19,28,0)" : "rgba(72,76,96,0)");
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w, h, rnd() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 16000; i++) {
      const x = rnd() * 256, y = rnd() * 512, s = rnd() * 2.4 + 0.5, v = rnd();
      g.fillStyle = v < 0.55 ? `rgba(205,210,228,${(0.05 + rnd() * 0.13).toFixed(3)})` : `rgba(6,7,12,${(0.08 + rnd() * 0.2).toFixed(3)})`;
      g.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 256, w = 2 + rnd() * 9;
      g.fillStyle = `rgba(${rnd() < 0.6 ? "188,194,214" : "12,13,20"},${(0.04 + rnd() * 0.06).toFixed(3)})`;
      g.fillRect(x, 0, w, 512);
    }
    for (let i = 0; i < 9; i++) {
      const x = rnd() * 256, y = rnd() * 512, w = 20 + rnd() * 90, h = 8 + rnd() * 26;
      g.fillStyle = `rgba(${rnd() < 0.5 ? "8,9,16" : "64,68,88"},${(0.16 + rnd() * 0.2).toFixed(2)})`;
      g.beginPath(); g.ellipse(x, y, w, h, rnd() * 3, 0, 7); g.fill();
    }
    g.strokeStyle = "rgba(6,7,12,.5)"; g.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      g.beginPath(); let x = rnd() * 256, y = rnd() * 512; g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 40; y += 12 + rnd() * 26; g.lineTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = "rgba(90,94,116,.35)"; g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      g.beginPath(); let x = rnd() * 256, y = rnd() * 512; g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += (rnd() - 0.5) * 30; y += 18 + rnd() * 30; g.lineTo(x, y); }
      g.stroke();
    }
    T.asphalt = tex(c, true, true, aniso);
  }
  {
    const c = canvas(256, 256), g = c.getContext("2d");
    g.fillStyle = "#b6b6b6"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 42; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 38;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = rnd() < 0.6;
      gr.addColorStop(0, dark ? "rgba(118,118,118,.55)" : "rgba(226,226,226,.5)");
      gr.addColorStop(1, dark ? "rgba(118,118,118,0)" : "rgba(226,226,226,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    const t = tex(c, true, true, aniso);
    t.colorSpace = THREE.NoColorSpace;
    T.rough = t;
  }
  {
    const c = canvas(128, 128), g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(0.7, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    T.glow = tex(c, false, false, 1);
  }
  {
    const c = canvas(64, 64), g = c.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.4, "rgba(255,255,255,.5)"); gr.addColorStop(0.75, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    T.soft = t;
  }
  {
    const c = canvas(64, 256), g = c.getContext("2d");
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(0.25, "rgba(255,255,255,.55)"); gr.addColorStop(0.7, "rgba(255,255,255,.14)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    const gh = g.createLinearGradient(0, 0, 64, 0);
    gh.addColorStop(0, "rgba(0,0,0,1)"); gh.addColorStop(0.28, "rgba(0,0,0,0)"); gh.addColorStop(0.72, "rgba(0,0,0,0)"); gh.addColorStop(1, "rgba(0,0,0,1)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = gh; g.fillRect(0, 0, 64, 256);
    T.streak = tex(c, false, false, 1);
  }
  {
    const c = canvas(128, 128), g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, "rgba(0,0,0,.85)"); gr.addColorStop(0.55, "rgba(0,0,0,.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    T.shadow = t;
  }
  {
    const c = canvas(256, 128), g = c.getContext("2d");
    g.fillStyle = "#ffd23a"; g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#141018";
    for (let i = 0; i < 4; i++) {
      const x = i * 72 - 20;
      g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 44, 64); g.lineTo(x, 120); g.lineTo(x + 30, 120); g.lineTo(x + 74, 64); g.lineTo(x + 30, 8); g.closePath(); g.fill();
    }
    T.chevron = tex(c, false, false, aniso);
  }
  {
    const c = canvas(1024, 160), g = c.getContext("2d");
    const cols = 16, rows = 2, cw = 1024 / cols, ch = 160 / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { g.fillStyle = (x + y) % 2 ? "#f5f2ff" : "#12101c"; g.fillRect(x * cw, y * ch, cw, ch); }
    g.fillStyle = "rgba(10,8,24,.86)"; g.fillRect(250, 22, 524, 116);
    g.strokeStyle = "#ff3ea5"; g.lineWidth = 6; g.strokeRect(250, 22, 524, 116);
    g.font = "900 72px Bungee, Impact, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "#ff3ea5"; g.shadowBlur = 22; g.fillStyle = "#fff";
    g.fillText("NEON CITY", 512, 84);
    T.banner = tex(c, false, false, aniso);
  }
  {
    const c = canvas(512, 128), g = c.getContext("2d");
    g.fillStyle = "#0e0f1a"; g.fillRect(0, 0, 512, 128);
    const bays = 4, bw = 512 / bays;
    for (let b = 0; b < bays; b++) {
      const x0 = b * bw + 7, w = bw - 14, door = b === 1;
      const gr = g.createLinearGradient(0, 18, 0, 118);
      const warm = b % 2 === 0;
      gr.addColorStop(0, warm ? "#ffffff" : "#e8f4ff"); gr.addColorStop(0.55, warm ? "#f2e6cf" : "#cfe6f5"); gr.addColorStop(1, warm ? "#c9a877" : "#8fb0c4");
      g.fillStyle = gr; g.fillRect(x0, 16, w, 100);
      g.fillStyle = "rgba(12,12,22,.85)";
      for (let m = 1; m < 3; m++) g.fillRect(x0 + (w * m) / 3 - 2, 16, 4, 100);
      g.fillRect(x0, 16, w, 5); g.fillRect(x0, 60, w, 4);
      if (door) {
        g.fillStyle = "#0c0d18"; g.fillRect(x0 + w * 0.32, 40, w * 0.36, 76);
        g.fillStyle = "rgba(255,238,200,.9)"; g.fillRect(x0 + w * 0.38, 48, w * 0.24, 34);
      }
      g.fillStyle = "rgba(255,255,255,.35)";
      for (let s = 0; s < 4; s++) g.fillRect(x0 + 6 + s * (w / 4.4), 68 + (s % 2) * 14, w / 7, 12 + (s % 3) * 8);
      g.fillStyle = "rgba(10,10,20,.8)"; g.fillRect(x0 - 3, 10, w + 6, 7);
    }
    T.shop = tex(c, false, false, aniso);
  }
  const signDefs = [
    { text: "TURBO", fg: "#ff3ea5", bg: "#160a22", border: "#ff8fd0" },
    { text: "NITRO", fg: "#33f0ff", bg: "#071622", border: "#8ff8ff" },
    { text: "ARCADE", fg: "#ffe14a", bg: "#1a1206", border: "#fff0a0" },
    { text: "NEON", fg: "#8bff5a", bg: "#08160a", border: "#c8ff9e" },
    { text: "DRIFT", fg: "#b47cff", bg: "#120a22", border: "#dcc0ff" },
    { text: "24H", fg: "#ff8a3d", bg: "#1c0d05", border: "#ffc08f" }
  ];
  T.signs = signDefs.map(def => {
    const c = canvas(512, 192), g = c.getContext("2d");
    g.fillStyle = def.bg; g.fillRect(0, 0, 512, 192);
    g.strokeStyle = def.border; g.lineWidth = 8; g.strokeRect(10, 10, 492, 172);
    g.strokeStyle = def.fg; g.lineWidth = 3; g.strokeRect(26, 26, 460, 140);
    g.font = "900 104px Bungee, Impact, Arial Black, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = def.fg; g.shadowBlur = 26; g.fillStyle = def.fg;
    g.fillText(def.text, 256, 100);
    g.shadowBlur = 10; g.fillStyle = "#fff"; g.globalAlpha = 0.55; g.fillText(def.text, 256, 100);
    return tex(c, false, false, aniso);
  });
  {
    const faces = [];
    const order = ["px", "nx", "py", "ny", "pz", "nz"];
    for (const face of order) {
      const c = canvas(128, 128), g = c.getContext("2d");
      if (face === "py") {
        const gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, "#04030f"); gr.addColorStop(1, "#141033");
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      } else if (face === "ny") {
        g.fillStyle = "#07060f"; g.fillRect(0, 0, 128, 128);
      } else {
        const gr = g.createLinearGradient(0, 0, 0, 128);
        gr.addColorStop(0, "#0a0a22"); gr.addColorStop(0.42, "#2a1a5e"); gr.addColorStop(0.55, "#6a2a96"); gr.addColorStop(0.62, "#1e1740"); gr.addColorStop(1, "#0a0816");
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        const lights = [[18, 66, "#ff3ea5", 26], [50, 62, "#33f0ff", 22], [84, 68, "#ffd27a", 24], [108, 64, "#b47cff", 22], [36, 74, "#ff8a3d", 18], [70, 60, "#ffffff", 16], [120, 72, "#ff3ea5", 16], [4, 70, "#33f0ff", 14]];
        for (const [x, y, col, rad] of lights) {
          const rg = g.createRadialGradient(x, y, 0, x, y, rad);
          rg.addColorStop(0, col); rg.addColorStop(0.4, col + "aa"); rg.addColorStop(1, col + "00");
          g.fillStyle = rg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
        g.fillStyle = "rgba(8,7,22,.82)";
        for (let i = 0; i < 8; i++) { const w = 6 + rnd() * 10, h = 10 + rnd() * 22; g.fillRect(rnd() * 120, 80 - h + rnd() * 10, w, h); }
      }
      faces.push(c);
    }
    const cube = new THREE.CubeTexture(faces);
    cube.colorSpace = THREE.SRGBColorSpace;
    cube.needsUpdate = true;
    T.env = cube;
  }
  return T;
}
