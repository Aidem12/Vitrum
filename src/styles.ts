import { FOCUS_RING } from "./native";

// Injected into Steam's window. Cheap on purpose: no backdrop blur on the bar (it is transparent), only
// opacity and transform animations, and one soft gradient for the contrast shade.

// Waves' play/pause mark is one white shape, cut out by a 12-point outline: three bars (their tops a, b
// and c) while music plays, a play triangle (the same three strips, touching) while it is paused, so one
// turns smoothly into the other.
type Point = [number, number];
const outline = (points: Point[]) => `polygon(${points.map(([x, y]) => `${x}px ${y}px`).join(", ")})`;
const bars = (a: number, b: number, c: number) => outline([[0, 12], [0, a], [3, a], [3, 12], [5, 12], [5, b], [8, b], [8, 12],
  [10, 12], [10, c], [13, c], [13, 12]]);
// Between them, the triangle's three strips already apart, at the bars' places, before they straighten.
const SPLIT = outline([[0, 10.5], [0, 1.5], [3, 3], [3, 9], [5, 9], [5, 3], [8, 4.5], [8, 7.5], [10, 7.5], [10, 4.5], [13, 6], [13, 6]]);
const PLAY = outline([[2.5, 10.5], [2.5, 1.5], [5.5, 3], [5.5, 9], [5.5, 9], [5.5, 3], [8.5, 4.5], [8.5, 7.5], [8.5, 7.5],
  [8.5, 4.5], [11.5, 6], [11.5, 6]]);

/** One bar of the 12px mark going between three heights (given, as in `bars`, by where its top is). */
const stretch = (...tops: number[]) => tops.map((top, index) => `${index * 50}% { transform: scaleY(${((12 - top) / 12).toFixed(3)}); }`).join(" ");

export const CSS = `
@property --amv-shade { syntax: "<number>"; inherits: true; initial-value: .22; }
@property --amv-glow { syntax: "<number>"; inherits: true; initial-value: 0; }
.amv-bar, .amv-chip { position: fixed; z-index: 7000; display: flex; align-items: center; pointer-events: none;
  color: #fff; font-family: "Motiva Sans", Inter, system-ui, sans-serif; text-shadow: 0 1px 3px rgba(0, 0, 0, .45);
  font-size: 15px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; }
/* Every button is a box of its own, with the same room to the next: none covers another, chosen or not. */
.amv-bar { gap: 8px; padding: 0; animation: amv-in .3s cubic-bezier(.2, .8, .2, 1) backwards; }
.amv-shade { position: absolute; inset: -6px -18px -6px -26px; z-index: -1; border-radius: 999px;
  background: radial-gradient(closest-side, rgba(255, 255, 255, var(--amv-glow, 0)), rgba(255, 255, 255, 0)),
    radial-gradient(closest-side, rgba(0, 0, 0, var(--amv-shade, .22)), rgba(0, 0, 0, 0));
  transition: opacity .6s ease; }
.amv-item { display: flex; align-items: center; gap: 8px; animation: amv-item-in .3s cubic-bezier(.2, .8, .2, 1) both; }
/* The battery's box is wider than its icon (room for its ring): the date comes in a little to look evenly spaced. */
.amv-clock { letter-spacing: .2px; gap: 7px; margin-left: -1px; }
.amv-bar.amv-tight .amv-clock { margin-left: 0; }
/* Held by its right end, which stays put while its room opens to the left. */
.amv-slot { display: flex; flex: none; align-items: center; justify-content: flex-end; }
.amv-slot > .amv-item { flex: none; animation: none; }
.amv-bar > .amv-item { flex: none; white-space: nowrap; }
.amv-bar.amv-tight { gap: 4px; }
.amv-bar.amv-tighter .amv-date { display: none; }
/* Over a bright background the bar's ink turns near-black, with a light shade instead of a dark one; every
   part eases over to it. */
.amv-bar { transition: color .6s ease, text-shadow .6s ease, gap .35s ease, opacity .25s ease, --amv-shade .6s ease, --amv-glow .6s ease; }
.amv-date, .amv-dot, .amv-download-arrow { transition: color .6s ease, background .6s ease, box-shadow .6s ease, border-color .6s ease; }
.amv-battery-icon, .amv-bell svg { transition: filter .6s ease; }
.amv-bar.amv-ink-dark { color: #101114; text-shadow: 0 1px 2px rgba(255, 255, 255, .35); }
.amv-bar.amv-ink-dark .amv-date { color: rgba(16, 17, 20, .62); }
.amv-bar.amv-ink-dark .amv-battery-icon, .amv-bar.amv-ink-dark .amv-bell svg { filter: drop-shadow(0 1px 2px rgba(255, 255, 255, .35)); }
.amv-bar.amv-ink-dark .amv-dot { background: #101114; box-shadow: 0 0 0 2px rgba(255, 255, 255, .45); }
.amv-bar.amv-ink-dark .amv-download-arrow { border-color: #101114; }
.amv-leaving { pointer-events: none; }
.amv-leaving * { pointer-events: none !important; }
.amv-date { color: rgba(255, 255, 255, .62); font-weight: 500; }
.amv-press { pointer-events: auto; position: relative; display: flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent;
  color: inherit; cursor: pointer; transition: background .2s ease, box-shadow .2s ease, transform .25s cubic-bezier(.2, .8, .2, 1);
  animation-fill-mode: backwards; }
.amv-download { position: relative; width: 26px; height: 26px; justify-content: center; margin: 0 2px; }
.amv-download svg { position: absolute; inset: 0; }
.amv-download-progress { transition: stroke-dashoffset .8s cubic-bezier(.2, .8, .2, 1); }
.amv-download img { width: 15px; height: 15px; border-radius: 4px; object-fit: cover; }
.amv-download-arrow { width: 8px; height: 8px; border-right: 2px solid #fff; border-bottom: 2px solid #fff; transform: translateY(-2px) rotate(45deg); }
.amv-paused { opacity: .55; }
/* A full square sits lower to the eye than the top-heavy Wi-Fi and bell glyphs: a touch smaller and higher. */
.amv-game img { width: 20px; height: 20px; border-radius: 6px; object-fit: cover; box-shadow: 0 0 0 1px rgba(255, 255, 255, .18);
  transform: translateY(-1.5px); }
.amv-bell svg { filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .4)); }
/* The profile picture: a small round picture at the end of the bar, without Steam's frame. */
.amv-avatar img { width: 26px; height: 26px; border-radius: 50%; object-fit: cover; display: block;
  box-shadow: 0 1px 3px rgba(0, 0, 0, .35); }
.amv-dot { position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border-radius: 50%; background: #fff;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, .35); animation: amv-pop .45s cubic-bezier(.2, 1.4, .4, 1) both; }
.amv-press { transition: background .2s ease, box-shadow .2s ease, transform .35s cubic-bezier(.34, 1.36, .64, 1); }
.amv-press.amv-nav-focus, .amv-battery.amv-nav-focus { background: rgba(255, 255, 255, .24); box-shadow: ${FOCUS_RING}; }
.amv-bar.amv-ink-dark .amv-nav-focus { background: rgba(16, 17, 20, .12); box-shadow: 0 0 0 2px #101114, 0 0 0 3.5px rgba(255, 255, 255, .6); }
/* A button Steam adds over a game (the system update…), drawn by Vitrum in its own row. */
.amv-steam svg { width: 20px; height: 20px; }
.amv-chip-inner.amv-nav-focus { background: rgba(255, 255, 255, .24); border-color: transparent; box-shadow: ${FOCUS_RING}; }
.amv-battery { pointer-events: auto; display: flex; align-items: center; gap: 8px; background: transparent; border: 0;
  padding: 6px; margin: 0; border-radius: 999px; color: inherit; font: inherit; cursor: pointer; line-height: 1;
  transition: background .2s ease, box-shadow .2s ease, transform .3s cubic-bezier(.34, 1.36, .64, 1); }
.amv-battery-icon { filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .4)); }
.amv-battery-level { transition: width .6s cubic-bezier(.2, .8, .2, 1); }
.amv-bolt { animation: amv-pop .45s cubic-bezier(.2, 1.4, .4, 1) both; transform-origin: 14px 8px; }
.amv-low .amv-battery-icon { animation: amv-pulse 1.8s ease-in-out infinite; }
.amv-swap { animation: amv-swap .3s ease both; }
.amv-odo { display: inline-flex; align-items: baseline; font-variant-numeric: tabular-nums; }
.amv-odo-digit { display: inline-block; height: 1.2em; line-height: 1.2em; overflow: hidden; vertical-align: bottom; }
/* The soft edges are only for what rolls past them. */
.amv-odo-digit:has(> .amv-odo-moving), .amv-odo-rolling { -webkit-mask-image: linear-gradient(transparent, #000 22%, #000 78%, transparent); }
.amv-odo-strip { display: flex; flex-direction: column; }
.amv-odo-strip > span { height: 1.2em; text-align: center; }
.amv-odo-moving { transition: transform .75s cubic-bezier(.22, 1, .36, 1); }
.amv-odo-char { line-height: 1.2em; white-space: pre; }
.amv-odo-word { position: relative; display: inline-block; height: 1.2em; line-height: 1.2em; overflow: hidden; vertical-align: bottom;
  white-space: pre; transition: width .75s cubic-bezier(.22, 1, .36, 1); }
.amv-odo-word .amv-odo-strip > span { text-align: start; }
.amv-odo-sizer { position: absolute; left: 0; top: 0; visibility: hidden; white-space: pre; }
.amv-battery-number { height: 18px; display: flex; align-items: center; justify-content: center; gap: 1px;
  font-size: 8.5px; font-weight: 700; line-height: 1; }
.amv-battery-bolt { flex: none; }

.amv-chip { left: 20px; transition: opacity .25s ease, transform .3s cubic-bezier(.2, .8, .2, 1), visibility 0s; }
.amv-chip-inner { pointer-events: auto; display: flex; align-items: center; gap: 9px; height: 26px; max-width: 360px;
  padding: 0 12px 0 3px; border-radius: 13px; border: 1px solid rgba(255, 255, 255, .16);
  background: rgba(255, 255, 255, .1); color: #fff; font: inherit; cursor: pointer;
  animation: amv-in .45s cubic-bezier(.2, .8, .2, 1) backwards; overflow: hidden;
  transition: width .8s cubic-bezier(.45, 0, .2, 1), background .2s ease, transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.amv-chip-inner:active { transform: scale(.96); }
.amv-chip-inner img, .amv-chip-art { width: 20px; height: 20px; border-radius: 50%; object-fit: cover; flex: none;
  background: rgba(255, 255, 255, .2); }
.amv-chip-title { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* The song's name comes first: it keeps up to 62% of the widget, the artists get what is left. */
.amv-chip-title:has(+ .amv-chip-artist) { flex: 0 0 auto; max-width: 62%; }
.amv-chip-artist { flex: 1 1 auto; min-width: 40px; font-weight: 500; color: rgba(255, 255, 255, .7); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.amv-chip-state { position: relative; width: 13px; height: 12px; flex: none; }
.amv-chip-state b { position: absolute; inset: 0; background: #fff; animation: amv-to-play .75s cubic-bezier(.4, 0, .2, 1) both; }
.amv-playing b { animation: amv-to-bars .75s cubic-bezier(.4, 0, .2, 1) both, amv-hand-over .01s linear .75s forwards; }
/* While music plays the bars go up and down all the time: once the shape has turned into bars, three real ones take
   over and only stretch, which the graphics chip does alone (reshaping the outline kept Steam's page painting). */
.amv-chip-state i { position: absolute; bottom: 0; width: 3px; height: 12px; background: #fff; transform-origin: bottom; opacity: 0; }
.amv-chip-state i:nth-of-type(2) { left: 5px; }
.amv-chip-state i:nth-of-type(3) { left: 10px; }
.amv-playing i { animation: amv-take-over .01s linear .75s forwards, amv-eq-1 .9s ease-in-out .75s infinite alternate; }
.amv-playing i:nth-of-type(2) { animation-name: amv-take-over, amv-eq-2; }
.amv-playing i:nth-of-type(3) { animation-name: amv-take-over, amv-eq-3; }

@keyframes amv-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
/* Leaving with its menu, the bar fades and lifts a little. */
.amv-bar.amv-bar-out { animation: amv-out .26s ease forwards; pointer-events: none; }
.amv-bar.amv-bar-out * { pointer-events: none !important; }
@keyframes amv-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(-4px); } }
@keyframes amv-item-in { from { opacity: 0; transform: scale(.85); } to { opacity: 1; transform: none; } }
@keyframes amv-pop { from { opacity: 0; transform: scale(.3); } to { opacity: 1; transform: none; } }
@keyframes amv-swap { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@keyframes amv-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes amv-to-bars { 0% { clip-path: ${PLAY}; transform: none; } 45% { clip-path: ${SPLIT}; transform: scale(1.12); }
  100% { clip-path: ${bars(8, 4, 6)}; transform: none; } }
@keyframes amv-to-play { 0% { clip-path: ${bars(8, 4, 6)}; transform: none; } 55% { clip-path: ${SPLIT}; transform: scale(1.12); }
  100% { clip-path: ${PLAY}; transform: none; } }
@keyframes amv-hand-over { to { opacity: 0; } }
@keyframes amv-take-over { to { opacity: 1; } }
@keyframes amv-eq-1 { ${stretch(8, 3, 6)} }
@keyframes amv-eq-2 { ${stretch(4, 9, 1)} }
@keyframes amv-eq-3 { ${stretch(6, 2, 8)} }
@media (prefers-reduced-motion: reduce) { .amv-bar *, .amv-chip * { animation: none !important; } }
`;
