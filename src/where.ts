import { Router } from "@decky/ui";

// Which page Steam's main window is on. Steam's own history says so the moment it changes, so nothing has to keep
// asking; a slow look stays behind it for a Steam that rebuilds its window (and its history with it).

type History = { location?: { pathname?: string }; listen?(listener: () => void): () => void };
type Windows = { WindowStore?: { GamepadUIMainWindowInstance?: { m_history?: History } } };
const LOOK_MS = 2000;
export const HOME = "/library/home";

function history(): History | undefined {
  try { return (Router as unknown as Windows).WindowStore?.GamepadUIMainWindowInstance?.m_history; } catch { return undefined; }
}

export function currentPath(): string {
  return history()?.location?.pathname ?? "";
}

/** The game itself is in front (not only running behind Steam's pages). */
export function gameInFront(): boolean {
  return currentPath().startsWith("/apprunning");
}

/** Calls `listener` now and each time the page changes; returns how to stop. */
export function followPath(listener: (path: string) => void): () => void {
  let followed: History | undefined;
  let stop: (() => void) | undefined;
  let last: string | null = null;
  const release = () => {
    try { stop?.(); } catch { /* already gone */ }
    stop = undefined;
  };
  const look = () => {
    const now = history();
    if (now && now !== followed) {
      release();
      followed = now;
      try { stop = now.listen?.(look); } catch { /* an older Steam: the timer is enough */ }
    }
    const path = currentPath();
    if (path === last) return;
    last = path;
    listener(path);
  };
  look();
  const timer = setInterval(look, LOOK_MS);
  return () => {
    clearInterval(timer);
    release();
  };
}
