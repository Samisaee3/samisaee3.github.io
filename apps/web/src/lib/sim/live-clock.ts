// Live clock: the sim follows real time (1 sim hour per real hour) and catches up on the hours that passed while the
// page was closed. The setting is per workspace and per browser (localStorage), not part of the workspace itself, so the
// engine stays deterministic. Added in this fork, 2026-12-25.

const HOUR = 3_600_000;
/** Hours caught up in one go. After a longer absence the clock continues from there instead of simulating months. */
export const MAX_CATCH_UP_HOURS = 24 * 30;

export interface LiveAnchor {
  /** Real time (ms) when the anchor was set. */
  real: number;
  /** Sim time (ms) at that moment. */
  sim: number;
}

/** Whole sim hours to run now. `reanchor` says the anchor no longer fits (fast-forwarded by hand, or a very long absence). */
export function liveStep(a: LiveAnchor, realNow: number, simNow: number): { hours: number; reanchor: boolean } {
  const due = Math.floor((realNow - a.real) / HOUR) - Math.round((simNow - a.sim) / HOUR);
  if (due < 0 || realNow < a.real) return { hours: 0, reanchor: true };
  return due > MAX_CATCH_UP_HOURS ? { hours: MAX_CATCH_UP_HOURS, reanchor: true } : { hours: due, reanchor: false };
}

const key = (workspaceId: string) => `paperbid:live:${workspaceId}`;
const listeners = new Set<() => void>();

/** Raw stored value: a stable string, so it can feed useSyncExternalStore. */
export function readLive(workspaceId: string): string | null {
  try {
    return localStorage.getItem(key(workspaceId));
  } catch {
    return null;
  }
}

export function parseLive(raw: string | null): LiveAnchor | null {
  try {
    const a = JSON.parse(raw ?? "null") as LiveAnchor | null;
    return a && Number.isFinite(a.real) && Number.isFinite(a.sim) ? a : null;
  } catch {
    return null;
  }
}

export function writeLive(workspaceId: string, a: LiveAnchor | null) {
  try {
    if (a) localStorage.setItem(key(workspaceId), JSON.stringify(a));
    else localStorage.removeItem(key(workspaceId));
  } catch {
    /* private window: the live clock just stays off */
  }
  listeners.forEach((l) => l());
}

export function subscribeLive(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}
