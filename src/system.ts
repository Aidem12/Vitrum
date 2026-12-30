import { useEffect, useState } from "react";
import { sameMinute, untilNextLook } from "./minute";

// Battery, network and clock, read from Steam. Every call is optional: a Steam without one of them
// leaves that piece empty instead of failing.

type Unregister = { unregister: () => void } | undefined;

type SteamSystem = {
  RegisterForBatteryStateChanges?: (callback: (state: {
    bHasBattery: boolean; eACState: number; flLevel: number; nSecondsRemaining: number;
  }) => void) => Unregister;
  Network?: {
    RegisterForConnectivityTestChanges?: (callback: (test: { eConnectivityTestResult: number }) => void) => Unregister;
  };
};

function steamSystem(): SteamSystem | undefined {
  return (globalThis as unknown as { SteamClient?: { System?: SteamSystem } }).SteamClient?.System;
}

function release(handle: Unregister) {
  try { handle?.unregister(); } catch { /* already gone */ }
}

export type Battery = { level: number; charging: boolean; seconds: number };

const AC_CONNECTED = 2;
export const LOW_BATTERY = .15;

export function useBattery(): Battery | null {
  const [battery, setBattery] = useState<Battery | null>(null);
  useEffect(() => {
    let handle: Unregister;
    try {
      handle = steamSystem()?.RegisterForBatteryStateChanges?.(state => {
        if (!state?.bHasBattery || !Number.isFinite(state.flLevel)) { setBattery(null); return; }
        setBattery({
          level: Math.min(1, Math.max(0, state.flLevel)),
          charging: state.eACState === AC_CONNECTED,
          seconds: Number.isFinite(state.nSecondsRemaining) ? Math.max(0, state.nSecondsRemaining) : 0,
        });
      });
    } catch {
      // No battery information: the battery stays hidden.
    }
    return () => release(handle);
  }, []);
  return battery;
}

const CONNECTED = 1;
const CAPTIVE_PORTAL = 2;

/** true while there is a network; Wi-Fi off or no connection hides the icon. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine !== false);
  useEffect(() => {
    const onChange = () => setOnline(navigator.onLine !== false);
    window.addEventListener?.("online", onChange);
    window.addEventListener?.("offline", onChange);
    let handle: Unregister;
    try {
      handle = steamSystem()?.Network?.RegisterForConnectivityTestChanges?.(test => {
        const result = test?.eConnectivityTestResult;
        if (result === CONNECTED || result === CAPTIVE_PORTAL) setOnline(true);
        else if (typeof result === "number" && result > CAPTIVE_PORTAL) setOnline(false);
      });
    } catch {
      // The browser's own online state is used alone.
    }
    return () => {
      window.removeEventListener?.("online", onChange);
      window.removeEventListener?.("offline", onChange);
      release(handle);
    };
  }, []);
  return online;
}

/** The time, drawn again on the minute (and right after waking from suspension, see minute.ts). */
export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const date = new Date();
      setNow(shown => sameMinute(shown, date) ? shown : date);
      timer = setTimeout(tick, untilNextLook(date));
    };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return now;
}

/** "mar 16": the short weekday and the day, in Steam's language. */
export function formatDate(date: Date): string {
  try {
    return date.toLocaleDateString(navigator.language || [], { weekday: "short", day: "numeric" }).replace(/[,.]/g, "");
  } catch {
    return String(date.getDate());
  }
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** "2 h 15 min" / "45 min" */
export function formatRemaining(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
