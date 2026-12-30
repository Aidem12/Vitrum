# Vitrum

A minimal glass look for Steam Deck Gaming Mode, in black, grays, white and transparency.

## What it changes

### Top bar

- Transparent top bar with the clock, the battery (it changes while charging, pulses below 15 %, and a tap
  shows the time left; its percentage can go beside it or inside it) and Wi-Fi (it disappears with no
  connection). Everything in the bar sits between the same two lines, 26 px apart.
- The song playing in [Waves](https://github.com/Aidem12/Waves), with play/pause (on home only, not over a game): a
  small play mark while paused that opens into three dancing bars while music plays.
- The profile picture is hidden; shown again, it is a small round picture at the end of the bar, next to
  the clock, without the frame chosen for it on Steam.
- "Hide friends playing" (on by default): no notice when a friend starts a game, and no friend's picture
  on a game's cover.
- Automatic contrast: over a bright picture or page the bar's ink turns near-black, over a dark one white.
- Safe mode: a piece that fails rests for a few seconds, with Steam's own interface in its place, and comes back by
  itself; if it fails again (a Steam or Decky update changed something Vitrum relies on) it stays off. "Try again" in
  the panel turns it back on.

The game search shows only in the library, a third shorter; every other page and menu leaves it out. Steam's band behind the bar
stays clear. The bar shows, in one type and on one line: the game being downloaded (its icon in a ring that
fills with the progress; pressed, it opens Downloads), the open game's icon, a bell only while there are
notifications not yet seen, Wi-Fi (opens the Internet settings), battery (shows the time left), and the
date beside the clock. Buttons Steam adds of its own now and then (the system update gear, a drive to
format, family view, a connection warning, voice chat, unread chats, the profile picture) keep their own
round spot just left of Vitrum's. On home, Up from the games goes to the bar (the song first); Left and Right
move along every button there, Steam's included, A presses the chosen one and Down or B return to the
games. The button legend at the bottom is left out everywhere, and over a running game both side menus
show Vitrum's bar instead of Steam's, in the same place and size as on home. Each open game has its icon in
the bar; pressed, it brings that game to the front. Quick Access over a game shows only 348px of its own
bar, so there Vitrum draws the whole bar in Steam's main window, as wide as on home, and the game behind
Quick Access blurs as it does behind the STEAM menu (Vitrum asks the Deck's compositor for it, as Steam does).
The bar's buttons answer to touch while the STEAM menu is open too. With automatic contrast the bar's ink
is white over dark backgrounds
and near-black over bright ones in Steam's own screens; over a game, which Steam's interface cannot read,
it stays white with its soft shade. Items that come and go in the bar (download, game, bell, Wi-Fi, Steam's own)
never share a place: their room opens before they appear and closes after they have faded, while the others glide; the clock's
digits roll like an odometer to each new minute.
The song shows on the home screen only, and steps aside while a side menu or an options menu is open.
- The volume popup is only its icon and a line, low in the middle of the screen, without a box; like the
  bar, its ink turns near-black over a bright part of Steam's screen.

### Side menus
- The STEAM menu and Quick Access become translucent glass, so the game or page behind shows through.
- The selection works like Apple's focus: the chosen option brightens and swells a little in place with
  a soft spring and its icon glows; nothing slides sideways and there is no box around it.
- With a game running both side menus are the same height and glass, from the top of the screen to the
  bottom, and with the game in front their glass is a little deeper (the same in both), so a bright game
  does not wash the words out. Choosing something in the game's card shrinks the STEAM menu to a strip of
  its icons, wide enough for them to sit in its middle; the game's
  own menu (resume, controller, notes, recordings, exit) is a rounded card of the same grey, lined up
  with the STEAM menu. The game's icon there has rounded corners and, when chosen, a ring and soft light
  that follow them.
- Vitrum's panel has a section for each menu ("Right panel" for Quick Access, "Left panel" for the STEAM
  menu), folded away until opened. In each, Steam's entries can be hidden (the gamepad skips them; the
  running game and Decky's tab are never hidden) and any Decky plugin can be added: as a tab of its own
  in Quick Access, or as an entry of the STEAM menu that opens it. Each section also has "Order":
  every entry of the menu with ▲ and ▼ to move it up or down one place, applied at once.
- Both side menus float as rounded glass cards with a gap around them. Inside Quick Access (Steam's
  options and every plugin's) the chosen option has no grey box: its words light up and lean in. A chosen
  slider (brightness, volume, microphone) thickens and its knob swells and glows; switches glide with a
  spring.
- Options menus (a game's options, power) and confirmation windows (restart, shut down…) are rounded glass
  cards with the same selection.

### Notifications and changing page
- Steam's notifications (a finished download, an achievement, a message, a plugin's notice) are floating dark glass
  cards that glide in from the edge, over games too. When they come, how long they stay and what pressing them does
  is still up to Steam.
- "Smooth pages": going from one page to another, the new one settles in a third of a second. Steam waits a fifth of
  a second on an empty screen and then takes more than half a second.

### Home and game pages
- Game capsules show only their art (no compatibility, update or "new" badges), rounded, with a soft
  white ring around the selected one, which rises a little (Steam's shine over it keeps the rounding). "See more in the library" is a glass card
  with the same ring.
- Changing game on home, the old art fades away while the new one fades in from a slight zoom, and the
  logo crossfades while scaling horizontally (the new one settles from slightly wide, the old one narrows); Quick Access settles in as one piece when
  it opens, and option menus and confirmation windows rise in as a card. Closing, each side menu fades out
  as it slides away to its own side, and the bar over a game fades with it.
- Optional quick start ("Start with A"): on the home row A starts the selected game straight away and X
  opens its page; the game opens from home, without passing through its page. Touch still opens the page; a game not installed, or any game while another is running,
  keeps Steam's usual A.
- Home, in two parts: first the selected game's art fills the whole screen, with a row of games low on
  the screen (with room between the capsules) and the game's logo halfway between the top bar and the row
  (its name when it has no logo), as on a console. Logos are measured and drawn at about the same size,
  whatever their shape. Going down reaches Steam's news / friends / recommended tabs.
- Game page, in two parts as well: the art fills the screen with the logo, and Play, the controller and
  the game settings along the bottom; going down reaches activity / your stuff / community / info. Play is
  one white piece with its arrow (the only solid white element), the other buttons and sections are glass.

Each part has its own switch in Vitrum's panel, whose parts are folded (opening one folds the others).

## How it stays safe

- Vitrum never changes Steam's files. It hides Steam's status items while it runs and shows them again when
  it stops, fails or is uninstalled.
- It styles Steam by readable names (`Clock`, `Menu`, `PlayButton`…), looked up in three places: the
  names Steam still ships (Decky's class map), the name tables Decky keeps for Steam's newer builds (which
  no longer carry most readable names), and a small table of Vitrum's own (`src/known.ts`) for the rest.
  Steam's hashed names have stayed the same across its updates so far. When a name is not found, that rule
  is left out and that part keeps Steam's own look.
- The STEAM and Quick Access menus are windows of their own; Vitrum reaches them through Steam's gamepad
  navigation trees and adds a style sheet to each, removed again when Vitrum stops.
- To skip hidden menu entries, Vitrum wraps Steam's "can this take focus?" check while it runs and gives it
  back untouched when it stops.
- No network, no telemetry, no credentials. Settings are kept in Decky's settings folder.

## Build

```
pnpm install
pnpm run build
python3 tools/package.py   # out/Vitrum-v<version>.zip
```

Install the ZIP from Decky (Settings → Developer → Install Plugin from ZIP).
