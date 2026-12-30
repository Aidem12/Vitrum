import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

// An item of the bar that comes and goes (a download, an open game, the bell, Wi-Fi…). It never shares its place:
// coming in, its room opens first, the others gliding aside, and only then does it appear in it; going, it fades
// first and its room closes after. Turned back halfway, it goes on from where it is.

/** On the bar once it has been up for a moment: until then its items are simply there, and come in with it. */
export const SETTLED = "data-amv-settled";
export const SETTLE_MS = 400;

const GLIDE = "cubic-bezier(.3, 0, .1, 1)";
const ROOM = { duration: 360, easing: GLIDE };
const APPEAR = { duration: 260, delay: 170, easing: "cubic-bezier(.2, .8, .2, 1)" };
const FADE = { duration: 130, easing: "ease-out" };
const CLOSE_DELAY = 80;
const SEEN = { opacity: 1, transform: "none" };
// It comes in from the left and goes on to the right, always inside its own room and the space around it.
const BEFORE = { opacity: 0, transform: "translateX(-10px) scale(.6)" };
const AFTER = { opacity: 0, transform: "translateX(8px) scale(.6)" };

type Ends = { room: Keyframe; picture: Keyframe };

/** Where a slot and its picture are at this moment. */
function measured(slot: HTMLElement, picture: Element | null): Ends | null {
  const view = slot.ownerDocument.defaultView;
  if (!view || !slot.isConnected || !picture) return null;
  const room = view.getComputedStyle(slot);
  const look = view.getComputedStyle(picture);
  return { room: { width: room.width, marginRight: room.marginRight }, picture: { opacity: look.opacity, transform: look.transform } };
}

export function Slot({ show, children }: { show: boolean; children: ReactNode }) {
  const [present, setPresent] = useState(show);
  // Leaving, it keeps showing what it last showed until it is gone.
  const shown = useRef<ReactNode>(children);
  const element = useRef<HTMLSpanElement | null>(null);
  const halfway = useRef<Ends | null>(null);
  if (show) shown.current = children;
  useEffect(() => { if (show) setPresent(true); }, [show]);
  useLayoutEffect(() => {
    const slot = element.current;
    const bar = slot?.parentElement;
    const view = slot?.ownerDocument.defaultView;
    const from = halfway.current;
    halfway.current = null;
    const still = !slot?.animate || !bar || !view || view.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !bar.hasAttribute(SETTLED);
    if (still) { if (!show) setPresent(false); return; }
    const picture = slot.firstElementChild;
    const gap = parseFloat(view.getComputedStyle(bar).columnGap) || 0;
    const open: Ends = { room: { width: `${slot.offsetWidth}px`, marginRight: "0px" }, picture: SEEN };
    // The space the bar keeps between two items goes with it, so nothing is left to jump at the end.
    const closed: Ends = { room: { width: "0px", marginRight: `${-gap}px` }, picture: show ? BEFORE : AFTER };
    const [start, end] = show ? [from ?? closed, open] : [from ?? open, closed];
    const wait = from ? 0 : show ? APPEAR.delay : CLOSE_DELAY;
    const room = slot.animate([start.room, end.room], { ...ROOM, delay: show ? 0 : wait, fill: show ? "backwards" : "both" });
    const look = picture?.animate([start.picture, end.picture], show ? { ...APPEAR, delay: wait, fill: "backwards" } : { ...FADE, fill: "forwards" });
    if (!show) room.onfinish = () => setPresent(false);
    return () => {
      if (room.playState === "running" || look?.playState === "running") halfway.current = measured(slot, picture);
      room.onfinish = null;
      room.cancel();
      look?.cancel();
    };
  }, [show]);
  if (!show && !present) return null;
  return <span ref={element} className={`amv-slot ${show ? "" : "amv-leaving"}`}>{shown.current}</span>;
}
