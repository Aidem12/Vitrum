import { toaster } from "@decky/api";
import { useEffect, useState } from "react";
import { settings } from "./settings";
import { strings } from "./i18n";

// Safe mode. Each piece of Vitrum (the top bar, the menus, the pages) reports its failures here.
// With safe mode on, a piece that fails is switched off for the rest of the session and Steam's own
// interface comes back in its place; one quiet notice says so. With it off, the piece keeps trying,
// and is only switched off if it keeps failing (several times in a minute).

export type Feature = "topbar" | "menus" | "pages";

const RETRIES = 5;
const WINDOW_MS = 60_000;
const off = new Set<Feature>();
const failures = new Map<Feature, number[]>();
const listeners = new Set<() => void>();

function changed() {
  for (const listener of [...listeners]) {
    try { listener(); } catch { /* a closed view */ }
  }
}

function switchOff(feature: Feature) {
  if (off.has(feature)) return;
  off.add(feature);
  changed();
  try {
    const t = strings();
    toaster.toast({ title: "Vitrum", body: t.restored, duration: 4000, playSound: false });
  } catch {
    // No notices available.
  }
}

export const safety = {
  failed(feature: Feature, error: unknown) {
    console.error(`[Vitrum] ${feature} failed`, error);
    if (settings().safe_mode) { switchOff(feature); return; }
    const now = Date.now();
    const recent = (failures.get(feature) ?? []).filter(time => now - time < WINDOW_MS);
    recent.push(now);
    failures.set(feature, recent);
    if (recent.length >= RETRIES) switchOff(feature);
  },
  isOff(feature: Feature) { return off.has(feature); },
  /** Tries every switched-off piece again (from the panel). */
  retry() {
    off.clear();
    failures.clear();
    changed();
  },
  anyOff() { return off.size > 0; },
  useOff(feature: Feature): boolean {
    const [, setTick] = useState(0);
    const drawn = off.has(feature);
    useEffect(() => {
      const listener = () => setTick(tick => tick + 1);
      listeners.add(listener);
      if (off.has(feature) !== drawn) listener();
      return () => { listeners.delete(listener); };
    }, []);
    return off.has(feature);
  },
};
