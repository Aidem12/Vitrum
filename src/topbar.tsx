import { Navigation, QuickAccessTab, Router } from "@decky/ui";
import { CSSProperties, Component, ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NAV_ATTRIBUTE, STEAM_BUTTON, buttons, steamButtons, useBarNav } from "./barnav";
import { createPortal } from "react-dom";
import { Ink, backgroundAlong, inkFor, shadeFor } from "./contrast";
import { BAR_EDGE, ELSEWHERE, LIBRARY, Place, TopChoice, chipYieldCss, findPlace, headerCss } from "./native";
import { isLibrary } from "./paths";
import { useSettings } from "./settings";
import { CSS } from "./styles";
import { Odometer, RollingText } from "./odometer";
import { LOW_BATTERY, formatClock, formatDate, formatRemaining, useBattery, useClock, useOnline } from "./system";
import { safety } from "./safety";
import { MAIN_MENU, QUICK_ACCESS, ROOT, mainDocument, modules, pick, placeSheet, removeSheet, windowDocument } from "./steam";
import { NowPlaying, useWaves } from "./waves";
import { forgetGameBlur, setGameBlur } from "./blur";

const LOOK_MS = 1000;
const REMAINING_MS = 4000;
const HIDE_KEY = "header";

type Spot = Place & { contrast: number | null; leaving?: boolean };
// Steam takes its bar away at once when the STEAM menu closes over a game: Vitrum's items fade out over this
// long instead, while the menu slides away.
const LEAVE_MS = 260;

// How wide Vitrum's items are in each window, and who to tell when that changes: Steam's bar keeps exactly
// that room, following Vitrum's items frame by frame while one slides in or out.
const barWidths = new WeakMap<Document, number>();
const widthWatchers = new Map<Document, () => void>();

function setBarWidth(document: Document, width: number) {
  if (barWidths.get(document) === width) return;
  barWidths.set(document, width);
  widthWatchers.get(document)?.();
}

// Over a game Steam shows only the first 348px of Quick Access's own bar. While Quick Access is open there,
// Vitrum draws the whole bar in Steam's main window instead, where it was at home: it shows through the panel's
// clear header, as wide as at home, and Quick Access's own copy stays empty.
type GameQuick = { inGame: boolean; open: boolean };
const SHUT: GameQuick = { inGame: false, open: false };
let gameQuick = SHUT;
const gameQuickWatchers = new Set<() => void>();
// Where the bar sits in the main window, from the last time Steam's bar was there (at home it spans the screen).
let mainPlace: Place = { top: 0, height: 40, right: BAR_EDGE };
const QUICK_MS = 1000;

function setGameQuick(next: GameQuick) {
  if (next.inGame === gameQuick.inGame && next.open === gameQuick.open) return;
  gameQuick = next;
  for (const watcher of [...gameQuickWatchers]) watcher();
}

function inGame(): boolean {
  try {
    const store = Router as unknown as { WindowStore?: { GamepadUIMainWindowInstance?: { m_history?: { location?: { pathname?: string } } } } };
    return !!store.WindowStore?.GamepadUIMainWindowInstance?.m_history?.location?.pathname?.startsWith("/apprunning");
  } catch {
    return false;
  }
}

function useGameQuick(): GameQuick {
  const [state, setState] = useState(gameQuick);
  useEffect(() => {
    const watcher = () => setState(gameQuick);
    gameQuickWatchers.add(watcher);
    watcher();
    return () => { gameQuickWatchers.delete(watcher); };
  }, []);
  return state;
}

/** Follows whether a game is in front and Quick Access is open over it (Steam marks the panel Open). */
function useGameQuickWatch(quick: Document | null, on: boolean) {
  useEffect(() => {
    if (!on || !quick?.body) { setGameQuick(SHUT); return; }
    const view = quick.defaultView;
    let frame = 0;
    const look = () => {
      try {
        const game = inGame();
        const open = pick(modules("QuickAccessMenu", "Open"), "Open");
        setGameQuick({ inGame: game, open: game && !!open && !!quick.querySelector(open) });
      } catch {
        setGameQuick(SHUT);
      }
    };
    const observer = view && typeof view.MutationObserver === "function"
      ? new view.MutationObserver(() => { if (!frame) frame = view.requestAnimationFrame(() => { frame = 0; look(); }); })
      : null;
    observer?.observe(quick.body, { attributes: true, attributeFilter: ["class"], subtree: true });
    look();
    const timer = setInterval(look, QUICK_MS);
    return () => {
      observer?.disconnect();
      if (frame) view?.cancelAnimationFrame(frame);
      clearInterval(timer);
      setGameQuick(SHUT);
    };
  }, [quick, on]);
}

/**
 * While Quick Access is open over a game, the game behind it blurs as it does behind the STEAM menu (see
 * blur.ts). If the STEAM menu opens as Quick Access closes, its blur is Steam's own: Vitrum leaves it alone.
 */
function useGameBlur(main: Document | null, on: boolean) {
  const game = useGameQuick();
  const want = on && game.open;
  useEffect(() => {
    try {
      if (want) { setGameBlur(true); return; }
      const glass = pick(modules("BackgroundGlass", "Visible"), "BackgroundGlass");
      const visible = pick(modules("BackgroundGlass", "Visible"), "Visible");
      if (main && glass && visible && main.querySelector(`${glass}${visible}`)) forgetGameBlur();
      else setGameBlur(false);
    } catch (error) {
      safety.failed("topbar", error);
    }
  }, [want, main]);
  useEffect(() => () => { try { setGameBlur(false); } catch { /* Steam is going away */ } }, []);
}

/** Hides Steam's status items that Vitrum replaces and says where Vitrum draws its own; null while not found. */
function useStatusPlace(document: Document, top: TopChoice, autoContrast: boolean, main: boolean): Spot | null {
  const [place, setPlace] = useState<Spot | null>(null);
  const { clock, battery, wifi, avatar } = top;
  useEffect(() => {
    const choice = { clock, battery, wifi, avatar };
    let last = "";
    const room = () => headerCss(choice, barWidths.get(document) ?? 0);
    widthWatchers.set(document, () => {
      try { if (last) placeSheet(document, HIDE_KEY, room()); } catch { /* the next look puts it right */ }
    });
    // While Steam's bar is not there (over a game, until a side menu opens) the window is watched, so Vitrum's
    // items take their place the moment it appears. The rule that hides Steam's own items stays in place
    // all along: it only matches Steam's bar, and Steam's battery no longer shows for a moment first.
    let observer: MutationObserver | null = null;
    let frame = 0;
    let leaving: ReturnType<typeof setTimeout> | undefined;
    const view = document.defaultView;
    const watch = (on: boolean) => {
      if (on && !observer && document.body && view && typeof view.MutationObserver === "function") {
        observer = new view.MutationObserver(() => {
          if (!frame) frame = view.requestAnimationFrame(() => { frame = 0; look(); });
        });
        observer.observe(document.body, { childList: true, subtree: true });
      } else if (!on && observer) {
        observer.disconnect();
        observer = null;
      }
    };
    const look = () => {
      try {
        const css = room();
        if (!css) {
          removeSheet(document, HIDE_KEY);
          watch(false);
          if (last) { last = ""; setPlace(null); }
          return;
        }
        placeSheet(document, HIDE_KEY, css);
        const steam = findPlace(document, choice);
        watch(!steam);
        if (steam && main) mainPlace = steam;
        const found = steam ?? (main && gameQuick.open ? mainPlace : null);
        if (!found) {
          if (last && !leaving) {
            setPlace(spot => spot && { ...spot, leaving: true });
            leaving = setTimeout(() => { leaving = undefined; last = ""; setPlace(null); }, LEAVE_MS);
          }
          return;
        }
        // Steam's bar came back while Vitrum's items were fading out: they stay.
        if (leaving) { clearTimeout(leaving); leaving = undefined; last = ""; }
        const width = document.defaultView?.innerWidth ?? 1280;
        // What is behind the bar's items, read along the bar's middle line.
        const end = width - found.right;
        const middle = found.top + found.height / 2;
        const behind = autoContrast ? backgroundAlong(document, [[end - 20, middle], [end - 110, middle], [end - 200, middle]]) : null;
        const contrast = behind == null ? null : Math.round(behind * 50) / 50;
        const next = { ...found, contrast };
        const key = JSON.stringify(next);
        if (key !== last) { last = key; setPlace(next); }
      } catch (error) {
        watch(false);
        removeSheet(document, HIDE_KEY);
        setPlace(null);
        safety.failed("topbar", error);
      }
    };
    look();
    const timer = setInterval(look, LOOK_MS);
    if (main) gameQuickWatchers.add(look);
    return () => {
      gameQuickWatchers.delete(look);
      clearInterval(timer);
      clearTimeout(leaving);
      watch(false);
      if (frame) view?.cancelAnimationFrame(frame);
      widthWatchers.delete(document);
      removeSheet(document, HIDE_KEY);
    };
  }, [document, clock, battery, wifi, avatar, autoContrast, main]);
  return place;
}

/**
 * The battery with its percentage written inside: a little smaller, the charge as a faint fill behind
 * the number (and a small bolt before it while charging). The bolt and the number sit together in the
 * middle of the icon, small enough for 100 to fit beside the bolt, and the number rolls like the clock.
 */
function BatteryWithLevel({ level, charging }: { level: number; charging: boolean }) {
  const fill = Math.max(2, Math.round(24 * level));
  return <svg className="amv-battery-icon amv-battery-inside" width="34" height="18" viewBox="0 0 34 18" aria-hidden="true">
    <rect x="1" y="1" width="29" height="16" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" opacity=".9" />
    <rect x="31.5" y="6" width="2" height="6" rx="1" fill="currentColor" opacity=".9" />
    <rect className="amv-battery-level" x="3.5" y="3.5" width={fill} height="11" rx="2.5" fill="currentColor" opacity=".35" />
    <foreignObject x="2" y="0" width="27" height="18">
      <div className="amv-battery-number">
        {charging && <svg className="amv-battery-bolt" width="5" height="10.4" viewBox="4.6 3.8 5 10.4">
          <path d="M7.6 3.8 4.6 9.4h2.6l-.8 4.8 3.2-6H7z" fill="currentColor" /></svg>}
        <Odometer text={String(Math.round(level * 100))} />
      </div>
    </foreignObject>
  </svg>;
}

const RESIZE_MS = 800;

/**
 * Waves' song: when the title or artist changes, the widget grows or shrinks to its new width smoothly
 * (from the width it had to the one it needs, then back to its natural width).
 */
function WavesChip({ now, toggle }: { now: NowPlaying; toggle: () => void }) {
  const chip = useRef<HTMLButtonElement>(null);
  const width = useRef(0);
  useLayoutEffect(() => {
    const element = chip.current;
    if (!element) return;
    // Waves may send the title and the artist one after the other: a change in the middle of a resize
    // goes on from the width the widget has at that moment.
    const from = element.style.width ? element.offsetWidth : width.current;
    element.style.width = "";
    const to = element.offsetWidth;
    width.current = to;
    if (!from || Math.abs(from - to) < 1) return;
    element.style.width = `${from}px`;
    void element.offsetWidth;
    element.style.width = `${to}px`;
    const done = setTimeout(() => { if (chip.current) chip.current.style.width = ""; }, RESIZE_MS + 50);
    return () => clearTimeout(done);
  }, [now.title, now.artist, !!now.cover]);
  return <button className="amv-chip-inner" ref={chip} {...{ [NAV_ATTRIBUTE]: "" }} onClick={toggle} aria-label={now.playing ? "Pause" : "Play"}>
    {now.cover ? <img src={now.cover} alt="" /> : <span className="amv-chip-art" />}
    <span className="amv-chip-title">{now.title}</span>
    {now.artist && <span className="amv-chip-artist">{now.artist}</span>}
    <span className={`amv-chip-state ${now.playing ? "amv-playing" : ""}`} aria-hidden="true"><b /></span>
  </button>;
}

function BatteryIcon({ level, charging }: { level: number; charging: boolean }) {
  const fill = Math.max(2, Math.round(20 * level));
  return <svg className="amv-battery-icon" width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
    <rect x="1" y="1" width="25" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" opacity=".9" />
    <rect x="27.5" y="5" width="2" height="6" rx="1" fill="currentColor" opacity=".9" />
    <rect className="amv-battery-level" x="3.5" y="3.5" width={fill} height="9" rx="2" fill="currentColor" />
    {charging && <path className="amv-bolt" d="M15 1.5 9.5 9h4l-1.5 5.5L18 7h-4z" fill="currentColor"
      stroke="rgba(0,0,0,.55)" strokeWidth="1" strokeLinejoin="round" />}
  </svg>;
}

type Running = { appid: number; icon: string };
type Download = { appid: number; icon: string; percent: number; paused: boolean };
type SteamStores = {
  appStore?: { GetAppOverviewByAppID(id: number): unknown; GetIconURLForApp?(app: unknown): string };
  SteamUIStore?: { NavigateToRunningApp?(): void; SetRunningApp?(appid: number): void; RunningApps?: Array<{ appid?: number }> };
  NotificationStore?: { m_nUnviewedNotifications?: number };
  downloadsStore?: { LocalDownloadOverview?: DownloadOverview };
};
type DownloadOverview = { update_appid?: number; update_state?: string; overall_percent_complete?: number; paused?: boolean };
const stores = () => globalThis as unknown as SteamStores;
const WATCH_MS = 2000;

/** The game that is open now and its icon (the one Steam shows beside its name in Quick Access). */
function readRunning(): Running | null {
  try {
    const app = (Router as unknown as { MainRunningApp?: { appid?: number } }).MainRunningApp;
    if (!app?.appid) return null;
    const icon = iconFor(Number(app.appid));
    return icon ? { appid: Number(app.appid), icon } : null;
  } catch {
    return null;
  }
}

/** Every open game (Steam can keep several open; the last one used comes first), with its icon. */
function readRunningApps(): Running[] {
  try {
    const apps = stores().SteamUIStore?.RunningApps ?? [];
    const list = apps.map(app => Number(app?.appid) || 0).filter(Boolean)
      .map(appid => ({ appid, icon: iconFor(appid) })).filter(app => app.icon);
    if (list.length) return list;
    const one = readRunning();
    return one ? [one] : [];
  } catch {
    return [];
  }
}

function iconFor(appid: number): string {
  const store = stores().appStore;
  const overview = store?.GetAppOverviewByAppID(appid);
  return overview && store?.GetIconURLForApp ? store.GetIconURLForApp(overview) : "";
}

/** The game Steam is downloading or updating now, with its progress (null when nothing is). */
function readDownload(): Download | null {
  try {
    const overview = stores().downloadsStore?.LocalDownloadOverview;
    const appid = Number(overview?.update_appid) || 0;
    if (!appid || !overview?.update_state || overview.update_state === "None") return null;
    const percent = Math.round(Math.min(100, Math.max(0, Number(overview.overall_percent_complete) || 0)));
    return { appid, icon: iconFor(appid), percent, paused: !!overview.paused };
  } catch {
    return null;
  }
}

function readUnseen(): number {
  try { return Math.max(0, Number(stores().NotificationStore?.m_nUnviewedNotifications) || 0); } catch { return 0; }
}

/** Reads something from Steam every couple of seconds while `on` (re-rendering only when it changes). */
function useWatch<T>(on: boolean, read: () => T, fallback: T): T {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    if (!on) { setValue(fallback); return; }
    let last = "";
    const look = () => {
      const next = read();
      const key = JSON.stringify(next);
      if (key !== last) { last = key; setValue(next); }
    };
    look();
    const timer = setInterval(look, WATCH_MS);
    return () => clearInterval(timer);
  }, [on]);
  return value;
}

/** Brings `appid` to the front, as Steam's own switcher does: it becomes the current game, then shows. */
function backToGame(appid: number) {
  try {
    const store = stores().SteamUIStore;
    store?.SetRunningApp?.(appid);
    store?.NavigateToRunningApp?.();
  } catch { /* closed meanwhile */ }
}

/**
 * One icon per open game. A game that closes leaves with the slot animation, one that opens comes in;
 * each keeps its own slot so its neighbours glide over.
 */
function GameIcons({ apps, show }: { apps: Running[]; show: boolean }) {
  const known = useRef<Running[]>([]);
  for (const app of apps) {
    const index = known.current.findIndex(seen => seen.appid === app.appid);
    if (index < 0) known.current.push(app);
    else known.current[index] = app;
  }
  const open = new Set(apps.map(app => app.appid));
  return <>{known.current.map(app => <Slot key={app.appid} show={show && open.has(app.appid)}>
    <button className="amv-item amv-press amv-game" {...{ [NAV_ATTRIBUTE]: "" }}
      onClick={() => backToGame(app.appid)} aria-label="Game"><img src={app.icon} alt="" /></button>
  </Slot>)}</>;
}

function openNotifications() {
  try { Navigation.OpenQuickAccessMenu(QuickAccessTab.Notifications); } catch { /* Steam without it */ }
}

/** The windows Steam's own bar can be in: `document`, or a side menu's while Vitrum draws that one's elsewhere. */
function steamBars(document: Document): Document[] {
  const quick = windowDocument(QUICK_ACCESS);
  return quick && quick !== document ? [document, quick] : [document];
}

/**
 * Presses Steam's own (hidden) bar button `name`, so Vitrum's copy does exactly what Steam's does: Wi-Fi opens
 * the Internet settings, the download opens Downloads. False when Steam's button is not there.
 */
function pressSteam(document: Document, name: string): boolean {
  try {
    for (const window of steamBars(document)) {
      for (const classes of modules("Header", "HeaderItem", name)) {
        const inner = window.querySelector(`.${classes.Header} .${classes[name]}`);
        const button = inner?.closest(`.${classes.HeaderItem}`) as HTMLElement | null;
        if (button) { button.click(); return true; }
      }
    }
  } catch { /* Steam changed */ }
  return false;
}

// The last picture seen: over a game, while Quick Access is open, Steam takes its bar (and the picture in
// it) away, but Vitrum's bar is still drawn.
let lastAvatar = "";

/** The profile picture in Steam's (hidden) bar: the picture alone, without the frame around it. */
function readAvatar(document: Document): string {
  try {
    for (const window of steamBars(document)) {
      for (const classes of modules("Header", "CurrentUserAvatar")) {
        const picture = window.querySelector(`.${classes.Header} .${classes.CurrentUserAvatar} img.avatar`) as HTMLImageElement | null;
        if (picture?.src) return (lastAvatar = picture.src);
      }
    }
  } catch { /* Steam changed */ }
  return lastAvatar;
}

function openDownloads(document: Document) {
  if (pressSteam(document, "HeaderDownloadContainer")) return;
  try { Navigation.Navigate("/library/downloads"); } catch { /* Steam without it */ }
}

/** Pictures of the buttons Steam adds to Quick Access's bar over a game (see SteamItems). */
function readSteamItems(): string[] {
  try {
    const quick = windowDocument(QUICK_ACCESS);
    return quick ? steamButtons(quick).map(button => button.innerHTML) : [];
  } catch {
    return [];
  }
}

/**
 * Steam's own buttons (system update, SD card, voice chat…) while Vitrum draws Quick Access's bar in the main
 * window. Steam draws them in Quick Access's window, over the same corner, where they landed on top of Vitrum's
 * battery. Here they are part of Vitrum's row, so they get their own room; pressed, they press Steam's.
 */
function SteamItems({ on }: { on: boolean }) {
  const items = useWatch(on, readSteamItems, NONE);
  const press = (index: number) => {
    try {
      const quick = windowDocument(QUICK_ACCESS);
      if (quick) steamButtons(quick)[index]?.click();
    } catch { /* closed meanwhile */ }
  };
  return <>{items.map((picture, index) => <button key={index} className="amv-item amv-press amv-steam" {...{ [NAV_ATTRIBUTE]: STEAM_BUTTON + index }}
    onClick={() => press(index)} aria-label="Steam" dangerouslySetInnerHTML={{ __html: picture }} />)}</>;
}
const NONE: string[] = [];

const RING = 2 * Math.PI * 11;

/** The downloading game's icon inside a ring that fills with the progress; pressed, it opens Downloads. */
function DownloadItem({ download, onClick }: { download: Download; onClick: () => void }) {
  return <button className={`amv-item amv-press amv-download ${download.paused ? "amv-paused" : ""}`} {...{ [NAV_ATTRIBUTE]: "download" }}
    onClick={onClick} aria-label={`${download.percent}%`}>
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="11" fill="none" stroke="currentColor" opacity=".22" strokeWidth="2" />
      <circle className="amv-download-progress" cx="13" cy="13" r="11" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - download.percent / 100)} transform="rotate(-90 13 13)" />
    </svg>
    {download.icon ? <img src={download.icon} alt="" /> : <i className="amv-download-arrow" />}
  </button>;
}

function BellIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5v4.2L3.6 16.6c-.4.7.1 1.4.9 1.4h15c.8 0 1.3-.7.9-1.4l-1.9-3.4V9A6.5 6.5 0 0 0 12 2.5Z" />
    <path d="M9.3 19.5a2.8 2.8 0 0 0 5.4 0Z" />
  </svg>;
}

function WifiIcon() {
  return <svg width="20" height="20" viewBox="0 2.2 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" aria-hidden="true">
    <path d="M3 9.5a14 14 0 0 1 18 0" /><path d="M6.5 13a9 9 0 0 1 11 0" /><path d="M10 16.5a4 4 0 0 1 4 0" />
    <circle cx="12" cy="19.5" r="1" fill="currentColor" />
  </svg>;
}

const SLOT_IN = { duration: 420, easing: "cubic-bezier(.34, 1.36, .64, 1)" };
const SLOT_OUT = { duration: 300, easing: "cubic-bezier(.4, 0, .2, 1)" };
const BAR_SPACING = 8;

/**
 * An item of the bar that comes and goes (the download, the open game, the bell, Wi-Fi). It opens its room
 * as it appears and closes it as it leaves, so the items beside it glide over instead of jumping; it
 * fades and scales at the same time. Leaving, it keeps showing what it last showed until it is gone.
 */
function Slot({ show, children }: { show: boolean; children: ReactNode }) {
  const [present, setPresent] = useState(show);
  const shown = useRef<ReactNode>(children);
  const element = useRef<HTMLSpanElement | null>(null);
  if (show) shown.current = children;
  useEffect(() => { if (show) setPresent(true); }, [show]);
  useLayoutEffect(() => {
    const slot = element.current;
    if (!slot?.animate) { if (!show) setPresent(false); return; }
    const width = `${slot.scrollWidth}px`;
    const open = { width, marginRight: "0px", opacity: 1, transform: "none" };
    const closed = { width: "0px", marginRight: `-${BAR_SPACING}px`, opacity: 0, transform: "scale(.5)" };
    const animation = show ? slot.animate([closed, open], SLOT_IN) : slot.animate([open, closed], { ...SLOT_OUT, fill: "forwards" });
    if (!show) animation.onfinish = () => setPresent(false);
    return () => animation.cancel();
  }, [show]);
  if (!show && !present) return null;
  return <span ref={element} className={`amv-slot ${show ? "" : "amv-leaving"}`}>{shown.current}</span>;
}

// The bar's items move closer (and then leave the date out) only when they do not fit: over a game Quick
// Access shows just 348px of its bar.
const TIGHTER = ["", "amv-tight", "amv-tight amv-tighter"];
const FIT_MS = 1000;

function Bar({ document, main, quick }: { document: Document; main: boolean; quick: boolean }) {
  const settings = useSettings();
  const place = useStatusPlace(document, settings.top, settings.auto_contrast, main);
  const game = useGameQuick();
  const battery = useBattery();
  const online = useOnline();
  const now = useClock();
  const waves = useWaves(settings.enabled && settings.top.waves);
  const running = useWatch(settings.enabled && settings.top.game, readRunningApps, [] as Running[]);
  const download = useWatch(settings.enabled, readDownload, null);
  const unseen = useWatch(settings.enabled, readUnseen, 0);
  const avatar = useWatch(settings.enabled && settings.top.avatar, () => readAvatar(document), "");
  const [showRemaining, setShowRemaining] = useState(false);
  const remainingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bar = useRef<HTMLDivElement | null>(null);
  const ink = useRef<Ink>("light");
  const [tight, setTight] = useState(0);
  // Whatever changes the bar's items starts again from the normal spacing.
  const fitKey = [running.length, !!download, unseen > 0, online, place?.right, settings.top.date, settings.battery_percent, settings.battery_inside, !!avatar].join();
  useLayoutEffect(() => setTight(0), [fitKey]);
  useEffect(() => {
    const fit = () => {
      const element = bar.current;
      const width = document.defaultView?.innerWidth ?? 0;
      if (!element || !place || !width || document.visibilityState === "hidden") return;
      if (element.scrollWidth > width - place.right + 1) setTight(level => Math.min(TIGHTER.length - 1, level + 1));
    };
    fit();
    const timer = setInterval(fit, FIT_MS);
    return () => clearInterval(timer);
  }, [fitKey, tight, !!place]);
  useEffect(() => () => clearTimeout(remainingTimer.current), []);
  // Steam's bar keeps room for Vitrum's items as wide as they are now (read each second with the place).
  useEffect(() => {
    const element = bar.current;
    const observer = element && typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => setBarWidth(document, element.offsetWidth)) : null;
    if (element) { setBarWidth(document, element.offsetWidth); observer?.observe(element); }
    return () => observer?.disconnect();
  });
  // While this window draws Quick Access's bar, Steam's own stays unseen there (it still takes the gamepad).
  const drawsQuick = main && game.open && !!place && !place.leaving;
  useEffect(() => {
    const body = drawsQuick ? windowDocument(QUICK_ACCESS)?.body : null;
    body?.setAttribute(ELSEWHERE, "");
    return () => { try { body?.removeAttribute(ELSEWHERE); } catch { /* window gone */ } };
  }, [drawsQuick]);
  // Over a game the main window draws Quick Access's bar (see gameQuick).
  if (!place || (quick && game.inGame)) return null;

  const top = settings.top;
  const low = !!battery && !battery.charging && battery.level <= LOW_BATTERY;
  const remaining = showRemaining && battery && !battery.charging && battery.seconds > 0;
  const inside = settings.battery_percent && settings.battery_inside;
  const tapBattery = () => {
    setShowRemaining(true);
    clearTimeout(remainingTimer.current);
    remainingTimer.current = setTimeout(() => setShowRemaining(false), REMAINING_MS);
  };
  ink.current = settings.auto_contrast ? inkFor(place.contrast, ink.current) : "light";
  const dark = ink.current === "dark";
  // Both shades are numbers the bar's style eases between (see styles.ts), so the ink changes smoothly.
  const style = { top: place.top, height: place.height, "--amv-shade": dark ? "0" : String(shadeFor(place.contrast)),
    "--amv-glow": dark ? ".32" : "0" } as CSSProperties;

  return <>
    {main && !game.inGame && top.waves && waves.now && <div className="amv-chip" style={{ top: place.top, height: place.height }}>
      <WavesChip now={waves.now} toggle={waves.toggle} />
    </div>}
    <div className={`amv-bar ${dark ? "amv-ink-dark" : ""} ${TIGHTER[tight]} ${place.leaving ? "amv-bar-out" : ""}`} ref={bar}
      style={{ ...style, right: place.right }}>
      <span className="amv-shade" aria-hidden="true" />
      <SteamItems on={drawsQuick} />
      <Slot show={!!download}>
        {download && <DownloadItem download={download} onClick={() => openDownloads(document)} />}
      </Slot>
      <GameIcons apps={running} show={top.game} />
      <Slot show={unseen > 0}>
        <button className="amv-item amv-press amv-bell" {...{ [NAV_ATTRIBUTE]: "bell" }}
          onClick={openNotifications} aria-label={String(unseen)}><BellIcon /><i className="amv-dot" /></button>
      </Slot>
      <Slot show={top.wifi && online}>
        <button className="amv-item amv-press amv-wifi" {...{ [NAV_ATTRIBUTE]: "wifi" }}
          onClick={() => pressSteam(document, "WirelessIcon")} aria-label="Wi-Fi"><WifiIcon /></button>
      </Slot>
      {top.battery && battery && <button className={`amv-item amv-battery ${low ? "amv-low" : ""} ${battery.charging ? "amv-charging" : ""}`}
        {...{ [NAV_ATTRIBUTE]: "battery" }} onClick={tapBattery} aria-label={`${Math.round(battery.level * 100)}%`}>
        {((settings.battery_percent && !inside) || remaining) && <span key={remaining ? "time" : "level"} className="amv-swap">
          {remaining ? formatRemaining(battery.seconds) : `${Math.round(battery.level * 100)}%`}
        </span>}
        {inside ? <BatteryWithLevel level={battery.level} charging={battery.charging} />
          : <BatteryIcon level={battery.level} charging={battery.charging} />}
      </button>}
      {(top.clock || top.date) && <span className="amv-item amv-clock">
        {top.date && <span className="amv-date"><RollingText text={formatDate(now)} /></span>}
        {top.clock && <Odometer text={formatClock(now)} />}
      </span>}
      <Slot show={top.avatar && !!avatar}>
        <button className="amv-item amv-press amv-avatar" {...{ [NAV_ATTRIBUTE]: "avatar" }}
          onClick={() => pressSteam(document, "CurrentUserAvatar")} aria-label="Profile"><img src={avatar} alt="" /></button>
      </Slot>
    </div>
  </>;
}

/** A failure while drawing puts Steam's own bar back instead of breaking the screen. */
class Guard extends Component<{ document: Document; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) {
    removeSheet(this.props.document, HIDE_KEY);
    safety.failed("topbar", error);
  }
  render() { return this.state.broken ? null : this.props.children; }
}

const WINDOWS_MS = 2000;
const RELAY_MS = 1000;

/**
 * The STEAM menu's window covers the whole screen, Steam's bar included, so a touch on the bar's buttons
 * (drawn in the main window, under the menu) reached the menu instead. Over the bar's buttons the menu's
 * window gets a clear strip that hands each touch to the button under it in the main window (both windows
 * cover the screen from the same corner). Elsewhere the menu takes touches as before.
 *
 * Quick Access over a game is the same, except that its window starts at the panel's edge: `shift` says where.
 */
function Relay({ from, into, shift = () => 0 }: { from: Document; into: Document; shift?: (from: Document) => number }) {
  const [span, setSpan] = useState<{ left: number; bottom: number } | null>(null);
  useEffect(() => {
    let last = "";
    const look = () => {
      try {
        const rects = into.visibilityState === "visible" ? buttons(from).map(button => button.getBoundingClientRect()) : [];
        const next = rects.length
          ? { left: Math.max(0, Math.floor(Math.min(...rects.map(rect => rect.left)) - shift(from)) - 6), bottom: Math.ceil(Math.max(...rects.map(rect => rect.bottom))) + 4 }
          : null;
        const key = JSON.stringify(next);
        if (key !== last) { last = key; setSpan(next); }
      } catch { /* a window closed meanwhile */ }
    };
    look();
    const timer = setInterval(look, RELAY_MS);
    into.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      into.removeEventListener("visibilitychange", look);
    };
  }, [from, into]);
  if (!span) return null;
  const press = (event: { clientX: number; clientY: number; preventDefault(): void; stopPropagation(): void }) => {
    event.preventDefault();
    event.stopPropagation();
    const x = event.clientX + shift(from);
    const hit = buttons(from).find(button => {
      const rect = button.getBoundingClientRect();
      return x >= rect.left - 4 && x <= rect.right + 4 && event.clientY >= rect.top - 6 && event.clientY <= rect.bottom + 6;
    });
    hit?.click();
  };
  const hold = (event: { stopPropagation(): void }) => event.stopPropagation();
  return <div className="amv-relay" style={{ position: "fixed", top: 0, left: span.left, right: 0, height: span.bottom, zIndex: 2147483647 }}
    onClick={press} onPointerDown={hold} onMouseDown={hold} />;
}

/** Where Quick Access's window starts in the main one: at the empty placeholder Steam keeps for it. */
function quickLeft(main: Document): number {
  const placeholder = pick(modules("ViewPlaceholder", "QuickAccessMenu"), "ViewPlaceholder");
  return (placeholder && main.querySelector(placeholder)?.getBoundingClientRect().left) || 0;
}

/** Marks Steam's main window while the library is open, the moment the page changes. */
function useLibraryMark(main: Document | null, on: boolean) {
  useEffect(() => {
    if (!main || !on) return;
    const history = (Router as unknown as { WindowStore?: { GamepadUIMainWindowInstance?: { m_history?: {
      location?: { pathname?: string }; listen?(listener: () => void): () => void } } } })
      .WindowStore?.GamepadUIMainWindowInstance?.m_history;
    const mark = () => {
      try {
        if (isLibrary(history?.location?.pathname ?? "")) main.body?.setAttribute(LIBRARY, "");
        else main.body?.removeAttribute(LIBRARY);
      } catch { /* window gone */ }
    };
    mark();
    let stop: (() => void) | undefined;
    try { stop = history?.listen?.(mark); } catch { /* an older Steam: the timer below is enough */ }
    const timer = setInterval(mark, WINDOWS_MS);
    return () => {
      clearInterval(timer);
      try { stop?.(); } catch { /* already gone */ }
      try { main.body?.removeAttribute(LIBRARY); } catch { /* window gone */ }
    };
  }, [main, on]);
}

/**
 * Always mounted (a Decky global component). The bar lives in Steam's main window, and also in the STEAM
 * menu's and the Quick Access menu's windows, which draw their own copy of Steam's bar over a running game.
 */
export function TopBar() {
  const settings = useSettings();
  const off = safety.useOff("topbar");
  const main = mainDocument();
  const [menu, setMenu] = useState<Document | null>(null);
  const [quick, setQuick] = useState<Document | null>(null);
  useEffect(() => {
    const look = () => {
      setMenu(windowDocument(MAIN_MENU));
      setQuick(windowDocument(QUICK_ACCESS));
    };
    look();
    const timer = setInterval(look, WINDOWS_MS);
    return () => clearInterval(timer);
  }, []);
  useBarNav(!!main && settings.enabled && !off);
  useLibraryMark(main, settings.enabled && !off);
  useGameQuickWatch(quick, settings.enabled && !off);
  useGameBlur(main, settings.enabled && !off);
  if (!settings.enabled || off) return null;
  return <>
    {main && <BarHost document={main} main={true} />}
    {menu && menu !== main && <BarHost document={menu} main={false} relay={main} />}
    {quick && quick !== main && quick !== menu && <BarHost document={quick} main={false} quick={true} relay={main} />}
  </>;
}

function BarHost({ document, main, relay, quick = false }: { document: Document; main: boolean; relay?: Document | null; quick?: boolean }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const game = useGameQuick();
  useEffect(() => {
    if (!document?.body) return;
    placeSheet(document, "bar", CSS + chipYieldCss());
    const element = document.createElement("div");
    element.setAttribute(ROOT, "");
    document.body.appendChild(element);
    setHost(element);
    return () => {
      removeSheet(document, HIDE_KEY);
      removeSheet(document, "bar");
      element.remove();
      setHost(null);
    };
  }, [document]);
  if (!host) return null;
  return createPortal(<Guard document={document}>
    <Bar document={document} main={main} quick={quick} />
    {relay && (quick ? game.open && <Relay from={relay} into={document} shift={quickLeft} /> : <Relay from={relay} into={document} />)}
  </Guard>, host);
}
