export const MAX_FRAME = 0.25, MAX_STEP = 0.05;

export function frameSteps(raw) {
  if (!(raw > 0)) return [];
  let left = Math.min(MAX_FRAME, raw);
  const out = [];
  while (left > MAX_STEP) { out.push(MAX_STEP); left -= MAX_STEP; }
  if (left > 1e-9) out.push(left);
  return out;
}

export function createFrameClock() {
  let last = null;
  return {
    reset() { last = null; },
    steps(now) {
      const raw = last == null ? 0 : (now - last) / 1000;
      last = now;
      return frameSteps(raw);
    }
  };
}
