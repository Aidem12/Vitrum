import { useEffect, useState } from "react";
import { Settings, SettingsChanges, getSettings, setSettings } from "./api";
import { complete } from "./shape";

export const DEFAULTS: Settings = {
  enabled: true,
  safe_mode: true,
  auto_contrast: true,
  battery_percent: true,
  battery_inside: false,
  glass_settings: false,
  toasts: true,
  transitions: true,
  menus: true,
  pages: true,
  quick_start: false,
  quiet_friends: true,
  hide_main: [],
  hide_quick: [],
  quick_plugins: [],
  main_plugins: [],
  order_main: [],
  order_quick: [],
  top: { clock: true, date: true, battery: true, wifi: true, waves: true, game: true, avatar: false },
};

let current: Settings = DEFAULTS;
const listeners = new Set<() => void>();

function publish(next: Settings) {
  current = next;
  for (const listener of [...listeners]) {
    try { listener(); } catch { /* a closed view */ }
  }
}

export function settings(): Settings { return current; }

const LOAD_TRIES = 90;
const LOAD_WAIT_MS = 2000;
const LOAD_LIMIT_MS = 4000;
let loaded = false;
let stopped = false;
// Each change made from the panel; only the answer to the last one counts.
let changes = 0;

function within<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>(resolve => setTimeout(() => resolve(null), ms))]);
}

/**
 * Reads the saved settings. At boot Decky's connection to Vitrum's backend can still be opening, and a call
 * made then may never answer, so each read has a time limit and is tried again (for up to three minutes)
 * until one answers. A late answer still counts.
 */
export async function loadSettings() {
  stopped = false;
  for (let attempt = 0; attempt < LOAD_TRIES && !loaded && !stopped; attempt++) {
    try {
      const value = await within(getSettings().then(answer => {
        if (answer && !loaded) {
          loaded = true;
          publish(complete(answer, DEFAULTS));
        }
        return answer;
      }), LOAD_LIMIT_MS);
      if (value || loaded) return;
    } catch {
      // Not ready yet.
    }
    await new Promise(resolve => setTimeout(resolve, LOAD_WAIT_MS));
  }
}

/** Vitrum is leaving: the settings are not asked for again. */
export function stopLoading() { stopped = true; }

/**
 * Shown at once, then confirmed (or corrected) by what the backend saved. Pressing several switches quickly, the
 * answer to an earlier one must not undo a later one for a moment: only the last answer is shown.
 */
export async function updateSettings(change: SettingsChanges) {
  const turn = ++changes;
  publish({ ...current, ...change, top: { ...current.top, ...(change.top ?? {}) } });
  try {
    const saved = await setSettings(change);
    if (saved) {
      loaded = true;
      if (turn === changes) publish(complete(saved, current));
    }
  } catch {
    // Kept for this session.
  }
}

export function useSettings(): Settings {
  const [, setTick] = useState(0);
  const drawn = current;
  useEffect(() => {
    const listener = () => setTick(tick => tick + 1);
    listeners.add(listener);
    // The saved settings can arrive after the first drawing and before this: without this look they were missed.
    if (current !== drawn) listener();
    return () => { listeners.delete(listener); };
  }, []);
  return current;
}
