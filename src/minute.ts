// When the clock has to look again (no imports, so the tests read this file as it is).
//
// A timer stops counting while the Deck is suspended: one set for the next minute at 10:00 still had its 55
// seconds to go on waking at 14:30, and the bar went on showing 10:00. No wait is longer than a few seconds, and
// the clock is drawn again only when the minute it shows has changed.

export const MOST_MS = 5000;

export function untilNextLook(now: Date): number {
  const minute = 60_000 - now.getSeconds() * 1000 - now.getMilliseconds() + 50;
  return Math.min(minute, MOST_MS);
}

export function sameMinute(a: Date, b: Date): boolean {
  return Math.floor(a.getTime() / 60_000) === Math.floor(b.getTime() / 60_000) && a.getTimezoneOffset() === b.getTimezoneOffset();
}
