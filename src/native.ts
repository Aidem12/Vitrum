import { ClassModule, modules, pick, rules } from "./steam";

// Steam's own status items in the top bar (clock, battery, Wi-Fi, profile picture), found by the
// readable names of Steam's header styles. The ones Vitrum replaces are taken out, and the bar keeps, at its
// right end, exactly the room Vitrum's own items need: search, notifications and Vitrum's items then sit in one
// evenly spaced group. If the header styles are not found, nothing is hidden and Vitrum draws nothing.

export type TopChoice = { clock: boolean; battery: boolean; wifi: boolean; avatar: boolean };

const headers = () => modules("Header", "HeaderItem", "Clock", "BatteryIcon");

function replaced(classes: ClassModule, top: TopChoice): string[] {
  const inHeader = (name: string) => `.${classes.Header} .${classes[name]}`;
  const list: string[] = [];
  if (top.clock) list.push(inHeader("Clock"));
  if (top.battery) list.push(inHeader("BatteryIcon"));
  if (top.wifi && classes.WirelessIcon) list.push(inHeader("WirelessIcon"));
  // Steam's picture (and the frame chosen for it on Steam) always leaves; Vitrum draws the picture itself.
  if (classes.CurrentUserAvatar) list.push(`${inHeader("HeaderItem")}:has(.${classes.CurrentUserAvatar})`);
  return list;
}

/**
 * Space kept between Steam's last button and Vitrum's items, and at the screen's edge. Steam's buttons are 40px wide
 * around a 20px icon, so 3px more leaves their icons as far apart as Vitrum's own.
 */
export const BAR_GAP = 3;
export const BAR_EDGE = 16;

/** On Steam's header while Vitrum's items slide: the room they need at that moment (see setRoom). */
export const ROOM = "--amv-room";
const barRoom = (room: number) => `${Math.max(0, Math.round(room + BAR_GAP + BAR_EDGE))}px`;

/**
 * The room for Vitrum's items, on Steam's header itself. It changes on every frame while an item slides in or out:
 * as a value on that one element only the bar is laid out again, where a new style sheet made Steam work out the
 * whole page's styles each time.
 */
export function setRoom(document: Document, room: number | null) {
  for (const classes of headers()) {
    document.querySelectorAll<HTMLElement>(`.${classes.Header}`).forEach(header => {
      if (room === null) header.style.removeProperty(ROOM);
      else if (header.style.getPropertyValue(ROOM) !== barRoom(room)) header.style.setProperty(ROOM, barRoom(room));
    });
  }
}

/**
 * The rule that hides the Steam items Vitrum replaces and keeps `room` pixels for Vitrum's items at the end of
 * the bar (empty when Steam's header is not recognised).
 */
export function headerCss(top: TopChoice, room: number): string {
  const width = barRoom(room);
  return rules(headers(), classes => {
    const list = replaced(classes, top);
    if (!list.length) return "";
    return `${list.join(",\n")} { display: none !important; }
.${classes.Header}::after { content: ""; flex: none; width: var(${ROOM}, ${width}); }
${searchCss(classes)}`;
  });
}

/** Around the bar's chosen button: a white ring with a dark edge, so it shows over any picture or game. */
export const FOCUS_RING = "0 0 0 2px #fff, 0 0 0 3.5px rgba(0, 0, 0, .5), 0 4px 14px rgba(0, 0, 0, .35)";

/** Set on a window whose bar Vitrum draws in the main window instead (Quick Access over a game). */
export const ELSEWHERE = "data-amv-bar-elsewhere";

/** Set on Steam's main window while the library is open: the only place the game search shows. */
export const LIBRARY = "data-amv-library";

/**
 * The game search shows only in the library: everywhere else (home, the side menus' bars, a plugin's
 * page, Decky's settings, over a game) it is left out. Steam's bell and
 * download icon are left out everywhere: Vitrum draws its own, the bell only while there are notifications
 * not yet seen and the game being downloaded with its progress. The band Steam lays behind the bar while
 * a menu is open or the bar is chosen stays clear.
 */
function searchCss(classes: ClassModule): string {
  const search = pick(modules("SearchAndTitleContainer", "SearchBox"), "SearchAndTitleContainer");
  const download = classes.HeaderDownloadContainer
    ? `.${classes.Header} .${classes.HeaderItem}:has(.${classes.HeaderDownloadContainer}), .${classes.Header} .${classes.HeaderDownloadContainer}`
    : "";
  const bell = classes.NotificationsIcon
    ? `.${classes.Header} .${classes.HeaderItem}.${classes.NotificationsIcon}, .${classes.Header} .${classes.HeaderItem}:has(.${classes.NotificationsIcon})`
    : "";
  const band = classes.OverrideHeaderBackground ? `.${classes.Header}.${classes.OverrideHeaderBackground}` : `.${classes.Header}`;
  return [
    search && `body:not([${LIBRARY}]) .${classes.Header} ${search} { display: none !important; }`,
    search && `.${classes.Header} ${search} { max-width: min(340px, 40vw) !important; margin-right: auto !important; }`,
    steamItemsCss(classes),
    // Vitrum draws this bar in the main window (Quick Access over a game): Steam's buttons keep the gamepad's
    // focus here, unseen, while Vitrum shows the chosen one.
    `body[${ELSEWHERE}] .${classes.Header} { opacity: 0 !important; }`,
    bell && `${bell} { display: none !important; }`,
    download && `${download} { display: none !important; }`,
    `.${classes.Header}, ${band} { background: transparent !important; box-shadow: none !important; border: none !important; }
${band}::before, .${classes.Header}::before { background: transparent !important; box-shadow: none !important; border: none !important;
  backdrop-filter: none !important; }`,
  ].filter(Boolean).join("\n");
}

/**
 * Steam adds buttons of its own to the bar now and then: the system update (a gear), a drive that needs
 * formatting, family view, a connection warning, voice chat, unread chats, the profile picture. Vitrum leaves
 * them where Steam puts them, just left of Vitrum's items, each in a round spot of its own, and the D-pad
 * reaches them like Vitrum's buttons (see barnav). Chosen, they get the same light circle.
 */
function steamItemsCss(classes: ClassModule): string {
  const item = `.${classes.Header} .${classes.HeaderItem}`;
  return `${item} { position: relative; background: transparent !important; box-shadow: none !important;
  animation: amv-steam-room .36s cubic-bezier(.3, 0, .1, 1) backwards, amv-steam-in .26s cubic-bezier(.2, .8, .2, 1) .17s backwards; }
/* As in slot.tsx: the room opens first, then the button appears in it. */
@keyframes amv-steam-room { from { margin-inline-start: -40px; } }
@keyframes amv-steam-in { from { opacity: 0; transform: translateX(-10px) scale(.6); } to { opacity: 1; transform: none; } }
${item}::before { content: ""; position: absolute; left: 50%; top: 50%; width: 32px; height: 32px; margin: -16px 0 0 -16px;
  border-radius: 50%; pointer-events: none; opacity: 0; transform: scale(.6); background: rgba(255, 255, 255, .24);
  box-shadow: ${FOCUS_RING}; transition: opacity .2s ease, transform .35s cubic-bezier(.34, 1.36, .64, 1); }
${item}.amv-nav-focus::before, ${item}.gpfocus::before { opacity: 1; transform: none; }
${item} svg { transition: filter .2s ease; }
${item}.amv-nav-focus svg, ${item}.gpfocus svg { filter: drop-shadow(0 0 6px rgba(255, 255, 255, .5)); }`;
}

/**
 * The song chip belongs to the home screen, and only while nothing else needs that corner: it steps aside
 * while a side menu is open (Steam marks its blurred backdrop visible) and while an options menu or a
 * confirmation window is open (a game's options, power, restart…). Elsewhere it stays out of the way. (The
 * volume popup used to open in that corner; Vitrum shows it low in the middle of the screen.)
 */
export function chipYieldCss(): string {
  // Out of sight its moving bars rest too.
  const away = "opacity: 0; visibility: hidden; transform: translateY(-10px) scale(.96); pointer-events: none; transition-delay: 0s, 0s, .3s;";
  const glass = modules("BackgroundGlass", "Visible");
  const backdrop = pick(glass, "BackgroundGlass");
  const shown = pick(glass, "Visible");
  const home = pick(modules("RecentSection", "TabbedContent"), "RecentSection");
  const options = pick(modules("BasicContextMenuModal", "contextMenuItem"), "BasicContextMenuModal");
  const when = [
    backdrop && shown && `body:has(${backdrop}${shown})`,
    home && `body:not(:has(${home}))`,
    options && `body:has(${options})`,
    "body:has(.ModalOverlayContent.active)",
  ].filter(Boolean) as string[];
  return when.length ? `${when.map(condition => `${condition} .amv-chip`).join(",\n")} { ${away} }` : "";
}

/**
 * Steam fades its bar out where a picture or a video fills the screen (its screenshot viewer), and says how much on
 * the bar itself: Vitrum's items go and come back with it.
 */
export function barYieldCss(): string {
  return rules(headers(), c => `body:has(.${c.Header}[style*="--gamepadui-header-opacity: 0;"]) :is(.amv-bar, .amv-chip) {
  opacity: 0 !important; visibility: hidden; pointer-events: none; transition: opacity .25s ease, visibility 0s .25s; }`);
}

export type Place = { top: number; height: number; right: number };

/** Where Vitrum draws its items: the right end of Steam's bar, in the room kept for them. Null when not found. */
export function findPlace(document: Document, top: TopChoice): Place | null {
  for (const classes of headers()) {
    const header = document.querySelector(`.${classes.Header}`);
    const headerRect = header?.getBoundingClientRect();
    if (!header || !headerRect || headerRect.height <= 0) continue;
    // Out of view (Steam slides it up). A pixel or two is only Steam's page scrolled under a focused field.
    if (headerRect.top < -headerRect.height / 2) continue;
    // Steam's bar is only trusted when the items Vitrum replaces are where Vitrum expects them.
    if (!replaced(classes, top).some(selector => document.querySelector(selector))) continue;
    // Over a game the Quick Access window's bar spans only the panel, not the whole window.
    const width = document.defaultView?.innerWidth ?? headerRect.right;
    return { top: headerRect.top, height: headerRect.height, right: Math.max(0, Math.round(width - headerRect.right)) + BAR_EDGE };
  }
  return null;
}
