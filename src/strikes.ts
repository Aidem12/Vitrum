// When a piece of Vitrum fails, how long it stays off (no imports, so the tests read this file as it is).
//
// Steam closes and rebuilds its windows all the time, and a piece can catch one half gone: a failure that
// never comes back. With safe mode on, the first one only rests the piece for a moment; failing again soon
// after coming back switches it off for the session. With safe mode off, it takes several failures in a row.

export const REST_MS = 15_000;
export const WATCHED_MS = 5 * 60_000;
export const RETRIES = 5;
export const WINDOW_MS = 60_000;

export type Verdict = "keep" | "rest" | "off";

export class Strikes {
  private times: number[] = [];

  /** A failure at `now`: whether the piece goes on, rests or stops. */
  add(now: number, safe: boolean): Verdict {
    this.times = this.times.filter(time => now - time < (safe ? WATCHED_MS : WINDOW_MS));
    this.times.push(now);
    if (safe) return this.times.length > 1 ? "off" : "rest";
    return this.times.length >= RETRIES ? "off" : "keep";
  }

  clear() { this.times = []; }
}
