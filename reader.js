(() => {
"use strict";
const key = "story-reader", synth = window.speechSynthesis;
let choice = "", speed = 1, current;
try {
  const settings = JSON.parse(localStorage.getItem(key));
  if (typeof settings?.choice === "string") choice = settings.choice;
  if ([.8,.9,1,1.1,1.2].includes(settings?.speed)) speed = settings.speed;
} catch {}
function voices() {
  const score = v => 3 * /natural|neural|premium|enhanced/i.test(v.name) + 2 * /^en-US$/i.test(v.lang) + Number(v.default);
  return (synth?.getVoices() || []).filter(v => v.localService && /^en([-_]|$)/i.test(v.lang))
    .sort((a,b) => score(b) - score(a));
}
function stop() {
  if (!current) return;
  const {audio,button,label} = current;
  current = null;
  if (audio) audio.pause(); else synth?.cancel();
  button.textContent = label;
  button.setAttribute("aria-pressed","false");
}
function play(button, text, clip, end, error) {
  const same = current?.button === button;
  stop();
  if (same) return;
  const job = current = {button,label:button.textContent};
  button.textContent = "■ Stop";
  button.setAttribute("aria-pressed","true");
  function finish(fn) {
    if (job !== current) return;
    stop(); fn?.();
  }
  const list = voices(), selected = list.find(v => v.voiceURI === choice);
  function device() {
    if (current !== job) return;
    job.audio = null;
    const voice = selected || list[0];
    if (!voice) return finish(error);
    const queue = text.match(/[^.!?]+[.!?]*\s*/g) || [text];
    function next() {
      if (current !== job) return;
      if (!queue.length) return finish(end);
      try {
        const u = new SpeechSynthesisUtterance(queue.shift());
        u.voice = voice; u.lang = voice.lang; u.rate = .92 * speed;
        u.onend = next; u.onerror = () => finish(error);
        synth.speak(u);
      } catch { finish(error); }
    }
    next();
  }
  if (selected || !clip) return device();
  const audio = job.audio = new Audio(`read-aloud/${clip}.mp3`);
  audio.playbackRate = speed;
  audio.onended = () => finish(end);
  const fallback = () => { if (job.audio === audio) device(); };
  audio.onerror = fallback;
  audio.play().catch(fallback);
}
function controls(root) {
  root.innerHTML = `<h2>Story voice</h2><label>Narrator<select id="narrator"></select></label>
    <label>Speed<select id="pace">${[.8,.9,1,1.1,1.2].map(s=>`<option value="${s}">${s === 1 ? "Normal" : s+"×"}</option>`).join("")}</select></label>
    <button class="btn small plain" id="preview">Hear a sample</button><p role="status"></p>`;
  const voice = root.querySelector("#narrator"), pace = root.querySelector("#pace"), sample = root.querySelector("#preview");
  function refresh() {
    voice.replaceChildren(new Option("Storyteller · built in",""),...voices().map(v => new Option(`${v.name} · ${v.lang}`,v.voiceURI)));
    voice.value = choice;
    if (voice.selectedIndex < 0) voice.selectedIndex = 0;
  }
  refresh(); pace.value = speed;
  synth?.addEventListener?.("voiceschanged",refresh);
  voice.onchange = pace.onchange = () => {
    stop(); speed = Number(pace.value); choice = voice.value;
    try { localStorage.setItem(key, JSON.stringify({choice,speed})); } catch {}
  };
  sample.onclick = () => play(sample,"Welcome to story time. Pick a page, and let’s read it together!","sample",null,() => root.querySelector("p").textContent = "Audio unavailable. Try the built-in storyteller.");
  return () => { stop(); synth?.removeEventListener?.("voiceschanged",refresh); };
}
window.READER = {stop,play,controls,voices};
})();
