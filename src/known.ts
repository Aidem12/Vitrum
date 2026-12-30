// Vitrum's own table of Steam style names, for the parts neither Steam (`classMap`) nor Decky's tables name
// any more (see steam.ts).
//
// Since Steam 11255874 the hashed names do not change between Steam versions, so this table keeps working
// across ordinary updates. Each name was read on a Steam Deck: from the element on screen, and from the
// order in which Steam's code defines a module's names, which still follows the module's original order.
// If Valve ever renames one, that rule simply stops matching and Steam's own look stays there.
//
// `extends` adds names to one of Decky's tables, so a module is complete in one place.

export type KnownModule = { extends?: string; classes: Record<string, string> };

export const KNOWN: KnownModule[] = [
  {
    // The top bar.
    classes: {
      Header: "fWRX0yh9hj0-",
      OverrideHeaderBackground: "xgLEJxC2C-8-",
      HeaderItem: "b2KPbm3TAf0-",
      Clickable: "D0YaFv54SdQ-",
      WirelessIcon: "_6wYSYVl65Jg-",
      UpdatesIcon: "sKSRTZOEzKo-",
      BatteryIcon: "lzrLstz9Y6E-",
      NotificationsIcon: "_7gtDkvdTflM-",
      Clock: "JB0I-4VGcik-",
      VoiceChatStatusItem: "CAsKXAHnd3s-",
      UnreadChatMessages: "IkMQf2eHpu8-",
      HeaderDownloadContainer: "a3ilgfvgllk-",
      CurrentUserAvatar: "_1sxQzJMAGQg-",
    },
  },
  {
    // The STEAM menu. Decky's `mainMenuAppRunningClasses` names the running game's part of it (its card,
    // icon, separator…); the list itself is a module of its own, whose names replace Decky's here.
    extends: "mainMenuAppRunningClasses",
    classes: {
      Menu: "cTzdmBsj0u8-",
      Open: "Hba2RJde8ao-",
      // The shade Steam lays upward from the foot of the menu (Decky's name for it is from an older Steam).
      FooterBoxShadow: "_6tf-xUSaQ6s-",
      Collapsed: "sqoqMrIC9GY-",
      ItemLabel: "niyvQOS3y0E-",
      ItemOuter: "kT2EQLNh0vw-",
      Item: "K8qCeOKfwRI-",
      ItemIcon: "Ky5f7imkfko-",
      Active: "WgvoAYtkUc0-",
      ActiveDot: "qoFVlqx8dbI-",
      // Over a game, while the game's card is chosen: the menu shrinks to its icons (and to nothing as
      // it closes).
      Narrow: "_1dYGeZbWvl8-",
      NarrowHidden: "aCx9zzaEOSE-",
    },
  },
  {
    // Quick Access: Steam adds Open to the panel's container while it shows.
    extends: "quickAccessMenuClasses",
    classes: { Open: "K5gxAOC-Crk-" },
  },
  {
    // The blurred backdrop behind a side menu, marked Visible while one is open.
    classes: { BackgroundGlass: "_85W1mzCisHc-", Visible: "qvzarh029jY-" },
  },
  {
    // Sliders: the bar and the row that holds one, which Decky's table leaves out.
    extends: "gamepadSliderClasses",
    classes: { SliderTrack: "bhfWNpXbH4Q-", SliderControlPanelGroup: "lOrYsgAQ7xY-" },
  },
  {
    // The volume popup, marked Hidden while it is away; the one Steam floats elsewhere is also Floating.
    classes: { VolumePopin: "WcupY86KdX0-", VolumePopinHidden: "_33cZ0OekOM8-", VolumePopinFloating: "gMjKGIU3OAQ-" },
  },
  {
    // Changing page: Steam's old page leaves and the new one enters, each marked with the step it is in.
    classes: {
      TopLevelTransition: "_68t1BxZvEks-",
      Enter: "U1JUjZkD9Ts-",
      EnterActive: "_2ifZX3rLnUA-",
      Exit: "BS2rS1FpgMA-",
      ExitActive: "lEpDlLmz-kg-",
      NoTransitionZoom: "dkL0SuowoJI-",
    },
  },
  {
    // Where a notification shows, in its own window over everything.
    classes: { GamepadToastPopup: "bEkR8GP-ayA-", PositionLeft: "rsxCS5WV0oc-", PositionTop: "wik-rfEIZmI-" },
  },
  {
    // The notification itself (Decky's `toastClasses` mixes these with the names of the notifications list).
    classes: {
      ShortTemplate: "kg8VJS07NZk-",
      ShortLogoDimensions: "BXKoUPp7c7k-",
      Content: "vjeKRorxqWY-",
      Header: "UWjdKshdhD8-",
      Icon: "q9vQBNOskjU-",
      Title: "RZ1644uUH-k-",
      Body: "_5LTIC-a3DVw-",
      Count: "O5LRQhy5ssE-",
      TwoLine: "_5OrWG-2Mx14-",
      AvatarStatus: "f0Hsd0awDV4-",
    },
  },
  {
    // The small warnings Steam shows in the same place: battery low (ReallyLow, nearly gone) and disk almost full.
    classes: { LowBattery: "zSXWjqCEvAc-", ReallyLow: "eG7OqHwetAs-", LowBatteryGauge: "bxZ7ODc70ns-", LowDiskSpace: "icl8saCuPRw-", HardDrive: "_5LGa8rKPxQA-", Text: "-yXLRMT9VYI-" },
  },
  {
    // One choice of a drop-down list: its name and the line under it.
    classes: { OptionLabel: "_3L1VI5GIie4-", OptionDescription: "YPbcZU2JQOg-" },
  },
  {
    // Steam's progress bar.
    classes: { ProgressBar: "SdxWUK9cfZk-", Percent: "HdqP7qEXraE-" },
  },
  {
    // Home: the first screen and the tabs below it.
    classes: {
      RecentSection: "Q6pMVWlnU08-",
      TabbedContent: "tnXUD5b4-eI-",
    },
  },
  {
    // Home: the row of recent games and the art behind it.
    classes: {
      RecentGamesContainer: "l3JGrIrMK00-",
      RecentGamesInnerContainer: "_4Lb5ZR7PF1g-",
      RecentGamesHeader: "ErgydTLYErw-",
      RecentGamesBackgroundContainer: "Ii-H-52Dzjw-",
      RecentGamesBackgroundImages: "PNqI-7IfIqw-",
      RecentGamesBackgroundImage: "UEe4OXX8XVo-",
    },
  },
];
