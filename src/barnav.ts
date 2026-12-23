import { useEffect } from "react";
import { safety } from "./safety";
import { ELSEWHERE } from "./native";
import { MAIN_MENU, QUICK_ACCESS, mainDocument, modules, pick, windowDocument } from "./steam";

// The top bar with the D-pad. On home, Up from the row of games goes to Vitrum's bar (the song first) instead
// of Steam's hidden search; Left and Right move along every button in the bar (the song, Steam's own
// buttons such as the system update, the download, the running game, notifications, Wi-Fi, battery), A
// presses the chosen one, and Down or B go back to the games.
//
// On every other page, and in the side menus' own bars over a game, Up leads to Steam's bar, whose buttons Vitrum
// hides but Steam still focuses: the selection vanished there. When Steam's focus lands on one of them, Vitrum
// marks its own button for the same thing (Wi-Fi, battery…) and moves the mark from there. What Steam still shows
// at the bar's start (the library's search, the store's address) keeps Steam's own focus.
//
// The bar is drawn by Vitrum outside Steam's gamepad map, so Vitrum follows the presses itself: Steam sends each
// press to the focused element as a DOM event, and Vitrum listens before it does and takes only the presses it
// handles while the bar is chosen. The focus itself stays where Steam had it.

const UP = 9;
const DOWN = 10;
const LEFT = 11;
const RIGHT = 12;
const OK = 1;
const CANCEL = 2;
const CHECK_MS = 2000;
export const NAV_ATTRIBUTE = "data-amv-nav";
const CHOSEN = "amv-nav-focus";

type Origin = "row" | "header";
let chosen: HTMLElement | null = null;
// Steam may send A (and B) twice, as a button and as "ok"/"cancel": the second one is taken too.
let pressed = 0;
const TWICE_MS = 400;
const recent = () => Date.now() - pressed < TWICE_MS;
let origin: Origin | null = null;
type Selectors = { row: string | null; header: string | null; item: string | null; steam: string | null };
let selectors: Selectors | null = null;

// Steam's buttons and the value of NAV_ATTRIBUTE on Vitrum's button for the same thing.
const TWINS = { WirelessIcon: "wifi", BatteryIcon: "battery", NotificationsIcon: "bell", HeaderDownloadContainer: "download", CurrentUserAvatar: "avatar" };
export const STEAM_BUTTON = "steam-";

function places(): Selectors {
  if (!selectors?.header) {
    const bar = modules("Header", "HeaderItem", "Clock", "Clickable");
    const header = pick(modules("Header", "HeaderItem", "Clock"), "Header");
    const item = pick(bar, "HeaderItem");
    const clickable = pick(bar, "Clickable");
    selectors = {
      row: pick(modules("RecentGamesContainer", "RecentGamesInnerContainer"), "RecentGamesInnerContainer"),
      header,
      item: header && item ? `${header} ${item}` : null,
      // The buttons Steam itself shows in the bar (system update, connection warning, voice chat…).
      steam: header && item && clickable ? `${header} ${item}${clickable}` : null,
    };
  }
  return selectors;
}

function inside(target: EventTarget | null, selector: string | null): boolean {
  const element = target as Element | null;
  return !!selector && !!element?.closest?.(selector);
}

const shown = (element: Element) => { const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; };

/** Steam's buttons that Vitrum has none for (system update, SD card, voice chat…) and leaves in Steam's bar. */
export function steamButtons(document: Document): HTMLElement[] {
  const { steam } = places();
  return steam ? [...document.querySelectorAll<HTMLElement>(steam)].filter(shown) : [];
}

/** What Steam shows at the start of its bar and Vitrum leaves to it: the search, the store's address. */
function steamField(document: Document): HTMLElement | null {
  const { header, item } = places();
  if (!header || !item) return null;
  return [...document.querySelectorAll<HTMLElement>(`${header} .Focusable`)]
    .filter(element => shown(element) && !element.closest(item) && !element.querySelector(".Focusable")).pop() ?? null;
}

/** The bar's buttons that can be seen now, Vitrum's and Steam's own, left to right. */
export function buttons(window: Document): HTMLElement[] {
  // Quick Access's bar over a game is drawn in the main window.
  const document = window.body?.hasAttribute(ELSEWHERE) ? mainDocument() ?? window : window;
  const steam = places().steam;
  return [...document.querySelectorAll<HTMLElement>(`[${NAV_ATTRIBUTE}]${steam ? `, ${steam}` : ""}`)]
    .filter(element => {
      const style = document.defaultView?.getComputedStyle(element.closest(".amv-chip, .amv-bar") ?? element);
      return shown(element) && style?.opacity !== "0" && !element.closest(".amv-leaving");
    })
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
}

function choose(element: HTMLElement | null) {
  chosen?.classList.remove(CHOSEN);
  chosen = element;
  chosen?.classList.add(CHOSEN);
}

function leave() {
  choose(null);
  origin = null;
}

/** While the bar is chosen, A and B belong to it (quick start leaves them alone). */
export function barChosen(): boolean {
  return !!chosen?.isConnected;
}

function take(event: Event) {
  event.stopPropagation();
  event.preventDefault();
}

/** Vitrum's button for the one of Steam's that has the focus (the first of the bar when it has none). */
function twin(target: Element, list: HTMLElement[]): HTMLElement | undefined {
  const { item } = places();
  const button = item ? target.closest<HTMLElement>(item) : null;
  if (button) {
    if (list.includes(button)) return button;
    const place = steamButtons(button.ownerDocument).indexOf(button);
    const named = (name: string) => list.find(element => element.getAttribute(NAV_ATTRIBUTE) === name);
    if (place >= 0) return named(STEAM_BUTTON + place) ?? list[0];
    for (const classes of modules("Header", "HeaderItem", "Clock", "Clickable")) {
      for (const [name, own] of Object.entries(TWINS)) {
        const selector = classes[name] && `.${classes[name]}`;
        if (selector && (button.matches(selector) || button.querySelector(selector))) return named(own) ?? list[0];
      }
    }
  }
  return list[0];
}

/** Steam's focus is on `target`, in its bar: marks Vitrum's button for it. False when Steam shows it itself. */
function adopt(target: Element): boolean {
  const { item } = places();
  if (item && !target.closest(item) && shown(target)) return false;
  const next = twin(target, buttons(target.ownerDocument));
  if (!next) return false;
  origin = "header";
  choose(next);
  return true;
}

/**
 * After a press: where Steam's focus went. A button hidden from the bar cannot take the page's focus, so no
 * focus event tells when Steam moves to it or from it; Steam's own mark (gpfocus) does.
 */
function follow(document: Document) {
  try {
    const { header } = places();
    const focused = header ? document.querySelector(`${header} .gpfocus`) : null;
    if (!focused) { if (origin === "header") leave(); }
    else if (!barChosen()) adopt(focused);
  } catch (error) {
    leave();
    safety.failed("topbar", error);
  }
}
// Steam marks the new place within a frame or two of the press.
const FOLLOW_MS = 40;

function onButton(event: Event) {
  const window = (event.target as Node | null)?.ownerDocument;
  if (window) setTimeout(() => { if (followed.includes(window)) follow(window); }, FOLLOW_MS);
  try {
    const button = (event as CustomEvent<{ button?: number }>).detail?.button;
    const target = event.target as Element | null;
    const document = target?.ownerDocument;
    if (!target || !document) return;
    if (!barChosen()) {
      // The marked button went away (its window closed, the download ended) while Steam's focus stayed in the bar.
      if (inside(target, places().header)) { if (button !== DOWN && button !== CANCEL && adopt(target)) take(event); return; }
      if (button !== UP || !inside(target, places().row)) return;
      // Up from the games never reaches Steam's search; it goes to the bar when there is something there.
      take(event);
      const list = buttons(document);
      if (list.length) { origin = "row"; choose(list[0]); }
      return;
    }
    const list = buttons(document);
    const at = chosen ? list.indexOf(chosen) : -1;
    if (at < 0) { leave(); return; }
    if (button === LEFT || button === RIGHT) {
      take(event);
      const field = button === LEFT && at === 0 && origin === "header" ? steamField(document) : null;
      if (field) field.focus();
      else choose(list[Math.min(list.length - 1, Math.max(0, at + (button === LEFT ? -1 : 1)))]);
    } else if (button === UP) {
      take(event);
    } else if (button === OK) {
      take(event);
      pressed = Date.now();
      chosen?.click();
    } else if (origin === "row") {
      // From the games the focus is still on them.
      if (button === DOWN || button === CANCEL) take(event);
      if (button === CANCEL) pressed = Date.now();
      leave();
    }
    // From Steam's bar, Steam moves its own focus down or goes back itself; the mark follows it (see onFocus).
  } catch (error) {
    leave();
    safety.failed("topbar", error);
  }
}

function onOk(event: Event) {
  if (recent()) { take(event); return; }
  if (!barChosen()) return;
  take(event);
  pressed = Date.now();
  chosen?.click();
}

function onCancel(event: Event) {
  if (recent()) { take(event); return; }
  if (!barChosen() || origin === "header") return;
  take(event);
  pressed = Date.now();
  leave();
}

function onFocus(event: Event) {
  try {
    const target = event.target as Element | null;
    if (!target?.ownerDocument) return;
    if (inside(target, places().header) ? !adopt(target) : barChosen()) leave();
  } catch (error) {
    leave();
    safety.failed("topbar", error);
  }
}

const EVENTS: Array<[string, (event: Event) => void]> = [
  ["vgp_onbuttondown", onButton],
  ["vgp_onok", onOk],
  ["vgp_oncancel", onCancel],
  ["focusin", onFocus],
];

let followed: Document[] = [];

/** Follows the D-pad for the top bar while `on`, in every window that shows one. */
export function useBarNav(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const forget = (document: Document) => {
      try { for (const [name, listener] of EVENTS) document.removeEventListener(name, listener, true); } catch { /* window gone */ }
    };
    const attach = () => {
      const current = [mainDocument(), windowDocument(QUICK_ACCESS), windowDocument(MAIN_MENU)]
        .filter((document, index, all): document is Document => !!document && all.indexOf(document) === index);
      if (current.length === followed.length && current.every((document, index) => document === followed[index])) return;
      const gone = followed.filter(document => !current.includes(document));
      gone.forEach(forget);
      if (gone.length) leave();
      for (const document of current) {
        if (followed.includes(document)) continue;
        for (const [name, listener] of EVENTS) document.addEventListener(name, listener, true);
      }
      followed = current;
    };
    attach();
    const timer = setInterval(attach, CHECK_MS);
    return () => {
      clearInterval(timer);
      followed.forEach(forget);
      followed = [];
      leave();
    };
  }, [on]);
}
