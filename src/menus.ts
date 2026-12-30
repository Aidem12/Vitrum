import { Router } from "@decky/ui";
import { gameInFront } from "./where";
import { everyCalm } from "./calm";
import { useEffect } from "react";
import { Ink, backgroundAlong, inkFor } from "./contrast";
import { useEntries } from "./entries";
import { useMainPlugins } from "./mainplugins";
import { usePluginTabs } from "./quicktabs";
import { safety } from "./safety";
import { MAIN_MENU, QUICK_ACCESS, ROOT, anyName, flag, mainDocument, modules, pick, placeSheet, removeSheet, rule, rules, windowDocument } from "./steam";
import { useSettings } from "./settings";

// Glass for the STEAM menu (left) and the Quick Access menu (right): Steam's solid dark panels become
// translucent, so the game or page behind shows through (Steam already blurs it when a menu opens).
// The selection is a translucent white pill with a fine light ring; the current page keeps a small
// white mark. Only colours, borders and opacity/transform animations change: Steam's layout and
// navigation stay its own. The menu windows can be rebuilt by Steam, so the sheets are checked again
// every couple of seconds.

const KEY = "menus";
const CHECK_MS = 2000;
// Over Steam's own pages the menus are very clear (Steam already blurs and darkens the page behind them).
const GLASS = "background-color: rgba(24, 26, 30, .5) !important;";
// Quick Access's glass over Steam's pages.
const QUICK_GLASS = "background: rgba(26, 28, 32, .66) !important;";
// With the game in front both side menus share one glass, a little deeper than the STEAM menu's at home so
// a white page behind does not wash the words out. (Quick Access's home glass, over a game, read as solid
// black: looked at side by side on a Steam Deck, the two menus match at the same tint.)
const GAME_TINT = "rgba(24, 26, 30, .58)";
// The clear border around the menu cards.
const CARD_GAP = 8;
// Steam's bar is drawn in the STEAM menu's window over a game: the game's panel starts below it.
const BAR_HEIGHT = 40;
const RUNNING = "data-amv-running";
const MOTION = "data-amv-motion";
// On Steam's main window while the game itself is in front (not only running behind Steam's pages).
export const IN_GAME = "data-amv-ingame";
const SHADOW = "text-shadow: 0 1px 3px rgba(0, 0, 0, .55);";
const LINE = "rgba(255, 255, 255, .12)";
const EASE = "cubic-bezier(.2, .8, .2, 1)";
// The side menus open with a long, soft ease that slows right down at the end.
const GLIDE = "cubic-bezier(.16, 1, .3, 1)";
// The selection, as Apple's focus does it (tvOS, visionOS): nothing slides sideways or changes weight; the
// chosen option brightens and swells a little in place with a soft spring, and its icon glows. Moving down
// a list then reads as one light passing from option to option, not as steps.
const SPRING = "cubic-bezier(.34, 1.36, .64, 1)";
// Switches and sliders glide, with no bounce.
const GLIDE_SOFT = "cubic-bezier(.4, 0, .2, 1)";
// The fill of a switch that is on, and of a slider's track: white instead of Steam's blue.
const INK = "#eceef2";
const KNOB_DARK = "#0c0d10";
const DIM = "color: rgba(255, 255, 255, .6) !important;";
const MOVE = `transition: color .22s ease, transform .4s ${SPRING}, filter .22s ease, opacity .22s ease; transform-origin: left center;`;
const LIT = "color: #fff !important; filter: drop-shadow(0 0 8px rgba(255, 255, 255, .6));";
const SWELL = "transform: scale(1.035);";
// The side menus float as rounded cards: a clear border (outside Steam's layout, so nothing moves) leaves
// a gap all around, the glass is clipped inside it, and a fine inner line draws the edge.
const CARD = `border: 8px solid transparent !important; background-clip: padding-box !important; box-sizing: border-box !important;
  border-radius: 32px !important; box-shadow: inset 0 0 0 1px ${LINE} !important;`;

// Closing, Steam slides each side menu out to its own side and hides its window about 0.3s later. Steam's
// slide stays as it is; the menu fades out with it, gently, and the game's card leaves toward the menu's
// side, so nothing vanishes at a stroke.
// Opening, Steam's own slide takes 0.25 to 0.3s: Vitrum's part ends with it, so the menu is there as soon as it stops.
const ENTER_MS = 300;
const EXIT = "cubic-bezier(.4, 0, .2, 1)";
const KEYFRAMES = `
@keyframes amv-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes amv-panel-out-left { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(-24px) scale(.99); } }
@keyframes amv-panel-out-right { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(18px) scale(.99); } }
@keyframes amv-tab-in { from { opacity: 0; transform: scale(.85); } to { opacity: 1; transform: none; } }
@keyframes amv-panel-in { from { opacity: 0; transform: translateX(18px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes amv-menu-in { from { opacity: 0; transform: translateX(-18px) scale(.985); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { [data-amv-motion] * { animation: none !important; } }`;

/**
 * The running game at the top of the STEAM menu: its square icon gets rounded corners and, when chosen,
 * a fine ring and a soft light that follow them. Steam enlarged the whole row, which pushed it past the
 * card and cut the light into a block; it now stays in place.
 */
function runningCss(c: Record<string, string>): string {
  const row = `.${c.Item}:has(.${c.RunningAppIcon})`;
  return `${row} { transform: none !important; }
.${c.ItemOuter}:has(.${c.RunningAppIcon}) { overflow: visible !important; }
${row} .${c.ItemIcon} { filter: none !important; transform: none !important; }
.${c.RunningAppIcon} { border-radius: 8px !important; overflow: hidden !important; transition: box-shadow .25s ease; }
${row}.gpfocus .${c.RunningAppIcon} { box-shadow: 0 0 0 1.5px rgba(255, 255, 255, .85), 0 0 14px rgba(255, 255, 255, .35) !important; }`;
}

/**
 * Over a game, choosing something in the game's card shrinks the STEAM menu to a strip of icons. Steam's
 * strip was 44px, which inside the card's border left the icons touching its edges: it is wider, the
 * icons sit in its middle, and it narrows with the same glide as the menus.
 */
function narrowCss(c: Record<string, string>): string {
  const strip = `.${c.Menu}.${c.Narrow}:not(.${c.Collapsed}):not(.${c.NarrowHidden})`;
  return `${strip} { width: 72px !important; transition: width .35s ${GLIDE} !important; }
${strip} > * { transform: translateX(2px) !important; }`;
}

export function mainMenuCss(): string {
  const css = rules(modules("Menu", "ItemOuter", "Item", "Active", "ActiveDot", "ItemLabel"), c => `
.${c.Menu} { ${GLASS} ${CARD} ${SHADOW} }
${c.Open ? `.${c.Menu}.${c.Open} { animation: amv-menu-in ${ENTER_MS}ms ${GLIDE} backwards; }
body:not(:has(.${c.Open})) .${c.Menu} { animation: amv-fade-out .26s ${EXIT} forwards; }
${c.ScrollMask ? `body:not(:has(.${c.Open})) .${c.ScrollMask} { animation: amv-panel-out-left .26s ${EXIT} forwards; }` : ""}` : ""}
.${c.Item}, .${c.Item}.gpfocus, .${c.Item}.${c.Active} { background: transparent !important; box-shadow: none !important; animation: none !important; }
.${c.Item} { max-width: 100% !important; box-sizing: border-box !important; padding-left: 16px !important; padding-right: 12px !important; }
.${c.Item} .${c.ItemLabel} { min-width: 0; overflow: hidden; text-overflow: ellipsis; padding-right: 6px; }
.${c.Item} .${c.ItemLabel}, .${c.Item} .${c.ItemIcon} { ${DIM} ${MOVE} }
.${c.Item} .${c.ItemIcon} svg { fill: currentColor; }
.${c.Item}.${c.Active} .${c.ItemLabel}, .${c.Item}.${c.Active} .${c.ItemIcon} { color: rgba(255, 255, 255, .9) !important; }
.${c.Item}.gpfocus .${c.ItemLabel} { color: #fff !important; ${SWELL} }
.${c.Item}.gpfocus .${c.ItemIcon} { ${LIT} transform: scale(1.1); transform-origin: center; }
.${c.ActiveDot} { display: none !important; }
${c.Collapsed ? `.${c.Menu}.${c.Collapsed} { min-width: 76px !important; }
.${c.Menu}.${c.Collapsed} .${c.Item} { padding-left: 29px !important; }
body:has(.${c.Menu}.${c.Collapsed}) .${c.ScrollMask} { margin-left: 32px !important; }` : ""}
${c.Narrow && c.Collapsed && c.NarrowHidden ? narrowCss(c) : ""}
body[${IN_GAME}] .${c.Menu}${c.ScrollMask ? `, body[${IN_GAME}] .${c.ScrollMask}` : ""} { background-color: ${GAME_TINT} !important; }
/* Over a game the menu's window is see-through, and there a wide white glow shows as a dark ring cut at the
   icon's edges: the chosen icon gets only a small, faint one. */
body[${IN_GAME}] .${c.Item}.gpfocus .${c.ItemIcon} { filter: drop-shadow(0 0 3px rgba(255, 255, 255, .35)) !important; }
${c.FooterBoxShadow ? `.${c.FooterBoxShadow} { display: none !important; box-shadow: none !important; background: none !important; }` : ""}
${c.RunningAppIcon ? runningCss(c) : ""}
${c.ScrollMask ? `.${c.ScrollMask} { ${GLASS} background-image: none !important; ${CARD} overflow: hidden !important;
  max-width: calc(100vw - 240px) !important; animation: amv-panel-in ${ENTER_MS}ms ${GLIDE} backwards; }
body[${RUNNING}] .${c.Menu} { margin-top: 0 !important; margin-bottom: 0 !important; height: 100vh !important; max-height: 100vh !important; }
body[${RUNNING}] .${c.ScrollMask} { margin-top: ${BAR_HEIGHT}px !important; margin-bottom: 0 !important;
  height: calc(100vh - ${BAR_HEIGHT}px) !important; max-height: calc(100vh - ${BAR_HEIGHT}px) !important; }` : ""}
${c.NavigationColumn ? `.${c.NavigationColumn} { background: transparent !important; background-image: none !important; border-right: 1px solid ${LINE} !important; ${SHADOW} }
.${c.NavigationColumn}::before { display: none !important; }` : ""}
${c.AppColumn ? `.${c.AppColumn} { background: transparent !important; }` : ""}
${c.NavigationMenuItem ? `.${c.NavigationMenuItem}, .${c.NavigationMenuItem}.gpfocus { background: transparent !important; box-shadow: none !important; animation: none !important; ${DIM} ${MOVE} }
.${c.NavigationMenuItem}.gpfocus { color: #fff !important; ${SWELL} }` : ""}
${c.RunnningAppSeparator ? `.${c.RunnningAppSeparator} { background-image: linear-gradient(90deg, transparent, ${LINE}, transparent) !important; }` : ""}`);
  return css ? css + KEYFRAMES : "";
}

/**
 * The options inside Quick Access (Steam's and every plugin's): no grey box around the chosen one; as in
 * the STEAM menu, its words light up and lean in and its icon glows.
 */
function quickFieldsCss(menu: string): string {
  return rules(modules("Field", "HighlightOnFocus", "FieldLabel"), f => `
.${menu} .${f.Field}.${f.HighlightOnFocus}, .${menu} .${f.Field}.${f.HighlightOnFocus}.gpfocus,
.${menu} .${f.Field}.${f.HighlightOnFocus}.gpfocuswithin { background: transparent !important; }
.${menu} .${f.Field}.${f.HighlightOnFocus}::after { display: none !important; }
.${menu} .${f.FieldLabel} { color: rgba(255, 255, 255, .7) !important; ${MOVE} }
.${menu} .${f.Field}.gpfocuswithin .${f.FieldLabel} { color: #fff !important; ${SWELL} }
.${menu} .${f.Field} svg { transition: filter .2s ease; }
.${menu} .${f.Field}.gpfocuswithin > * svg:first-child { filter: drop-shadow(0 0 8px rgba(255, 255, 255, .6)); }
`);
}

/**
 * Quick Access is a window as wide as the screen, of which Steam shows the first 348px at the screen's right
 * edge. Over a game that window also holds Steam's bar, above the panel (at home the bar is the main
 * window's and this place is empty). Inside the card's clear border the bar sat 8px lower and further right
 * than at home: it goes to the window's top and the screen's edge, where it is at home, and only the panel
 * below it is the glass card, starting where it starts at home.
 */
function gameQuickCss(c: Record<string, string>): string {
  const bar = `.${c.QuickAccessMenu} > .${c.HeaderContainer}:not(:empty)`;
  return `.${c.QuickAccessMenu}:has(> .${c.HeaderContainer}:not(:empty)) { background: transparent !important; box-shadow: none !important; }
${bar} { margin: -${CARD_GAP}px 0 ${CARD_GAP}px -${CARD_GAP}px !important; }
${bar} + * { background: ${GAME_TINT} !important; border-radius: 24px !important; box-shadow: inset 0 0 0 1px ${LINE} !important;
  overflow: hidden !important; }`;
}

/** Over a game, the on-screen keyboard's button at the foot of the tabs: a soft glass tile instead of Steam's square.
 *  Steam pads only its top (6 px) and lets a full column squash it, which left the icon low in the tile. */
function keyboardCss(c: Record<string, string>): string {
  const key = `.${c.QuickAccessMenu} .${c.KeyboardButton}`;
  return `${key} { background: rgba(255, 255, 255, .1) !important; border: none !important; outline: none !important; border-radius: 13px !important;
  box-shadow: inset 0 0 0 1px ${LINE} !important; color: rgba(255, 255, 255, .7) !important; box-sizing: border-box !important;
  display: flex !important; align-items: center; justify-content: center; overflow: hidden;
  flex: 0 0 34px !important; height: 34px !important; padding: 0 !important; margin: 4px 0 3px -1px !important;
  transition: background .2s ease, color .2s ease, box-shadow .2s ease, transform .3s ${SPRING}; }
${key} svg { width: 24px !important; height: 24px !important; margin: 0 !important; }
${key}.gpfocus, ${key}:hover { background: rgba(255, 255, 255, .24) !important; color: #fff !important; }
${key}.gpfocus { box-shadow: inset 0 0 0 2px #fff !important; }
${key}:active { transform: scale(.94); }`;
}

export function quickAccessCss(): string {
  const css = rules(modules("QuickAccessMenu", "Tab", "Selected", "Title"), c => `
.${c.QuickAccessMenu} { ${QUICK_GLASS} ${CARD} overflow: hidden !important; ${SHADOW} }
.${c.QuickAccessMenu} .${c.Title} { background: rgba(32, 34, 38, .94) !important; box-shadow: inset 0 0 0 1px ${LINE} !important;
  border-radius: 18px !important; padding-top: 5px !important; padding-bottom: 5px !important; }
.${c.QuickAccessMenu} .${c.Title} .${c.Title} { background: none !important; box-shadow: none !important; border: none !important;
  border-radius: 0 !important; padding: 0 !important; }
${c.Open ? `.${c.Open} .${c.QuickAccessMenu} { animation: amv-panel-in ${ENTER_MS}ms ${GLIDE} backwards; }
body:not(:has(.${c.Open})) .${c.QuickAccessMenu} { animation: amv-panel-out-right .24s ${EXIT} forwards; }
body > [${ROOT}] { transition: opacity .22s ease; }
body:not(:has(.${c.Open})) > [${ROOT}] { opacity: 0; }` : ""}
${c.HeaderContainer ? gameQuickCss(c) : ""}
${c.KeyboardButton ? keyboardCss(c) : ""}
${c.Tabs ? `.${c.Tabs} { background: transparent !important; } .${c.Tabs}::after { display: none !important; }` : ""}
.${c.Tab}, .${c.Tab}.${c.Selected}, .${c.Tab}.gpfocus { background: transparent !important; box-shadow: none !important; }
.${c.Tab} { color: rgba(255, 255, 255, .55) !important; ${MOVE} }
.${c.Tab} svg { fill: currentColor; }
.${c.Tab}.${c.Selected} { color: rgba(255, 255, 255, .92) !important; }
.${c.Tab} { transform-origin: center !important; overflow: visible !important; }
.${c.Tab}.gpfocus { color: #fff !important; transform: scale(1.06); filter: drop-shadow(0 0 4px rgba(255, 255, 255, .4)); }
.${c.Tab} { animation: amv-tab-in .22s ${EASE} both; }
.${c.QuickAccessMenu} .DialogButton { background: rgba(255, 255, 255, .1) !important; color: rgba(255, 255, 255, .85) !important;
  border: none !important; box-shadow: none !important; border-radius: 999px !important;
  transition: background .2s ease, color .2s ease, transform .25s ${EASE}; }
.${c.QuickAccessMenu} .DialogButton.gpfocus { background: #fff !important; color: #0a0a0c !important; transform: scale(1.03); }
${quickFieldsCss(c.QuickAccessMenu)}`);
  return css ? css + controlsCss() + KEYFRAMES : "";
}

/**
 * Sliders (brightness, volume, microphone…) and on/off switches, in Quick Access and in Steam's pages.
 * Reached with the D-pad, a slider's track grows a little thicker and its knob swells and glows with the
 * same spring as the options; its icon lights up. A switch's knob glides across, softly and without a bounce,
 * and the fill behind it follows at the same pace (Steam's was a fifth of a second, too quick to see). A
 * transition, not an animation: it plays only when the switch changes, never when a page opens.
 *
 * Steam's blue becomes white: a switch that is on and the filled part of a slider. Every knob is black with
 * a fine white ring inside and a dark halo outside, so it stands out on the white fill as well as on the
 * grey track. A slider's knob and fill glide to a new value instead of jumping to it.
 */
export function controlsCss(): string {
  const sliders = rules(modules("SliderControl", "SliderTrack", "SliderHandle"), c => `
.${c.SliderControl} .${c.SliderTrack} { transition: height .35s ${SPRING}, background-color .2s ease !important; }
.${c.SliderControl}.gpfocus .${c.SliderTrack} { height: 9px !important; border-radius: 5px !important; }
.${c.SliderControl} .${c.SliderHandle} { transition: transform .4s ${SPRING}, box-shadow .25s ease !important; }
.${c.SliderControl}.gpfocus .${c.SliderHandle} { animation: none !important; transform: scale(1.15);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, .5), 0 0 12px rgba(255, 255, 255, .45) !important; }
`) + rules(modules("FieldIcon", "FieldChildrenWithIcon"), f => `
.${f.FieldChildrenWithIcon} > .${f.FieldIcon} { transition: color .22s ease, filter .22s ease, transform .4s ${SPRING}; }
.${f.FieldChildrenWithIcon}:has(.gpfocus) > .${f.FieldIcon} { ${LIT} transform: scale(1.12); }`);
  const switches = rules(modules("Toggle", "ToggleRail", "ToggleSwitch", "On", "Field"), c => `
.${c.Toggle} .${c.ToggleSwitch} { transition: transform .45s ${GLIDE_SOFT}, box-shadow .3s ease, background .25s ease !important; }
.${c.Toggle} .${c.ToggleRail}::before { transition: transform .45s ${GLIDE_SOFT} !important; }
.${c.Toggle}.gpfocus .${c.ToggleSwitch} { box-shadow: 0 0 10px rgba(255, 255, 255, .5) !important; }`);
  return sliders + switches + inkCss() + sliderLabelsCss();
}

/** White fills and black knobs (see controlsCss), found by name: a name Steam drops leaves its blue in place. */
function inkCss(): string {
  const ring = "inset 0 0 0 1.5px rgba(255, 255, 255, .55), 0 0 0 2.5px rgba(0, 0, 0, .35), 0 1px 6px rgba(0, 0, 0, .4)";
  const rail = anyName(modules("ToggleRail"), "ToggleRail");
  const knob = anyName(modules("ToggleSwitch"), "ToggleSwitch");
  const handle = anyName(modules("SliderHandle"), "SliderHandle");
  const track = anyName(modules("SliderTrack"), "SliderTrack");
  const tick = anyName(modules("SliderNotchTick", "TickActive"), "SliderNotchTick");
  const reached = anyName(modules("SliderNotchTick", "TickActive"), "TickActive");
  const bubble = anyName(modules("CompoundSliderSubSliderLabelInternal"), "CompoundSliderSubSliderLabelInternal");
  return [
    rule([rail], r => `${r}::before { background: ${INK} !important; }`),
    rule([knob], k => `${k} { background: ${KNOB_DARK} !important; box-shadow: ${ring} !important; }`),
    rule([handle], h => `${h} { background: ${KNOB_DARK} !important; box-shadow: ${ring} !important; }`),
    // Doubled to outweigh Steam's own colour; the volume popup's (in volumeCss) still outweighs this one.
    rule([track], t => `${t}${t} { --left-track-color: ${INK}; }`),
    rule([tick, reached], (t, a) => `${t}${a} { background-color: ${INK} !important; }`),
    rule([bubble], b => `${b} { color: ${KNOB_DARK} !important; }`),
    `@property --normalized-slider-value { syntax: "<number>"; inherits: true; initial-value: 0; }
[style*="--normalized-slider-value"] { transition: --normalized-slider-value .32s cubic-bezier(.25, .8, .25, 1); }`,
  ].join("\n");
}

/**
 * The words under a slider's marks (Quick Access's scaling options, for one): Steam centres each one on its
 * mark, so in Spanish the first and last ran past the panel's edges. The first one lines up with the start
 * of the track and the last with its end, a little smaller and not in capitals so neighbours do not touch.
 * A value written beside a slider's name ("60 FPS (60 Hz)") is shown whole instead of being cut short.
 */
function sliderLabelsCss(): string {
  const notch = anyName(modules("SliderNotch", "SliderNotchLabel"), "SliderNotch");
  const label = anyName(modules("SliderNotch", "SliderNotchLabel"), "SliderNotchLabel");
  const left = anyName(modules("SliderNotchLabel", "AlignToLeft"), "AlignToLeft");
  const right = anyName(modules("SliderNotchLabel", "AlignToRight"), "AlignToRight");
  const value = anyName(modules("DescriptionValue", "DescriptionValueText"), "DescriptionValue");
  const text = anyName(modules("DescriptionValue", "DescriptionValueText"), "DescriptionValueText");
  // Half the width Steam gives a mark.
  const half = 12;
  return [
    rule([label], l => `${l} { font-size: 10px !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 600 !important; }`),
    rule([notch, label, left], (n, l, a) => `${n}:first-child ${l}:not(${a}) { transform: translateX(calc(50% - ${half}px)); }`),
    rule([notch, label, right], (n, l, a) => `${n}:last-child ${l}:not(${a}) { transform: translateX(calc(-50% + ${half}px)); }`),
    rule([value], v => `${v} { flex: none !important; max-width: none !important; }`),
    rule([text], t => `${t} { overflow: visible !important; text-overflow: clip !important; }`),
  ].join("\n");
}

/**
 * Steam's option menus (a game's options, power, and the other lists that open in the middle of the
 * screen): a rounded glass card, and, as in the side menus, the chosen option is its words lighting up
 * and leaning in, with no box around them.
 */
export function contextMenuCss(): string {
  return dialogCss() + optionsCss() + controlsCss();
}

/**
 * Steam's confirmation windows (restart, shut down, delete…): a rounded glass card; the chosen button is a
 * white pill, the others glass. One taller than the screen scrolls. They carry Steam's readable class names, so no lookup is needed.
 */
function dialogCss(): string {
  return `
.GenericDialogBase.DialogContent { background: rgba(24, 26, 30, .88) !important; border: 1px solid ${LINE} !important;
  border-radius: 24px !important; box-shadow: 0 18px 50px rgba(0, 0, 0, .45) !important; backdrop-filter: blur(24px);
  overflow: hidden auto !important; scroll-padding: 24px; scrollbar-width: none; animation: amv-card-in .3s ${EASE} both; }
/* Its buttons keep their room below at the end of the scroll; a shorter window has that room already. */
.GenericConfirmDialog .DialogFooter { position: relative; }
.GenericConfirmDialog .DialogFooter::after { content: ""; position: absolute; top: 100%; left: 0; width: 1px; height: 24px; pointer-events: none; }
.GenericDialogBase .DialogButton { background: rgba(255, 255, 255, .1) !important; color: rgba(255, 255, 255, .75) !important;
  border-radius: 999px !important; border: none !important; box-shadow: none !important;
  transition: background .2s ease, color .2s ease, transform .25s ${EASE}; }
.GenericDialogBase .DialogButton.gpfocus, .GenericDialogBase .DialogButton:hover { background: #fff !important; color: #0a0a0c !important;
  font-weight: 700; transform: scale(1.03); }
@keyframes amv-card-in { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
`;
}

function optionsCss(): string {
  const description = pick(modules("OptionLabel", "OptionDescription"), "OptionDescription");
  return rules(modules("BasicContextMenuModal", "BasicContextMenuContainer", "contextMenuItem"), c => `
.${c.BasicContextMenuContainer} { background: rgba(24, 26, 30, .82) !important; border: 1px solid rgba(255, 255, 255, .1) !important;
  border-radius: 18px !important; overflow: hidden !important; box-shadow: 0 18px 50px rgba(0, 0, 0, .45) !important;
  backdrop-filter: blur(24px); padding: 8px 0 !important; animation: amv-card-in .3s ${EASE} both; }
${c.contextMenuContents ? `.${c.contextMenuContents} { background: transparent !important; }` : ""}
.${c.contextMenuItem} { background: transparent !important; box-shadow: none !important; ${DIM}
  padding-left: 22px !important; padding-right: 30px !important; margin-top: 0 !important; margin-bottom: 0 !important;
  transform-origin: left center; transition: color .22s ease, transform .4s ${SPRING}, text-shadow .22s ease; }
.${c.contextMenuItem}.gpfocus, .${c.contextMenuItem}:hover${c.Focused ? `, .${c.contextMenuItem}.${c.Focused}` : ""} {
  color: #fff !important; ${SWELL} text-shadow: 0 0 10px rgba(255, 255, 255, .45); }
/* Steam writes the chosen one's text dark, for its white box: with no box, every line of it takes the option's own colour. */
.${c.contextMenuItem} :is(div, span) { color: inherit !important; }
${c.Destructive ? `.${c.contextMenuItem}.${c.Destructive} { color: rgba(255, 150, 150, .7) !important; }
.${c.contextMenuItem}.${c.Destructive}.gpfocus { color: #ffb0b0 !important; }` : ""}
${description ? `.${c.contextMenuItem} ${description} { opacity: .7; }` : ""}
${c.ContextMenuSeparator ? `.${c.ContextMenuSeparator} { background: rgba(255, 255, 255, .1) !important; height: 1px !important; margin: 6px 20px !important; border: none !important; }` : ""}
${c.BasicContextMenuHeader ? `.${c.BasicContextMenuHeader} { color: rgba(255, 255, 255, .92) !important; font-weight: 600;
  font-size: 1.15em !important; margin-bottom: 13px !important; }` : ""}
.${c.BasicContextMenuModal} { transform: translateY(-12px) !important; }`);
}

/**
 * Steam's Settings (an option of its own, off at first): the same glass as Vitrum's menus. A deep dark
 * backdrop; the list of sections on the left without Steam's blue bar, the current one a translucent pill and
 * the chosen one a white pill; each option a softly rounded glass row; buttons as glass pills that turn white
 * when chosen. Only colours, corners and spacing change, all found by name: if Steam renames a part, that
 * part keeps Steam's look and the options work as always.
 */
export function settingsCss(): string {
  const pages = rules(modules("PagedSettingsDialog", "PagedSettingsDialog_PageListColumn", "PagedSettingsDialog_PageListItem", "Active"), c => {
    const dialog = `.${c.PagedSettingsDialog}`;
    const item = `${dialog} .${c.PagedSettingsDialog_PageListItem}`;
    const separator = c.Separator ?? c.PageListSeparator;
    return `${dialog} { background: radial-gradient(120% 90% at 80% 0%, #1a1c22 0%, #0b0c0f 55%, #060608 100%) !important; }
${dialog} .${c.PagedSettingsDialog_PageListColumn} { background: transparent !important; border-right: 1px solid rgba(255, 255, 255, .08) !important;
  box-shadow: none !important; }
${item} { border: none !important; background: transparent !important; border-radius: 14px !important; margin: 2px 12px !important;
  width: auto !important; color: rgba(255, 255, 255, .72) !important;
  transition: background .25s ease, color .25s ease, transform .3s ${EASE}; }
${item} svg { opacity: .8; }
${item}.${c.Active} { background: rgba(255, 255, 255, .1) !important; color: #fff !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .12) !important; }
${item}.gpfocus, ${item}:focus { background: #fff !important; color: #0a0a0c !important; transform: scale(1.02); }
${item}.gpfocus svg, ${item}:focus svg { opacity: 1; color: #0a0a0c !important; }
/* Some of Steam's icons are drawn in white outright: on the white pill they vanished. */
${item}:is(.gpfocus, :focus) svg :is([fill="white" i], [fill="#fff" i], [fill="#ffffff" i]) { fill: #0a0a0c !important; }
${separator ? `${dialog} .${separator} { background: rgba(255, 255, 255, .08) !important; height: 1px !important; margin-left: 24px !important;
  margin-right: 24px !important; }` : ""}
${dialog} .SettingsDialogSubHeader { color: rgba(255, 255, 255, .55) !important; font-weight: 600 !important; letter-spacing: .02em; }
${dialog} .DialogButton { border-radius: 999px !important; background: rgba(255, 255, 255, .1) !important;
  border: 1px solid rgba(255, 255, 255, .12) !important; color: #fff !important; box-shadow: none !important;
  transition: background .2s ease, color .2s ease; }
${dialog} .DialogButton.gpfocus, ${dialog} .DialogButton:hover { background: #fff !important; color: #0a0a0c !important; }`;
  });
  const fields = rules(modules("PagedSettingsDialog", "PagedSettingsDialog_PageListItem"), c => rules(modules("Field", "HighlightOnFocus", "FieldLabel"), f => {
    const field = `.${c.PagedSettingsDialog} .${f.Field}`;
    return `${field} { background: rgba(255, 255, 255, .055) !important; border-radius: 16px !important; margin-bottom: 6px !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .07) !important; transition: background .25s ease, box-shadow .25s ease; }
${field}::after, ${field}::before { background: none !important; border: none !important; }
${field}.gpfocus, ${field}.gpfocuswithin { background: rgba(255, 255, 255, .12) !important;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .35), 0 8px 24px rgba(0, 0, 0, .35) !important; }`;
  }));
  return pages ? pages + "\n" + fields : "";
}

/**
 * Quick Access's window takes its size from an empty placeholder in Steam's main window. Over Steam's
 * pages the placeholder stops 40px above the bottom, kept for the button legend Vitrum hides; reaching the
 * bottom, the window (and the panel) goes all the way down, as the STEAM menu does.
 */
function placeholderCss(): string {
  return rules(modules("ViewPlaceholder", "QuickAccessMenu"), c => `.${c.ViewPlaceholder} { bottom: 0 !important; }`);
}

/**
 * Behind an open side menu Steam lays a 70% black backdrop that blurs what is under it. Over Steam's pages
 * the blur makes it glass. A game is drawn apart: there the blur comes from the Deck's compositor, which
 * Steam asks for behind the STEAM menu (and Vitrum behind Quick Access, see blur.ts), and the backdrop is only a
 * tint. With the game in front it is lighter, so both side menus read as glass.
 */
function gameBackdropCss(): string {
  return rules(modules("BackgroundGlass", "Visible"), c => `body[${IN_GAME}] .${c.BackgroundGlass}.${c.Visible} {
  background-color: rgba(0, 0, 0, .4) !important; }`);
}

/**
 * Steam's volume popup: no box, only its icon and a line, low in the middle of the screen, where it rises in
 * and sinks away. A soft shadow keeps both readable; over a bright part of Steam's screen (see
 * useVolumeInk) they turn near-black. (The popup Steam floats in other places, marked Floating, keeps its
 * look.) Away, it must stay inside the screen: 2px below the edge were enough for Steam to scroll the whole
 * interface up when a field took the focus, and nothing scrolled it back.
 */
const VOLUME_WIDTH = 320;
const VOLUME_BOTTOM = 26;
const VOLUME_INK = "data-amv-volume-ink";

function volumeCss(): string {
  const track = pick(modules("SliderTrack", "SliderControlPanelGroup"), "SliderTrack");
  return rules(modules("VolumePopin", "VolumePopinHidden", "VolumePopinFloating"), v => {
    const popin = `.${v.VolumePopin}:not(.${v.VolumePopinFloating})`;
    const dark = `body[${VOLUME_INK}="dark"] ${popin}`;
    return `${popin} { top: auto !important; bottom: ${VOLUME_BOTTOM}px !important; left: calc(50% - ${VOLUME_WIDTH / 2}px) !important;
  width: ${VOLUME_WIDTH}px !important; background: transparent !important; box-shadow: none !important; border-radius: 0 !important;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, .7)); transition: transform .4s ${GLIDE}, opacity .3s ease, filter .6s ease !important; }
${popin}.${v.VolumePopinHidden} { transform: translateY(${VOLUME_BOTTOM - 4}px) !important; opacity: 0 !important; }
${popin} svg { color: #fff !important; fill: #fff; transition: color .6s ease, fill .6s ease; }
${dark} { filter: drop-shadow(0 1px 3px rgba(255, 255, 255, .5)); }
${dark} svg { color: #101114 !important; fill: #101114; }
${track ? `@property --left-track-color { syntax: "<color>"; inherits: true; initial-value: #1a9fff; }
body ${popin} ${track} { --left-track-color: #fff; background-color: rgba(255, 255, 255, .3) !important; height: 6px !important;
  border-radius: 3px !important; transition: --left-track-color .6s ease, background-color .6s ease !important; }
body ${dark} ${track} { --left-track-color: #101114; background-color: rgba(0, 0, 0, .22) !important; }` : ""}`;
  });
}

const VOLUME_LOOK_MS = 1000;

/**
 * Reads what Steam's screen shows where the volume popup appears and marks the main window when it is
 * bright, so the popup's ink is near-black there. Over a game nothing can be read and it stays white.
 */
function useVolumeInk(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const skip = pick(modules("VolumePopin", "VolumePopinHidden"), "VolumePopin");
    let ink: Ink = "light";
    let marked: Document | null = null;
    const look = () => {
      if (gameInFront()) return;
      const document = mainDocument();
      if (!document?.body) return;
      marked = document;
      const width = document.defaultView?.innerWidth ?? 0;
      const height = document.defaultView?.innerHeight ?? 0;
      const y = height - VOLUME_BOTTOM - 17;
      ink = inkFor(backgroundAlong(document, [[width / 2 - 110, y], [width / 2, y], [width / 2 + 110, y]], skip), ink);
      if (ink === "light") document.body.removeAttribute(VOLUME_INK);
      else if (document.body.getAttribute(VOLUME_INK) !== ink) document.body.setAttribute(VOLUME_INK, ink);
    };
    look();
    const rest = everyCalm(mainDocument, VOLUME_LOOK_MS, look);
    return () => {
      rest();
      try { marked?.body?.removeAttribute(VOLUME_INK); } catch { /* window gone */ }
    };
  }, [on]);
}

/**
 * Over a running game the STEAM menu's and the Quick Access menu's windows draw Steam's button legend
 * themselves: left out, as elsewhere.
 */
function footerCss(): string {
  return rules(modules("BasicFooter"), f => `.${f.BasicFooter}.${f.BasicFooter} { display: none !important; }`);
}

function gameRunning(): boolean {
  try { return !!(Router as unknown as { MainRunningApp?: unknown })?.MainRunningApp; } catch { return false; }
}

const sheets = new Map<string, string>();

/** Steam's names do not change while it runs: each sheet is written once and kept. */
function once(key: string, build: () => string): () => string {
  return () => {
    const kept = sheets.get(key);
    if (kept) return kept;
    const text = build();
    if (text) sheets.set(key, text);
    return text;
  };
}

/** Keeps the glass sheets in both menu windows while `on`; takes them out when it stops. */
export function useMenus(on: boolean, glassSettings = false) {
  useEffect(() => {
    if (!on) return;
    const places: Array<[() => Document | null, () => string]> = [
      [() => windowDocument(MAIN_MENU), once("main", () => mainMenuCss() + footerCss())],
      [() => windowDocument(QUICK_ACCESS), once("quick", () => quickAccessCss() + footerCss())],
      [mainDocument, once(glassSettings ? "steam+settings" : "steam",
        () => contextMenuCss() + placeholderCss() + gameBackdropCss() + volumeCss() + (glassSettings ? settingsCss() : ""))],
    ];
    const touched = new Set<Document>();
    const dress = (document: Document, text: string) => {
      placeSheet(document, KEY, text);
      touched.add(document);
      flag(document.body, MOTION, true);
      flag(document.body, RUNNING, gameRunning());
      flag(document.body, IN_GAME, gameInFront());
    };
    const check = () => {
      for (const [find, css] of places) {
        // Each window on its own: one that is closing does not leave the others without their glass.
        try {
          const document = find();
          const text = document?.body && css();
          if (document && text) dress(document, text);
        } catch (error) {
          safety.failed("menus", error);
        }
      }
      // Windows Steam has closed are let go.
      for (const document of touched) if (!document.defaultView) touched.delete(document);
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      clearInterval(timer);
      for (const document of touched) {
        removeSheet(document, KEY);
        try {
          for (const mark of [MOTION, RUNNING, IN_GAME]) flag(document.body, mark, false);
        } catch { /* window gone */ }
      }
    };
  }, [on, glassSettings]);
}

/** A Decky global component that draws nothing: it only keeps the menus dressed. */
export function Menus() {
  const settings = useSettings();
  const off = safety.useOff("menus");
  useMenus(settings.enabled && settings.menus && !off, settings.glass_settings);
  useVolumeInk(settings.enabled && settings.menus && settings.auto_contrast && !off);
  useEntries(settings.enabled && !off, settings.hide_main, settings.hide_quick);
  usePluginTabs(settings.enabled && !off, settings.quick_plugins, settings.order_quick);
  useMainPlugins(settings.enabled && !off, settings.main_plugins, settings.order_main);
  return null;
}
