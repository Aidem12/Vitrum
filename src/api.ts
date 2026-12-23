import { callable } from "@decky/api";

export type TopItem = "clock" | "date" | "battery" | "wifi" | "waves" | "game" | "avatar";
export const TOP_ITEMS: TopItem[] = ["clock", "date", "battery", "wifi", "waves", "game", "avatar"];

export type Settings = {
  enabled: boolean;
  safe_mode: boolean;
  auto_contrast: boolean;
  battery_percent: boolean;
  battery_inside: boolean;
  glass_settings: boolean;
  toasts: boolean;
  transitions: boolean;
  menus: boolean;
  pages: boolean;
  quick_start: boolean;
  quiet_friends: boolean;
  hide_main: string[];
  hide_quick: string[];
  quick_plugins: string[];
  main_plugins: string[];
  order_main: string[];
  order_quick: string[];
  top: Record<TopItem, boolean>;
};

export type SettingsChanges = Partial<Omit<Settings, "top">> & { top?: Partial<Record<TopItem, boolean>> };

export const getSettings = callable<[], Settings | null>("get_settings");
export const setSettings = callable<[changes: SettingsChanges], Settings | null>("set_settings");
