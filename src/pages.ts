import { useQuickStart } from "./quickstart";
import { useQuietFriends } from "./friends";
import { useEffect } from "react";
import { safety } from "./safety";
import { FOCUS_RING } from "./native";
import { useSettings } from "./settings";
import { HOME, followPath } from "./where";
import { afterFrame } from "./calm";
import { ROOT, mainDocument, modules, pick, placeSheet, removeSheet, rule, rules } from "./steam";

// The main window's look: rounded game capsules with a soft white ring when selected, a white pill
// for Play (the only solid white element), glass for the other buttons and sections, a search field
// that floats as a pill, and a footer that fades instead of a dark strip. Only colours, radii,
// shadows and transforms change; Steam's layout and navigation stay its own.

const KEY = "pages";
const CHECK_MS = 3000;
const EASE = "cubic-bezier(.2, .8, .2, 1)";
const PILL = "background: rgba(255, 255, 255, .2) !important; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .45) !important;";
const SOFT = "background: rgba(255, 255, 255, .12) !important; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .14);";

// Home shows the selected game's logo (or its name when it has none) in one fixed place, centred above
// the row, drawn by Vitrum in its own element inside Steam's home section (so it scrolls away with it).
const LOGO_CLASS = "amv-home-logo";
const LOGO_MS = 200;
const LOGO_RETRY_MS = 60_000;
type Overview = { display_name?: string };
type AppStore = { GetAppOverviewByAppID(id: number): Overview | null; GetCustomLogoImageURLs(app: Overview): string[] };
// Logos come in every shape and with any amount of empty border, so each one is measured once (its
// visible part, without the transparent border) and drawn to cover about the same area: a small square
// logo grows, a long or large one shrinks, and none leaves the box.
type Logo = { url: string; ratio: number; box: [number, number, number, number] };
const LOGO_AREA = 30000;
const LOGO_MAX_W = 420;
const LOGO_MAX_H = 170;
// The box they are drawn in: this part of the screen's width, and this height (see its rule below).
const LOGO_BOX_W = .76;
const LOGO_BOX_H = 240;
const logos = new Map<string, Logo | null>();
const loading = new Set<string>();

function store(): AppStore | undefined {
  return (globalThis as unknown as { appStore?: AppStore }).appStore;
}

function gameName(id: string): string {
  try { return store()?.GetAppOverviewByAppID(Number(id))?.display_name ?? ""; } catch { return ""; }
}

function logoUrl(id: string): string {
  try {
    const app = store()?.GetAppOverviewByAppID(Number(id));
    const custom = app ? store()?.GetCustomLogoImageURLs(app)?.[0] : undefined;
    if (custom) return custom;
  } catch { /* Steam's store changed: the library asset below is still tried */ }
  return `/assets/${id}/logo.png`;
}

/** The visible part of a logo, as fractions of the image (the whole image if it cannot be read). */
function visibleBox(document: Document, image: HTMLImageElement): [number, number, number, number] {
  try {
    const scale = Math.min(1, 200 / image.naturalWidth);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return [0, 0, 1, 1];
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 16) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
    }
    if (right < left || bottom < top) return [0, 0, 1, 1];
    return [left / width, top / height, (right + 1) / width, (bottom + 1) / height];
  } catch {
    return [0, 0, 1, 1];
  }
}

/** The logo for `id` once known to load (null when there is none); undefined while finding out. */
function knownLogo(document: Document, id: string): Logo | null | undefined {
  if (logos.has(id)) return logos.get(id);
  if (!loading.has(id)) {
    loading.add(id);
    const url = logoUrl(id);
    const probe = document.createElement("img");
    probe.onload = () => {
      loading.delete(id);
      if (probe.naturalWidth <= 1 || probe.naturalHeight <= 1) { logos.set(id, null); return; }
      const box = visibleBox(document, probe);
      const ratio = (probe.naturalWidth * (box[2] - box[0])) / (probe.naturalHeight * (box[3] - box[1]));
      logos.set(id, { url, ratio, box });
    };
    probe.onerror = () => {
      loading.delete(id);
      logos.set(id, null);
      // It may only have been the network: the logo is asked for again on a later visit.
      setTimeout(() => { if (logos.get(id) === null) logos.delete(id); }, LOGO_RETRY_MS);
    };
    probe.src = url;
  }
  return undefined;
}

/** Hides whichever of the capsule's badges Steam still has (each one on its own). */
function badges(found: Array<string | null>): string {
  const list = found.filter(Boolean);
  return list.length ? `${list.join(", ")} { display: none !important; }` : "";
}

export function pagesCss(): string {
  const search = modules("SearchAndTitleContainer", "SearchFieldBackground", "SearchBox");
  const capsule = modules("LibraryItemBox", "Capsule", "AppPortraitBanner");
  const art = modules("GreyBackground", "LandscapeImage", "Container");
  const carousel = modules("BasicGameCarouselItem", "CarouselCapsuleBackgroundGlow");
  const events = modules("EventPreviewContainer");
  const footer = modules("BasicFooter", "FooterLegend");
  const tabs = modules("GamepadTabbedPage", "Tab", "Selected", "TabRow");
  const friends = modules("FriendsPlayingNowBadge");
  const play = modules("PlayButtonContainer", "PlayButton");
  const buttons = modules("MenuButton", "ControllerConfigButton");
  const details = modules("ScrollContainer", "Glassy", "HeaderLoaded");
  const root = modules("AppDetailsRoot");
  const sections = modules("AppDetailsSectionContainer");
  const box = pick(capsule, "LibraryItemBox");
  const home = modules("RecentSection", "TabbedContent");
  const recent = modules("RecentGamesContainer", "RecentGamesInnerContainer", "RecentGamesBackgroundImages");
  const item = modules("LibraryItemBox", "Portrait", "InRecentGames");
  const hero = modules("TopCapsule", "ImgSrc", "TitleLogo");
  const app = modules("PlaySection", "AppDetailsRoot");
  const backdrop = modules("BackdropGlass", "Backdrop");
  const overlay = modules("LibraryItemOverlayOuterArea", "AppPortraitBannerContainer", "LibraryItemBox");
  const focusRing = modules("FocusRingRoot", "FocusRing");

  return [
    rule([pick(search, "SearchAndTitleContainer")], c => `${c} { background: transparent !important; } ${c} svg { color: #fff !important; fill: #fff; }`),
    rule([pick(search, "SearchFieldBackground")], f => `${f} { background: rgba(10, 10, 12, .55) !important; border: 1px solid rgba(255, 255, 255, .16);
      border-radius: 18px !important; top: 3px !important; bottom: 3px !important; left: 10px !important; right: 6px !important;
      width: auto !important; height: auto !important; backdrop-filter: blur(24px) saturate(1.4); }`),
    rule([pick(search, "SearchBox")], b => `${b} { color: #fff !important; background: transparent !important; } ${b}::placeholder { color: rgba(255, 255, 255, .55) !important; }`),

    // Reached with the D-pad, the search shows it like the bar's buttons do.
    rule([pick(search, "SearchAndTitleContainer"), pick(search, "SearchFieldBackground")], (c, f) =>
      `${c}:is(.gpfocuswithin, :focus-within) ${f} { border-color: transparent !important; box-shadow: ${FOCUS_RING} !important; }`),

    // The art is also clipped to the rounded shape (clip-path), not only by the rounded corners: while a capsule
    // lifts and grows, Chromium draws it on a layer of its own and the plain rounding no longer cuts its corners.
    // The chosen capsule also gets Steam's shine, a square layer over the art whose corners stuck out of the
    // ring: it takes the capsule's rounding.
    rule([box], b => `${b} { border-radius: 14px !important; transition: transform .35s ${EASE}, box-shadow .35s ease, outline-color .2s ease; }
      ${b} img { border-radius: 14px !important; }
      ${b} > *, ${b} img { clip-path: inset(0 round 14px); }
      ${b}::before, ${b}::after { border-radius: 14px !important; }
      ${b}.gpfocus { outline: 2px solid rgba(255, 255, 255, .85) !important; outline-offset: 3px; box-shadow: 0 18px 40px rgba(0, 0, 0, .55) !important;
        transform: translateY(-5px); }`),
    rule([box, pick(art, "Container")], (b, c) => `${b} ${c} { border-radius: 14px !important; overflow: hidden; }`),
    // Capsules show only the game's art: no compatibility, update or copies icons, no "new" banner.
    badges(["LibraryItemOverlayOuterArea", "AppPortraitBannerContainer", "LibraryItemBoxSubscript", "LibraryItemUpdateBadge",
      "ComingSoonBanner", "SteamDeckCompatIcon"].map(key => pick(overlay, key))),
    // "See more in the library" at the end of the row: a glass card like the capsules, with the same ring.
    rule([pick(carousel, "TextBoxCarouselContents")], t => `${t} { border-radius: 14px !important; background: rgba(255, 255, 255, .1) !important;
      border: 1px solid rgba(255, 255, 255, .14); box-sizing: border-box; color: rgba(255, 255, 255, .85) !important; margin-left: 7px;
      transition: transform .35s ${EASE}, box-shadow .35s ease, background .2s ease, border-color .2s ease; }
      ${t}.gpfocus { outline: 2px solid rgba(255, 255, 255, .85) !important; outline-offset: 3px; background: rgba(255, 255, 255, .2) !important;
      border-color: transparent; color: #fff !important; box-shadow: 0 18px 40px rgba(0, 0, 0, .55) !important; transform: translateY(-5px); }`),
    // Steam follows that tile with its own floating focus ring, drawn outside the row's zoom, so it showed
    // as a stray line beside the tile. Every game on home has Vitrum's ring instead.
    rule([pick(home, "RecentSection"), pick(focusRing, "FocusRing")], (r, f) => `body:has(${r}) ${f} { display: none !important; }`),
    // Steam's glow under the selected game is clipped by the row and drew a band across the art.
    rule([pick(carousel, "CarouselCapsuleBackgroundGlow")], g => `${g} { display: none !important; }`),
    rule([pick(capsule, "AppPortraitBanner")], b => `${b} { background: rgba(60, 62, 68, .85) !important;
      box-shadow: none !important; border-radius: 0 0 10px 10px; color: #fff !important; }`),
    // Home, in two parts. The first fills the screen: the selected game's art behind, a smaller row of
    // games low on the screen (as on a console) and the game's name large above it. Going down reaches
    // the second part, Steam's news / friends / recommended tabs, and the first scrolls away.
    rule([pick(home, "TabbedContent")], t => `${t} { margin-top: 0 !important; }`),
    rule([pick(home, "RecentSection")], r => `${r} { height: 100vh !important; }`),
    rule([pick(recent, "RecentGamesContainer")], c => `${c} { height: 100vh !important; box-sizing: border-box; display: flex;
      flex-direction: column; justify-content: flex-end; padding-bottom: 0 !important; }`),
    rule([pick(recent, "RecentGamesBackgroundContainer"), pick(recent, "RecentGamesBackgroundImages")], (c, i) =>
      `${c}, ${i} { height: 100% !important; -webkit-mask-image: none !important; mask-image: none !important; }
      ${i} > *, ${i} img { height: 100% !important; object-fit: cover; }
      ${c}::after { content: ""; position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(180deg, rgba(0, 0, 0, .25) 0, transparent 25%, transparent 45%, rgba(6, 7, 9, .7) 100%); }`),
    rule([pick(recent, "RecentGamesBackgroundImage")], i => `${i} { filter: brightness(.72) !important; }`),
    // Changing game on home: instead of Steam's sideways wipe, the old art fades away while the new one
    // fades in and settles from a slight zoom, as Apple TV does.
    // (Steam's newer build stacks the new art over the old instead of sliding, and has no OffScreen.)
    rule([pick(recent, "RecentGamesBackgroundImage")], image => `
      ${image} { animation: amv-art-in .6s ${EASE} both !important; transform-origin: center; }`),
    rule([pick(recent, "RecentGamesBackgroundImage"), pick(recent, "OffScreen")], (image, off) => `
      ${image}${off} { animation: amv-art-out .45s ease both !important; }`),
    `@keyframes amv-art-in { from { opacity: 0; transform: scale(1.04); } to { opacity: 1; transform: none; } }
    @keyframes amv-art-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: scale(1.01); } }`,
    // Capsules on home keep Steam's size and shape, with room between them. The art fills the whole
    // capsule (the wide one was a few pixels short, which left a gap inside the ring at the bottom).
    rule([pick(item, "LibraryItemBox"), pick(item, "InRecentGames"), pick(item, "Portrait")], (b, r, p) => `
      ${b}${r} { width: calc(100% - 14px) !important; margin-left: 7px !important; }
      ${b}${r}${p} { height: 100% !important; }
      ${b}${r} > div:first-child { height: 100% !important; padding-top: 0 !important; }
      ${b}${r} img { height: 100% !important; width: 100% !important; object-fit: cover !important; }`),
    // The line Steam draws after the featured game becomes a soft one that fades at both ends.
    rule([pick(carousel, "FeaturedSeparator")], s => `${s} { background: linear-gradient(180deg, transparent, rgba(255, 255, 255, .28), transparent) !important;
      width: 1px !important; border: none !important; box-shadow: none !important; }`),
    rule([pick(recent, "RecentGamesHeader")], h => `${h} { display: none !important; }`),
    // The button legend at the bottom is left out everywhere (the buttons work the same), which leaves
    // the room to the games.
    rule([pick(footer, "BasicFooter")], f => `${f}${f} { display: none !important; }
      /* An open screenshot kept that room too: it fills the screen instead (a name Steam writes as it is). */
      .OpenedItemContainer { bottom: 0 !important; }`),
    rule([pick(recent, "RecentGamesInnerContainer"), pick(carousel, "BasicGameCarousel")], (inner, grid) => `${inner} { zoom: .85; }
      ${inner} ${grid} { height: 400px !important; }
      ${inner} .ReactVirtualized__Grid__innerScrollContainer { overflow: visible !important; max-height: none !important; transform: translateY(140px); }`),
    // Steam's name and play time over the selected game give way to Vitrum's logo (see useLogos), which
    // stays in one place, centred above the row.
    rule([pick(recent, "RecentGamesInnerContainer"), pick(carousel, "CarouselGameLabelWrapper")], (inner, wrap) =>
      `${inner} ${wrap} { display: none !important; }`),
    rule([pick(recent, "RecentGamesContainer")], c => `${c} { position: relative; }
      ${c} > .${LOGO_CLASS} { position: absolute; left: 12%; right: 12%; top: 52px; height: ${LOGO_BOX_H}px; z-index: 2; pointer-events: none;
        display: flex; align-items: center; justify-content: center; text-align: center;
        background: var(--amv-logo) var(--amv-logo-place, center) / var(--amv-logo-size, contain) no-repeat; filter: drop-shadow(0 3px 8px rgba(0, 0, 0, .35));
        color: #fff; font-size: 36px; font-weight: 700; letter-spacing: -.4px; line-height: 1.15; text-shadow: 0 2px 12px rgba(0, 0, 0, .5);
        transition: opacity .3s ease; }
      ${c} > .${LOGO_CLASS}.amv-in { animation: amv-title-in .5s ${EASE} both; }
      ${c} > .${LOGO_CLASS}.amv-out { animation: amv-title-out .35s ease both; }
      ${c}:not(.gpfocuswithin) > .${LOGO_CLASS} { opacity: 0; }`),
    // The logo changes by scaling horizontally while it crossfades: the new one comes in slightly widened
    // and settles to its width, the old one narrows a little as it fades. The height never changes.
    `@keyframes amv-title-in { from { opacity: 0; transform: scaleX(1.045); } to { opacity: 1; transform: none; } }
    @keyframes amv-title-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: scaleX(.96); } }`,
    rule([pick(events, "EventPreviewContainer")], e => `${e} { border-radius: 14px !important; overflow: hidden; }`),
    rule([pick(tabs, "Tab"), pick(tabs, "Selected")], (t, s) => `${t}${s} { ${PILL} }
      ${t}.gpfocus { background: rgba(255, 255, 255, .32) !important; color: #fff !important; }`),
    rule([pick(friends, "FriendsPlayingNowBadge")], f => `${f} { background: rgba(255, 255, 255, .18) !important; }`),

    // Play / Install and the arrow beside it (where to play) are one white piece with a hairline between them. Chosen,
    // it swells and glows, without an outline; with the arrow chosen, its end darkens a little.
    rules(play, c => {
      const box = `.${c.PlayButtonContainer}`;
      const parts = [c.PlayButton, c.StreamingSelector].filter(Boolean).map(name => `${box} > .${name}`);
      const each = (tail: string) => parts.map(part => part + tail).join(", ");
      return `${box} { border-radius: 16px !important; overflow: hidden; background: rgba(255, 255, 255, .88) !important; box-shadow: 0 6px 18px rgba(0, 0, 0, .28) !important;
        transition: transform .25s ${EASE}, background .2s ease, box-shadow .25s ease; }
      ${box}:has(.gpfocus) { transform: scale(1.03); background: #fff !important; box-shadow: 0 0 24px rgba(255, 255, 255, .38), 0 12px 30px rgba(0, 0, 0, .4) !important; }
      ${each("")} { background: transparent !important; border-radius: 0 !important; }
      ${each("")}, ${each(" *")} { color: #0a0a0c !important; }
      ${each(" svg")} { fill: currentColor !important; }
      ${each("::after")} { display: none !important; }
      ${c.StreamingSelector ? `${box} > .${c.StreamingSelector} { width: 40px !important; margin: 0 !important; padding: 0 !important; justify-content: center; transition: background .2s ease; }
      ${box} > .${c.StreamingSelector}::before { content: ""; position: absolute; left: 0; top: 13px; bottom: 13px; width: 1px; background: rgba(10, 10, 12, .18); }
      ${box} > .${c.StreamingSelector}.gpfocus { background: rgba(10, 10, 12, .13) !important; }
      ${box} > .${c.StreamingSelector}.gpfocus::before { opacity: 0; }` : ""}
      ${c.Disabled ? `.${c.Disabled} ${box}, ${box}.${c.Disabled} { opacity: .55; }` : ""}
      ${c.ShutdownAppButton ? `.${c.ShutdownAppButton} { border-radius: 14px !important; ${SOFT} transition: background .2s ease, transform .25s ${EASE} !important; }
      .${c.ShutdownAppButton}.gpfocus { ${PILL} color: #fff !important; transform: scale(1.05); }` : ""}`;
    }),
    rule([pick(buttons, "MenuButton")], m => `${m} { border-radius: 14px !important; ${SOFT} transition: background .2s ease, transform .25s ${EASE}; }
      ${m}.gpfocus { ${PILL} color: #fff !important; transform: scale(1.05); } ${m}.gpfocus svg { fill: #fff !important; color: #fff !important; }`),
    rule([pick(details, "ScrollContainer"), pick(details, "Glassy")], (s, g) => `${s}${g} { background: transparent !important; }`),
    // Game page, in two parts like home: the art fills the screen with the logo low on it and Play,
    // the controller and the game settings along the bottom. Going down reaches Steam's tabs (activity,
    // your stuff, community, info) and the art scrolls away.
    rule([pick(details, "Header"), pick(details, "HeaderLoaded"), pick(details, "AppDetailsOverviewPanel"), pick(details, "Container")],
      (h, loaded, panel, container) => `
      ${h}${loaded} { height: 100vh !important; min-height: 100vh !important; }
      ${panel} { margin-top: -104px !important; position: relative; }
      ${panel}::before { content: ""; position: absolute; left: 0; right: 0; bottom: 100%; height: 220px; pointer-events: none;
        background: linear-gradient(180deg, transparent, rgba(8, 9, 12, .6)); }
      ${panel} { background: linear-gradient(180deg, rgba(8, 9, 12, .6) 0, rgba(10, 11, 14, .82) 100px,
        rgba(10, 11, 14, .94) 160px) !important; }
      ${panel} > ${container} { background: transparent !important; backdrop-filter: none !important; }`),
    // Steam puts a blurred, brightened copy of the art behind Play; over the full-screen art it washed
    // the row out.
    rule([pick(details, "AppDetailsOverviewPanel"), pick(backdrop, "BackdropGlass"), pick(backdrop, "Backdrop")], (panel, glassy, back) =>
      `${panel} ${glassy}, ${panel} ${back} { display: none !important; }`),
    rule([pick(hero, "TopCapsule"), pick(hero, "HeaderBackgroundImage"), pick(hero, "ImgContainer"), pick(hero, "ImgSrc")], (top, back, box, img) => `
      ${top}, ${back}, ${box} { height: 100% !important; }
      ${top} { background: #0a0b0e; }
      ${img} { height: 100% !important; width: 100% !important; object-fit: cover !important; }`),
    rule([pick(hero, "TopCapsule"), pick(hero, "BoxSizerContainer")], (top, logo) =>
      `${top} ${logo} { top: auto !important; bottom: 118px !important; height: 40% !important; }`),
    rule([pick(app, "PlaySection")], p => `${p} { background: transparent !important; padding-bottom: 16px !important; }`),
    rule([pick(app, "AppDetailsContainer")], c => `${c} { margin-top: 28px !important; }`),
    rule([pick(root, "AppDetailsRoot")], r => `${r} { background: transparent !important; }`),
    rule([pick(sections, "AppDetailsSectionContainer")], s => `${s} { border-radius: 16px !important; background: rgba(255, 255, 255, .06) !important;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .08); overflow: hidden; }`),
    // Steam's generic buttons (settings, dialogs): rounded like the rest.
    ".DialogButton { border-radius: 12px !important; }",
  ].filter(Boolean).join("\n");
}

const PAGE_KEY = "transitions";
// The old page is gone before the new one is half in: they cross without either showing through the other for long.
const LEAVE = "opacity .13s cubic-bezier(.4, 0, 1, 1)";
const ENTER = "opacity .26s cubic-bezier(.2, 0, 0, 1) .05s, transform .34s cubic-bezier(.16, 1, .3, 1) .05s";

/**
 * Going from one page to another: Steam shrinks the old page, waits a fifth of a second on an empty screen and takes
 * more than half a second to bring the new one. Here the new page starts almost at once and settles in a third
 * of a second. Steam still decides when each step happens, so nothing it counts on changes.
 */
export function transitionsCss(): string {
  return rules(modules("TopLevelTransition", "Enter", "EnterActive", "Exit", "ExitActive"), c => {
    const page = `.${c.TopLevelTransition}`;
    return `${page}.${c.Enter} { transform: scale(.985); }
    ${c.NoTransitionZoom ? `${page}.${c.Enter}.${c.NoTransitionZoom} { transform: none; }` : ""}
    ${page}.${c.Enter}.${c.EnterActive}, ${page}.${c.EnterActive} { opacity: 1; transform: none; transition: ${ENTER}; }
    ${page}.${c.ExitActive} { opacity: 0; transform: none; transition: ${LEAVE}; }
    @media (prefers-reduced-motion: reduce) { ${page}:is(.${c.Enter}, .${c.EnterActive}, .${c.ExitActive}) { transform: none; } }`;
  });
}

let homeSelectors: { container: string | null; inner: string | null } | null = null;

const logoIn = (container: Element) => container.querySelector(`:scope > .${LOGO_CLASS}:not(.amv-out)`) as HTMLElement | null;

/** The game chosen on home, when its logo is known and is not the one shown yet. */
function nextLogo(document: Document): { container: HTMLElement; id: string; found: Logo | null } | null {
  if (!homeSelectors) {
    const recent = modules("RecentGamesContainer", "RecentGamesInnerContainer");
    homeSelectors = { container: pick(recent, "RecentGamesContainer"), inner: pick(recent, "RecentGamesInnerContainer") };
  }
  const { container: containerSelector, inner } = homeSelectors;
  if (!containerSelector || !inner) return null;
  const container = document.querySelector<HTMLElement>(containerSelector);
  if (!container) return null;
  const art = container.querySelector(`${inner} .gpfocus img`)?.getAttribute("src") ?? "";
  const id = /(?:assets|customimages)\/(\d+)/.exec(art)?.[1];
  if (!id || logoIn(container)?.dataset.app === id) return null;
  const found = knownLogo(document, id);
  return found === undefined ? null : { container, id, found };
}

/**
 * Shows it: each logo is an element of its own that comes in while the one before fades out. What has to be
 * measured is read first and everything is written after, so Steam's page is never laid out in between.
 */
function placeLogo(document: Document) {
  const next = nextLogo(document);
  if (!next) return;
  const { container, id, found } = next;
  const width = container.clientWidth * LOGO_BOX_W;
  const before = logoIn(container);
  const logo = document.createElement("div");
  logo.className = `${LOGO_CLASS} amv-in`;
  logo.setAttribute(ROOT, "logo");
  logo.dataset.app = id;
  if (found) {
    logo.style.setProperty("--amv-logo", `url("${found.url}")`);
    fitLogo(logo, found, width);
  } else {
    logo.textContent = gameName(id);
  }
  container.appendChild(logo);
  if (before) {
    before.classList.replace("amv-in", "amv-out");
    setTimeout(() => { try { before.remove(); } catch { /* window gone */ } }, LEAVE_MS);
  }
}

const LEAVE_MS = 400;

/**
 * Sizes the logo so its visible part covers LOGO_AREA, centred in Vitrum's box, which spans the free space
 * between the top bar and the row of games (so the logo sits halfway between them).
 */
function fitLogo(logo: HTMLElement, found: Logo, boxWidth: number) {
  if (boxWidth <= 0) return;
  let width = Math.sqrt(LOGO_AREA * found.ratio);
  let height = width / found.ratio;
  const shrink = Math.min(1, Math.min(LOGO_MAX_W, boxWidth) / width, Math.min(LOGO_MAX_H, LOGO_BOX_H) / height);
  width *= shrink;
  height *= shrink;
  const [left, top, right, bottom] = found.box;
  const fullWidth = width / (right - left);
  const fullHeight = height / (bottom - top);
  const x = boxWidth / 2 - (left + (right - left) / 2) * fullWidth;
  const y = LOGO_BOX_H / 2 - (top + (bottom - top) / 2) * fullHeight;
  logo.style.setProperty("--amv-logo-size", `${fullWidth.toFixed(1)}px ${fullHeight.toFixed(1)}px`);
  logo.style.setProperty("--amv-logo-place", `${x.toFixed(1)}px ${y.toFixed(1)}px`);
}

function removeLogos(document: Document | null) {
  try { document?.querySelectorAll(`.${LOGO_CLASS}`).forEach(element => element.remove()); } catch { /* window gone */ }
}

/** Follows the selected game on home and puts its logo in place of its name. */
export function useLogos(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let document: Document | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancel = () => {};
    let waiting = false;
    const look = () => {
      try {
        document = mainDocument();
        // Looking is cheap; only when there is a logo to change does it wait for the next frame (see calm.ts).
        if (waiting || !document || !nextLogo(document)) return;
        const window = document;
        waiting = true;
        cancel = afterFrame(window, () => {
          waiting = false;
          try { placeLogo(window); } catch (error) { safety.failed("pages", error); }
        });
      } catch (error) {
        safety.failed("pages", error);
      }
    };
    // Only home has the row to follow: on any other page, and over a game, nothing runs.
    const stop = followPath(path => {
      clearInterval(timer);
      timer = path === HOME || !path ? setInterval(look, LOGO_MS) : undefined;
      if (timer) look();
    });
    return () => { stop(); clearInterval(timer); cancel(); removeLogos(document); };
  }, [on]);
}

/** Keeps one of Vitrum's sheets in Steam's main window while `on`. */
function useMainSheet(on: boolean, key: string, build: () => string) {
  useEffect(() => {
    if (!on) return;
    let placed: Document | null = null;
    let css = "";
    const check = () => {
      try {
        const document = mainDocument();
        if (!document) return;
        if (placed && placed !== document) removeSheet(placed, key);
        // Steam's names do not change while it runs, so the sheet is written once.
        css = css || build();
        if (css) placeSheet(document, key, css);
        placed = document;
      } catch (error) {
        safety.failed("pages", error);
      }
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => { clearInterval(timer); removeSheet(placed, key); };
  }, [on]);
}

/** A Decky global component that draws nothing: it only keeps the pages dressed. */
export function Pages() {
  const settings = useSettings();
  const off = safety.useOff("pages");
  useMainSheet(settings.enabled && settings.pages && !off, KEY, pagesCss);
  useMainSheet(settings.enabled && settings.transitions && !off, PAGE_KEY, transitionsCss);
  useLogos(settings.enabled && settings.pages && !off);
  useQuickStart(settings.enabled && settings.quick_start && !off);
  useQuietFriends(settings.enabled && settings.quiet_friends && !off);
  return null;
}
