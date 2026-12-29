export function frameDelta(raw) {
  const r = Number.isFinite(raw) ? raw : 0;
  return Math.min(0.25, Math.max(0.001, r));
}

export function createActivity({ paused = false, hidden = false, focused = true, dialogOpen = false, onRun, onSuspend } = {}) {
  const state = { paused: !!paused, hidden: !!hidden, focused: focused !== false, dialogOpen: !!dialogOpen };
  const runningNow = () => !state.paused && !state.hidden && state.focused && !state.dialogOpen;
  let running = runningNow();
  function apply(patch) {
    const before = running;
    Object.assign(state, patch);
    running = runningNow();
    if (running !== before) {
      if (running) { if (onRun) onRun(); }
      else if (onSuspend) onSuspend();
    }
    return running;
  }
  return {
    get running() { return running; },
    get paused() { return state.paused; },
    get hidden() { return state.hidden; },
    get focused() { return state.focused; },
    get dialogOpen() { return state.dialogOpen; },
    get state() { return { ...state }; },
    setPaused(v) { return apply({ paused: !!v }); },
    setHidden(v) { return apply({ hidden: !!v }); },
    setFocused(v) { return apply({ focused: !!v }); },
    setDialogOpen(v) { return apply({ dialogOpen: !!v }); }
  };
}

export function createQualityGovernor({ initial = 1, promoteAfter = 4, baseCooldown = 8, maxCooldown = 60 } = {}) {
  let quality = initial, qGood = 0, cooldown = 0, failed = 0, pending = false;
  return {
    get quality() { return quality; },
    get cooldown() { return cooldown; },
    get failedPromotions() { return failed; },
    get pendingPromotion() { return pending; },
    evaluate(fps, seconds) {
      if (cooldown > 0) cooldown = Math.max(0, cooldown - seconds);
      if (fps < 24 && quality > 0) {
        quality--;
        qGood = 0;
        if (pending) {
          failed++;
          pending = false;
          cooldown = Math.min(maxCooldown, baseCooldown * Math.pow(2, failed - 1));
        }
        return { action: "demote", quality, cooldown };
      }
      if (fps > 48 && quality < 2 && cooldown <= 0) {
        qGood += seconds;
        if (qGood >= promoteAfter) {
          quality++;
          qGood = 0;
          pending = true;
          return { action: "promote", quality, cooldown };
        }
        return { action: "wait", quality, cooldown };
      }
      qGood = 0;
      return { action: "none", quality, cooldown };
    }
  };
}
