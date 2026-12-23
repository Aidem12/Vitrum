import { classMap, findSP, getGamepadNavigationTrees, getReactRoot } from "@decky/ui";
import { KNOWN } from "./known";

// Reaching Steam's interface by the readable names of its styles (Menu, Item, Clock, BatteryIcon…).
//
// Steam builds its styles under short hashed names. Up to late 2026 the readable names behind them still
// lived in Steam's own style modules, which Decky collects in `classMap`. Since Steam's new build (Steam
// 11255874 and later) most of those modules are gone from the running code: each hashed name is a loose
// constant, and only a few modules keep their readable names. The hashed names themselves no longer change
// from one Steam version to the next (Decky's tables, made for one version, match later ones).
//
// So Vitrum looks a readable name up in three places, all read live:
// - `classMap`, the modules Steam still ships with their names;
// - Decky's own name tables (`quickAccessMenuClasses`, `mainMenuAppRunningClasses`…), which Decky keeps
//   up to date for each Steam version;
// - Vitrum's own table (known.ts) for what neither has: the top bar, the home screen and a few loose names.
// If a name is in none of them, or Steam drops the element, no rule is written and that part of Steam
// keeps its own look.
//
// Steam sometimes ships the same styles twice under different hashed names (the menu does), so every
// rule is written once per matching module.

export const ROOT = "data-amv-root";
const MARKS = ["data-amv-entry", "data-amv-hidden", "data-amv-logo", "data-amv-running", "data-amv-ingame", "data-amv-motion", "data-amv-library",
  "data-amv-volume-ink", "data-amv-bar-elsewhere"];

// Values Vitrum sets on them.
const VALUES = ["--amv-logo", "--amv-room"];

export type ClassModule = Record<string, string>;

type Tables = Record<string, ClassModule>;

/** Decky's name tables (every `…Classes` object it exports), by their name. */
function deckyTables(): Tables {
  const tables: Tables = {};
  try {
    const decky = (globalThis as unknown as { DFL?: Record<string, unknown> }).DFL ?? {};
    for (const [name, value] of Object.entries(decky)) {
      if (!name.endsWith("Classes") || !value || typeof value !== "object") continue;
      const entries = Object.entries(value as Record<string, unknown>).filter(([, hashed]) => typeof hashed === "string" && hashed);
      if (entries.length) tables[name] = Object.fromEntries(entries) as ClassModule;
    }
  } catch { /* an older Decky without tables */ }
  return tables;
}

/** A table value can hold more than one class ("a b"): as a selector part that is ".a.b". */
function single(module: ClassModule): ClassModule {
  const out: ClassModule = {};
  for (const [name, hashed] of Object.entries(module)) {
    if (typeof hashed === "string" && hashed.trim()) out[name] = hashed.trim().split(/\s+/).join(".");
  }
  return out;
}

let pool: ClassModule[] = [];

function everyModule(): ClassModule[] {
  if (pool.length) return pool;
  try {
    const tables = deckyTables();
    const own = KNOWN.map(entry => ({ ...(entry.extends ? tables[entry.extends] : undefined), ...entry.classes }));
    pool = [...(classMap ?? []), ...own, ...Object.values(tables)].filter(Boolean).map(single);
  } catch {
    pool = [];
  }
  return pool;
}

const found = new Map<string, ClassModule[]>();

/** Every Steam style module that has all of `keys` (looked up once: the modules do not change while Steam runs). */
export function modules(...keys: string[]): ClassModule[] {
  try {
    const id = keys.join();
    const known = found.get(id);
    if (known) return known;
    const all = everyModule();
    const list = all.filter(module => keys.every(key => typeof module[key] === "string"));
    if (all.length) found.set(id, list);
    return list;
  } catch {
    return [];
  }
}

/**
 * One copy of a rule for each module (and nothing when there is none). A module Vitrum completes and Decky's
 * own table often give the same rule: it is written once.
 */
export function rules(list: ClassModule[], rule: (classes: ClassModule) => string): string {
  return [...new Set(list.map(rule))].join("\n");
}

/**
 * A selector matching `key` in any of the modules (`:is(.a, .b)` when Steam ships it twice), or null
 * when no module has it: a rule built from a null selector is left out.
 */
export function pick(list: ClassModule[], key: string): string | null {
  const names = [...new Set(list.map(module => module[key]).filter(Boolean))];
  if (!names.length) return null;
  return names.length === 1 ? `.${names[0]}` : `:is(${names.map(name => `.${name}`).join(", ")})`;
}

/**
 * Any of the hashed names the modules give for `key`, each one on its own (`:is(.a, .b)`), or null. Decky's
 * tables sometimes join the names of two copies of a module under one key ("a b"), while an element on screen
 * carries only one of them.
 */
export function anyName(list: ClassModule[], key: string): string | null {
  const names = new Set<string>();
  for (const module of list) {
    for (const name of (module[key] ?? "").split(".")) if (name) names.add(name);
  }
  if (!names.size) return null;
  return names.size === 1 ? `.${[...names][0]}` : `:is(${[...names].map(name => `.${name}`).join(", ")})`;
}

/** `build` with the selectors, or nothing if one of them is missing. */
export function rule(selectors: Array<string | null>, build: (...found: string[]) => string): string {
  return selectors.every(Boolean) ? build(...(selectors as string[])) : "";
}

/** The main Steam window (home, library, game pages, top bar). */
export function mainDocument(): Document | null {
  try { return findSP()?.document ?? null; } catch { return null; }
}

// The STEAM menu and the Quick Access menu are windows of their own. Each one registers a gamepad
// navigation tree under a fixed id; its element leads to that window's document.
export const MAIN_MENU = "MainNavMenuContainer";
export const QUICK_ACCESS = "QuickAccess-NA";

export function windowDocument(id: string): Document | null {
  try {
    const trees = getGamepadNavigationTrees() as Array<{ m_ID?: string; Root?: { Element?: Element } }> | undefined;
    return trees?.find(tree => tree?.m_ID === id)?.Root?.Element?.ownerDocument ?? null;
  } catch {
    return null;
  }
}

type Fiber = { tag?: number; child?: Fiber | null; sibling?: Fiber | null; stateNode?: { containerInfo?: Node } | null };
// React's own number for "drawn into another place" (a portal), stable since it exists.
const PORTAL = 4;
const TOAST_WINDOW = "notificationtoasts";
const MAX_FIBERS = 40_000;
let toasts: Document | null = null;

/**
 * The window of Steam's notifications. It is in none of Steam's lists of windows and takes no gamepad, so it is
 * found through React, as the place a part of Steam's interface is drawn into, and remembered while it lives.
 */
export function toastDocument(): Document | null {
  if (toasts?.defaultView) return toasts;
  toasts = null;
  try {
    const root = document.getElementById("root");
    const stack: Fiber[] = root ? [getReactRoot(root) as unknown as Fiber].filter(Boolean) : [];
    for (let seen = 0; stack.length && seen < MAX_FIBERS; seen++) {
      const fiber = stack.pop()!;
      const place = fiber.tag === PORTAL ? fiber.stateNode?.containerInfo?.ownerDocument : null;
      if (place?.title?.startsWith(TOAST_WINDOW)) return (toasts = place);
      if (fiber.sibling) stack.push(fiber.sibling);
      if (fiber.child) stack.push(fiber.child);
    }
  } catch { /* another React, or no page yet */ }
  return null;
}

/** Puts or takes a mark on one of Steam's elements, touching the page only when that changes something. */
export function flag(element: Element | null | undefined, name: string, on: boolean) {
  if (!element || element.hasAttribute(name) === on) return;
  if (on) element.setAttribute(name, "");
  else element.removeAttribute(name);
}

/** Puts (or updates) Vitrum's style sheet `key` in a window. */
export function placeSheet(document: Document, key: string, css: string) {
  const head = document.head ?? document.documentElement;
  let sheet = head.querySelector(`style[${ROOT}="${key}"]`) as HTMLStyleElement | null;
  if (!sheet) {
    sheet = document.createElement("style");
    sheet.setAttribute(ROOT, key);
    head.appendChild(sheet);
  }
  if (sheet.textContent !== css) sheet.textContent = css;
}

export function removeSheet(document: Document | null | undefined, key: string) {
  try { document?.querySelectorAll(`style[${ROOT}="${key}"]`).forEach(sheet => sheet.remove()); } catch { /* window gone */ }
}

/** Everything Vitrum added to every window goes away (used when the plugin stops). */
export function removeEverything() {
  for (const document of [mainDocument(), windowDocument(MAIN_MENU), windowDocument(QUICK_ACCESS), toastDocument()]) {
    try {
      document?.querySelectorAll(`[${ROOT}]`).forEach(element => element.remove());
      // Marks Vitrum leaves on Steam's own elements.
      for (const mark of MARKS) {
        document?.querySelectorAll(`[${mark}]`).forEach(element => element.removeAttribute(mark));
      }
      document?.querySelectorAll(`[style*="--amv-"]`).forEach(element => {
        for (const name of VALUES) (element as HTMLElement).style.removeProperty(name);
      });
    } catch { /* window gone */ }
  }
}
