// Measuring where things are on the screen makes Steam work out its page's layout on the spot if anything has
// changed since the last frame: 30 to 40 ms on a Steam Deck while a page opens, which is two frames lost. Right after
// a frame is drawn that work is already done and measuring costs nothing, so Vitrum's periodic looks wait for it.

// A window that is not drawing (hidden, or behind a game) gives no frames: the look runs anyway after this long.
const NO_FRAME_MS = 250;

/** Runs `look` just after the window's next frame; returns how to call it off. */
export function afterFrame(document: Document, look: () => void): () => void {
  const view = document.defaultView;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    clearTimeout(spare);
    // The window may have closed while waiting: that look is lost and the next one starts afresh.
    try { look(); } catch (error) { console.warn("[Vitrum] a look failed", error); }
  };
  const spare = setTimeout(run, NO_FRAME_MS);
  let frame: number | undefined;
  try { frame = view?.requestAnimationFrame(() => { timer = setTimeout(run, 0); }); } catch { /* closing: the spare one is enough */ }
  return () => {
    done = true;
    clearTimeout(spare);
    clearTimeout(timer);
    try { if (frame !== undefined) view?.cancelAnimationFrame(frame); } catch { /* window gone */ }
  };
}

/** Looks every `ms`, each time just after a frame; returns how to stop. */
export function everyCalm(document: Document | (() => Document | null), ms: number, look: () => void): () => void {
  let cancel = () => {};
  const timer = setInterval(() => {
    const current = typeof document === "function" ? document() : document;
    if (!current) return;
    cancel();
    cancel = afterFrame(current, look);
  }, ms);
  return () => {
    clearInterval(timer);
    cancel();
  };
}
