import { definePlugin, routerHook } from "@decky/api";
import { ButtonItem, DialogButton, Field, Focusable, PanelSection, PanelSectionRow, ToggleField, staticClasses } from "@decky/ui";
import { CSSProperties, ComponentType, useState } from "react";
import { IoChevronDown, IoChevronForward, IoChevronUp, IoSparklesOutline } from "react-icons/io5";
import { TOP_ITEMS, TopItem } from "./api";
import { strings } from "./i18n";
import { MAIN_ENTRIES, QUICK_ENTRIES, releaseFocus } from "./entries";
import { releaseMainPlugins } from "./mainplugins";
import { PLUGIN_ID } from "./order";
import { Menus } from "./menus";
import { pluginNames, releaseTabs } from "./quicktabs";
import { Pages } from "./pages";
import { Feature, Guard, safety } from "./safety";
import { loadSettings, stopLoading, updateSettings, useSettings } from "./settings";
import { removeEverything } from "./steam";
import { Toasts } from "./toasts";
import { TopBar } from "./topbar";

const BAR = "VitrumTopBar";
const MENUS = "VitrumMenus";
const PAGES = "VitrumPages";
const TOASTS = "VitrumToasts";

type Side = {
  title: string;
  entries: readonly string[];
  labels: Record<string, string>;
  hidden: "hide_main" | "hide_quick";
  plugins: "main_plugins" | "quick_plugins";
  order: "order_main" | "order_quick";
  /** Where added plugins go by default (before this entry), and entries that always stay put. */
  before?: string;
};

// Decky's own tab can be moved but never hidden (Vitrum is reached through it).
const NEVER_HIDDEN = ["999"];

/** What the menu shows now, in the order chosen (anything new goes where Vitrum would put it). */
function shownInOrder(side: Side, hidden: string[], added: string[], saved: string[]): string[] {
  const entries = side.entries.filter(key => !hidden.includes(key));
  const plugins = added.map(name => PLUGIN_ID + name);
  const at = side.before ? entries.indexOf(side.before) : -1;
  const base = at < 0 ? [...entries, ...plugins] : [...entries.slice(0, at), ...plugins, ...entries.slice(at)];
  const rank = (id: string) => { const index = saved.indexOf(id); return index < 0 ? saved.length + base.indexOf(id) : index; };
  return [...base].sort((a, b) => rank(a) - rank(b));
}

const ARROW: CSSProperties = { minWidth: 0, width: 44, height: 32, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" };

/**
 * The menu's entries in their order, each with ▲ and ▼ to move it up or down one place. The change is
 * saved and shown in the menu at once; the button keeps the focus, so pressing it again keeps moving.
 */
function OrderList({ side, ids }: { side: Side; ids: string[] }) {
  const move = (index: number, by: number) => {
    const to = index + by;
    if (to < 0 || to >= ids.length) return;
    const next = [...ids];
    [next[index], next[to]] = [next[to], next[index]];
    void updateSettings({ [side.order]: next });
  };
  return <>{ids.map((id, index) => <PanelSectionRow key={`o-${id}`}>
    <Field label={id.startsWith(PLUGIN_ID) ? id.slice(PLUGIN_ID.length) : side.labels[id] ?? id}
      childrenContainerWidth="min" focusable={false} bottomSeparator="none">
      <Focusable flow-children="horizontal" style={{ display: "flex", gap: 8 }}>
        <DialogButton style={{ ...ARROW, opacity: index === 0 ? .35 : 1 }} onClick={() => move(index, -1)}><IoChevronUp /></DialogButton>
        <DialogButton style={{ ...ARROW, opacity: index === ids.length - 1 ? .35 : 1 }} onClick={() => move(index, 1)}><IoChevronDown /></DialogButton>
      </Focusable>
    </Field>
  </PanelSectionRow>)}</>;
}

/**
 * One side menu: its own entries (on = shown) and then every plugin (on = added to that menu). Folded
 * away until asked for, so the panel stays short; the title counts what differs from Steam.
 */
function SidePanel({ side }: { side: Side }) {
  const settings = useSettings();
  const [open, setOpen] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const hidden = settings[side.hidden];
  const added = settings[side.plugins];
  const showEntry = (key: string, visible: boolean) => {
    const current = hidden.filter(item => item !== key);
    void updateSettings({ [side.hidden]: visible ? current : [...current, key] });
  };
  const addPlugin = (name: string, on: boolean) => {
    const current = added.filter(item => item !== name);
    void updateSettings({ [side.plugins]: on ? [...current, name] : current });
  };
  const plugins = open ? pluginNames() : [];
  const changes = hidden.length + added.length;
  const ids = shownInOrder(side, hidden, added, settings[side.order]);
  return <PanelSection>
    <PanelSectionRow>
      <ButtonItem layout="below" onClick={() => setOpen(!open)}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <span>{side.title}{changes ? ` · ${changes}` : ""}</span>
          {open ? <IoChevronDown /> : <IoChevronForward />}
        </div>
      </ButtonItem>
    </PanelSectionRow>
    {open && <>
      {side.entries.filter(key => !NEVER_HIDDEN.includes(key)).map(key => <PanelSectionRow key={`e-${key}`}>
        <ToggleField label={side.labels[key] ?? key} checked={!hidden.includes(key)}
          onChange={visible => showEntry(key, visible)} />
      </PanelSectionRow>)}
      {plugins.length > 0 && <PanelSectionRow><div className={staticClasses.PanelSectionTitle}>{strings().plugins}</div></PanelSectionRow>}
      {plugins.map(name => <PanelSectionRow key={`p-${name}`}>
        <ToggleField label={name} checked={added.includes(name)}
          onChange={on => addPlugin(name, on)} />
      </PanelSectionRow>)}
    </>}
    {ids.length > 1 && <PanelSectionRow>
      <ButtonItem layout="below" onClick={() => setOrdering(!ordering)}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <span>{strings().order}</span>
          {ordering ? <IoChevronDown /> : <IoChevronForward />}
        </div>
      </ButtonItem>
    </PanelSectionRow>}
    {ordering && ids.length > 1 && <OrderList side={side} ids={ids} />}
  </PanelSection>;
}

function MenuEntries() {
  const t = strings();
  return <>
    <SidePanel side={{ title: t.rightPanel, entries: [...QUICK_ENTRIES, "999"], labels: { ...t.quick, "999": "Decky" }, hidden: "hide_quick",
      plugins: "quick_plugins", order: "order_quick" }} />
    <SidePanel side={{ title: t.leftPanel, entries: MAIN_ENTRIES, labels: t.main, hidden: "hide_main", plugins: "main_plugins",
      order: "order_main", before: "power" }} />
  </>;
}

function Panel() {
  const t = strings();
  const settings = useSettings();
  const barOff = safety.useOff("topbar");
  const menusOff = safety.useOff("menus");
  const pagesOff = safety.useOff("pages");
  const toastsOff = safety.useOff("toasts");
  const off = barOff || menusOff || pagesOff || toastsOff;
  const label: Record<TopItem, string> = {
    clock: t.clock, date: t.date, battery: t.battery, wifi: t.wifi, waves: t.waves, game: t.game, avatar: t.avatar,
  };
  return <>
    <PanelSection>
      <PanelSectionRow>
        <ToggleField label={t.enabled} checked={settings.enabled}
          onChange={enabled => void updateSettings({ enabled })} />
      </PanelSectionRow>
      {off && <PanelSectionRow>
        <ButtonItem layout="below" onClick={() => safety.retry()}>{t.retry}</ButtonItem>
      </PanelSectionRow>}
    </PanelSection>
    {settings.enabled && <PanelSection>
      <PanelSectionRow>
        <ToggleField label={t.menus} checked={settings.menus}
          onChange={menus => void updateSettings({ menus })} />
      </PanelSectionRow>
      {settings.menus && <PanelSectionRow>
        <ToggleField label={t.glassSettings} checked={settings.glass_settings}
          onChange={glass_settings => void updateSettings({ glass_settings })} />
      </PanelSectionRow>}
      <PanelSectionRow>
        <ToggleField label={t.pages} checked={settings.pages}
          onChange={pages => void updateSettings({ pages })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <ToggleField label={t.transitions} checked={settings.transitions}
          onChange={transitions => void updateSettings({ transitions })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <ToggleField label={t.toasts} checked={settings.toasts}
          onChange={toasts => void updateSettings({ toasts })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <ToggleField label={t.quickStart} checked={settings.quick_start}
          onChange={quick_start => void updateSettings({ quick_start })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <ToggleField label={t.quietFriends} checked={settings.quiet_friends}
          onChange={quiet_friends => void updateSettings({ quiet_friends })} />
      </PanelSectionRow>
    </PanelSection>}
    {settings.enabled && <MenuEntries />}
    {settings.enabled && <PanelSection title={t.topBar}>
      {TOP_ITEMS.map(item => <PanelSectionRow key={item}>
        <ToggleField label={label[item]} checked={settings.top[item]}
          onChange={value => void updateSettings({ top: { [item]: value } })} />
      </PanelSectionRow>)}
      {settings.top.battery && <PanelSectionRow>
        <ToggleField label={t.batteryPercent} checked={settings.battery_percent}
          onChange={battery_percent => void updateSettings({ battery_percent })} />
      </PanelSectionRow>}
      {settings.top.battery && settings.battery_percent && <PanelSectionRow>
        <ToggleField label={t.batteryInside} checked={settings.battery_inside}
          onChange={battery_inside => void updateSettings({ battery_inside })} />
      </PanelSectionRow>}
      <PanelSectionRow>
        <ToggleField label={t.autoContrast} checked={settings.auto_contrast}
          onChange={auto_contrast => void updateSettings({ auto_contrast })} />
      </PanelSectionRow>
      <PanelSectionRow>
        <ToggleField label={t.safeMode} checked={settings.safe_mode}
          onChange={safe_mode => void updateSettings({ safe_mode })} />
      </PanelSectionRow>
    </PanelSection>}
  </>;
}

/** One of Vitrum's pieces inside its guard: failing, it never reaches the rest of Steam's screen. */
function guarded(feature: Feature, Piece: ComponentType): ComponentType {
  return () => <Guard feature={feature}><Piece /></Guard>;
}

/** Every step of the way out runs, whatever the ones before did. */
function each(...steps: Array<() => void>) {
  for (const step of steps) {
    try { step(); } catch (error) { console.error("[Vitrum] while leaving", error); }
  }
}

export default definePlugin(() => {
  void loadSettings();
  const pieces: Array<[string, ComponentType]> = [
    [BAR, guarded("topbar", TopBar)], [MENUS, guarded("menus", Menus)], [PAGES, guarded("pages", Pages)], [TOASTS, guarded("toasts", Toasts)],
  ];
  for (const [name, piece] of pieces) routerHook.addGlobalComponent(name, piece);
  return {
    name: "Vitrum",
    titleView: <div className={staticClasses.Title}>Vitrum</div>,
    content: <Panel />,
    icon: <IoSparklesOutline />,
    onDismount() {
      each(
        stopLoading,
        () => safety.stop(),
        ...pieces.map(([name]) => () => routerHook.removeGlobalComponent(name)),
        releaseFocus,
        releaseTabs,
        releaseMainPlugins,
        // Steam's own look comes back even if a piece did not get the chance to clean up.
        removeEverything,
      );
    },
  };
});
