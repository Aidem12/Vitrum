import { useEffect } from "react";
import { safety } from "./safety";
import { useSettings } from "./settings";
import { modules, pick, placeSheet, removeSheet, rule, rules, toastDocument } from "./steam";

// Steam's notifications (a finished download, an achievement, a message, a plugin's notice), in the small window
// Steam lays over everything, games included: a floating glass card like Vitrum's menus. Steam decides when each one
// comes, how long it stays and what pressing it does; only its look and the way it moves change.
//
// That window shows nothing but the notice, so a blur in it has nothing to blur: the card is a deep translucent
// tint instead, dark enough to read over a bright game.

const KEY = "toasts";
const CHECK_MS = 3000;
// Without the notifications' window the search goes through Steam's whole interface: no need to insist.
const SEARCH_MS = 15_000;
const CARD = "rgba(26, 28, 33, .9)";
const INK = "#eceef2";
const GLIDE = "cubic-bezier(.16, 1, .3, 1)";
// Between the card and the screen's edge.
const EDGE = 12;

export function toastsCss(): string {
  const popup = modules("GamepadToastPopup", "PositionLeft");
  const place = pick(popup, "GamepadToastPopup");
  const left = pick(popup, "PositionLeft");
  if (!place) return "";
  return [
    // Steam slides a notice in from the edge and fades it out. The names of those two movements are replaced and
    // their times stay Steam's, so a notice still leaves exactly when Steam says.
    rule([place], p => `${p} > * { animation-name: amv-toast-in, amv-toast-out !important; animation-duration: .5s, .3s !important;
      animation-timing-function: ${GLIDE}, ease-in !important; }
    @keyframes amv-toast-in { from { opacity: 0; transform: translateX(var(--amv-toast-from, 48px)) scale(.96); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }
    @keyframes amv-toast-out { from { opacity: 1; } to { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { ${p} { --amv-toast-from: 0px !important; } }`),
    rule([place, left], (p, l) => `${p}${l} { --amv-toast-from: -48px; }`),
    rules(modules("ShortTemplate", "ShortLogoDimensions", "Header", "Body"), c => {
      const card = `${place} .${c.ShortTemplate}`;
      return `${card} { background: ${CARD} !important; border-radius: 14px !important; box-sizing: border-box !important;
      width: ${300 - EDGE}px !important; min-height: 46px; margin-right: ${EDGE}px; overflow: hidden;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14), 0 6px 16px rgba(0, 0, 0, .4) !important; }
    ${card}:is(:hover, .gpfocus) { background: rgba(48, 51, 58, .94) !important; }
    ${left ? `${place}${left} .${c.ShortTemplate} { margin-right: 0; margin-left: ${EDGE}px; }` : ""}
    /* The picture sits inside the card with corners of its own (it may be built of layers bigger than itself). */
    ${card} .${c.ShortLogoDimensions} { width: 32px !important; height: 32px !important; margin: 0 0 0 7px !important; border-radius: 9px !important;
      overflow: hidden !important; position: relative; }
    ${card} .${c.ShortLogoDimensions} img { border-radius: 0 !important; box-shadow: none !important; }
    ${card} .${c.ShortLogoDimensions} > img { width: 100% !important; height: 100% !important; object-fit: cover; }
    /* A friend's picture comes with a line saying whether they are playing or online: a short one, beside it and apart. */
    ${c.AvatarStatus ? `${card} > .${c.AvatarStatus} { flex: none; align-self: center !important; width: 3px !important; height: 24px !important; margin-inline-start: 6px !important;
      border-radius: 2px !important; box-shadow: none !important; }
    ${card} > .${c.AvatarStatus} + * { margin-inline-start: 9px !important; }` : ""}
    ${c.Title ? `${card} .${c.Title} { color: rgba(255, 255, 255, .62) !important; font-weight: 600 !important; }` : ""}
    ${c.Icon ? `${card} .${c.Icon} { color: rgba(255, 255, 255, .62) !important; margin-inline-end: 6px !important; }` : ""}
    ${card} .${c.Body} { color: #fff !important; font-weight: 500 !important; }
    ${c.Count ? `${card} .${c.Count} { background: rgba(255, 255, 255, .2) !important; }` : ""}`;
    }),
    // Battery low and disk almost full: Steam's small yellow tags with black words. The same dark card, with the
    // warning's colour kept for its icon and its edge. Steam cuts the longer one short: it gets smaller words and more room.
    rules(modules("LowBattery", "LowDiskSpace", "ReallyLow", "Text"), c => {
      const card = `${place} > :is(.${c.LowBattery}, .${c.LowDiskSpace})`;
      return `${card} { --amv-warn: #ffc93c; background: ${CARD} !important; color: #fff !important; border-radius: 12px !important; box-sizing: border-box;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--amv-warn) 55%, transparent) !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 600 !important;
      padding: 0 9px !important; }
    ${card}.${c.ReallyLow} { --amv-warn: #ff6a55; }
    ${place} > .${c.LowDiskSpace} { font-size: 9px !important; margin-inline-start: -14px; padding: 0 8px !important; }
    ${card} > .${c.Text} { flex: 0 1 auto !important; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    ${card} > svg { color: var(--amv-warn) !important; margin-inline-end: 6px !important; }
    ${card} > svg path { fill: currentColor !important; }`;
    }),
    // An achievement's progress: white like Vitrum's sliders instead of Steam's blue.
    rules(modules("ProgressBar", "Percent"), c => `${place} .${c.ProgressBar} { background: rgba(255, 255, 255, .18) !important; height: 5px !important; margin-top: 5px; }
    ${place} .${c.ProgressBar} .${c.Percent} { background: ${INK} !important; }`),
  ].filter(Boolean).join("\n");
}

let sheet = "";

/** Keeps the notifications dressed while `on`. */
export function useToasts(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let placed: Document | null = null;
    let next = 0;
    const check = () => {
      try {
        if (!placed?.defaultView) {
          placed = null;
          if (Date.now() < next) return;
          next = Date.now() + SEARCH_MS;
          placed = toastDocument();
        }
        sheet = sheet || toastsCss();
        if (placed && sheet) placeSheet(placed, KEY, sheet);
      } catch (error) {
        safety.failed("toasts", error);
      }
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      removeSheet(placed, KEY);
    };
  }, [on]);
}

/** A Decky global component that draws nothing: it only keeps the notifications dressed. */
export function Toasts() {
  const settings = useSettings();
  const off = safety.useOff("toasts");
  useToasts(settings.enabled && settings.toasts && !off);
  return null;
}
