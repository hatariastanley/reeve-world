export function createAudio(enabled) {
  let ac = null, master, engGain, engFilter, osc1, osc2, osc3, windGain, windFilter, tireGain, tireFilter, boostGain, boostFilter, noiseBuf, sources = [], closed = false, paused = false, muted = !enabled, gesture = false, lastResume = -1e9;
  function tryResume() {
    if (!ac || ac.state !== "suspended" || paused) return;
    const now = performance.now();
    if (now - lastResume < 350) return;
    lastResume = now;
    ac.resume().catch(() => {});
  }
  function ensure() {
    if (muted || closed || !gesture) return null;
    if (ac) { tryResume(); return ac; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = paused ? 0 : 0.5; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 1.2), ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let s = 0x1234567;
      for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = (s / 2147483648 - 1) * 0.9; }
      engFilter = ac.createBiquadFilter(); engFilter.type = "lowpass"; engFilter.frequency.value = 480; engFilter.Q.value = 1.1;
      engGain = ac.createGain(); engGain.gain.value = 0;
      osc1 = ac.createOscillator(); osc1.type = "sawtooth"; osc1.frequency.value = 52;
      osc2 = ac.createOscillator(); osc2.type = "square"; osc2.frequency.value = 104;
      osc3 = ac.createOscillator(); osc3.type = "triangle"; osc3.frequency.value = 26;
      const g2 = ac.createGain(); g2.gain.value = 0.3;
      const g3 = ac.createGain(); g3.gain.value = 0.55;
      osc1.connect(engFilter); osc2.connect(g2).connect(engFilter); osc3.connect(g3).connect(engFilter);
      engFilter.connect(engGain).connect(master);
      osc1.start(); osc2.start(); osc3.start(); sources.push(osc1, osc2, osc3);
      const mkNoise = (type, freq, q, gain) => {
        const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ac.createGain(); g.gain.value = 0;
        const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        src.connect(f).connect(g).connect(master); src.start(); sources.push(src);
        return { f, g };
      };
      const wind = mkNoise("bandpass", 620, 0.7, 0), tire = mkNoise("bandpass", 1450, 1.4, 0), boost = mkNoise("highpass", 520, 0.5, 0);
      windFilter = wind.f; windGain = wind.g; tireFilter = tire.f; tireGain = tire.g; boostFilter = boost.f; boostGain = boost.g;
    } catch { ac = null; }
    return ac;
  }
  function tone(freq, dur, type, vol, to, delay = 0) {
    const a = ensure(); if (!a || paused) return;
    try {
      const t = a.currentTime + delay, o = a.createOscillator(), v = a.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
      if (to && to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v).connect(master); o.start(t); o.stop(t + dur + 0.03);
    } catch {}
  }
  function noise(dur, freq, vol, type, to, delay = 0) {
    const a = ensure(); if (!a || paused) return;
    try {
      const t = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain();
      s.buffer = noiseBuf; f.type = type || "lowpass"; f.frequency.setValueAtTime(freq, t);
      if (to && to !== freq) f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.015); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(v).connect(master); s.start(t); s.stop(t + dur + 0.03);
    } catch {}
  }
  function sfx(name) {
    if (muted || closed) return;
    if (name === "tick") tone(440, 0.16, "square", 0.055);
    else if (name === "go") { tone(880, 0.34, "square", 0.07); tone(1320, 0.34, "triangle", 0.045); }
    else if (name === "star") { tone(1046, 0.09, "triangle", 0.06); tone(1568, 0.12, "triangle", 0.05, 1568, 0.07); }
    else if (name === "ready") { tone(660, 0.1, "square", 0.05); tone(990, 0.14, "square", 0.05, 990, 0.1); }
    else if (name === "turbo") { noise(0.65, 2000, 0.11, "bandpass", 280); tone(170, 0.55, "sawtooth", 0.07, 760); }
    else if (name === "cone") { noise(0.22, 340, 0.16, "lowpass", 90); tone(120, 0.2, "square", 0.055, 48); }
    else if (name === "bump") { noise(0.18, 520, 0.14, "lowpass", 120); tone(92, 0.18, "sawtooth", 0.055, 44); }
    else if (name === "wall") { noise(0.26, 260, 0.16, "lowpass", 70); tone(70, 0.22, "square", 0.06, 38); }
    else if (name === "pass") { tone(660, 0.1, "triangle", 0.055); tone(880, 0.14, "triangle", 0.055, 880, 0.09); }
    else if (name === "overtaken") { tone(330, 0.14, "square", 0.05, 220); tone(220, 0.18, "sawtooth", 0.04, 170); }
    else if (name === "nearmiss") { noise(0.26, 1400, 0.07, "bandpass", 520); }
    else if (name === "perfect") { tone(784, 0.09, "triangle", 0.055); tone(1046, 0.12, "triangle", 0.055, 1046, 0.08); tone(1318, 0.16, "triangle", 0.05, 1318, 0.16); }
    else if (name === "recover") { tone(330, 0.12, "triangle", 0.05, 520); }
    else if (name === "finish") {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((f, i) => { tone(f, 0.28, "triangle", 0.075, f, i * 0.12); tone(f / 2, 0.28, "square", 0.035, f / 2, i * 0.12); });
    }
  }
  function update(state) {
    const a = ac; if (!a || !master || closed) return;
    const ratio = Math.max(0, Math.min(1.35, state.speed / state.top));
    const on = state.running && !paused;
    const t = a.currentTime;
    try {
      const f = 46 + ratio * 175 + (state.boost ? 38 : 0);
      osc1.frequency.setTargetAtTime(f, t, 0.05);
      osc2.frequency.setTargetAtTime(f * 2.01, t, 0.05);
      osc3.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      engFilter.frequency.setTargetAtTime(360 + ratio * 1500 + (state.boost ? 500 : 0), t, 0.06);
      engGain.gain.setTargetAtTime(on ? 0.055 + ratio * 0.055 + (state.boost ? 0.03 : 0) : 0, t, 0.08);
      windFilter.frequency.setTargetAtTime(480 + ratio * 900, t, 0.08);
      windGain.gain.setTargetAtTime(on ? ratio * ratio * 0.09 : 0, t, 0.1);
      tireFilter.frequency.setTargetAtTime(1100 + (state.slide ? 700 : 0), t, 0.06);
      tireGain.gain.setTargetAtTime(on ? (state.slide ? 0.11 : state.offroad ? 0.07 : 0) : 0, t, 0.05);
      boostFilter.frequency.setTargetAtTime(500 + ratio * 900, t, 0.08);
      boostGain.gain.setTargetAtTime(on && state.boost ? 0.12 : 0, t, 0.06);
    } catch {}
  }
  function setPaused(p) {
    paused = p;
    if (!ac || !master) return;
    try {
      master.gain.setTargetAtTime(p ? 0 : 0.5, ac.currentTime, 0.04);
      if (p) { if (ac.state === "running") ac.suspend().catch(() => {}); }
      else if (gesture) tryResume();
    } catch {}
  }
  function close() {
    closed = true;
    try {
      for (const s of sources) { try { s.stop(); } catch {} try { s.disconnect(); } catch {} }
      sources = [];
      if (ac) { ac.close().catch(() => {}); ac = null; }
    } catch {}
  }
  function unlock() { gesture = true; return ensure(); }
  return { ensure, unlock, sfx, update, setPaused, close };
}
