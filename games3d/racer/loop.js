export const MAX_FRAME = 0.25, MAX_STEP = 0.05;

export function frameSteps(raw) {
  if (!(raw > 0) || raw > MAX_FRAME) return [];
  const out = [];
  let left = raw;
  while (left > MAX_STEP) { out.push(MAX_STEP); left -= MAX_STEP; }
  if (left > 1e-9) out.push(left);
  return out;
}
