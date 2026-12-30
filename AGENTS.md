# Vitrum: notes for agents

Decky Loader plugin that restyles Steam Deck Gaming Mode. Owner: Aidem12.

## Rules
- Do not merge into `main`, publish releases or force push without authorization. Pull requests go to
  `testing` first.
- Do not claim something was validated on a Steam Deck if it was only tested in WSL.
- No AI attribution: no `Co-Authored-By` trailers for agents and no "Generated with" lines in commits or
  pull requests. The owner is the only contributor.
- No external services, telemetry or credentials.
- Never change Steam's files. Everything Vitrum hides or adds must come back when it stops or fails.
- Never write Steam's hashed class names in the styles. Resolve them from readable names (`modules()` /
  `pick()` in `src/steam.ts`); a missing name drops the rule, never breaks the page. Steam's newer builds
  (ES modules, CLSTAMP 11347972 on) dropped most readable names: `steam.ts` also reads Decky's
  `DFL.*Classes` tables, and `src/known.ts` holds the names neither has, each found on a Deck (by
  position in Steam's chunk, next to names already known) and grouped by Steam module.
  Steam can ship the same module twice under different hashes: cover every match.
- Every Steam call is optional (`?.`, try/catch). A missing API hides one piece, never breaks the page.
- Keep it light: no backdrop blur on large surfaces that repaint, only opacity/transform animations,
  timers of one second or more (exception: the home logo follower, one query every 200 ms).
- Few words in the interface: the motion explains it.

## Layout
- `main.py`, `backend/settings.py`: settings (`get_settings`, `set_settings`), cleaned on load and save.
- `src/index.tsx`: plugin entry, Quick Access panel, adds the `VitrumTopBar`, `VitrumMenus` and `VitrumPages`
  global components.
- `src/steam.ts`: Steam style modules (`modules`, `pick`, `rule`), the windows (main, STEAM menu, Quick
  Access) and Vitrum's style sheets in them.
- `src/topbar.tsx`: the bar, drawn in Steam's window over the place of the hidden status items.
- `src/slot.tsx`: an item of the bar that comes and goes (its room opens before it shows, closes after it fades).
- `src/native.ts`: takes out Steam's header items Vitrum replaces and the game search (keeping room for Vitrum's
  at the bar's end), styles the bar's buttons when chosen, finds that place, and says when the song
  chip steps aside (search, side menus, options menus, volume, any page but home).
- Steam says on its header how visible it is (`--gamepadui-header-opacity`, 0 in the screenshot viewer): the bar follows it
  (`barYieldCss` in `native.ts`).
- `src/odometer.tsx`: rolling digits. At rest a digit has no transform: shifted, each one was rounded to another pixel.
- `src/barnav.ts`: the top bar with the D-pad, Vitrum's buttons and Steam's own clickable ones (Up from the home row, Left/Right, A, Down/B), following
  Steam's gamepad events before the focused element gets them, in the main window and both side menus. Steam still
  focuses the bar buttons Vitrum hides (`display: none` does not stop its navigation, and gives no `focusin`):
  Vitrum marks its own button for the same thing.
- `src/paths.ts`: which of Steam's pages a path is. Pressing the library's search goes to `/search/…`.
- `src/menus.ts`: glass for the STEAM and Quick Access menu windows, and the rounded options menus
  (a game's options, power) in the main window.
- `src/entries.ts`: hides chosen menu entries (Steam's own keys / tab ids) and makes the gamepad skip
  them by wrapping the nav node `GetFocusable` while Vitrum runs.
- `src/quicktabs.tsx`: chosen plugins as Quick Access tabs, added to Steam's tab list (removed, with the
  tabs, when Vitrum stops). Older Decky: through a wrapper around `tabsHook.render`. Decky 4 binds that render
  once, so Vitrum finds Steam's (persistent) tab list through React and arranges it directly. Do not use
  Decky 4's `tabsHook.add` for this: a tab added after Quick Access first drew is pushed again on every
  draw.
- `src/mainplugins.tsx`: chosen plugins as STEAM menu entries. While some plugin is chosen, the shared
  `SP_JSX.jsxs` is wrapped and only the STEAM menu's list (a column `role="menu"` whose entries include
  Steam's `power` key) gets extra entries of Steam's own entry type; given back when Vitrum stops.
- `src/quickstart.ts`: optional quick start on the home row (A starts an installed game, X opens its page),
  through capture listeners for Steam's `vgp_onok` / `vgp_onbuttondown` events on the main window.
- `src/order.ts`: the chosen order of a side menu (`arrangeBy`), used by `quicktabs.tsx` (Steam's tab
  list, put back in Steam's order when Vitrum stops) and `mainplugins.tsx` (the STEAM menu's list).
- Settings are read again at boot, each read with a time limit, until Vitrum's backend answers (at boot a call
  can be made before Decky's connection is ready and never answer).
- `src/pages.ts`: the main window's look (capsules, home layout, game logos, game page, search, footer left out).
- `src/toasts.ts`: Steam's notifications, in their own window (`toastDocument` in `steam.ts` finds it through React: it is
  in none of Steam's lists of windows). To try them use the store's own `NotificationStore.Test…`; to clean up, splice
  only your own `notificationID`s: `RemoveFromTrayWhere` KEEPS what matches and empties the owner's list.
- `src/safety.ts`: safe mode and the `Guard` around everything Vitrum draws; `src/strikes.ts` says when a failing piece rests
  and when it stops.
- `src/calm.ts`: when to measure. Reading a position in a timer makes Steam lay its page out on the spot (30-40 ms while
  a page opens): use `everyCalm` / `afterFrame`, read first and write after.
- `src/where.ts`: the page Steam is on (`followPath`), the one place that reads Steam's history.
- `src/shape.ts`: completes the backend's answer (an older backend lacks newer settings).
- `src/contrast.ts`: automatic contrast from the picture under the bar.
- `src/system.ts`: battery, network and clock from `SteamClient.System`.
- `src/waves.ts`: reads `window.WavesNowPlaying`, published by Waves 0.3.2+.

## Testing on the Deck
With "Allow Remote CEF Debugging" on in Decky's developer settings, Steam's windows are listed at
`http://<deck-ip>:8081/json`. Evaluate in `SharedJSContext` (`DFL.unminifyClass`, `DFL.classMap`) to read
the real structure and try rules before writing them. Never send Escape/B: it leaves to the running game.

## Checks
`python3 -m unittest discover -s tests`, `pnpm exec tsc --noEmit`, `pnpm run build`,
`node --test --test-force-exit tests/*.test.mjs`, `python3 tools/package.py`.
