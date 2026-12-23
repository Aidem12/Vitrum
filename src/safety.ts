import { toaster } from "@decky/api";
import { Component, ReactNode, useEffect, useState } from "react";
import { settings } from "./settings";
import { strings } from "./i18n";
import { REST_MS, Strikes } from "./strikes";

// Safe mode. Each piece of Vitrum (the top bar, the menus, the pages, the notifications) reports its failures
// here. With safe mode on, a piece that fails rests for a moment, with Steam's own interface in its place, and
// comes back by itself; if it fails again it stays off for the rest of the session and one quiet notice says
// so. With it off, the piece keeps trying, and is only switched off if it keeps failing (see strikes.ts).

export type Feature = "topbar" | "menus" | "pages" | "toasts";

const off = new Set<Feature>();
const strikes = new Map<Feature, Strikes>();
const resting = new Map<Feature, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function changed() {
  for (const listener of [...listeners]) {
    try { listener(); } catch { /* a closed view */ }
  }
}

function rest(feature: Feature) {
  off.add(feature);
  resting.set(feature, setTimeout(() => {
    resting.delete(feature);
    off.delete(feature);
    changed();
  }, REST_MS));
  changed();
}

function switchOff(feature: Feature) {
  off.add(feature);
  changed();
  try {
    const t = strings();
    toaster.toast({ title: "Vitrum", body: t.restored, duration: 4000, playSound: false });
  } catch {
    // No notices available.
  }
}

function wake() {
  for (const timer of resting.values()) clearTimeout(timer);
  resting.clear();
  strikes.clear();
  off.clear();
}

export const safety = {
  failed(feature: Feature, error: unknown) {
    console.error(`[Vitrum] ${feature} failed`, error);
    // Already off: what is still finishing does not count again.
    if (off.has(feature)) return;
    const count = strikes.get(feature) ?? new Strikes();
    strikes.set(feature, count);
    const verdict = count.add(Date.now(), settings().safe_mode);
    if (verdict === "rest") rest(feature);
    if (verdict === "off") switchOff(feature);
  },
  isOff(feature: Feature) { return off.has(feature); },
  /** Tries every switched-off piece again (from the panel). */
  retry() {
    wake();
    changed();
  },
  /** Vitrum is leaving: nothing comes back by itself any more. */
  stop() { wake(); },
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

const REDRAW_MS = 5000;

/**
 * Around everything Vitrum draws: a failure while drawing leaves that piece empty (and Steam's own in its place)
 * instead of taking Steam's screen down with it. It is drawn again a little later unless safe mode took it out.
 */
export class Guard extends Component<{ feature: Feature; onBroken?: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  private timer: ReturnType<typeof setTimeout> | undefined;
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) {
    try { this.props.onBroken?.(); } catch { /* window gone */ }
    safety.failed(this.props.feature, error);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setState({ broken: false }), REDRAW_MS);
  }
  componentWillUnmount() { clearTimeout(this.timer); }
  render() { return this.state.broken ? null : this.props.children; }
}
