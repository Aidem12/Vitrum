import assert from "node:assert/strict";
import test from "node:test";
import { afterFrame, everyCalm } from "../src/calm.ts";
import { MOST_MS, sameMinute, untilNextLook } from "../src/minute.ts";
import { complete } from "../src/shape.ts";
import { RETRIES, Strikes, WATCHED_MS, WINDOW_MS } from "../src/strikes.ts";

const DEFAULTS = { enabled: true, toasts: true, hide_main: [], order_quick: [], top: { clock: true, avatar: false } };

test("safe mode: a failure rests the piece, a second one soon after stops it", () => {
  const strikes = new Strikes();
  assert.equal(strikes.add(0, true), "rest");
  assert.equal(strikes.add(20_000, true), "off");
});

test("safe mode: failures far apart only rest it", () => {
  const strikes = new Strikes();
  assert.equal(strikes.add(0, true), "rest");
  assert.equal(strikes.add(WATCHED_MS + 1, true), "rest");
});

test("without safe mode it takes several failures within a minute", () => {
  const strikes = new Strikes();
  for (let i = 1; i < RETRIES; i++) assert.equal(strikes.add(i, false), "keep");
  assert.equal(strikes.add(RETRIES, false), "off");
  const slow = new Strikes();
  for (let i = 0; i < RETRIES * 3; i++) assert.equal(slow.add(i * WINDOW_MS, false), "keep");
});

test("an older backend's answer is completed: what it does not know keeps its value", () => {
  const value = complete({ enabled: false, top: { clock: false } }, DEFAULTS);
  assert.deepEqual(value, { enabled: false, toasts: true, hide_main: [], order_quick: [], top: { clock: false, avatar: false } });
});

test("odd answers never reach the interface", () => {
  for (const answer of [null, undefined, "x", 5, [], { top: null }, { top: [], hide_main: "a", enabled: 1 }])
    assert.deepEqual(complete(answer, DEFAULTS), DEFAULTS);
  assert.deepEqual(complete({ hide_main: ["store", 3, null, ""] }, DEFAULTS).hide_main, ["store"]);
  const kept = complete({}, DEFAULTS);
  kept.top.clock = false;
  assert.equal(DEFAULTS.top.clock, true, "the defaults are never shared");
});

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const windowOf = drawing => {
  const frames = new Map();
  let id = 0;
  return { defaultView: {
    requestAnimationFrame: run => { frames.set(++id, run); if (drawing) setTimeout(() => { const f = frames.get(id); frames.delete(id); f?.(); }, 5); return id; },
    cancelAnimationFrame: key => frames.delete(key),
  } };
};

test("a look waits for the frame, runs once, and runs anyway in a window that is not drawing", async () => {
  let drawn = 0, hidden = 0, called = 0;
  afterFrame(windowOf(true), () => drawn++);
  afterFrame(windowOf(false), () => hidden++);
  afterFrame(windowOf(true), () => called++)();
  assert.equal(drawn, 0);
  await wait(60);
  assert.deepEqual([drawn, hidden], [1, 0]);
  await wait(320);
  assert.deepEqual([drawn, hidden, called], [1, 1, 0]);
});

test("a repeated look stops for good, and a missing window is no problem", async () => {
  let looks = 0;
  const stop = everyCalm(windowOf(true), 20, () => looks++);
  const none = everyCalm(() => null, 5, () => assert.fail("no window to look at"));
  await wait(120);
  stop();
  none();
  const seen = looks;
  assert.ok(seen >= 2);
  await wait(80);
  assert.equal(looks, seen);
});

test("the clock never sleeps past a suspension, and still turns on the minute", () => {
  assert.equal(untilNextLook(new Date(2026, 0, 1, 10, 0, 5)), MOST_MS);
  assert.equal(untilNextLook(new Date(2026, 0, 1, 10, 0, 58, 500)), 1550);
  assert.ok(sameMinute(new Date(2026, 0, 1, 10, 0, 5), new Date(2026, 0, 1, 10, 0, 59)));
  assert.ok(!sameMinute(new Date(2026, 0, 1, 10, 0, 59), new Date(2026, 0, 1, 14, 0, 59)));
});

test("a look that fails is only a lost look", async () => {
  const quiet = console.warn;
  let warned = 0, looks = 0;
  console.warn = () => warned++;
  const stop = everyCalm(windowOf(true), 20, () => { looks++; throw new Error("window closed"); });
  afterFrame({ defaultView: { requestAnimationFrame() { throw new Error("closing"); } } }, () => looks++);
  await wait(330);
  stop();
  console.warn = quiet;
  assert.ok(looks > 3 && warned === looks - 1);
});
