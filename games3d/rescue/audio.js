export function createAudio(muted = false) {
  let ctx = null, master = null, noiseBuf = null, engine = null, waves = null, rain = null;
  let theme = "day", isMuted = !!muted, destroyed = false;
  const live = new Set();
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  const now = () => ctx ? ctx.currentTime : 0;
  const track = n => { live.add(n); n.addEventListener && n.addEventListener("ended", () => live.delete(n)); return n; };

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.7 + last * 2.2; }
    return buf;
  }
  function ensure() {
    if (destroyed) return false;
    if (!AC) return false;
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = isMuted ? 0 : 0.85;
        master.connect(ctx.destination);
        noiseBuf = makeNoise();
        buildEngine();
        buildWaves();
        buildRain();
        setTheme(theme);
      } catch { ctx = null; return false; }
    }
    return true;
  }
  function buildEngine() {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o1.type = "sawtooth"; o2.type = "triangle";
    o1.frequency.value = 46; o2.frequency.value = 92;
    f.type = "lowpass"; f.frequency.value = 240; f.Q.value = 0.8;
    g.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
    o1.start(); o2.start();
    track(o1); track(o2);
    engine = { o1, o2, f, g };
  }
  function buildWaves() {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = "lowpass"; f.frequency.value = 420; f.Q.value = 0.4;
    g.gain.value = 0.03;
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.17; lg.gain.value = 0.012;
    lfo.connect(lg); lg.connect(g.gain);
    const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain();
    lfo2.frequency.value = 0.11; lg2.gain.value = 130;
    lfo2.connect(lg2); lg2.connect(f.frequency);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); lfo.start(); lfo2.start();
    track(src); track(lfo); track(lfo2);
    waves = { src, f, g, base: 0.03 };
  }
  function buildRain() {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = "highpass"; f.frequency.value = 1900; f.Q.value = 0.3;
    g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    track(src);
    rain = { src, f, g };
  }
  function blip(freq, dur, type = "sine", vol = 0.12, slide = 0, delay = 0) {
    if (!ensure() || isMuted) return;
    const t = now() + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
    track(o);
  }
  function noiseBurst(dur, freq, vol, type = "lowpass", delay = 0) {
    if (!ensure() || isMuted) return;
    const t = now() + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.05);
    track(src);
  }
  function setTheme(name) {
    theme = name;
    if (!ctx) return;
    const storm = name === "storm", night = name === "night", dawn = name === "dawn";
    if (waves) waves.g.gain.setTargetAtTime(storm ? 0.075 : night ? 0.03 : dawn ? 0.028 : 0.04, now(), 0.6);
    if (rain) rain.g.gain.setTargetAtTime(storm ? 0.055 : 0, now(), 0.6);
  }
  return {
    unlock() {
      if (!ensure()) return;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
    },
    setMuted(m) {
      isMuted = !!m;
      if (ctx && master) master.gain.setTargetAtTime(isMuted ? 0 : 0.85, now(), 0.05);
    },
    setTheme,
    engine(load, speed) {
      if (!ctx || !engine) return;
      const t = now(), k = Math.max(0, Math.min(1, load)), s = Math.max(0, Math.min(1, speed));
      engine.o1.frequency.setTargetAtTime(44 + k * 52 + s * 22, t, 0.08);
      engine.o2.frequency.setTargetAtTime(88 + k * 104 + s * 44, t, 0.08);
      engine.f.frequency.setTargetAtTime(200 + k * 520 + s * 260, t, 0.1);
      engine.g.gain.setTargetAtTime(0.012 + k * 0.055 + s * 0.02, t, 0.1);
    },
    waves(v) { if (waves) waves.g.gain.setTargetAtTime(v, now(), 0.5); },
    rain(v) { if (rain) rain.g.gain.setTargetAtTime(v, now(), 0.5); },
    gull() { blip(1750, 0.16, "sine", 0.035, -520); blip(1650, 0.14, "sine", 0.03, -420, 0.2); },
    pickup() { blip(660, 0.16, "sine", 0.11); blip(990, 0.24, "sine", 0.11, 0, 0.11); },
    win(stars = 3) {
      const notes = stars >= 3 ? [523, 659, 784, 1047, 1319] : stars === 2 ? [523, 659, 784, 1047] : [440, 554, 659];
      notes.forEach((f, i) => blip(f, 0.32, "triangle", 0.1, 0, i * 0.13));
    },
    tug() { blip(116, 0.7, "sawtooth", 0.06, -14); blip(146, 0.7, "triangle", 0.05, -10, 0.05); },
    horn(short = false) {
      if (!ensure() || isMuted) return;
      const dur = short ? 0.7 : 1.35, t = now();
      for (const [freq, vol, detune] of [[92, 0.16, 0], [138, 0.12, 3], [184, 0.07, -4]]) {
        const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.value = freq; o.detune.value = detune;
        o2.type = "triangle"; o2.frequency.value = freq * 2.01;
        f.type = "lowpass"; f.frequency.setValueAtTime(520, t); f.frequency.linearRampToValueAtTime(260, t + dur); f.Q.value = 2.2;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.06);
        g.gain.setValueAtTime(vol, t + Math.max(0.1, dur - 0.18));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
        o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
        track(o); track(o2);
      }
      noiseBurst(0.35, 240, 0.05, "lowpass", 0.02);
    },
    thunder() { noiseBurst(2.4, 120, 0.11, "lowpass", 0.5); },
    foghorn() { blip(92, 1.5, "sine", 0.045); blip(138, 1.4, "sine", 0.03, 0, 0.05); },
    click() { blip(880, 0.05, "sine", 0.05); },
    bump() { noiseBurst(0.18, 180, 0.07, "lowpass"); },
    suspend() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); },
    resume() { if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); },
    destroy() {
      destroyed = true;
      for (const n of live) { try { n.stop && n.stop(); } catch {} try { n.disconnect && n.disconnect(); } catch {} }
      live.clear();
      try { if (ctx && ctx.state !== "closed") ctx.close(); } catch {}
      ctx = null; master = null; engine = null; waves = null; rain = null;
    }
  };
}
