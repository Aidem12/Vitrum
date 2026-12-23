import type { Settings, TopItem } from "./api";

// What the backend answers, made safe to draw (type imports only, so the tests read this file as it is). Right
// after an update the interface can be newer than the backend still running, and lacks the settings it does not
// know: each missing or odd value takes the default, so nothing downstream meets a hole.

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export function complete(answer: unknown, defaults: Settings): Settings {
  const given = isRecord(answer) ? answer : {};
  const result = { ...defaults, top: { ...defaults.top } } as Settings;
  const target = result as unknown as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = given[key];
    if (typeof fallback === "boolean" && typeof value === "boolean") target[key] = value;
    if (Array.isArray(fallback) && Array.isArray(value)) target[key] = value.filter(item => typeof item === "string" && item);
  }
  const top = isRecord(given.top) ? given.top : {};
  for (const item of Object.keys(defaults.top) as TopItem[]) {
    const value = top[item];
    if (typeof value === "boolean") result.top[item] = value;
  }
  return result;
}
