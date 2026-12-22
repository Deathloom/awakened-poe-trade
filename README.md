# Orbhoarder

_Formerly Loot Goblin (renamed in 1.0.89: "Loot Goblin" is someone else's trademark). Folders on your PC keep the old name._

A Path of Exile overlay (PoE1, with a PoE2 mode in beta) for a small group of friends. It does price checks and trade searches, compares items against your Path of Building build, and keeps a campaign guide and trade companion on screen while you play.

Orbhoarder is a fork of [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade) by SnosMe. It works together with our Path of Building forks ([PoE1](https://github.com/Deathloom/PathOfBuilding), [PoE2](https://github.com/Deathloom/PathOfBuilding-PoE2)). Builds are shared with friends through Orbhoarder's own sharing service, encrypted on your PC.

**Privacy and security:** what the app collects, sends and stores is in [PRIVACY.md](./PRIVACY.md); how builds are encrypted, how updates are checked, the known limits and how to report a vulnerability are in [SECURITY.md](./SECURITY.md).

> Not affiliated with or endorsed by Grinding Gear Games. Orbhoarder only reads the game's log file and your clipboard, uses the trade site's search like Awakened PoE Trade, and gets prices from poe.ninja. It doesn't read character or stash data from pathofexile.com. It never reads game memory, never buys anything automatically, and only sends a chat command when you click a button.

## Download

Go to [Releases](https://github.com/Deathloom/awakened-poe-trade/releases), download `Orbhoarder-Setup-x.y.z.exe` and run it. Windows SmartScreen may warn you because the installer isn't signed: click **More info → Run anyway**.

Installed copies update themselves from this repo's releases. Test releases (`x.y.z-beta.N`, marked Pre-release) are only for testers: they're installed by copies set to **Testing** under Settings → General → Updates and problem reports. Each update is checked against an Ed25519 signature before it installs ([SECURITY.md](./SECURITY.md#updates)).

If you already use Awakened PoE Trade or PoE Overlay, close it first, because the hotkeys clash.

## What it does

**Everything Awakened PoE Trade does:** price check (Ctrl+D, the Check key: press it again on a map, waystone or essence for its map mods or essence info, and every card has an Open as… switch for the loot filter rule, wiki, poedb and the rest), trade site search, poe.ninja prices, chat command hotkeys.

**Added in Orbhoarder:**

| Feature | What you get |
|---|---|
| **Build impact** | Price-checking an item shows what it does to your active PoB build: DPS, eHP, life, ES, resistances and attributes. It compares against the build's gear. |
| **Build panel** (Ctrl+G) | Gear, Gems and Tree tabs for the active build. Every item has Copy / Trade / Price check buttons, plus a **regex** button: a stash / vendor search for items like it (tick its lines, at least these values). Gems are shown per gear piece, with socket colours and links. Pick the build, loadout and character from the panel. |
| **Build sharing** | Cloud button in the build panel: sign in with any Discord account, Pull / Push / Sync now. Builds sync automatically when Orbhoarder starts and after you change them. **Private sharing**: builds are encrypted on your PC before upload; friends ask with your share code and see your builds only after you approve (compare key check codes first); Remove takes access away and re-encrypts. Keep the recovery code to restore on a new PC. See [PRIVACY.md](./PRIVACY.md) and [SECURITY.md](./SECURITY.md). |
| **Import builds** | Import button in the build panel: paste a PoB code or a pobb.in / poe.ninja / pastebin / maxroll link and save it to your folder, without opening PoB. |
| **Open PoB** (Ctrl+P) | Opens Orbhoarder's own Path of Building. |
| **Jump to anything** (Ctrl+K) | Type a few letters of any tab, tool or setting and press Enter to go there, in the Orbhoarder window or over the game. Change the key in Settings → Hotkeys. |
| **Campaign guide** (Ctrl+H) | Route for acts 1–10. It moves forward as you enter zones. |
| **Trade companion** (Ctrl+B) | Opens on an incoming trade whisper, with Invite / Trade / Thanks / Kick buttons. They copy the command to the clipboard, or send it if you turn that on. |
| **Value bag** | Check an item in game (Ctrl+D) and pick Open as… → Add to value bag (or set its Direct shortcut in Settings → Hotkeys): a running list with each item's poe.ninja worth and the total. Rares: type your own price. Kept until you close Orbhoarder; no stash reading. |
| **Ledger** | What you sold and bought per currency, per league. |
| **Market history** | 7-day poe.ninja trend, plus prices recorded while the app runs. |
| **Show while playing** | Any panel (guide, trade companion, build, tree map, atlas tree, this session, market history, market overview) can be pinned over the game as a small window you can drag and resize, or shown in the overlay, each with its own hotkey. You choose per panel whether clicks go through to the game. Test option: all pinned panels in one window (Settings → Panels). |
| **Orbhoarder window** | A normal window for a second screen with everything in one place: All (arrange it yourself: add, remove, move and resize panels), Build, Levelling, Atlas (atlas tree builds synced with friends, ready-made trees per content, what you have taken, edit and share), Trades, Board (friends' trade board), Market, Trade site, Help and Settings tabs. Opens from the tray or when the game starts. |
| **Levelling planner** | Campaign guide with quest gems to take or buy for your build, optional quests, gem swaps per level, the next passives to take and a tree map, all from your PoB build and the game log. **Tree over the game** draws the passives still to take (and the next 5) over the game's own passive tree; you line it up once by dragging or two clicks (screen only, nothing read from the game). |
| **Market search** | Find an item by name and see who sells it, cheapest first. **Whisper** (GGG's buy message) and **Hideout** buttons, one chat message per click. |
| **Friends' trade board** | Board tab, overlay menu and All tab: **Give** (free for friends, Claim), **Sell** (priced for friends first, Whisper) and **Wanted** (I have one). Post from the window by pasting item text, or check an item in game (Ctrl+D) and pick Open as… → Post to friends' board. Only your group sees it (with Discord sign-in it's kept on the sharing service, not encrypted; with GitHub, as issues in the private builds repo); every message is one click. |
| **Trade site tab** | GGG's official trade site inside the Orbhoarder window, signed in separately (on GGG's own page; Orbhoarder never sees your login). Trade buttons open there. |
| **Edit loadouts** | In the window: new loadouts, rename / copy / delete trees, item sets and skill sets, gem levels and quality, take or refund passives on the tree map. The old file is kept in `Build backups`. |
| **Manage builds** | Rename, move to folders, duplicate and delete builds. Deletions sync; deleted builds are kept in `Deleted builds`. |
| **Search strings** | Build panel → Notes: ready-made stash and vendor searches for your build (gems, links, map mods you can't run), plus **Make your own**: pick links and socket colours, movement speed, life, resistances and more, see it fit the game's 50 characters, save it, and give it a hotkey. |
| **Craft tab** | In the Orbhoarder window. **Crafting simulator**: pick a base, item level and influence, tick the mods you want, and see the chance per try, average tries and cost for Chaos Orbs, Alteration/Augmentation, Alteration + Regal and essences (spawn weights from Path of Building's game data, prices from poe.ninja). **Timeless jewels**: pick a jewel, conqueror, seed and socket to see every passive it changes (Path of Building's own data), and find that seed on the trade site; or **Find seeds**: pick what you want (a passive on one notable, or a stat on N notables in the radius) and get the seeds that give it. |
| **Compare builds** | Pick two builds (yours or a friend's) and see the differences: stats, gear mods per slot, gems and passive tree. Read-only. |
| **Build card** | Build panel → Tree tab → **card** button (top right; also on the tree map): a picture of your build (stats, gear, passive tree) to copy into Discord or save as a PNG. |
| **Odd items** | The price check shows what an unidentified unique is worth once identified (every unique on its base, or the range of a Watcher's Eye / Forbidden / Timeless jewel), whether a Harvest swap of an essence, fossil, catalyst or Delirium Orb is worth it, a Cluster type picker for cluster jewels, and a trade search for items not in the data yet. |
| **Map warnings for your build** | The map check marks mods dangerous for your active PoB build (reflect for melee, no regen, less max res vs your over-cap, curses, …; hover for why) and greys the rest. Settings → Maps to turn it off. |
| **Price check memory and sell prices** | Checking the same item again shows what it was worth last time. Under the price line, three prices to list your own copy at (quick sale, fair, patient), each copying its ~price note. Sellers who didn't answer your whisper are dimmed. PoE1 and PoE2. |
| **Farming insight** | This session: map level trend, profit with and without deaths, a note per map, an optional break reminder. Farming: what spending more per map earns, and a warning when your set got dearer. League recap: maps visited. |
| **Export to CSV** | Settings → Backup and troubleshooting: the trade ledger or the farming log as a CSV file for a spreadsheet. |
| **Where panels show** | Per panel: in game, in the overlay and/or in the Orbhoarder window. |
| **PoE2 mode** (beta) | Settings → General → Game: switch to Path of Exile 2. Finds the PoE2 window, log and config, lists PoE2 trade leagues and price checks PoE2 items on the PoE2 trade site (search, bulk exchange, filters; from Exiled Exchange 2). English game client only for now. Quick poe.ninja prices for currency, runes, soul cores, uniques and more. **Path of Building (PoE2)**: Settings → Path of Building, the tray menu or the Open Path of Building hotkey opens our PoB fork for PoE2 (downloaded at a pinned release, kept in step with the official one); paste a build link or PoB code there to open it. |

Shift+Space opens the full overlay. If the overlay or a panel ever keeps your mouse, **Ctrl+Alt+X** (or the tray menu's Give clicks back to the game) hands every click back to the game. Settings → **Switchboard** turns off tools you don't use (no hotkeys, no background checks), with Mapper, Levelling, Trader and Price check only presets. Hover the menu icons to see their names and hotkeys, or press **?** for a quick how-to. The Orbhoarder window's **Help** tab has the full help, an FAQ and links to build guides.

## Setting it up

1. Install Orbhoarder. On first run it downloads our [PoB fork](https://github.com/Deathloom/PathOfBuilding) (once, then it keeps itself up to date). To share builds you need a Discord account (at least 14 days old).
2. Press Ctrl+G, click the cloud button and **Sign in with Discord** (or **Use GitHub instead**). With Discord, turn on **Private sharing**, save your recovery code somewhere safe, and send friends your share code; approve their requests after comparing key check codes.
   Leave the folder fields in **Settings → Path of Building** empty to use the defaults (Orbhoarder's PoB, `Documents\Loot Goblin\Builds`); **Browse…** sets your own.
3. Optional, in the same settings page: choose which panels show while playing, and set the chat buttons to copy or send.

## Don't have a build yet?

Pick a guide, copy its Path of Building code or pobb.in link, and import it with the import button in the build panel.

- [poe.ninja builds](https://poe.ninja/builds): what the top ladder characters play, each with a PoB code
- [Maxroll](https://maxroll.gg/poe): written build guides (league starters, endgame)
- [Mobalytics](https://mobalytics.gg/poe/builds): build guides updated each patch
- [poebuilds.cc](https://www.poebuilds.cc): build guide videos sorted by league, class and skill
- [pobb.in](https://pobb.in): shared Path of Building codes

Atlas trees: [Maxroll atlas passive tree](https://maxroll.gg/poe/getting-started/atlas-passive-tree), [Maxroll atlas progression](https://maxroll.gg/poe/getting-started/atlas-progression-guide), [PoE-Vault atlas tree strategies](https://www.poe-vault.com/guides/atlas-passive-skill-tree-strategies).

## FAQ

**Can I get banned for using it?** Orbhoarder stays inside GGG's rules for third-party tools: it reads the game's log file and your clipboard (never game memory or files), never buys or trades by itself, and sends at most one chat command per click. It doesn't read your pathofexile.com login; the stash tracker and live character comparison were removed for that reason.

**Do I need a Discord or GitHub account?** No. A sign-in is only needed for your group's things: Build sharing, the friends' Trade board, League race and Goals.

**Who can see my builds?** Your builds are encrypted on your PC before they upload, so neither the sharing service nor whoever runs it can read them; a friend sees them only after you approve. The older GitHub-backed sharing was switched off on 13 Dec 2026. Details: [PRIVACY.md](./PRIVACY.md).

**What does Orbhoarder send, and can I delete it?** See [PRIVACY.md](./PRIVACY.md). Problem reports are off unless you turn them on; Build sharing → Private sharing → **Delete my sharing account** removes your account and uploads from the service.

**Where are my files?** `Documents\Loot Goblin\Builds` (your player folder inside it), with `Deleted builds` and `Build backups` next to it.

**Whisper / Hideout did nothing in game.** With Chat buttons on "copy", the command is on your clipboard: Enter, Ctrl+V, Enter in game. Set it to "send" for one message per click. `/hideout name` only works when the seller lets visitors in; instant buyout uses GGG's Travel to Hideout on the trade site.

**The game crashes with panels over it.** Use Windowed Fullscreen and try Solid background (Settings → Panels and layouts → Panels over the game). On PoE 3.30, switching the game's renderer from Vulkan to DirectX 12 fixed a crash.

**How do updates work?** Orbhoarder updates itself and installs when the game isn't running (or click Install now in the window). What's new shows the changes.

More in the app: Orbhoarder window → **Help**.

## Changes

See [CHANGELOG.md](./CHANGELOG.md).

## Development

See [DEVELOPING.md](./DEVELOPING.md). In short: `npm ci` and `npm run dev` in `renderer`, then the same in `main` in a second window.

How this fork is kept up to date:

- Fork-only code goes in new files under `fork/` branches wherever possible, so upstream merges stay small.
- The **Upstream release check** workflow runs every Tuesday. It opens a PR in this repo when Awakened PoE Trade has a new release.
- Nothing is ever pushed to the upstream project.
- Every PR adds a line to `CHANGELOG.md` under **Unreleased**.
- Releases (Actions → **Release**): run it with channel **testing** as often as needed (`x.y.z-beta.N`, only Testing copies get it). When the test version is good, rename **Unreleased** in the changelog to the version and run it with channel **stable**: by default it builds the commit of the newest test release, so everyone gets exactly what was tested.

## Credits and licence

**All credits and licences are in [CREDITS.md](./CREDITS.md)** (same list as Settings → Credits and licences in the app). Summary:

MIT, same as upstream; see [LICENSE](./LICENSE). The original app is © Alexander Drozdov (SnosMe) and the [Awakened PoE Trade contributors](https://github.com/SnosMe/awakened-poe-trade/graphs/contributors).

PoE2 price check data and code come from [Exiled Exchange 2](https://github.com/Kvan7/exiled-exchange-2) (MIT, © Alexander Drozdov and the Exiled Exchange 2 contributors), kept apart in `renderer/src/poe2/` and `renderer/public/data/poe2/`. Path of Building for PoE2 is our [fork](https://github.com/Deathloom/PathOfBuilding-PoE2) of the official [PathOfBuilding-PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) (MIT) with Orbhoarder's added files, downloaded at the release pinned in `main/src/pob/pob2-pin.ts`.

Some features are ideas from [woke-poe-trade](https://github.com/guybnd/woke-poe-trade) (MIT, © Alexander Drozdov and contributors), rewritten for Orbhoarder without copying its code: the instant poe.ninja price card, the mod tier list and the listing sort/bait marks/Low ≈ High in the price check (its tier data and PoE1 spawn weights are built from the [RePoE fork](https://github.com/repoe-fork) export of the game files, MIT, © 2016 brather1ng, licence in `renderer/public/data/LICENSE-RePoE.md`; `tools/gen-mod-tiers.mjs`, and the app refreshes it by itself after a game patch), and the Build progress jewel finders (Megalomaniac, Watcher's Eye, Forbidden Flame/Flesh). The loot filter editor (hotkey on an item → its rule → hide / re-tier / undo) is an idea from woke-poe-trade and [Vlad-Linnik/awakened-poe-trade-loot-filter](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) (MIT), also written fresh.

The Divine re-roll odds in Craft and Profit → Div cards and Disenchant are ideas from the Codex of [Vlad-Linnik/awakened-poe-trade-loot-filter](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) (MIT, © Alexander Drozdov and contributors), rewritten for Orbhoarder without copying its code. The card list (set sizes and rewards, game data © Grinding Gear Games) was first taken from that fork's card snapshot.

Drop levels and drop sources in the price check come from the item tables of the [PoE community wiki](https://www.poewiki.net/) and the [PoE2 community wiki](https://www.poe2wiki.net/), whose text is [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/): Orbhoarder is free and non-commercial, the text is shortened (markup removed), and `renderer/public/data/wiki-drops.json` and `renderer/public/data/poe2/wiki-drops.json` stay under that licence (`tools/gen-wiki-drops.mjs`, idea from woke-poe-trade's drop data, written fresh).

Item value tiers in the price check ("worth picking up") come from [NeverSink's Indepth Loot Filter](https://github.com/NeverSinkDev/NeverSink-Filter) and its [PoE2 version](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) (MIT, © NeverSink; notice in `renderer/public/data/NEVERSINK-LICENSE.txt`). Only the tier lists are read: the app downloads the filter from NeverSink's GitHub at most once a day per game, and ships a copy (`tools/gen-neversink-tiers.mjs`) for when it is offline.

Also relies on [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding), [libuiohook](https://github.com/kwhat/libuiohook), [RePoE](https://github.com/brather1ng/RePoE), [poeprices.info](https://www.poeprices.info/) and [poe.ninja](https://poe.ninja/).

**Art.** Orbhoarder's own art (the logo, the icon set in `renderer/public/icons`, made by `tools/gen-icons.mjs`) is original, drawn for Orbhoarder and never traced from or based on Grinding Gear Games' art; it is MIT like the code. No GGG art is bundled in the app or committed to this repository: item and currency icons are loaded at run time from GGG's CDN (web.poecdn.com, as the trade site and poe.ninja hand them out), and the passive tree background comes from your own local Path of Building copy. See `renderer/public/icons/README.md`.

Game data and images © Grinding Gear Games.
