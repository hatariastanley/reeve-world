const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const DEMOTE_FPS = 38, PROMOTE_FPS = 56;
export const DEMOTE_COOLDOWN = 1.6, PROMOTE_COOLDOWN = 2.2;
export const PROMOTE_RETRY = 4.4, PROMOTE_HOLD = 12, PROMOTE_MAX = 60;

export function createQualityController({ level = 2, apply = () => {} } = {}) {
  let quality = clamp(level | 0, 0, 2);
  let frameAcc = 0, frameN = 0, cooldown = 0, goodStreak = 0;
  let clock = 0, promotedAt = -1, demotedAt = -Infinity, retryWait = 0;
  const state = { fps: 60 };

  function change(next, wait) {
    quality = clamp(next, 0, 2);
    cooldown = wait;
    apply(quality);
  }
  function sample(avg) {
    state.fps = Math.round(1 / Math.max(0.001, avg));
    if (cooldown > 0) return;
    if (promotedAt >= 0 && clock - promotedAt >= PROMOTE_HOLD) { retryWait = 0; promotedAt = -1; }
    if (avg > 1 / DEMOTE_FPS && quality > 0) {
      if (promotedAt >= 0) retryWait = Math.min(PROMOTE_MAX, retryWait ? retryWait * 2 : PROMOTE_RETRY);
      else retryWait = 0;
      promotedAt = -1;
      demotedAt = clock;
      goodStreak = 0;
      change(quality - 1, DEMOTE_COOLDOWN);
    } else if (avg < 1 / PROMOTE_FPS && quality < 2) {
      goodStreak++;
      if (goodStreak >= 2 && clock - demotedAt >= retryWait) {
        goodStreak = 0;
        promotedAt = clock;
        change(quality + 1, PROMOTE_COOLDOWN);
      }
    } else {
      goodStreak = 0;
    }
  }
  return {
    state,
    get quality() { return quality; },
    get retryWait() { return retryWait; },
    set(next) {
      next = clamp(next, 0, 2);
      if (next === quality) return;
      quality = next;
      cooldown = 0; goodStreak = 0; promotedAt = -1; demotedAt = -Infinity; retryWait = 0;
    },
    frame(real) {
      if (!(real > 0) || real > 2) return;
      clock += real;
      frameAcc += real; frameN++; cooldown -= real;
      if (frameN >= 24 || frameAcc >= 0.75) {
        const avg = frameAcc / frameN; frameAcc = 0; frameN = 0;
        sample(avg);
      }
    }
  };
}
