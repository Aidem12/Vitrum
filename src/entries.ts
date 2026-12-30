import { getGamepadNavigationTrees } from "@decky/ui";
import { useEffect } from "react";
import { safety } from "./safety";
import { MAIN_MENU, QUICK_ACCESS, modules, placeSheet, removeSheet, windowDocument } from "./steam";

// Hiding entries of the STEAM menu and of the Quick Access menu.
//
// Each entry gets a stable name: the STEAM menu's entries carry Steam's own internal key (home,
// library, store…), the Quick Access tabs their fixed id (quickaccess_tab_4…). Neither depends on the
// language or on hashed class names. A hidden entry is marked, the mark hides it, and the gamepad skips
// it: Steam asks every navigation node whether it can take focus, and Vitrum answers "no" for a node inside
// a marked entry (the question is wrapped while Vitrum runs and given back untouched when it stops). The
// running game and Decky's own tab are never hidden, so Vitrum can always be reached to undo it.

export const HIDDEN = "data-amv-hidden";
const ENTRY = "data-amv-entry";

export const MAIN_ENTRIES = ["home", "library", "store", "chat", "media", "downloads", "settings", "power"] as const;
export const QUICK_ENTRIES = ["0", "3", "4", "5", "7", "6"] as const;
const DECKY_TAB = "999";
const TAB_PREFIX = "quickaccess_tab_";

const KEY = "entries";
const HIDE_CSS = `[${HIDDEN}] { display: none !important; }`;

type NavNode = { m_element?: Element | null };
type GetFocusable = (this: NavNode, ...rest: unknown[]) => string;

let guarded: { proto: { GetFocusable: GetFocusable }; original: GetFocusable; wrapper: GetFocusable } | null = null;
let skipping = false;

/** From now on the gamepad skips nodes inside a hidden entry. */
function guardFocus(): boolean {
  if (guarded) return true;
  const trees = getGamepadNavigationTrees() as Array<{ m_Root?: object }> | undefined;
  const root = trees?.find(tree => tree?.m_Root)?.m_Root;
  const proto = root && Object.getPrototypeOf(root);
  const original = proto?.GetFocusable as GetFocusable | undefined;
  if (!proto || typeof original !== "function") return false;
  const wrapper: GetFocusable = function (this: NavNode, ...rest: unknown[]) {
    if (skipping) {
      try { if (this.m_element?.closest?.(`[${HIDDEN}]`)) return "none"; } catch { /* a node without a page */ }
    }
    return original.apply(this, rest);
  };
  proto.GetFocusable = wrapper;
  guarded = { proto, original, wrapper };
  return true;
}

/** Gives Steam its question back (or, if another plugin wrapped it after Vitrum, just stops answering). */
export function releaseFocus() {
  skipping = false;
  if (!guarded) return;
  if (guarded.proto.GetFocusable === guarded.wrapper) guarded.proto.GetFocusable = guarded.original;
  guarded = null;
}

/** Steam's own key for a STEAM menu entry (null for the running game, whose key is its app id). */
function mainKey(element: Element): string | null {
  const name = Object.keys(element).find(key => key.startsWith("__reactFiber"));
  let fiber = name ? (element as unknown as Record<string, { key?: unknown; return?: unknown }>)[name] : undefined;
  for (let depth = 0; fiber && depth < 4; depth++) {
    if (fiber.key != null) {
      const key = String(fiber.key);
      return /^[a-z][a-z0-9_]{0,23}$/.test(key) ? key : null;
    }
    fiber = fiber.return as typeof fiber;
  }
  return null;
}

function mark(element: Element, key: string, hidden: Set<string>) {
  if (element.getAttribute(ENTRY) !== key) element.setAttribute(ENTRY, key);
  const hide = hidden.has(key);
  if (hide !== element.hasAttribute(HIDDEN)) {
    if (hide) element.setAttribute(HIDDEN, "");
    else element.removeAttribute(HIDDEN);
  }
}

function markMain(document: Document, hidden: Set<string>) {
  const outer = modules("ItemOuter", "ActiveDot").map(module => `.${module.ItemOuter}`).join(", ");
  if (!outer) return;
  document.querySelectorAll(outer).forEach(element => {
    const key = mainKey(element);
    if (key) mark(element, key, hidden);
  });
}

function markQuick(document: Document, hidden: Set<string>) {
  document.querySelectorAll(`[id^="${TAB_PREFIX}"]`).forEach(element => {
    const key = element.id.slice(TAB_PREFIX.length);
    if (key && key !== DECKY_TAB) mark(element, key, hidden);
  });
}

function unmark(document: Document) {
  try {
    document.querySelectorAll(`[${ENTRY}], [${HIDDEN}]`).forEach(element => {
      element.removeAttribute(ENTRY);
      element.removeAttribute(HIDDEN);
    });
  } catch { /* window gone */ }
}

/** Keeps the chosen entries hidden in both menus while `on`; shows them all again when it stops. */
export function useEntries(on: boolean, hideMain: string[], hideQuick: string[]) {
  const mainList = hideMain.join(",");
  const quickList = hideQuick.join(",");
  useEffect(() => {
    // Nothing chosen: nothing to watch in either menu.
    if (!on || (!mainList && !quickList)) return;
    const main = new Set(mainList ? mainList.split(",") : []);
    const quick = new Set(quickList ? quickList.split(",").filter(key => key !== DECKY_TAB) : []);
    const watched = new Map<Document, MutationObserver>();
    const places: Array<[string, (document: Document) => void]> = [
      [MAIN_MENU, document => markMain(document, main)],
      [QUICK_ACCESS, document => markQuick(document, quick)],
    ];
    let pending = false;
    // A look asked for just before Vitrum stops must not hide the entries again after they were given back.
    let stopped = false;
    const check = () => {
      pending = false;
      if (stopped) return;
      try {
        skipping = (main.size > 0 || quick.size > 0) && guardFocus();
        for (const [id, place] of places) {
          const document = windowDocument(id);
          if (!document?.body) continue;
          placeSheet(document, KEY, HIDE_CSS);
          place(document);
          if (!watched.has(document)) {
            // Steam rebuilds entries as the menus open; they are marked again right away.
            const observer = new MutationObserver(() => {
              if (pending) return;
              pending = true;
              setTimeout(check, 50);
            });
            observer.observe(document.body, { childList: true, subtree: true });
            watched.set(document, observer);
          }
        }
      } catch (error) {
        safety.failed("menus", error);
      }
    };
    check();
    const timer = setInterval(check, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
      for (const [document, observer] of watched) {
        observer.disconnect();
        unmark(document);
        removeSheet(document, KEY);
      }
      releaseFocus();
    };
  }, [on, mainList, quickList]);
}
