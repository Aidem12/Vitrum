import { definePlugin, routerHook } from "@decky/api";
import { ButtonItem, DialogButton, Field, Focusable, PanelSection, PanelSectionRow, ToggleField, staticClasses } from "@decky/ui";
import { CSSProperties, ComponentType, ReactNode, useState } from "react";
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

/** The one open part of the panel ("" when all are folded). Opening one folds the others, so the panel stays short. */
type Folds = { open: string; toggle: (id: string) => void };

/** A title that unfolds what is under it. */
function Fold({ id, title, folds, children }: { id: string; title: string; folds: Folds; children?: ReactNode }) {
  const open = folds.open === id;
  return <>
    <PanelSectionRow>
      <ButtonItem layout="below" onClick={() => folds.toggle(id)}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <span>{title}</span>
          {open ? <IoChevronDown /> : <IoChevronForward />}
        </div>
      </ButtonItem>
    </PanelSectionRow>
    {open && children}
  </>;
}

function Switch({ label, on, change }: { label: string; on: boolean; change: (on: boolean) => void }) {
  return <PanelSectionRow><ToggleField label={label} checked={on} onChange={change} /></PanelSectionRow>;
}

/**
 * One side menu: its own entries (on = shown) and then every plugin (on = added to that menu). The title
 * counts what differs from Steam.
 */
function SidePanel({ side, folds }: { side: Side; folds: Folds }) {
  const settings = useSettings();
  const open = folds.open === side.hidden;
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
    <Fold id={side.hidden} title={`${side.title}${changes ? ` · ${changes}` : ""}`} folds={folds}>
      {side.entries.filter(key => !NEVER_HIDDEN.includes(key)).map(key =>
        <Switch key={`e-${key}`} label={side.labels[key] ?? key} on={!hidden.includes(key)} change={visible => showEntry(key, visible)} />)}
      {plugins.length > 0 && <PanelSectionRow><div className={staticClasses.PanelSectionTitle}>{strings().plugins}</div></PanelSectionRow>}
      {plugins.map(name =>
        <Switch key={`p-${name}`} label={name} on={added.includes(name)} change={on => addPlugin(name, on)} />)}
    </Fold>
    {ids.length > 1 && <Fold id={side.order} title={strings().order} folds={folds}><OrderList side={side} ids={ids} /></Fold>}
  </PanelSection>;
}

function MenuEntries({ folds }: { folds: Folds }) {
  const t = strings();
  return <>
    <SidePanel folds={folds} side={{ title: t.rightPanel, entries: [...QUICK_ENTRIES, "999"], labels: { ...t.quick, "999": "Decky" }, hidden: "hide_quick",
      plugins: "quick_plugins", order: "order_quick" }} />
    <SidePanel folds={folds} side={{ title: t.leftPanel, entries: MAIN_ENTRIES, labels: t.main, hidden: "hide_main", plugins: "main_plugins",
      order: "order_main", before: "power" }} />
  </>;
}

function Panel() {
  const t = strings();
  const settings = useSettings();
  const [open, setOpen] = useState("");
  const folds: Folds = { open, toggle: id => setOpen(open === id ? "" : id) };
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
      <Fold id="look" title={t.look} folds={folds}>
        <Switch label={t.menus} on={settings.menus} change={menus => void updateSettings({ menus })} />
        {settings.menus && <Switch label={t.glassSettings} on={settings.glass_settings} change={glass_settings => void updateSettings({ glass_settings })} />}
        <Switch label={t.pages} on={settings.pages} change={pages => void updateSettings({ pages })} />
        <Switch label={t.transitions} on={settings.transitions} change={transitions => void updateSettings({ transitions })} />
        <Switch label={t.toasts} on={settings.toasts} change={toasts => void updateSettings({ toasts })} />
      </Fold>
      <Fold id="bar" title={t.topBar} folds={folds}>
        {TOP_ITEMS.map(item => <Switch key={item} label={label[item]} on={settings.top[item]} change={value => void updateSettings({ top: { [item]: value } })} />)}
        {settings.top.battery && <Switch label={t.batteryPercent} on={settings.battery_percent} change={battery_percent => void updateSettings({ battery_percent })} />}
        {settings.top.battery && settings.battery_percent &&
          <Switch label={t.batteryInside} on={settings.battery_inside} change={battery_inside => void updateSettings({ battery_inside })} />}
        <Switch label={t.autoContrast} on={settings.auto_contrast} change={auto_contrast => void updateSettings({ auto_contrast })} />
      </Fold>
      <Fold id="more" title={t.more} folds={folds}>
        <Switch label={t.quickStart} on={settings.quick_start} change={quick_start => void updateSettings({ quick_start })} />
        <Switch label={t.quietFriends} on={settings.quiet_friends} change={quiet_friends => void updateSettings({ quiet_friends })} />
        <Switch label={t.safeMode} on={settings.safe_mode} change={safe_mode => void updateSettings({ safe_mode })} />
      </Fold>
    </PanelSection>}
    {settings.enabled && <MenuEntries folds={folds} />}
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
