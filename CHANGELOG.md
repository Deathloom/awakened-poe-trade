# Changelog

Changes in Orbhoarder (called Loot Goblin before 1.0.89) compared with [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade). Upstream's own changes are listed in [its releases](https://github.com/SnosMe/awakened-poe-trade/releases).

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow the Orbhoarder releases (set when running the Release workflow), not upstream's version numbers.

**How to maintain:** every PR adds a line under **Unreleased**. Test releases (x.y.z-beta.N) leave it as it is. Before a stable release, rename **Unreleased** to the new version and date, and start a new empty **Unreleased** section.

## [Unreleased]

### Added
- Orbhoarder Discord server: every Thursday, #showcase-picks shows the week's #build-showcase posts with the most 🔥 (top 5, nothing when no post got one, never twice in a week; the Actions variable SHOWCASE_PICKS=off stops it), and 🔥 is #build-showcase's default reaction (#715)
- Settings → Tools → Speed and crashes shows how much of your PC's CPU Orbhoarder uses (now and over the last 30 minutes, aim under 1% while nothing is on screen), and Orbhoarder looks at the game's log less often after the game is closed. Testers get Go back one version in Settings → General → Updates: it installs the release before the one you have, signed like any update, and skips the version you left until a newer one comes out (#721)
- Help: the tab, sub-tab and tool links now open the place and point an arrow at it for a few seconds (any click ends it). Price check (PoE1): a vendor recipe hint when selling the item to a vendor pays more than poe.ninja says it is worth, for 6-linked items (20 Orbs of Fusing), 20% quality gems (Gemcutter's Prism) and 20% quality flasks (Glassblower's Bauble) (#720)
- Price check: a "Searched with 4 of 6 mods" line under the price opens into a short list of the mods the search asked for (with their ranges) and the ones it left out, in PoE1 and PoE2. Greyed-out buttons on the price check and in Settings now say why on hover, like "Pick a league first" or "Nothing to reset yet" (#718)
- Settings sync, off by default (Settings → General → Settings sync): with it on, pressing Save in Settings also saves your settings to your Discord sign-in, encrypted on your PC with your build sharing keys so the login service and friends can't read them. Load from my account puts them on another PC, which keeps its own game folders and panel places. Remove from my account deletes the copy (#722)
- Price check: listings under half the first page's middle price are hidden as likely price fixers, with a "Show N cheap outliers" chip to bring them back (PoE1 and PoE2). Bulk price checks ask sellers online in this league by default. Market → Watched shows big prices in divines (Automatic: from 1 divine up), with a "Prices in" switch for Divines, Exalted or Chaos, or Both, and the other unit on hover (#724)
- Boss fight card: entering a pinnacle boss's arena shows that boss over the game (what hits hardest and Orbhoarder's short notes), then your own checklist, written under Build progress → Boss readiness with a Preview card button. Mini bar, off by default (Settings → Panels): one line over the game with the divine ratio, the league and the last price check's answer (#725)
- Controller keys, off by default (Settings → Hotkeys → Controller): hold one button and press another to Check the item under the game's cursor, open or close the overlay, or Scan, with Xbox and PlayStation button names and pictures. Help has a new "Playing with a controller" section with a suggested layout (#726)

### Changed
- Player data only by the player's own choice: a #bugs post sent to GitHub no longer copies its title (the public issue says "#bugs post" and links to it), #showcase-picks shows only posts whose author added the new Pick me tag, and Privacy says what the Discord server does. Checked every other feature: milestones, Share to #drops, problem reports, build sync and Discord sign-in were already off until you turn them on, and tab and guide stats stay on your PC (#717)
- Build sharing sign-in is for members of the Orbhoarder Discord server (no role needed), checked again each time the sign-in renews. Accounts must still be at least 14 days old. Everyone signed in before signs in once more, because Discord now has to confirm the server membership (#723)
### Fixed
- Updated js-yaml, minimatch, node-tar and ws inside the app's packages for security advisories published on 1 Jan 2027, including the minimatch update Dependabot raised in #708 (#719)

## [1.0.115] - 2026-12-30

### Fixed
- Discord bot, PoE1 and PoE2: /price no longer stays on "thinking". It searched every poe.ninja list in full, which ran past Cloudflare's free CPU limit; it now searches the lists as text and reads only the best matches. poe.ninja calls time out after 8 seconds, and each /price run leaves one row in the login service's D1 table bot_log (outcome and status codes only, kept 7 days) (#682)
- Discord bot, PoE2: /price no longer fails every 20 minutes when its poe.ninja copy runs out. Workers may make 50 calls per request and each cache read or write counts, so fetching and caching the 23 PoE2 lists one by one hit the limit; they're now cached together as one entry (#683)
- Orbhoarder Discord server: AutoMod blocks and reports to #mod-log without timing members out, because a timeout needs the bot to hold Timeout Members, which it doesn't (#685)
- Orbhoarder Discord server setup: Discord's Onboarding replaces the old welcome screen, so the setup job no longer makes one, and a refused Community setting (updates and safety channels, description: Discord keeps those for the owner) no longer stops the rest of the run (#686)
- Orbhoarder Discord server: the #welcome post links the repository page, which shows the Orbhoarder preview image, and the download link no longer shows GitHub's plain release card. The setup job leaves AutoMod alone with a note once the bot is trimmed to basic rights and can't read it (#688)
- Price check, PoE1 and PoE2: Last time you checked no longer remembers a price shown while listings were still arriving (#697)
- Price check, PoE1 and PoE2: the sell ladder lists items worth under 1 chaos (or exalted) in tenths, so the quick sale price is no longer above the cheapest listing (#697)
- Code review of the overnight PRs: the Testers role can no longer be claimed through a milestone (the service can't check a test build); the #bugs Send to GitHub and On GitHub tags are moderator-only, and only a moderated tag files an issue; milestones count levels only from characters played in the game and league they're posted for; Remove my posts retries when Discord refuses and works for posts of any age; a post isn't repeated when saving its message id fails, or left up when removed while it goes out; Share to #drops checks PoE2 names against every list the bot uses; veiled mods count toward open prefixes and suffixes; security pass: a milestone role code is handed out once per account and milestone, works only after the post is up, and only for the league that is on now; posts and drops are only for leagues poe.ninja lists; names in posts are plain letters, digits, spaces and hyphens; the hourly Discord job installs a locked wrangler before any secret is in its environment, and no longer keeps the GitHub token in the checkout (#706)
- Login service package file marks the worker's files as ES modules, so the release's #testers step no longer warns (#707)
- Login service deploy installs a locked wrangler before the Cloudflare key is loaded, and gives the key only to the steps that use it; /price replies have snapshot tests (#709)

### Added
- Orbhoarder Discord bot, PoE1 and PoE2: in the Orbhoarder Discord server, /price gives an item's poe.ninja price for the current league (add game:PoE2 for PoE2), /download links the newest version and /help lists the commands. Stable releases are announced in #announcements. Runs on the Orbhoarder login service (no app update needed); the bot only answers in that server and can't read messages. The server's roles, channels, welcome and rules posts and AutoMod are set up from discord/server.json by the new Discord setup workflow (a PR shows the plan, merging into dev applies it; it never deletes anything) (#679)
- Orbhoarder Discord server, safety round: new members wait 10 minutes before posting; @everyone can no longer create invites, mention @everyone, post links or files, or use outside apps and soundboards (the friends, Testers and Moderators roles can post links and files); slowmode in #general, #builds, #drops, #trade and #lfg; AutoMod adds Discord's slur and sexual-content filters, a scam filter (fake Nitro and Steam gifts, currency selling), and a fake-staff name check, and every catch is posted in the new Moderators-only #mod-log; Discord's own moderator notices and raid alerts go to #mod-log; the rules and a #trade post say staff never DM you first (#684)
- Releases: the GitHub release page now lists that version's changes from CHANGELOG.md (new, changed, fixed), with the download line, instead of only "built from <commit>", so a release link in Discord or elsewhere shows what changed. The Discord post in #announcements is now a styled card with the Orbhoarder icon, gold colour, the main changes and a download link. New link preview image for the repository: .github/social-preview.png (#687)
- Price check, PoE2: notes from GGG's 1.0.1 patch notes on the card: a ring or amulet damage roll below its new range is marked as an old roll that a Divine Orb would raise (needs the advanced item text), the eight uniques that gained Verisium upgrades say so, and Prospero's Coin warns that only new coins got the higher ranges. Reference → Content value → Abyss (PoE2) explains the Armaments of Evil choice (#690)
- Releases: test builds list what to test on their release page (one tick line per change from CHANGELOG.md), every release says how big the installer is and how it changed from the last release, and each release carries a package list (CycloneDX SBOM) for the app's main and window parts (#689)
- Orbhoarder Discord server, PoE1 and PoE2: daily poe.ninja price movers (biggest 7-day risers and fallers per game) in #price-checks, a tip from the app's guides in #general every Monday, a bot health note in #mod-log when commands fail, monthly server stats in #mod-log, and each published test build posts its "What to test" list in #testers (pinging Testers only). Moderators can tag a #bugs post "Send to GitHub" and it becomes a GitHub issue within the hour. New: #milestones (for the opt-in milestone posts), a #build-showcase forum with game and build tags, and the Level 100 club and 1,000 maps club roles. Runs from the new Discord posts workflow with the existing bot token (#693)
- Milestones and Discord (Settings → Notifications): milestones Orbhoarder sees on your PC, and opt-in posts in the Discord server's #milestones channel, off by default, with per-milestone ticks, Ask or Auto, an optional name and class, a preview, Remove my posts, and a one-time /claim code for the Level 100 club and 1,000 maps club roles (#694)
- Learn: Covens of Umbra in plain words (PoE1, with the 3.30.0f changes) and What changed in 1.0.1 (PoE2) guides, and glossary words Fate Empowerment, Fated Influenced item, Verisium, Hunting Grounds and Armaments of Evil (#695)
- Patch day: node tools/patch-day.mjs guides poe1|poe2 notes.txt lists Learn guides, lessons and glossary words that name what a patch changed (#695)
- Price check, PoE1 and PoE2: magic and rare gear and jewels show how many prefixes and suffixes are still open (from the advanced item text; not on corrupted or mirrored items) (#696)
- Price check, PoE1 and PoE2: the mod tier list on hover says which game data the tiers come from, in yellow when that is older than the game's patch (#696)
- What's new dots for Milestones and Discord, the new guides and the new glossary words (#696)
- Learn → Tips and guides, PoE1 and PoE2: Copy to share puts a short text copy of the guide on the clipboard, ready to paste in Discord (#698)
- Build workflow: each dev build keeps its Windows installer for a week under the run's Artifacts, to try a fix without a test release (#698)
- Login service README: how to rotate each secret if it leaks, and why ORB_ACCOUNT_SECRET and the update signing key must not simply be replaced (#698)
- Tray menu, PoE1 and PoE2: Hide or show cards over the game, and Switch to Path of Exile 1 or 2 (pins that game, as picking it in Settings → General does; Automatic there undoes it) (#699)
- Share to #drops, PoE1 and PoE2 (Settings → Milestones and Discord, off by default): a button on price checks worth at least the divine line you set posts the item's name and a value band (never the exact price) in the Discord server's #drops. Only names poe.ninja lists are posted, at most 3 a day; Remove my posts takes them down too (#700)
- Price check, PoE1 and PoE2: when the listings and poe.ninja disagree by half or more, a line under the price says so and which side to doubt (bait listings, a fresh price drop, few sellers or poe.ninja behind) (#701)
- Boss and map readiness, PoE1 and PoE2: Tier 16 maps (PoE1) and Tier 15 waystones (PoE2) come first, checked against every damage type with lower rule-of-thumb bars than the pinnacle bosses (#702)
- Price check, PoE1 and PoE2: weapons show their DPS in one line (total, physical, elemental and, in PoE2, chaos) with Copy, for trade chat or Discord (#703)
- Learn → Tips and guides, PoE1 and PoE2: thumbs up or down under each guide, kept on this PC; Settings → Your data → Tab use lists the guides you rated (#704)
- Orbhoarder Discord bot, PoE1 and PoE2: /price suggests item names as you type and adds an "Open poe.ninja" button; new /ratio (a Divine Orb in chaos for PoE1 and exalted for PoE2), /league (current leagues, and the next ones once set in wrangler.toml), /changelog (the newest release's notes) and /status (moderators only: the bot's last 24 hours from its log) (#692)
- Orbhoarder Discord server: every Monday, #meta-builds shows the most played builds per game (PoE1 class and skill, PoE2 class) from poe.ninja's ladder summary, with whether each is rising or falling; never twice in a week, and the Actions variable META_BUILDS=off stops it. New #patch-notes channel for following GGG's official patch notes (#712)

### Changed
- Tools: every GitHub workflow runs on Node 24 (release, security, guide links, Discord setup, login worker and Conquerors data were still on Node 22, where 13 tests fail) and uses one actions/checkout version; when the data, Conquerors or PoB pin job opens a new PR, older open PRs from the same job get the label superseded and a comment naming the new one (#689)
- Covens of Umbra, PoE1: the Challenges tracker notes the 3.30.0f counting changes for Grand Goal Grind, Astounding Augury, Agonising Adversaries and Adjacent Anomalies; the Fate value helper says most Fate Empowerments now pause while the boss is immune and hit minions for less; the Thread planner warns that GGG has said Thread mods and counts will change (#691)
- Tools: the PoE1 patch-day steps (node tools/patch-day.mjs poe1) list what a new league like 3.31 needs: the atlas layout test, the Challenges list, the Thread facts and patch-notes chips (#691)
- Learn → Tips and guides: the list's headings now read as section labels (small and bold, a line above, a read count such as 2 of 3, and a click folds them), and guides as indented items with a page mark, or a tick once read (#709)
- Milestones and Discord: Post as starts as your Discord name from the sign-in (you can still change or clear it), and a milestone you took down with Remove my posts, or chose not to post, can be posted again (#710)

## [1.0.114] - 2026-12-29

### Fixed
- Price check, PoE2 1.0.1: amulets anointed with Explosives Expert, Prospero's Pact (moved to a new node in 1.0.1), Harmony of Elements or Infinite Incantation now search the right notable on the trade site; before, Prospero's Pact searched Explosives Expert and the three new notables weren't recognised (#672)
- PoE2 Path of Building updated to 0.28.1 (fork release 719ebbe): the PoE2 1.0.1 passive tree (Explosives Expert, Infinite Incantation, Harmony of Elements, Prospero's Pact in its new place, Stormweaver's merged Shaper of Storms) and the Enriched Crimson and Enriched Bloodstone Amulets, so PoE2 builds made in 1.0.1 open and price right (#673)
- PoE2 campaign guide follows PoE2 1.0: six acts and no interludes (Exile UI's guide of 26 Dec 2026), and it no longer gets stuck when you skip or reorder zones: entering any zone further along the route jumps to its step, a town from a later act jumps there, and going back to an earlier zone doesn't move it. Your place is found again on the next zone change after the update (#676)
- Price check, PoE2 1.0.1: Goldshaper, Gatecrasher, Zalatl's Ire, Anoint in Blood, the Enriched Crimson and Enriched Bloodstone Amulets, 25 Runeforged and Runemastered bases, Toxic Residue and Scattered Fragments, Essence of the Sanguar, Bloodbound Essence, Bat Idol, Mark of Silas and Bloodstone of Sevira are now known, checked against the PoE2 trade site's lists. Exchange prices work again for Sanguar Resin, Thread and Oil (renamed on the trade site) and now work for 16 more items such as wombgifts, the newer idols and the Abyss gazes (#676)

### Added
- Learn → Tips and guides, PoE1 and PoE2: twelve practical guides for new players per game, in our own words and checked for 3.30 and 1.0.1 (your first hour, picking and following a starter build, the campaign, gems and links or uncut gems and Spirit, gear and resistances, dying less, what to pick up, currency and your first Divine Orb, your first trades, your first maps or waystones, common mistakes, where Orbhoarder helps). Shown with or without Learning mode. Every Start here step has a Tips button with its guide's tips, the next step shows them under Next, and once Start here is done Next points at the next unread guide. The links tab is now called Useful sites. PoE1 glossary and Game basics: sockets are white since 3.29 (any gem fits any socket; Chromatic Orbs) (#674)

### Changed
- Learning mode removed, PoE1 and PoE2: Game basics, Tours, the Glossary, the glossary underlines (Levelling guide, cheat sheets, price card), coaching cards and the lesson of the day are now on for everyone. Gone: the Learning mode switch (Learn tab, Settings → General → Tips, Ctrl+K), the setup guide's "How well do you know Path of Exile?" question, opening on Learn → Start here, Learn as the first tab and tabs held back until your first map. Coaching cards keep their own switch in Settings → General → Tips (#675)
- Price check, PoE1 and PoE2: if you used it in the last two weeks, poe.ninja prices download right after Orbhoarder starts, so the first check after a restart doesn't wait for them (backlog #44). The same downloads the first check would start, just earlier; Privacy and Help say so (#677)
- Tools: node tools/patch-day.mjs says on patch day which bundled game data is behind its source (PoE2 campaign route, mod tiers, PoB pins, Exiled Exchange 2's PoE2 data), with the fix for each and the manual steps for both games (DEVELOPING.md, Patch day). The weekly Data refresh job now also regenerates the PoE2 campaign route from Exile UI (#678)

## [1.0.113] - 2026-12-24

### Added
- Tools: node tools/release.mjs does the release steps (changelog line, test build, stable PR, stable build) in one command each; it only prints its plan unless given --yes (#621)

- Price check, PoE1 and PoE2: checking the same item again shows what the price line said last time and how long ago (rares and magic items by their full text, kept on this PC) (#623)
- Settings → Backup and troubleshooting → Export to CSV: save the trade ledger or the farming log of the game you're on as a CSV file for Excel or Google Sheets (#623)
- Settings → Appearance: a thin game colour strip along the top of the Orbhoarder window, orange for PoE1 and teal for PoE2, as on the game tags; on by default, one switch turns it off (#623)
- This session → ⋯ → Break reminder: optional, off by default; after 1 to 4 hours of play in one session (AFK left out) a Windows notification and a line in Recent alerts (#623)
- Dashboard: hover a panel for a small ? in its corner that says what the panel does; click it for the Dashboard's Help (#623)
- Tests: a size budget for what every window loads at start (488 kB now, 560 kB budget), so a heavy import can't slip into startup (#623)

- This session: a map level line (average area level of your last 10 maps against the 10 before, so you see whether you hold your tier) and, once you've added loot to a few maps each way, profit per hour of maps with a death against maps without (#624)
- This session: a note per map (sticky note button on the current map and in Last maps), shown the next time you run that map; per game, this PC only (#624)
- League recap: "Maps visited" counts the different maps you entered this league, with the list (from the game log, from now on) (#624)
- Farming: when a strategy's set (scarabs, tablets…) costs 20% more or less per map at today's poe.ninja prices than when you last changed it, a line says so (#624)
- Shopping: "whole build" next to Still to buy, what every unique and gem of the build costs at poe.ninja, ticked ones too (rares not counted) (#624)

- Farming: "Spending per map vs profit" splits your runs by what went into each map and shows profit per hour for each group, so you see where more juice stops paying (#625)
- Friends → Group: an item a friend still needs that is on your own Shopping list too says "you need it too", so you can agree who buys it (#625)
- Tests: a parser canary parses every saved PoE2 item text and fails when a mod line stops matching after a data update; drop real item texts into tests/fixtures/item-texts/poe2/ to add more. First run found 3 PoE2 lines the current data misses (listed in the test) (#625)
- Shopping: "whole build" counts a unique worn in two slots (two rings) twice (#625)
- Tools: node tools/upstream-radar.mjs lists recent commits in upstream Awakened PoE Trade and Exiled Exchange 2, fixes first, to find work worth porting (#625)

- Settings → Hotkeys → Hide all cards over the game (PoE1 and PoE2, none by default): one press hides every card over the game, the next brings them back; listed on the hotkey card (#626)
- Bulk sell: the Currency Exchange ratios you type are kept per item and game, and each row shows the ones you typed before and the change since the first (#626)
- Price check, PoE1 and PoE2: a seller who didn't answer your buy whisper (from the game log, 15 minutes or more, kept a week) is dimmed with a "quiet" tag that says when you asked; any whisper back from them clears it (#626)

- Settings → Backup and troubleshooting → Speed and crashes: how much memory all of Orbhoarder uses, read every 10 minutes while it runs, with a hint when it keeps climbing (#627)
- Dashboard: thumbs up or down on any panel (hover it); Settings → Tab usage stats lists what you rated, kept on this PC only (#627)
- Price check, PoE1 and PoE2: under the price line, three prices to list your own copy at (quick sale, fair, patient), each click copies its ~price note (#627)
- README: rows for the new price check, farming and CSV features (#627)

- Jump to anything (Ctrl+K): with 3 or more letters it also finds your own trades in the ledger, farming strategies, map notes and recent alerts, and opens the tab each lives on (#628)
- Friends → Build sharing: "Save welcome pack…" makes one file with your settings, hotkeys and panel layouts plus your share code for a new friend; restoring it says whose it is and how to ask for access. Your trades, notes, logs, folders and sign-ins are left out (#628)
- Build panel: when a build you load again has weaker defences than the last version you saw (life, energy shield, effective HP, max hit by 10 % or more, resistances by 10 points or a capped one below 75 %), one line says what dropped; OK keeps the new numbers. Threshold in Settings → Path of Building (#629)
- Build → Gems (PoE2): Spirit used and free from Path of Building, what each Spirit skill costs, whether one more skill fits, and if not, which skill to drop or a trade search for the missing Spirit (#629)
- Build → Gems (PoE2): which Uncut Skill or Spirit Gem level your character can use, the next unlock, and poe.ninja prices for the top three levels (#629)
- Settings → Appearance → Large screens: on a wide window (1440p, 4K) tabs with sub-tabs can show two side by side, each with its own picker (#629)
- Friends → Group: Best drops. The drops you count in Mapping → This session with a poe.ninja price make your top 10 of the league; tick "Share my best drops" to show your top 5 to your build-sharing group, everyone ranked by value (#630)
- Price check, bulk sellers (PoE1 and PoE2): type how many you need and it splits them across the cheapest online sellers (whole trades only), with the total and a Whisper button per seller (#630)
- Settings → Panels and layouts → Cards over the game: snap to a grid (fine or coarse) when you move a panel or card over the game; a faint grid shows while you drag (#630)
- Automatic problem reports work again: with Send problem reports automatically on (off by default) and signed in to build sync, a crash or code error goes to the login service (POST /v2/report, D1, kept 30 days, one row per problem with a count), scrubbed on the PC and again on the service. Report a bug still opens a GitHub issue.
- Screen tests: every tab and sub-tab of the Orbhoarder window opens in a real browser (Playwright) in PoE1 and PoE2 on every PR, and a picture of each screen is in the run's download (tests/screens).
- Settings → Path of Building (PoE2) has the same Check files button as PoE1: it checks every file and fixes damaged or missing ones.

### Changed
- Trade from builds opens on instant buyout: PoE2 build gear Trade and Upgrade, and both games' Market → Shopping gem rows, searched in person before (PoE1 build gear already follows the price check's instant buyout setting). Build gear Trade and Upgrade also leave the Miscellaneous filters at Any in both games, so a build item that isn't corrupted no longer adds Corrupted, Mirrored or Sanctified: No (#616).
- PoE2 build gear Trade, Upgrade and Price: a base that Path of Building still calls by an old name (such as "Torment Jacket") no longer opens a trade search the site rejects ("The search is no longer valid"). The mods are read as usual and the search looks for any base of the same kind, without the old name (#617).
- PoE2 Strategy advisor rows refreshed for week two of 1.0 (20 Dec): Abyss omens (Amanamu) now uses a guide's measured 1.0 figure and points to the Abyssal Depths, where most of the value now drops; a new Abyss Rogue Exiles (Ulaman) row; new 1.0 guide videos on the Breach, Ritual, Expedition, boss rush and castle rows; figure notes say what was rechecked (#618).
- PoE2 Strategy advisor accuracy pass (20 Dec): no row shows a 0.5 or made-up figure any more. Ritual now uses a recorded 1.0 sample (about 2.6 div a map); Breach, Delirium, boss rush and castle maps, which no guide has measured in 1.0 yet, say "no 1.0 figure yet" instead of a profit and sit at the bottom until your own runs give one. Atlas node names are the 1.0 names, and the Atlas tree buttons now open the actual 1.0 tree for that strategy (Fubgun's and poe bota's trees on poeatlasplanner) instead of a general video and a list page; videos stay under Guides (#619).
- PoE2 Strategy advisor: a strategy with no figure yet no longer lists the Divine Orb as unpriced for loot it doesn't count (#620).
- Settings regrouped by what you do: Turn tools on/off is under Game and builds; "Checks over the game" is now Items and loot; a new Notifications group holds Notifications and sounds (was Alerts and sounds) and Phone and other devices; Backup and troubleshooting is split into Your data (backup, saved data, Export to CSV, Tab usage stats) and Troubleshooting (health check, speed and crashes, diagnostics, error log, Key press log); Chat commands is now Chat and search keys. Old links and saved places open the new page (#631)
- New League tab (both games): This league (PoE1: Covens of Umbra with Fate values, the planners and Challenges; PoE2: the Conquerors helper), Mechanics (every other cheat sheet), Rewards (Content value, was Profit) and Recap. Reference keeps recipes, Recent alerts and Help. Old links, hotkeys and saved places open the new spot, and a one-time tip says what moved (#632)
- Reference is now Learn: Guides and sites (picked links per game: official site and patch notes, wiki, Path of Building, poe.ninja, FilterBlade, Craft of Exile, build sites) and Using Orbhoarder (Help). Recipes and Trials (PoE1 Lab layouts, PoE2 ascendancy trials sheet) are under Levelling, and Recent alerts is a bell on the top bar (also Ctrl+K). Old links open the new spot (#633)
- The Profit and poe.ninja tabs are gone; their tools each have one home: Strategy advisor is Mapping → Strategy advisor, Currency counter and Flips (Gem levelling, Div card flips, Disenchant) are under Market, poe.ninja is Market → poe.ninja (still signed in), and Bulk sell moved from Market to Trade. The in-game Profit panel keeps all its tools. Old links and hotkeys open the new spot (#634)
- Jewel finders and the Timeless jewel explorer moved from Craft to Build → Jewels (both games). Map mods has one editor, on Mapping → Map mods (the Settings page links there). Your saved stash searches and the vendor search maker moved from Build → Notes to Settings → Chat and search keys. Settings → Panels and layouts → Cards over the game now lists every card, with the instant price card and the break reminder (#635)
- Orbhoarder window top bar: the tabs are Dashboard, Levelling, Mapping, League, Build, Craft, Market, Trade and Friends; Learn (labelled), the Recent alerts bell, Jump to anything, Help, Bug / Idea and Settings (cog) sit on the right. The tour shows the bell (#636)
- New-player mode, first cut (both games): Learning mode, asked once in the setup guide (New / Played a bit / Experienced) and also in Settings → General → Tips, at the top of Learn and in Ctrl+K. While it is on, the Orbhoarder window opens on Learn → Start here and Learn is the first tab. Start here is a checklist from your first character to your first trade; steps tick by themselves from the game log where they can (league, level, a price check, maps, a trade), with a link to the tool for each (#637)
- Fix: restoring a friend's welcome pack no longer blanks your own Path of Building and builds folders, and the pack no longer carries the sender's account name (#638)
- Fix: hover texts, Help and the setup guide point at the new tab places (League, Learn, Market, Mapping) instead of Reference and Profit; the Cheat sheets hotkey opens League → Mechanics when that panel shows in the window (#639)
- Learn → Glossary (both games): about 140 game words per game in plain words, searchable (resistances, prefix, waypoint, Chaos Orb; PoE2: Spirit, uncut gems, weapon sets). While Learning mode is on, the same words get a dotted underline in the Levelling guide and the cheat sheets: hover for the meaning. The text is a data file the app refreshes once a day, so it can be fixed without a new release. Learn → Guides and sites adds a Videos group: GGG's channel, Zizaran and Palsteron (#640)
- Learn → Game basics (both games): twelve one-screen lessons in plain words (classes and ascendancy, skills and support gems, the passive tree, defences and resistances, items, currency, flasks, the campaign, the endgame, trading safely, leagues, loot filters), written per game (PoE2: uncut gems, Spirit, weapon sets, charms, waystones). Each ends with buttons to the Orbhoarder tools that help and a wiki link; Read ticks per game; a note when a newer major patch is out (#641)
- Learn → Tours (both games): short "do it" tours that open the real place and ring the real button: the Orbhoarder window, your first price check, set up your build, the Levelling guide and trading. Some steps wait until you have done it in game (a price check, a loaded build, a level up, a trade) and tick by themselves; Skip moves on anyway. Done ticks per game (#642)
- Coaching cards over the game (both games, Learning mode only): a short card the first time something new happens in game: your first passive point, support gems, the resistance drop (numbers per game), a Labyrinth trial (PoE1), your first map or waystone, your first death, your first trade whisper. Each shows once per game; switch them off in Settings → General → Tips or Panels and layouts (#643)
- Removed the PoE1 Item search widget (the overlay search icon, hidden from the menu since 16 Nov) with its settings page and its Heist gem scan key. Market search and the Trade button on a price check do the same job (#644)
- Fix: the first-death coaching card says PoE1 deaths cost XP from act 6 on (PoE2: only in the endgame) (#645)
- 100 ideas, batch 1: Jump to anything (Ctrl+K) finds game words and opens the Glossary at them; the Glossary keeps the words you looked up and now has this league's words (Covens of Umbra, Conquerors); Game basics has a search box and links to League → Mechanics; Ctrl+1–9 and Ctrl+Tab pick sub-tabs, and ? lists the window's keys; the sell ladder suggests clean prices (135, not 137; quick sale rounds down); a test keeps every "Tab → Sub-tab" in Help and hover texts pointing at a real place (#646)
- 100 ideas, batch 2: Settings → Troubleshooting → Data files lists every data file the app refreshes by itself (Conquerors data, Learn text, NeverSink tiers, wiki drop data, mod tiers, GGG trees) with its version, when it was checked and the last error, and Refresh now downloads them again; Errors this session counts errors and warnings per feature; the health check warns when Client.txt is over 1 GB and says how to trim it; the error log writes a repeated warning once with a count; the diagnostics export lists each data file's version; the weekly links check also covers Learn's sites, videos and lesson wiki pages (#647)
- 100 ideas, batch 3 (new players): in Learning mode, Mapping, League, Craft and Friends wait until your first map or waystone (a "+4 tabs" button shows them for good); a New player Dashboard layout (Levelling guide, Learn progress, cheat sheets, Build progress, Whispers and ledger); a Learn progress panel with your next step, Start here, lessons and tours done, and the lesson of the day in Learning mode; Start here shows your next step on top and keeps its ticks per character (#648)
- 100 ideas #53: in Learning mode, game words in the price card's modifier lines (Energy Shield, Attack Speed, Chaos Resistance) get the glossary underline and meaning.
- 100 ideas #56: Friends → League race → Share my Start here progress (opt-in): the group sees which Learn → Start here step a new player is on, so they can help.
- 100 ideas #66: Friends → League goals → Sets add a group of goals in one click (League start, Endgame, Rich), plus a Find your first Divine Orb goal.
- 100 ideas #67: Trade board: on your own Give or Sell listing, Keep for them next to a claim marks it as kept for that friend; Release takes it back.
- 100 ideas #68: Friends → League race → Saving for a friend: a list on this PC of items you put aside for someone, with a note and a Whisper button.
- 100 ideas #4: Market → Watched: snooze a price alert for 1 hour or 1 day (it stays armed and can fire as soon as the snooze ends); Wake ends it early.
- 100 ideas #5, #12: Trade → Whispers and ledger → Ledger: By week (per week and league) and By kind (currency, uniques, gems, cards, maps, other) totals of sold, bought and net at today's poe.ninja rates.
- 100 ideas #13, #14: Settings → Notifications and sounds → Valuable items line: a price check worth at least that many divines turns the price line gold, with an optional sound or callout (off by default).
- 100 ideas #15: a price check shows what you paid for the same item in the last 30 days, from your ledger.
- 100 ideas #1, #10: Market → Checked: every item you price checked (newest 300) with what it was worth, searchable, and the last 20 trade site searches you opened from a price check, to open again.
- 100 ideas #2: when someone buys an item on your Sell list and the trade goes through, it comes off the list (or that many come off), with a note in Recent alerts.
- 100 ideas #6: Market → Watched: put watched items in groups (League start, Crafting, To sell or your own) from the row's ⋯ menu; each group folds.
- 100 ideas #16, #19, #20, #29: Mapping → Farming → Your maps: each map or waystone name with runs, average and best time and profit per hour; best and worst five, favourites (star), and your highest area level. Runs keep the map's name from now on.
- 100 ideas #23, #28: This session shows your death-free streak and a small line of profit per map.
- 100 ideas #32–#35, #37, #39, #42, #43, #45: Build → Build progress → Build checks from Path of Building's numbers: resistances and overcap, hit chance, mana against the skill's cost, biggest hit you survive per damage type, flask cover for bleeding, freeze, ignite and curses, a curse or exposure, gem levels, the wrong build for the character you play, and a one-line summary.
- 100 ideas #72: Copy buttons on the ledger (each view) and on Mapping → Farming → Your maps give a tab-separated table for Discord, Excel or Sheets.
- 100 ideas #74, #82: Dashboard → Edit layout: Undo takes back the last move, add, remove, ready-made layout or reset, and Find a panel narrows Add panel by name or what the panel shows.
- 100 ideas #85: a League notes panel for the Dashboard: your own notes per league and game, saved as you type.
- 100 ideas #94: after an update, the health check runs once by itself and a Windows notification names any problem.
- 100 ideas #7: Whispers and ledger: a buy whisper with no answer after 2 minutes says how long you've waited and suggests the next seller.
- 100 ideas #18: This session shows a time split: maps, hideout and town, loading screens and the rest.
- 100 ideas #47, #49: Market → All prices (PoE2): Runes and soul cores, and Omens and essences, as lists of their own.
- 100 ideas #76: with window 2 switched on, a Window 2 button on each tab's sub-tab bar opens that sub-tab in window 2.
- 100 ideas #25, #31: Settings → General → Tips → First map checklist: the first map or waystone of each play session shows a short card (flasks or charms, the map device and mods), and once per league a reminder to use a stricter loot filter. Off until you turn it on.
- 100 ideas #83: cheat sheets in the Orbhoarder window have Print or save as PDF (a clean page; pick Microsoft Print to PDF to save it).
- 100 ideas #98: Settings → Your data → saved panel data lists everything saved, biggest first, with Clear per list (click twice; Undo for 10 seconds). Sign-ins and pairing are left alone.
- 100 ideas #46: Build checks (PoE2): your charms against freeze, stun and ignite, with the charm that covers what's missing.
- 100 ideas #69: Friends → League race → Share my watched items (opt-in): the group sees one list of what everyone watches in Market with their price alert lines and today's price, and Watch adds an item to your own list.
- 100 ideas #22: This session compares maps, profit and deaths per hour with the average of your last few sessions (the last 5 are kept from now on).
- 100 ideas #30: Levelling → Trials (PoE1): your last and best Labyrinth run time per difficulty, from the first room to Izaro, read from the game log.
- PoE2 Path of Building updated to 0.27.0 (fork release 22197e5): the 6 missing 1.0 gems and the 1.0 armour base names, so PoE2 build prices and checks come out right.
- Learn → Game basics, Tours and Glossary show only while Learning mode is on (a link to one still opens it).
- The app is called Orbhoarder everywhere now: the .exe and the process in Task Manager, and its settings and Path of Building folders in AppData (moved from "Loot Goblin" by themselves on first start, nothing lost).
- Documents\Loot Goblin (your builds and Path of Building's settings) becomes Documents\Orbhoarder: moved by itself on first start, and saved paths that point into it are updated. Path of Building (PoE1) uses the new folder from its fork release 7e603c3 on.

### Removed

- Friends features, on Gerhard's word: the Friends tab with Trade board, League race, League goals and Activity, the Trade board panel, overlay widget and its two hotkeys, the friends module in Turn tools on/off, and the group-shared extras (status chips, best drops, Learn progress, watched items, Keep for them, Saving for a friend). On first start the app clears what they kept on this PC and your own old group files. Discord sign-in and build sync stay: Build → Build sync (old links to Friends open it).
- Cut list (Gerhard's picks): Loot split, Craft → Crafting costs, Levelling → Recipes, and GGG's trade site and poe.ninja inside the window. Trade buttons now open the trade site in your browser; the vendor and bench recipes are in League → Mechanics and the Cheat sheets panel. Old links open the nearest tab, and the removed tools' saved data and old site sign-ins are cleared on first start.

### Fixed
- Blank taskbar icon after the update to Orbhoarder.exe: a taskbar or Start pin, or a desktop shortcut you made, that still names the old Loot Goblin.exe is pointed at Orbhoarder.exe at start. (The old site sessions are now also cleared when no builds folder is set.)

## [1.0.112] - 2026-12-18

### Security
- Electron 45.3.2 → 45.8.2, the newest 45.x release, with the Chromium and Node security fixes from five Electron updates; semver 7.8.6 in the lock files (ReDoS advisory); the Scorecard workflow's CodeQL upload pinned to v4.39.7 (#612)

### Fixed
- Hideout card never showed: the first hideout visit after turning it on now shows a short card that says how many Sell and Shopping list items it watches (or that both lists are empty); it waits for poe.ninja prices if you arrive before they load; and the price it compares with stays put until a card shows, so a slow slide over several visits still counts (it resets after a week) (#611)
- Report a bug, Suggest a feature and the tray's Report a problem now open a new issue on Deathloom/awakened-poe-trade, because POE-Builds/poe-builds is archived and takes no new issues (#610)

### Added
- PoE2 in Korean, Russian and Traditional Chinese: item names, mods and the translated app text now load for those languages; the English PoE2 data is refreshed from Exiled Exchange 2 (17 Dec) (#609)
- Loot filter card: before you press Hide or Save rule, it says which of your recent items the change would also hide or show (the last 30 items you looked at, kept on this PC) (#609)
- Settings → Tools: "Saved data" shows how much panel data this PC holds, the biggest items, and warns near the limit (#609)
- Tests: price headline, saved data and Conquerors panels are rendered from their real .vue files, so a panel that breaks fails Tests (#609)
- Hideout card: when you go back to your hideout, a small card lists Watch-list items that dropped 15% or more and Shopping items that got cheaper since last time; off by default, turn it on in Settings → Cards (#608)
- Content value (PoE2): a Conquerors row prices Forgemarks and Bloodmarks from poe.ninja (#608)
- Overlay bar: right-click a panel button to pin it to the front; pinned panels come first, kept per game (#608)
- Conquerors: after a patch, the tab lists the troop and building numbers that changed (first list: patch 1.0.0.5 halved troop gold costs), and the data job puts the same list in its PR (#607)
- Map check: mods you died with in earlier maps get a warning with the death count, and "Forget these mods" clears them (#607)
- Bulk sell: "Swap loop" checks a three-way swap on the Currency Exchange against poe.ninja, leg by leg (#607)
- Strategy advisor (PoE1): each strategy now lists two or three current 3.30 creator guides (#607)
- Whispers and offers: incoming offers show how they compare with poe.ninja (about, above or below) and what you sold the same item for before (#606)
- Whispers and offers: a "Worth most first" button sorts open trades by what the offer is worth (#606)
- Bulk sell: "Paste a list" adds many stacks at once, like "20x Chaos Orb" or "Divine Orb x3", and says which names poe.ninja doesn't know (#606)
- This session: set a goal (maps, or divines of profit) from the ⋯ menu and see progress with a bar (#606)
- Releases try GitHub again up to 3 times when a step fails on a passing server error, as 1.0.111's first publish did (#605)
- The data jobs check every bundled data file before they commit, so a broken or half-built file can't reach dev; Tests checks them too (#605)
- Pull requests into dev must add a line here under Unreleased; bots and the label "no changelog" skip the check (#605)
- Security: semver 7.8.6 for the app's updater and installer tools, which also lets Dependabot's security updates run again (#605)
- DEVELOPING.md lists the TODO notes in the code and which ones wait on an outside service (#605)
- Settings → Tools → Speed and crashes: how long Orbhoarder took to be ready for a price check, last time and over the last 20 starts, with a hint when it's slow (#604)
- Faster opening: the PoE2 price trend chart loads only when you open it, the app's What's new keeps the newest 10 versions (older ones are counted, not shown), and the Usage page stops refreshing while it's hidden (#604)
- Settings → Panels → Cards over the game: a slider per card for how see-through it is, from 30% to solid (#603)
- PoE2 Conquerors: league terms such as Supplies, Forgemark and Trading Post have a dotted underline; hover one for what it means (#603)
- Numbers look the same in every panel: in full with commas up to 9,999, then 12k, 1.2M, the same on every PC (#603)
- Windows "reduce motion" (or Animations: Off) now also stops smooth scrolling in Help (#603)
- Settings: a "Changed from default" box under the search shows only the pages where you changed something, and what you changed on each (#602)
- PoE2 Conquerors: the Advisor now lists your own battles, read from Client.txt, with how many times you ran each one and your average time in it (#595).
- Guide links are checked every Monday: a link in the Strategy advisor or the Conquerors guides that no longer loads opens one GitHub issue listing it, so it gets fixed before you click it (#596).
- PoE2 Conquerors card: press its key again for a second page (what to do and your battles), a third time to hide it. A new optional key marks the next building in your castle plan as built, straight from the card (#597).
- League recap: "Where you die" lists the zones you died in most this league, with your visits to each (for a boss arena, each visit is a try), from Client.txt (#598).
- PoE2 Conquerors Advisor: your own results beside the guide picks. Each battle now remembers the faction in your castle plan, and the Advisor shows how fast you clear battles with each faction against your own average for the same battles, once there are 3 comparable runs (#600).
- Settings → Appearance → Spacing: Compact puts less space between rows and around panels, for 1080p screens. Text keeps the size you set (#601).
- Settings → Appearance → Card text size: the cards over the game (Conquerors card, zone sheet, death recap, level-up ping) can have their own text size (#601).
- Cards over the game that open in the same corner now line up one under the other instead of covering each other (#601).
- A small dot on the window tabs and sub-tabs that gained something in this update; it goes once you open the tab (#601).
- Build progress and the passive tree panel say "No build yet" in one line with where to get one, in place of the long Path of Building message (#601).

### Changed
- Price check, PoE1 and PoE2: a plain line at the top now says what the item is worth, such as "About 1 chaos each", with the currency icon and how it was worked out. The bulk view's labels say what they mean ("Sellers who take", "chaos each", "chaos / items", "Can buy"), and a seller count can no longer show a minus number (#599).
- Smaller app: only the icons the app uses are shipped, and the icon fonts no longer ship a second .ttf copy (about 700 kB less in the installer, and less CSS for every window to load) (#594).

## [1.0.111] - 2026-12-17

### Added
- PoE2 Conquerors of Wraeclast: new Reference → League → Conquerors tab with a counter advisor, troop compare, faction overview, castle planner, commander log and Forgemark helper, from the game's own data. Numbers the game doesn't label are marked as inferred or unknown. The data refreshes itself once a day after a game patch. (#585)
- PoE2 Conquerors: a **Guides** view with short notes from this league's guides and patch notes (factions, castle building, battles, commanders, Forgemarks, Atlas farming, Sevira), each linked to its sources and marked by how sure it is. While the game data is older than patch 1.0.0c, the helper says what that patch changed (half-price endgame troops, stronger Veteran and Elite troops, renamed Sanguar currencies). The bundled game data is now patch 1.0.0c (1.0.0.5): troop gold on the Atlas and in castles is half what it was. (#588)
- Strategy advisor (PoE2): rows refreshed for patch 1.0.0c. Grand Expedition is now chest runs on tier 15 maps with the first 1.0 creator figure; Breach and Boss rush have the 1.0 setups; a new **Castle maps + commanders** row (placeholder figure until your own runs). (#588)
- PoE2 Conquerors: a new **Advisor** tab, opened first. Pick a goal (league start, profit or hard battles) to see the factions in order with reasons and sources, the army to build, the castle build order and what to farm; "Use this build order" fills the Castle planner. (#589)
- Strategy advisor (PoE2) and Conquerors guides: every 0.5-era link replaced with 1.0 guides, and each strategy now lists named creator guides and videos (DropGrifter, SaVeQ, DEADRABB1T, BawLoch, Moxsy, ronarray, Duleblade; Fubgun kept for atlas progression and Grand Expedition). (#589)
- PoE2 Conquerors: "Use this build order", "Show army and build order", "Plan this castle" and the other Conquerors buttons now look like the app's other buttons, so they read as clickable. (#590)
- PoE2 Conquerors card over the game: press its key (Settings → Hotkeys, none by default) when you open your stronghold to see your faction, army, the next three buildings and what to do; "Show over the game" in the Advisor tab does the same. It never opens on its own, because the game logs nothing when the stronghold opens. (#591)

## [1.0.110] - 2026-12-13

### Changed
- Help and Friends tab: the build sharing text now says who can read your builds with private sharing and with GitHub, and that the friends' trade board isn't encrypted. New PRIVACY.md and SECURITY.md pages on GitHub say what the app collects, sends and stores, how builds are encrypted and updates are checked, the known limits, and how to report a vulnerability; the README links them.
- PoE2 Build Planner export: passives now come in the order you allocated them in Path of Building, each with the guide sites' "Allocation Step / Next node" text, plus the attribute and option you picked and the variant's level range (for example Maps 65-100). A guide's .build file opened with "Open Build Planner file…" keeps all of this, so it exports again unchanged. Path of Building (PoE2) updates itself on first start.
- PoE2 Build Planner export: a build saved on an older PoE2 passive tree now exports as one linked path on the 1.0 tree (it showed gaps in game), and the file's description says which passives it added to link the path and any it couldn't place, so you can pick those in game. Path of Building (PoE2) updates itself on first start (two files). (#574)
- PoE2 Build Planner export (the save button next to Build, or Settings → Path of Building → Build Planner files) now matches the guide sites' files that load in game: the passive tree is filled in (it was empty for builds on an older PoE2 tree), charms go to the charm slots instead of the flask row, the weapon's default attack is no longer listed as a skill, and gear is no longer hidden until its level requirement. Path of Building (PoE2) updates itself on first start (two files). (#573)
- Strategy advisor (PoE2): rows refreshed for 1.0 Conquerors of Wraeclast: 1.0 Atlas nodes, tablets and tips, a new **Boss rush (Citadels and Halls)** row, Fubgun's 1.0 Atlas progression guide on every row, a **Bosses** entry under Mechanic drops (fragments and Lineage Supports), and a plain warning in place of "Unsure". No guide has measured 1.0 profit yet, so every PoE2 figure shows as a rough guess (Abyss omens and Ritual lowered for the 1.0 cuts); your own runs still replace a row after 10 maps. (#569)
- Strategy advisor (PoE2): each row now says where its figures come from and how far to trust them (**early 1.0 estimate**, **0.5 figure, 1.0 unchecked**, **placeholder**); hover the label for the source and date. Prices stay live from poe.ninja. (#571)
- **Private build sharing** (Discord sign-in, once the sharing service is updated): your builds are encrypted on your PC before they upload, so nobody, the app's owner included, can read them. A friend asks with your share code and sees your builds only after you approve; Remove takes their access away. The service keeps no Discord ID or name, and friends see only the name you choose. Turn it on under Build sharing → Private sharing and save the recovery code it shows. Needs the updated Path of Building. (#576)
- Problem reports are now off unless you turn them on (Settings → Path of Building), and automatic reports no longer include log lines; IDs, codes and email addresses are taken out of every report. (#576)
- Build sharing service: sign-in is open to anyone with a Discord account at least 14 days old (the Orbhoarder role is no longer needed), with caps on new accounts per day and in total. The old GitHub-backed sharing used by Orbhoarder 1.0.109 and older is switched off: update to keep sharing builds.
- Build sharing: the GitHub sign-in is gone. You sign in with any Discord account and builds only sync privately (encrypted on your PC, a friend sees them only after you approve). If you used GitHub, sign in with Discord once; your builds on this PC upload on the next sync. The Private builds (per player) box and the GitHub Request access buttons are removed.

### Fixed
- Private sharing: a problem report could have been posted as a friends' trade board listing that every signed-in player can read. Orbhoarder now refuses to send problem reports through private sharing, and the sharing service refuses to store one as a listing (it also protects apps that haven't updated yet). With private sharing on, Report a bug → Send says it wasn't sent; **Open on GitHub** still works.

## [1.0.109] - 2026-12-13

### Added
- **Value bag** (PoE1 + PoE2, backlog #30): check an item and pick Open as… → Add to value bag (or set its optional Direct shortcut in Settings → Hotkeys) to put it on a running list in the price check window: each row with its count and poe.ninja worth, and the total (in divines once it passes one). The same item adds to its row; rares and magic gear have no quick price, so you can type your own. Change a count, remove a row, Copy the list as text, or Clear (Undo for 10 s). Kept in memory until you close Orbhoarder; nothing is read from your stash or sent anywhere. (#535)
- **Your tab use** (PoE1 + PoE2, new in Settings → Tools and about): counts how often you open each tab and sub-tab of the Orbhoarder window, per game, and lists the ones you never opened, so we can see which tools get used. Counted on this PC only: never sent anywhere and not in diagnostics, bug reports or a settings backup. Copy as text shares it if you want to; a tick switches counting off and Clear counts empties it. (#501)
- **Resistance gaps on the level-up card** (PoE1 + PoE2, backlog #14): the level-up card now shows which resistances are under the cap now and what they drop to after the next campaign penalty (PoE1: Kitava in acts 5 and 10, from act 4 and 9; PoE2: the next act), and which to fix first. Uses the build's resistances as last saved in Path of Building and its Configuration tab penalty. Shown once per penalty step; PoE2 only when the game log shows the act. (#538)
- **PoE2 content value: Runes, Soul Cores, Idols, unique tablets and relics** (content wave 4): three new PoE2 tabs on the content value page, straight from today's poe.ninja lists (socketables, unique Precursor Tablets, unique Trial of the Sekhemas relics), most valuable first. The how-to text is kept general because PoE2 1.0 is a day old. (#539)
- **Weapon-set point splits on the tree map** (PoE2, backlog #36): the tree map's top line shows how many passives work only with weapon set I, only with set II, and with both; set I and set II passives get a coloured ring (click the line to hide them), and the hover says which set. Read from the build file as Path of Building (PoE2) saves it. (#540)
- **Best support gems (PoE2):** Build → Gems has a "Best support gems" box. Pick a skill group (the main one first) and press Find: Path of Building tries every support gem that fits that skill, one calculation each, and lists the ones that add the most DPS (minion DPS for minion builds), with what they lower (mana, life, resistances), lineage supports and supports already used in another group marked, and a copy button for the game's gem search. The build is not changed. Needs the next Path of Building (PoE2) update; until then the box says so. (#35)
- **League start picker** (Build → Get a build, backlog #37): pick your starter from your builds, make it the active build in one click, then open the campaign guide, Shopping (From build adds its uniques) or its gear, gems and tree. Works for PoE1 and PoE2. (#541)

### Fixed
- **Mapping layout has Build again** (PoE1 and PoE2): the ready-made Mapping layout on the All tab lost the Build panel (gear, gems, tree) in 1.0.108; it is back at the top of the first column. A Mapping layout you saved without it gets Build added once; your sizes and other panels stay, and removing it again sticks.
- **Phone link key no longer sent to price sites** (PoE1 and PoE2): the internal proxy that fetches poe.ninja, pathofexile.com and poeprices.info passed on every header of the request. A phone's request carries its link key in a cookie, so the key could reach those sites. Now only a short list of harmless headers is forwarded, the page drops `?key=` from its address once the phone is paired, and app pages send `Referrer-Policy: no-referrer`. (#493)
- **Div cards: The Hook and Terrible Secret of Space say "Twice Corrupted"** (PoE1 data, matches 3.30.0f; PoE2 has no div cards). (#518)
- **PoE2 builds open in Path of Building (PoE2)** (PoE2; PoE1 unchanged): Open in Path of Building from the build panel (e.g. your "My characters" file) started PoE1's Path of Building even when Orbhoarder was on PoE2, which then said "'PathOfBuilding' root element missing". The build file itself was fine. It now opens in Path of Building (PoE2). Also Market → Shopping's trade search for a gem without gear opened PoE1's trade site in PoE2; it now opens PoE2's trade site. Tests now check that each game opens its own PoB and trade site. (#529)
- **PoE2 tree map steps along your levelling order again** (PoE2; PoE1 unchanged): in the All tab's PoE2 Levelling layout the tree map only showed every passive of the build, with no back / forward buttons, and Build progress lost its tree step. PoE2's Levelling guide panel has no levelling planner in it (PoE1's does), so nothing loaded the order once PoE2 got its own Levelling layout. The planner now runs hidden in PoE2 whenever the tree map, Build progress or Lab trials panel shows. (#533)
- **Build tools: cross-spawn security update** (7.0.6 → 7.1.2, GHSA-ghv9-86vm-4v8m, command injection on Windows when spawning batch files). Only the build and lint tools use it; nothing friends install changes. (#421)
- **Build checks: CodeQL upload action pinned to v4.39.5** (was v4.39.3) in the Scorecard workflow. Nothing friends install changes. (#422)
- **Price check moves off an ended league** (PoE1 + PoE2): GGG keeps an ended league on the trade list for a while, so after PoE2 1.0 started (11 Dec) a copy that still had the Early Access league picked searched it and found nothing. When poe.ninja (or Orbhoarder's own list, if poe.ninja is down) says the picked league has ended, Orbhoarder now switches to the listed league of the same kind (hardcore / SSF kept) and shows the switch with an Undo. Standard, Hardcore and private leagues never move. (#536)

### Changed
- **PoE2 1.0 names** (PoE2): Essence and Delirium tips say Forgemaster's Bench (GGG renamed the Reforging Bench in 1.0.0); the PoE2 strategy table's unsure note lists the 1.0 changes that affect it (new core Atlas tree, Amanamu omens now a chance drop, Chaotic Ritual omens removed). (#494)
- **Path of Building updated in both forks** (PoE1 + PoE2): the sign-in with your Path of Exile account now uses secure random numbers, and Ctrl+click on a link in a notes field opens only web links (a shared build can no longer start a file or program that way). (#495)
- **New ready-made Mapping layout on the All tab** (PoE1 + PoE2): left Build and Tree map; middle This session with Map mods and Farming (PoE2: Farming and Boss readiness, as PoE2 has no Map mods panel); right Atlas tree (PoE1) and Cheat sheets. Only the default changes: a Mapping layout you already saved stays as it is (Edit layout → Layout → Mapping puts the new one in). (#496)
- **"⋯" menus no longer cut off** (PoE1 + PoE2): a menu opened near the bottom of a panel (Market → Watched, Shopping, Sell list…) now opens above the button when there is no room below and always stays fully inside the window, instead of being clipped by the panel. (#496)
- **New Mapping layout now reaches you** (PoE1 + PoE2): a saved Mapping layout that is still the old ready-made one (you only resized panels, never moved, added or removed one) switches once to the new layout from #496. A Mapping layout you arranged yourself is kept. (#499)
- **Mapping layout tweaks** (PoE1 + PoE2): taller Tree map and Atlas tree, shorter Map mods, and a thin Price alerts strip under the Cheat sheets. A Mapping layout that is still a ready-made one (also the one from the last test build) moves to it once; your own arrangement is kept. (#500)
- **Build panel pickers fold away** (PoE1 + PoE2): once a build is showing, the Player / Build / Loadout / Character pickers are hidden so gear and the tree get the room; the Build button or a click on the build's name opens them (remembered). With no build they stay open. (#500)
- **Death recap names what to fix** (PoE1 + PoE2): the card that shows when you die in a map now lists up to three likely fixes from your own active build's stats as last saved in Path of Building: a resistance under 75% (how much is missing, a bench craft or cheap rare, and a resistance flask, or charm in PoE2, meanwhile), chaos resistance under 0%, and the smallest hit you survive against a rule-of-thumb bar (5k PoE1, 4k PoE2). When the map you checked before had a mod about that damage (extra fire, poison, minus max resistances…), that fix goes to the top and is marked. The game's log doesn't say what killed you, so the card calls it a best guess. (#502)
- **Level-up card** (PoE1 + PoE2): when your character levels up and there is something to do, a short card shows over the game for 15 seconds: passive points still to spend (with the next passives of your levelling tree), gems of your Path of Building build you can use from this level and where to get them (quest reward or which vendor), and the next levelling tree with the gems to add and drop. It only shows when there is more than the one point of every level, and it never moves the levelling planner by itself. Switch: Levelling tab, top right. In PoE2 it shows points to spend until the PoE2 levelling planner exists. (#503)
- **Map check shows what the map should earn you** (PoE1 + PoE2): the map and waystone check now has a "Your log" line with profit per hour, per map and minutes per map from your own Farming log (the loot you add in This session, minus setup cost). PoE1 uses your runs of that same map when you have at least 3 in the last 30 days; otherwise, and in PoE2 (a waystone doesn't name the map), your current farming strategy's last 30 days, or your maps of the last 14 days. Hover says which runs it is from. Nothing shows until you have enough runs. (#504)
- Health check (Settings → Tools) now also checks hotkeys another program holds, screen reading (map, waystone and essence scan) and Path of Building for PoE2, and runs each time the page opens. The problem dot has a Run checks button (backlog #8) (#505).
- Undo for 10 seconds after clearing the sell, bulk or crafting list, currency counts, temple plan, recent alerts, bench recipe or challenge ticks, tab counts, or starting a new session (backlog #9) (#506).
- A copy of your settings and panel data is kept before each update (last 3); Settings → Tools → Before each update restores one (backlog #44) (#507).
- Hold a key you pick (Settings → Hotkeys, Off by default) for a card over the game with every hotkey you set (backlog #6) (#508).
- Settings → Spoken callouts: pick a sound (chime, bell, coin, low knock) or none for each alert type: trade whispers, price alerts, map warnings and PoB problems. It plays even with the voice off (backlog #50) (#509).
- Session panel: Copy for Discord (⋯ menu, and on Last session) copies maps, profit, deaths, levels, best map and drops as text (backlog #42) (#510).
- Friends → Group: set a status (Ready, Need a trade, AFK) with a short note; friends see it with build sharing, and old ones fade (backlog #39) (#511).
- Friends → Group: This week, a group recap of maps, hours, profit and per hour for everyone who ticks Share my week (totals of Market → Farming), with Copy for Discord (backlog #40) (#512).
- Price check (PoE1 + PoE2): a "Thin market, slow sell", "Few listings" or "Slow sell, old listings" chip next to Matched when few listings match or most have sat for over a week; hover it for why. No extra trade search (backlog #28) (#513).
- Market: Ratio alert in the "1 div = …" popup (PoE1 chaos, PoE2 exalted): ping when the divine price crosses a level you set; it joins your Price lines (backlog #26) (#514).
- Market → Farming: Break-even under Cost per map (the loot a map must bring to pay for its scarabs or tablets, against your own maps of that strategy: pays off, barely pays or loses money), and a new strategy can start from another one's saved set (backlog #25) (#515).
- Price check (PoE1 + PoE2): Copy for Claude, off by default (Settings → Price check). A button under the price check previews, then copies the item text, trade prices and search link (and, if ticked, your earlier checks this session) to paste into Claude; the setting explains what is shared and what happens after you paste. Orbhoarder sends nothing itself (backlog W17) (#516).
- Tree map → Switching from: the refund cost is shown (PoE1: Orbs of Regret priced from poe.ninja; PoE2: refunds cost gold, no longer says Orb of Regret) (backlog #20) (#520).
- Build → Progress: Best mods per slot. Pick a rare or magic slot and Rank mods: Path of Building adds each mod its base can roll (best tier for the item level) to the build's item and ranks them by DPS % and eHP %. PoE1 and PoE2 (backlog #19) (#521).
- Market → Watched → ⋯ → Compare with past leagues: this league's day-N price against past leagues on their day N, a week later and at their end, with a one-line hint (poe.ninja daily history, exchange items, on click only). PoE1 and PoE2 (backlog #32) (#523).
- **PoE2 Mapping layout redone** (PoE2): PoE2 now keeps its own All tab layouts instead of sharing PoE1's (which left empty space where PoE1-only panels were hidden). Ready-made PoE2 Mapping: Build and Tree map; This session, Farming and Boss readiness; Cheat sheets, Build progress and Price alerts. A layout you arranged yourself carries over. Panels also always fill their column when one is hidden. (#517)
- **Patch notes per game** (PoE1 + PoE2): in PoE2 the Patch notes link, dot and title follow GGG's PoE2 patch notes forum instead of showing PoE1's version. (#517)
- Fix (PoE1 + PoE2): prices stuck on an old copy with "poe.ninja can't be reached" when a poe.ninja list hadn't changed (e.g. PoE2 Standard before 1.0): the shared price lists are now always downloaded in full. Speed and crashes no longer counts PoB being stopped for its own update, or a PoB answer like "no build yet", as a failed answer (#519).
- Settings → Loot filter → Cheap items you checked (PoE1 + PoE2): stackables the instant price card showed under 1 chaos / exalted each are listed with a Hide button (an edit like the loot filter editor's Hide; uniques and beasts never), and the editor says when you checked an item as cheap (backlog #31) (#524).
- Build import (PoE1 + PoE2): pasting a Maxroll guide or planner page now says where its build link is (right-click "Open in PoB" → Copy link address), a Mobalytics PoE2 guide says to use its "Download Build File", and a page for the other game says so, instead of "Unknown build site" (#522).
- **Open Build Planner file…** (PoE2; PoE1 has no in-game Build Planner): the PoE2 Build tab can open a game Build Planner `.build` file or a Mobalytics "Download Build File" `.zip`. It becomes a Path of Building (PoE2) build in your builds' `Imported` folder, one tree/skills/items loadout per file with levelling loadouts first, and opens in PoB. Passives and gems carry over; items are notes on each slot; anything PoB doesn't know yet is listed in the build's notes. Needs the PoB-PoE2 fork release with this importer (#522).
- **Path of Building (PoE2) 0.25.0 with the PoE2 1.0 passive tree** (PoE2): Orbhoarder's PoB-PoE2 moves to the fork release with upstream 0.25.0, so 1.0-tree builds (maxroll, poe.ninja, pobb.in) load, and **Open Build Planner file…** works. Orbhoarder updates its PoB-PoE2 copy to this release (#525).
- **PoE2 1.0 price check** (PoE2): item and stat data from Exiled Exchange 2's 1.0 update plus 27 entries it lacks (renamed uniques such as The Biting Gale, Molten Tenet, Vow of Naoma, Pledge of Absolution; new uniques; trap bases; new Duelist and Shadow skill gems); Targes, Crest Shields and Tower Shields price check as shields and traps as traps; 1.0 stats that GGG words differently per item type are read correctly. Conquerors of Wraeclast prices come from poe.ninja as before. (#527)
- **PoE2 passive tree view matches the 1.0 tree** (PoE2): curved links bend the way they do in game, small passives show at their real size, and the PoE1-style group circles are gone (#528).
- **All tab, PoE2 1.0** (PoE1 + PoE2): Auto layout now switches on its own in PoE2 too: a PoE2 map (Waystone) switches to Mapping and a new character (The Riverbank) switches back to Levelling, and each game keeps its own Auto state, so PoE1 mapping no longer leaves a levelling PoE2 character on the Mapping layout. PoE2's ready-made Mapping layout now matches PoE1's (same columns, sizes and order; Boss readiness in the Map mods slot and Build progress in the Atlas tree slot, as PoE2 has neither yet). An untouched old PoE2 Mapping layout moves to it once; layouts you arranged yourself are kept. (#530)
- **Weekly upstream release check only reports** (fork upkeep, no change in the app): the check now writes whether the newest Awakened PoE Trade release merges cleanly to its run summary, and no longer pushes a branch or opens a PR. It failed every Tuesday because the upstream release changes a workflow file, which the workflow token may not push. (#526)
- Fix (PoE1 + PoE2): starting Orbhoarder while the game is already running no longer loads Path of Building in the background at the same moment: the warm-up waits a minute (a build panel or price check still starts it at once), and the PoB helper runs at below-normal priority so the game gets the CPU first. (#531)
- Fix (PoE1 + PoE2): if the overlay's page crashes, Orbhoarder logs it and loads it again, instead of leaving an invisible overlay that still takes the game's focus on Shift+Space. Crashes of Electron's own helper processes are logged too. (#531)
- Fix (PoE1 + PoE2): the overlay no longer runs out of memory right after Orbhoarder starts. With the Profit panel's Strategy advisor showing and no prices loaded yet (PoE2), each price download cancelled the one before, the panel hid and came back while loading, and asked again: about 9,500 poe.ninja requests and 1.2–1.6 GB in 10 s, then a crash. Now one price download runs at a time, a failed one waits 4 minutes before the next try, and PoE2's "Loading prices" only shows before its first prices arrive. (#534)
- Fix (PoE1 + PoE2), from the full review: Ctrl+P and the tray follow the game window you're on, so PoE2 opens Path of Building (PoE2) even if the saved game was out of date. If Settings → Game is pinned to one game while you play the other, the problem dot says so. An automatic game switch is now kept when Settings is open or another Orbhoarder window had the old game. The tray says (PoE1) / (PoE2), and the first Path of Building (PoE2) download shows a notice. Each game keeps its own group files, character levels and "my character" links (PoE1's stay as they were; PoE2's start fresh). PoE1's Path of Building only downloads once you play PoE1. In PoE2, the PoE1-only keys (Craft of Exile, Delve grid, Heist gems, Atlas) are off and Delve grid and Item search leave the widget menu. (#544)
- Orbhoarder uses less memory and CPU when features aren't in use (PoE1 + PoE2), from the full review: the Path of Building helper stops after 20 min idle, the screen reader loads on first use, hidden panels load when first opened (#545)
- **Path of Building (PoE2) update for best support gems and Build Planner export** (PoE2): Orbhoarder's PoB-PoE2 moves to the fork release that adds the best support gems command and the Build Planner export, so Build → Gems → Best support gems works. Same upstream 0.25.0. (#546)
- **Save a PoB build as PoE2 Build Planner files** (PoE2 only; PoE1 has no in-game build planner): Settings → Path of Building → Path of Building (PoE2) → *Save as Build Planner files…* turns a saved PoB-PoE2 build (for example a maxroll guide imported into PoB) into one in-game Build Planner file per loadout, or per passive tree, in Documents\My Games\Path of Exile 2\BuildPlanner, never over an existing file. Gems PoB doesn't know yet keep their game id. (#543)
- Switchboard (PoE1 + PoE2), from the full review: the Mapper and Levelling presets no longer switch off keys their layouts use (the Levelling guide is now its own toggle, so Mapper keeps Ctrl+G, Tree map and Ctrl+P, and Levelling keeps Cheat sheets and Trade companion). If you picked one of those presets before, pick it again. F5 and F9 are no longer offered for "hold to show all hotkeys". (#548)
- Market → Watched (PoE1 + PoE2), from the full review: one price alert bell per item instead of two. Set above / below a price, or a ±10/20/50% move from now; every alert is now checked even with the Market closed, on your phone and as a Windows notification. Old % alerts move over by themselves the next time you open Market. A % alert now fires once when the price crosses the line, like the other price alerts. (#549)
- Tidy-up (PoE1 + PoE2), from the full review: the league picker is now at the top of Settings → General (the tray's Settings/League opens it), the trade companion's chat-button option is in Settings → Chat, Settings → Panels has one pin switch per panel, the item info keys are only in Settings → Hotkeys, Levelling → Bench recipes moved into Reference → Recipes, Mapping's Farming tab is now "Farming and advisor", the empty image strip is no longer called "Cheat sheets", and the PoE2 Craft tab has Jewel finders. (#550)
- Craft → Crafting simulator (PoE2), backlog #33: PoE2 now has its own simulator. Tick the mods you want (desecrated mods too) and compare Transmute → Regal → Exalt, an essence then Exalts, or Alchemy then Chaos, with Greater/Perfect orbs, Exaltation and Necromancy omens, Abyssal bones (pick 1 of 3, Abyssal Echoes) and the average cost in exalted. PoE2 doesn't publish spawn weights, so every mod tier that can roll counts as equally likely. Needs the next Path of Building (PoE2) update. (#551)
- PoE2, from the full review: GGG's PoE2 trade item and stat lists are downloaded once and shared by every window for 2 hours, and the PoE2 price check and Market tools share one poe.ninja download per window. (#553)
- Less memory per window (PoE1 + PoE2), from the full review: each window starts with about a quarter of the code it loaded before, the PoE1 item data loads only where it's used (not at start in PoE2 mode, never for the pinned guide, tree, atlas, session or cheats panels), and new installs put all pinned panels in one window (existing settings keep their choice). (#554)
- Hotkeys (PoE1 and PoE2): Give clicks back to the game now defaults to Ctrl+Alt+X, because Ctrl+Alt+Space is Claude's own hotkey. Only people who never changed this key move. A hotkey another program already holds is no longer an error in the Something is wrong box: the status dot shows an amber line naming the key, and Settings marks that key amber with a tip to pick another. (#552)
- Path of Building (PoE2) moves to fork release aac25ec, which adds the PoE2 crafting data, so Craft → Crafting simulator works in PoE2. Orbhoarder updates PoB-PoE2 by itself (a few files). (#555)
- **Sign in with Discord for build sharing** (PoE1 + PoE2): friends with the Orbhoarder role in the group's Discord server can Pull / Push builds and use the trade board without a GitHub account, through Orbhoarder's own login service. GitHub sign-in stays available ("Use GitHub instead"). Turns on with the next Path of Building update, which keeps the Discord sign-in apart from the PoB window's own. (#556)
- Build Planner files in one click (PoE2): a save button next to Build on the Build panel saves the build you have picked as Build Planner files, with no file dialog. The Settings button (now "Build file → Build Planner files…") is for any other build file; its dialog said Open, which read as opening a file. (#558)
- Path of Building (PoE1 and PoE2) moves to the fork releases that keep Orbhoarder's Discord sign-in apart from the PoB window's own, so Sign in with Discord for build sharing works. Orbhoarder updates PoB by itself. (#559)
- Build sharing (PoE1 + PoE2): after Orbhoarder updates its Path of Building, the Build sharing panel reads the new version straight away, so **Use Discord instead** shows without restarting Orbhoarder. (#560)
- Build sharing (PoE2): uses Path of Building (PoE2) instead of PoE1's Path of Building, so **Use Discord instead** shows in PoE2 and the panel no longer warns that Orbhoarder and Path of Building use different builds folders when they don't. (#561)
- Settings → Path of Building: one card each for **Path of Building (PoE1)** and **Path of Building (PoE2)**, with the same rows in the same order (folder, builds folder, player folder, copy builds, open a build, Build Planner files); a row only one game has says so. Build sharing: with no Builds folder setting, Orbhoarder now reads builds where Path of Building syncs them, and a folder warning only shows for a setting you made, naming that exact field. Build panel: the header shows PoE1 or PoE2, the menu reads the same for both games, and PoE2's import box looks and sits like PoE1's. (#562)
- Themes (PoE1 + PoE2): a PoE1 theme set (Reliquary, Blood altar, Forge ash, Bone chapel) and a PoE2 set (Ogham steel, Vaal jade, Frostforged, Storm iron), and a league theme for each game: **Covens of Umbra** (PoE1 3.30, upgraded) and **Conquerors of Wraeclast** (PoE2 1.0, new). **Match the current league** only matches the league of the game you play. Old themes stay under **Classic themes**. Every button has a visible edge and one keyboard focus ring; slow background motion only in the main window with Animations set to Full. If you never changed your theme, it now matches the current league. (#563)
- Settings (PoE1 + PoE2): pages for one game are tagged and hidden while you play the other (search still tells you where they are); six clearer groups and page names (Turn tools on/off, Alerts and sounds, Backup and troubleshooting, Key press log, Tab usage stats, Chat commands, Panels and layouts, Map mods, Phone and other devices); hotkey warnings use the game you play; both games' file paths show; PoE2 trade search options; **Cards over the game** in Panels and layouts; every page in the same card style. (#564)
- Screens (PoE1 + PoE2): every "go to" hint names the real tab; Lab helper in Levelling → Lab layouts (PoE1); grouped, game-tagged cheat sheets; no Craft of Exile, dust or map check on PoE2 items; **Switch build** and **Passives** in the build view; Rune planner only in PoE2; **Open Build sharing** buttons where you need to sign in; PoE2 map cost now saves per game. (#565)
- Navigation (PoE1 + PoE2): one name per feature everywhere (**All** is now **Dashboard**, **Web** is **poe.ninja**); Craft, Profit and Market sub-tabs open from Ctrl+K, help links and **?**; tab names show at medium width; tooltips describe the game you play; **In game: PoE1/PoE2** in the top bar; first-time tips show once each (Help → **Show tips again**); two new tour steps and a **Trader layout**. (#566)
- UI review follow-up (PoE1 + PoE2): first-time tips only on their own tab and never over the game; **Show tips again** in Settings works; PoE1-only settings pages never open in PoE2; the tray tooltip names the game; no pinned Atlas tree window in PoE2; hotkey warnings follow the game on the page; Price check settings match the other pages; every "Settings → …" text names a real page; in **Match the current league**, picking a theme sets the fallback and keeps league mode. (#567)
- Path of Building (PoE1): moved to the fork release with upstream 2.69.1's crash fixes (minion energy shield, Impossible Escape on a jewel without a radius); first start updates it by itself. Test builds only until the next stable. (#568)

## [1.0.108] - 2026-12-04

### Added
- **Our own icon set** (PoE1 and PoE2): 71 original dark-fantasy icons (gold and ember on charcoal) for mod tags, influences, league mechanics, maps, tabs, league badges and empty states, in one shared style with one registry. The price check's influence, Delve, Veiled, Incursion, Infamous, Essence, rare-only, Volatile/Reflecting and "increased roll" tags, the Maven witness, stash and dust icons now use them. Chaos, Divine, Exalted and the no-icon placeholder now load from GGG's site at run time like every other item icon, with our own stand-in when offline. No GGG art is shipped with the app any more; the built-in Betrayal cheat sheet image (third-party, made from GGG icons) is gone, use Reference → Cheat sheets instead.
- **Item icons on more screens** (PoE1 and PoE2): the game's item and currency icons now also show in Market (list, Bulk, Sell, watchlist), Profit → Div cards, Content value and Advisor (next to the type chip, and each strategy's key drop), Market → Shopping, the friends' board (Give / Sell / Wanted), Loot split, Disenchant, the Upgrade finder and the Trade companion card (item and price currency). Like the price check, icons are loaded live from GGG's image server (web.poecdn.com) using the links the trade site and poe.ninja give; none are shipped with the app. An item without an icon shows an empty space.
- **Credits and licences page** (Settings → Credits and licences, PoE1 and PoE2): every source, project and library Orbhoarder uses that needs or deserves credit, in one place with its licence and link (GGG notice and tree exports, Awakened PoE Trade, Exiled Exchange 2, Path of Building for PoE1 and PoE2, RePoE, NeverSink, PoE Wiki and PoE2 Wiki, poe.ninja, poeprices.info, atlas tree authors such as Fubgun, poelab, libraries such as Font Awesome). Settings → About links to it; the wiki and NeverSink hovers point to it. Same list in CREDITS.md.
- **Drop sources from the PoE Wiki, kept current by the app** (PoE1 and PoE2): once a day the app reads the community wiki's drop data (Cargo API, PoE Wiki and PoE2 Wiki) and keeps a local copy, so drop sources follow patches without a new release; offline it uses the copy shipped with the app. Content value → Expedition now lists the Expedition uniques and cards with the boss or encounter that drops them (PoE2: Olroth's uniques); Betrayal lists the safehouse rewards and which member gives them; Harvest counts the wiki's lifeforce cost on the swap crafts and shows its two divination card crafts (the 1,000-each craft is a stack gamble that gives back 0 to 2 times the cards, not a random card). Advisor → Mechanic drops and Content value rows show the wiki's drop source under each item. The price check drop line uses the same daily copy. Wiki text is CC BY-NC-SA 3.0, credited where it shows. Items the wiki doesn't settle keep their "unsure" note.
- **Mod tier rarity and self-updating tier data**: hovering a stat line in a price check now also shows roughly how rare each tier is ("1 in 37" = about one in 37 new prefixes, or suffixes, on this base at the item's level), from the game's spawn weights (PoE1; PoE2's game files don't carry real weights, so PoE2 keeps the tier list without it). The tier data now updates itself after a game patch: once a day the app checks the RePoE fork's version and, only when it changed, downloads and rebuilds it (PoE1 and PoE2), so a new Orbhoarder release isn't needed. The copy in the release is the fallback. Data: RePoE fork (MIT), game data © Grinding Gear Games.
- **Worth picking up? (NeverSink tiers)** (price check, PoE1 and PoE2): a line under the drop info says how NeverSink's loot filter tiers the item (top, high, mid, low or lowest tier) and whether it is worth picking up, also when poe.ninja has no price. Uniques by their base (unidentified ones too, with "some uniques on this base are valuable" for NeverSink's mixed tiers), crafting bases by item level, currency, fragments and divination cards. The tiers update by themselves: the app checks NeverSink's GitHub at most once a day per game and keeps the last copy, with a copy built in for when it is offline. Credit: NeverSink's Indepth Loot Filter (MIT, © NeverSink), also in Settings → About.

### Changed
- **Tab bar uses our own icons** (PoE1 and PoE2): the window's tabs (All, Levelling, Mapping, Build, Craft, Market, Profit, Trade, Friends, Web, Reference, Settings) show the new gold-and-ember icons instead of the plain Font Awesome ones.
- **Tree data straight from GGG, updated by itself** (PoE1 and PoE2): the app now gets GGG's official tree data exports (passive tree for PoE1 and PoE2, Atlas tree for PoE1; GGG publishes no PoE2 atlas data) at most once a day and keeps a copy on this PC, so a new patch's tree shows up without a new Orbhoarder release. The Atlas tree and **Make tree** use the newest atlas tree (the copy that came with the app when offline). The build tree map uses GGG's passive tree when the build is on the newest tree your Path of Building knows and GGG's tree has all its passives; otherwise Path of Building's layout, as before. The passive tree's art still comes from your own PoB. The tree maps say where the data came from. Not affiliated with or endorsed by Grinding Gear Games.
- **Atlas tree art** (PoE1): the Atlas tree now shows GGG's own atlas background and node-group art, which it never had (Path of Building has no atlas art). The app downloads the two pictures GGG's atlas tree export names, from GGG's own image server, the first time the Atlas tree opens, and keeps them on this PC; nothing is shipped with the app. The picture button next to Fit turns it off. The PoE1 passive tree keeps its art from your Path of Building; the PoE2 passive tree has no art GGG publishes, so it keeps the drawn background.

## [1.0.107] - 2026-12-04

### Added
- **Problem dot** (PoE1 and PoE2): a small dot on the window's top bar (next to 🔍) and on the overlay bar. It stays dim while all is well and lights up when something is wrong: amber when prices are an old copy because poe.ninja can't be reached, or a map, waystone or essence scan couldn't read some lines; red when prices couldn't be downloaded at all, Path of Building isn't found (PoE2: PoB-PoE2 couldn't be set up) or errors were written to the error log. Hover for what is wrong and what to do; click opens Settings → Tools (Error log). **Mark errors as seen** clears the errors (the log keeps them). Problems about one game only show while you play that game.
- **Ctrl+D next-press hint** (PoE1 and PoE2): on maps, contracts, logbooks, PoE2 waystones and essences, a small line at the top of the price check / map check / essence info says what pressing the Check key again on the same item will show (map check, waystone mods, essence info, or back to the price).
- **Jump to anything** (Ctrl+K, PoE1 and PoE2): type a few letters of any tab, sub-tab, tool or settings page and press Enter to go there. Works in the Orbhoarder window (also the 🔍 at the top) and over the game, where it opens the window on that place and gives the game its focus back. Recent picks show first; tools switched off in the Switchboard and PoE1-only places in PoE2 are left out. Change or clear the key in Settings → Hotkeys; if another hotkey already has Ctrl+K, that one keeps it and Settings says so.
- **League goals for your group** (Friends → Goals, PoE1 and PoE2): set goals for the league with your friends (a tick such as "Reach level 90", or a count such as 50 divines; quick ideas included) and tick off your own progress by hand; nothing is read from the game. Everyone's progress shows under each goal, with how many finished it. Share it with your build-sharing group ("Share my goals with my group", off until you turn it on) or copy a share string into chat: a friend pastes it under Import to get the same goals and see your progress. Each game and league keeps its own board, on this PC.
- **PoE2 strategies in the Advisor** (Profit → Advisor, PoE2): five farming strategies like PoE1 has (Abyss omens, Ritual omens + deferral, Breach splinters / Genesis Tree, Expedition + logbooks, Delirium travel-map rush) with effort, build, setup, loot and steps, priced at today's poe.ninja prices; tablet costs count as setup. Numbers are from 0.5.5 guides and flagged unsure until checked after 1.0 (11 Dec); your own Farming runs replace them after 10 maps.
- **Atlas tree links for the PoE2 strategies** (Profit → Advisor, PoE2): each of the five strategies now has its matching variant of Fubgun's 0.5 atlas tree (mobalytics.gg) in the atlas tree row, opened in your browser, like the PoE1 rows. No Make tree in PoE2: GGG publishes no PoE2 atlas data to build one from.

### Fixed
- **PoE2 essence corruption data** (Profit → Content value → Essences, PoE2): checked against current guides. A Vaal Orb on an imprisoned essence monster most often frees it for nothing, rerolls or adds an essence, and only rarely turns a top essence into a corrupted one (the old text said it could only upgrade or break it). The Abyss essence is no longer priced as a Vaal Orb corruption: it comes from essence monsters inside an Abyss. Still flagged unsure: whether corruption needs a Greater or a Perfect essence (guides differ) and the Abyss essence source (0.3 guides). PoE1 essence data unchanged.

## [1.0.106] - 2026-12-04

### Added
- **One-click fixes for misread map mods** (Scan key over a map or waystone, PoE1 and PoE2): lines the scan couldn't read, or matched with letters changed, are listed under the result with the closest mods; click the right one (or search for it) and the check updates. The fix is remembered on this PC for that game, so the same misread is right next time. **Fix another line** corrects a line that matched the wrong mod, **Undo** drops one fix, **Forget fixes** drops them all.
- **Abyss, Delve, Incursion and Strongboxes in Content value** (Profit → Content value; the last PoE1 mechanics): Abyss lists its uniques and cards (PoE2: today's Abyssal bones and the Abyss omens, flagged unsure until the 11 Dec league); Delve the top 20 fossils, resonators, Aul's Uprising and the Delve cards; Incursion every Vial upgrade as profit (upgraded unique minus base unique and vial), the cheapest Chronicle of Atzoatl and the Temple cards; Strongboxes the cards only special strongboxes drop. Advisor → Mechanic drops links to all four. Delve, Incursion and Strongboxes are PoE1 only.
- **Heist and Expedition in Content value** (Profit → Content value; Heist is PoE1 only, Expedition PoE1 and PoE2): Heist prices what Contracts and Blueprints give (Rogue's Markers, the most valuable replica uniques on poe.ninja today, all 40 Experimented base types and the rare curio rewards), with which Blueprint target gives what and how reveals work. Expedition shows every faction artifact with the vendor that takes it (Tujen, Rog, Gwennen, Dannig), the vendor reroll currencies, Logbooks and the Expedition uniques; PoE2 shows its artifacts, Exotic Coinage and Logbooks. Advisor → Mechanic drops links Heist and Expedition to them, and Exotic Coinage now says it rerolls Tujen (it said Rog / Gwennen).
- **Content value: Legion and Ritual** (Profit → Content value). Legion (PoE1; PoE2 has none): 100 splinters vs Emblem for each of the 5 factions, the Timeless Jewel each General drops (cheapest seed; good seeds sell for more) and today's top 10 Incubators. Ritual (PoE1 and PoE2): every Omen poe.ninja lists (PoE2: its whole Ritual list), plus PoE1 Ritual Splinters vs Ritual Vessel and Vessel → Blood-filled Vessel. Advisor → Mechanic drops now links Legion and Ritual to them.
- **Bestiary, Harvest and Betrayal in Content value** (Profit → Content value, PoE1; PoE2 has none of them): Bestiary lists the 20 most valuable beasts on poe.ninja today plus what the imprint and split beastcrafts cost; Harvest shows lifeforce per 1,000 by colour, the 3.30 divination card gamble's lifeforce cost, and whether swapping your cheapest fossil, catalyst, Delirium Orb or Deafening/Shrieking essence into a random other one pays (average of the rest, lifeforce not counted); Betrayal prices the Veiled Chaos Orb and the Syndicate-only cards and explains Aisling's and Vorici's Research benches (unpriced). Advisor → Mechanic drops links to all three. 3.30 Harvest costs and post-3.26 safehouse rewards are flagged as unsure.
- **Map worth-running score** (map check on PoE1 maps, price check on PoE2 waystones): one 0–100 score and a verdict (Run it / Worth running / Worth it, play careful / Low reward / Skip it) on top of the map value box. It weighs the reward for your farming goal (quantity / atlas drops, rarity, pack size, more currency / maps, PoE2 waystone numbers, +10 for a reward line) against danger for your loaded build: −15 per risky mod (PoB guess or your own warning mark, max −45), and a mod on the build's "can't run" list or marked deadly makes it 0 / Skip it. Hover the score for every point.

### Changed
- **Clean-up (PoE1 and PoE2)**: the old "Map scan only" and "Essence scan only" keys (Settings → Hotkeys → Direct shortcuts) are folded into the one **Scan** key, which already does both; a key you set there moves to Scan when Scan is empty. Behind the scenes: the removed Stopwatch widget, an unused PoE2 item editor and the dead stash tracker messages are gone; panels that show prices, the price stores and the "… ago" clocks share one timer each instead of one per panel; the atlas list no longer polls every minute; the trade site, poe.ninja and poelab panels share one browser bar; a PoE2 PoB file was renamed so Windows checkouts can't clash; and a test now checks that all panel lists agree.

## [1.0.105] - 2026-12-03

### Changed
- **Item type tags and clearer columns** (Profit → Content value and Advisor → Mechanic drops, PoE1 and PoE2): every reward and drop gets a small coloured type chip (Currency, Div card, Unique, Fragment, Map, Oil, Essence, Delirium, Scarab, Fossil, Gem, Omen, Rune, Catalyst…), taken from its poe.ninja category. Content value can be filtered by type (chips above the list) or by typing a type in the search, and its columns now have divider lines so Value, Cost and Profit don't run together.

## [1.0.104] - 2026-12-03

### Added
- **Inscribed Ultimatum value** (price check, PoE1): price checking an Inscribed Ultimatum shows its reward minus its sacrifice at poe.ninja prices (a "Doubles sacrificed Currency / Divination Cards" reward counts the doubled stack in full; a unique reward is that unique's price), a **Worth it / Skip** verdict, what you lose if you fail, and its encounter modifiers flagged when they're risky for your active build (like the map check). A "mirrored copy" reward says to price your rare. PoE2's Inscribed Ultimatum is the Trial of Chaos key, so nothing to price there.
- **Content value** (Profit → Content value, PoE1; PoE2 shows a note): what each reward of a content is worth today, sorted by profit, with how to get it (click a row) and **How to farm** steps. Inscribed Ultimatums first: rewards by tier (30% to 200% more Monster Life: doubled Divine Orbs and cards, Mageblood, Headhunter, mirrored rare…) from public guides, priced live. Built as one list per content so Heist, Expedition, Sanctum and others can be added later.
- **Blight content value** (Profit → Content value, PoE1; PoE2 has no Blight): what each of the 13 oils (plus Tainted and Prismatic) sells for, the 8 most valuable Blighted and Blight-ravaged maps on poe.ninja today, and what 16 popular amulet anoints (Whispers of Doom, Charisma, Sovereignty…) cost in oils, recipes from game data. How to farm: atlas, tight maps, towers, anointing Blighted maps.
- **Breach in Content value** (PoE1 and PoE2): PoE1 shows whether 100 splinters are worth more as a Breachstone (per lord) and which Blessing upgrades pay (unique + Blessing → blessed unique, e.g. Xoph's Heart → Xoph's Blood), with 3.30 farming steps (Breach Threads). PoE2 shows 300 splinters vs a Breachstone and every Catalyst by price. Priced live with poe.ninja.
- **Essences in Content value** (PoE1 and PoE2): every essence poe.ninja lists, sorted by profit with how to get it. PoE1: Deafening drops, the 3 Shrieking → 1 Deafening vendor upgrade (profit = Deafening minus 3 Shrieking) and the corrupt-only essences (Misery, Envy, Dread, Scorn, Hysteria, Insanity, Horror, Delirium) with a Remnant of Corruption as their cost. PoE2: Greater, Perfect and corrupted essences (a Vaal Orb as cost). How to farm steps for both.
- **Content value: Delirium** (PoE1 and PoE2): every Delirium Orb (PoE1) or Liquid Emotion (PoE2) poe.ninja lists today, by value, with where it drops; selling 300 Simulacrum Splinters vs combining them into a Simulacrum; and in PoE2 whether upgrading 3 emotions into the next one pays. PoE2 now has a Content value list too.
- **Advisor: Mechanic drops** (Profit → Advisor → Mechanic drops, PoE1 and PoE2): every league mechanic (Abyss, Blight, Breach, Delirium, Delve, Essence, Expedition, Harbinger, Harvest, Heist, Incursion, Legion, Ritual, Ultimatum, Betrayal, Bestiary, Strongboxes, Beyond, Rogue Exiles, Labyrinth; PoE2: Abyss, Breach, Delirium, Essence, Expedition, Ritual) sorted by its most valuable drop at today's poe.ninja prices. Click one for how to get it, its key drops with values and, in PoE1, the divination cards that only drop there (sources from the PoE Wiki) with where they drop. Buttons open its Content value list and its Advisor strategies; each strategy has a **drops & cards** button back. Asked by Sigzel.

### Changed
- **Clearer sub-tabs and Content value list** (PoE1 and PoE2): sub-tabs everywhere (Profit's Advisor, Content value, Gems…, and the other panels) now look like tabs, each framed, the open one lit in the theme colour. Some windows showed them as plain text because their style only loaded with a menu. Content value picks its content with tabs instead of a drop-down, shows a **Great / Good / Small / Skip** verdict and a profit bar on every row without opening it, sorts by clicking the Reward, Value or Profit header, names the best pick above the list, and keeps the numbers next to the names on a wide window.

### Fixed
- **Tree over the game** now draws the tree picked in the Build tab (PoE1 and PoE2) and switches as soon as you pick another tree, build or character there. When that tree is one of the build's levelling trees you still step along its levelling order.

## [1.0.103] - 2026-12-03

### Added
- **Switchboard** (Settings → Switchboard, W15, PoE1 and PoE2): turn off whole tools you don't use (Price and map check, Item info keys, Screen scans, Build and levelling, Mapping, Trading, Friends, Loot filter, Chat and search keys, Patch notes check). A tool that is off registers no hotkeys (the key goes to the game) and runs no background checks; its panels stay in the menu. Presets: Everything, Mapper, Levelling, Trader, Price check only.
- **Give clicks back to the game** (W15, PoE1 and PoE2): a safety key (Ctrl+Alt+Space by default, Settings → Switchboard) and tray menu item. The game gets focus, typing in a panel ends and every panel over the game lets clicks through until you next press the overlay key.
- **Build card** (B1, PoE1 + PoE2): Build panel → Tree tab → **card** button (top right, next to character; also on the tree map) makes a picture of the active build (level, class, main skill, PoB's stats, worn gear coloured by rarity, the passive tree with your passives lit) to paste in Discord: Copy puts it on the clipboard, Save writes a PNG. Drawn by Orbhoarder, no game art, nothing uploaded.
- **Odd items in the price check** (W6 rest): an unidentified unique that's worth very different amounts once identified (Watcher's Eye, Forbidden Flame/Flesh, Timeless jewels…) shows the poe.ninja range of its versions and the dearest ones (PoE1 + PoE2). PoE1 only, as the game allows: essences, fossils, catalysts and Delirium Orbs show whether a Harvest swap is worth it (average of the others vs yours, equal odds, lifeforce not counted); cluster jewels get a **Cluster type** picker that searches the same jewel with another enchant; an item Orbhoarder's data doesn't know yet (new league item) gets a trade search by its name and base plus its poe.ninja price if listed (PoE2 already had its fallback). Blood Altar recipes not done: no game data source for them.
- **Strategy advisor** (Profit → Advisor, plus Top 3 right now on Mapping → Farming; PoE1 and PoE2): which farming strategy makes the most currency now. A list of this league's popular strategies from public guides (setup Threads and orbs, loot, effort, atlas notes, sources), priced live with poe.ninja and labelled Highest profit, Easiest good option and Cheapest to start (uses your Currency counter total as budget); filter by what your build can run. Drop rates are community estimates; after 10 maps of a strategy in Farming your own numbers replace them. Start run sets Farming to that strategy and its cost per map. PoE2 shows your own strategies until its list is added after the 11 Dec league start.
- **Atlas trees in the Strategy advisor** (Profit → Advisor, own row under each strategy; PoE1, PoE2 when its list lands): **Make tree** builds an atlas tree for that strategy's mechanics plus map sustain (the Ready-made tree generator, GGG's atlas data only), saves it to your atlas builds and opens Mapping → Atlas tree. Each strategy also links 1–3 well-known community trees and guides (poeatlasplanner.com, maxroll.gg), with the author named; they open in your browser. PoE2 gets links only until its atlas has a generator.
- **Error log** (PoE1 and PoE2): errors, warnings and lines a map, waystone or essence scan couldn't read (with everything the scan read from the screen) are also written to `orbhoarder.log` on this PC, for bug review. Capped at about 3 MB (three 1 MB files, the oldest part dropped), sign-in tokens and your home folder taken out. Settings → Tools → Error log shows where it is and opens the folder; Save diagnostics adds it to the .zip.
- **Map value on the map card and price check** (W7, PoE1 + PoE2): pick a farming goal (PoE1: Currency, Maps & Threads, Div cards; PoE2: Currency, Waystones) and the card shows a tile for each number that goal cares about (Quantity, Rarity, Pack size, More currency/maps/scarabs, Waystone drops, Rare monsters…, +0% in grey when the map hasn't got it), a Great / Good / Low verdict, reward lines (Valdo's maps and similar) and, in PoE1, the map's poe.ninja price (base map of that tier, or the unique map). Goal is remembered per game. PoE2 waystones have no poe.ninja list, so no price there.
- **poe.ninja prices in Path of Building's unique list** (B4, PoE1 + PoE2): whenever Orbhoarder loads poe.ninja prices it writes them next to that game's PoB (`runtime\orbhoarder-unique-prices.txt`, at most every 5 minutes). PoB fork (12ba74b) / PoB-PoE2 fork (d03dfa4) show the price after each unique, a "Sort by poe.ninja price" option and a tooltip line with league and age. PoB never goes online for it.
- **Rune planner** (P3, Build → Build progress, PoE2): Plan runes has Path of Building try every rune, soul core and idol poe.ninja prices in the weakest socket of each socketed item of your build, and lists the best buys by PoB gain (DPS % + half the eHP %) per exalted; Show every slot adds what each socketed augment is worth now and the biggest gain regardless of price. Comes with the PoB-PoE2 fork's new release (d03dfa4), which Orbhoarder installs by itself. PoE1 shows a note: no item sockets for augments there (runegrafts go on the passive tree).

### Changed
- Check key (Ctrl+D) on maps, waystones and essences: the first press prices the item, pressing again on the same item switches to the map mods (map check / waystone mods) or the essence info, and again back to the price. PoE1 and PoE2. Open as… stays.
- Check key on essences and PoE2 waystones: the first press opens the full price check (not the small card), and the second press shows the essence info / waystone mods in the same window.

### Fixed
- Price check of captured unique beasts (Craiceann, First of the Deep; Farrul, Fenumus, Saqawal; Black Mórrigan) showed no poe.ninja price: they are now looked up by name like other beasts, and get the small instant card. PoE1 only (PoE2 has no beasts).
- Strategy advisor: Make tree and Start run look like real buttons again (their style only loaded with menus), and a strategy that loses at today's prices says so ("loses at today's prices", red) instead of only showing a negative number. PoE1 and PoE2.
- **Map value counts Atlas Drops** (W7 fix, Gerhard's beta feedback): PoE1 maps' Atlas Drops % (3.30's replacement for Item Quantity, the sum of the map's "increased Atlas Drops" mods) is now a tile and counts for every farming goal; More Threads read too. PoE2 waystones' Pack Size was missed (PoE2 calls it "Pack Size"), now shown and counted.
- Build → Gear and Build progress in PoE2 failed with an error for any build item with rune sockets (PoB-PoE2 fork d03dfa4); those items now also show their socketed runes.
- **Map scan** (PoE1 maps and PoE2 waystones): far fewer "not recognized" mods. Mods the game data doesn't mark as map mods (Monsters reflect…, Unaffected by Shock, Players have Point Blank…) are matched too, a long line read in two halves is joined, a mod whose numbers don't fit what was read is skipped for one that does, and the lines of a two-line mod are read as one mod.

## [1.0.102] - 2026-12-03

**In short:** a big one for PoE1 and PoE2 alike. One **Check** key and one **Scan** key (map/waystone scan and essence scan read the screen, OCR files included), your build's passives drawn **over the game's tree**, drop info, mod tiers, "you need this" and ledger sell advice in the price check, an instant poe.ninja price card for currency and other exchange items, better sorted trade listings, a loot filter editor, Divine re-roll odds, Disenchant and Div cards, Friends → Group and Activity, saved trade searches, a budget plan, layout presets, Recent alerts, a death recap card, and the new **Hoard** look as default. Path of Building moves to the fork's newest version. Details below.

### Added
- **Drop info in the price check** (PoE1 and PoE2): a unique shows where it drops (a boss, a league mechanic, a vendor recipe) or that it no longer drops; a normal, magic or rare item shows the area level its base starts dropping at. Hover for the full text, "wiki" opens the page. From the PoE and PoE2 community wikis (CC BY-NC-SA 3.0); the weekly Data refresh keeps it current.
- **Tree over the game** (PoE1 and PoE2): your build's passives drawn over the game's own passive tree: still to take in orange with the path lines, the next 5 of your levelling step in cyan and numbered (step with ‹ › as you take them, same step as Next steps and the tree map). Open it from the overlay menu (Shift+Space) or a hotkey you set in Settings → Hotkeys (none by default; it toggles without taking focus from the game). Open the tree in game (P), then **Line up**: drag and turn the wheel until the rings sit on the passives, or **2 points** (click a ring, then the same passive in game, twice). Kept per game and screen size; when you move the game's tree, drag again. Screen only: nothing is read from the game, nothing is clicked for you, no game art. Ascendancy passives are not drawn (the game shows them in their own panel).
- **Essence scan** (PoE1 and PoE2, Windows): hover an essence monster and press your Essence scan hotkey (Settings → Hotkeys, none by default). Orbhoarder reads the essences off the screen (screenshot + OCR, the same OCR files as the Heist gem search) and shows a card with each essence's poe.ninja price, the total, and the price one tier up; in PoE1 also the total if every essence went up a tier and the corruption-only essences' prices. Screen reading only, nothing is sent to the game.
- **Map scan** (PoE1 and PoE2, Windows): set a key in Settings → Hotkeys, hover a map or waystone and press it. Orbhoarder reads the tooltip's mod lines from the screen (OCR, same files as the Heist gem OCR) and checks them like a copied map: your colours, mods your build can't run and mods dangerous for it (PoE2: the waystone warnings). OCR slips are matched to the closest real map mod. Display only: no keys or clicks go to the game, nothing is copied, and the picture stays on this PC.
- **Compare with a friend's build** (PoE1 and PoE2): Build → Gear → ⚖ Compare lists your friends' synced builds too, so you can see which passives, gear, gems and stats differ from theirs. Read only.
- **Drop counter in This session** (PoE1 and PoE2): pick what dropped (any poe.ninja-priced currency, scarab, fragment…); it is counted for the session and its price goes on the current map's loot. Click a chip for one more, right-click for one less.
- **Earlier versions of your builds** (PoE1 and PoE2): Build → ⋯ → Manage builds → clock button. Orbhoarder keeps a copy each time it loads a newly saved version of one of your builds (last 20, on this PC) and can put an old one back; the current version is kept first, so a restore can be undone.
- **Friends → Group** (PoE1 and PoE2): opt-in sharing with your build-sharing group. **League race card**: your character, level, campaign time and deaths (from the game's log) next to your friends', for the game and league you play. **Shopping lists**: what friends' builds still need, marked when it is on your Sell list. Travels with Push / Pull like atlas builds; off by default, and turning it off removes your file.
- **Saved trade searches** (Trade → Trade site, PoE1 and PoE2): the ★ button saves the search or bulk exchange you are on under a name and lists your saved ones to open again in one click (per game, kept on this PC).
- **Budget plan** (Market → Shopping, PoE1 and PoE2): what to buy first when money is short. The build's still-needed uniques and gems (PoE2: your buy list), cheapest first, grouped by what you have spent in total at each step (league-start gear plan).
- **Craft: worth it?** (Craft → Crafting simulator, PoE1): type what the finished item sells for (and the base cost) to see the average profit of each method and a stop point: after that many tries you have spent what the item is worth, with the chance of having hit by then.
- **Farming: cost per map per strategy** (Mapping → Farming, PoE1 and PoE2): list the scarabs, fragments or map you put in each map of the strategy you farm (priced with poe.ninja, plus a typed extra). Maps of that strategy count this cost, and the table shows Cost/map and Return (loot per 1 spent) next to profit, so you see which setups really pay.
- **Sell advice from your ledger** (PoE1 and PoE2): the price check and Market → Sell list show what you sold that item for before in your own trades (middle price, range, how many), from Trade → Whispers and ledger.
- **Friends → Activity** (PoE1 and PoE2): one line per thing your group did, newest first: friends' board posts and replies, and builds a Pull brought in new or changed.
- **Layout presets** (Settings → Panels, PoE1 and PoE2): save where the panels over the game and the overlay widgets are, with their sizes, per monitor or resolution, and put a layout back in one click.
- **Recent alerts** (Reference → Recent alerts, PoE1 and PoE2): every alert of the last 7 days in one list, newest first: trade whispers, price alerts and watched-item moves, map and waystone warnings for your build, Path of Building problems, friends' board matches and new patch notes. Filter by kind; Clear empties it. Kept on this PC, per game.
- **"You need this" in price check** (PoE1 and PoE2): an item on your Shopping list (uniques and gems your build still needs, as the Shopping tab last saw it) or on your own buy list gets a yellow line at the top of the price check.
- **Prices when poe.ninja is down** (PoE1 and PoE2): Orbhoarder keeps the last good poe.ninja price lists (also on disk, up to 3 days) and uses them when poe.ninja can't be reached; the price check says *poe.ninja is unreachable: prices as of …* and tries again every few minutes.
- **AFK pauses This session** (PoE1 and PoE2): when the game says AFK mode is on (Client.txt), the map timer, time per area and a running stopwatch stand still until you are back; the header shows *AFK* and the AFK time this session.
- **Hoard theme, the new default look** (PoE1 and PoE2 alike): Orbhoarder's own theme. Dark ground with an olive undertone, antique gold for money and verdigris green for the goblin; thin gold frames with small coin studs in the corners on every panel (window and overlay), a gold hairline along each panel's top, tabs and headings in Fontin small caps, a gold underline on the open tab and on open overlay panels, gold main buttons and focus rings, price rows split by fading gold lines, numbers lined up in columns, and a very faint coin backdrop in the window. If you were on the default (Clean) you move to Hoard once; Clean and every other theme stay in Settings → Appearance. Under the hood themes now share a small set of colour tokens (frame line, second accent, glint, ground, heading font), so new themes are CSS only. Our own CSS/SVG, no game art; woke-poe-trade's look (MIT) was inspiration only.
- **Help for every tab** (PoE1 and PoE2): Reference → Help is rewritten and now built from the window's own tab list, so every tab and sub-tab has its entry and new tools can't be missed (a test fails when one has none). New **Tools** section lists the loot filter editor, Divine re-roll, Loot split, Div cards, Disenchant, Death recap, Upgrade finder, Jewel finders, the zone cheat card, Get a build, jewel sockets on the tree map, the instant price card, listing quality, mod tiers, unidentified gamble, Divine Font versions and Save diagnostics, each with a link to where it is. Text follows the game you play. A **?** at the top right of every tab opens its part of Help.
- **All tab: more panels and ready-made layouts** (PoE1 and PoE2): Edit layout → Add panel now also offers Pace log, Lab trials, Bench recipes, Map mods, Farming, Loot split, Boss readiness, Price alerts, Divine re-roll and Bulk sell (PoE1-only ones are hidden while you play PoE2). **Ready-made layout** puts in a Levelling, Mapping or **Trader** layout (trades, price alerts, Market search, Market, Bulk sell). New installs start with the new Levelling and Mapping defaults, made separately for PoE1 and PoE2; your own layouts stay as they are (Reset layout or Ready-made layout to try the new ones).
- **Get a build** (Build → Get a build, PoE1 and PoE2): import box, build sites for the game you play (PoE2: poe.ninja PoE2 builds, Maxroll PoE2, Mobalytics PoE2, pobb.in) and a link to friends' builds. The Build panel (All tab, overlay, in game) shows the same sites when you have no builds yet, and a new import button beside **Build** opens the import box with the sites under it. Help and the setup guide show the active game's sites.
- **Jewels on the passive tree map** (PoE1 and PoE2): jewel sockets are bigger and easy to spot at any zoom, filled in the jewel's colour (unique, rare, magic, cluster) and numbered with the jewel's name next to them; empty sockets are hollow, and the sockets that take cluster jewels are six-sided. Hover a socket for the jewel and its mods. A small inset (gem button, top right) shows the whole tree with each jewel's number and the part you're looking at (click it to jump there), plus the list of jewels in the build (click one to zoom to it; jewels inside cluster jewels are listed too). Jewels are read from the build file. **Tree art**: the PoE1 passive tree now has the game's own background and group art behind the nodes, loaded from your Path of Building copy on your PC (nothing is bundled; picture button to turn it off). PoE2 (art in a format we can't read yet) and the atlas tree get a drawn backdrop with soft group shapes instead.
- **Death recap card** (PoE1 and PoE2): when your character dies (read from Client.txt), a small card over the game says where you died, deaths in this map (and how long you'd been in it) and this session, and, if you price checked the map within half an hour before opening it, which of its mods were marked dangerous for your build. A tip when deaths pile up. Goes away after 40 seconds or when you go back into a map; Shift+Space to move or hide it. Off switch at the bottom of This session. Nothing is sent anywhere. Idea from woke-poe-trade (MIT), our own rewrite.
- **Divine Font versions** (price check, PoE1): checking a skill gem (or one of its transfigured versions) shows every version the Labyrinth's Divine Font can turn it into, with poe.ninja prices at the same level and quality (level 1 price, marked, when poe.ninja has none), dearest first, and how much the best one is worth over the normal gem. Idea from woke-poe-trade (MIT), our own rewrite.
- **Unidentified unique gamble** (price check, PoE1 and PoE2): an unidentified unique now lists every unique it can be with its poe.ninja price (dearest first) and a line *If you identify it: worst / average / best*. The average treats each unique on the base as equally likely, because GGG publishes no drop weights. Idea from woke-poe-trade (MIT), our own rewrite.
- **Disenchant** (Profit → Disenchant, PoE1): every unique ranked by Thaumaturgic Dust per chaos at poe.ninja's cheapest price, so you can see which cheap uniques are worth buying or keeping for Kingsmarch disenchanting. Set item level, quality and influences/corruption implicits (kept on this PC); search by name or base. Same dust sum as the price check's dust line. Idea from the Codex of [Vlad-Linnik's loot filter fork](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) (MIT), our own rewrite with prices.
- **Div cards** (Profit → Div cards, PoE1): every divination card with its set size and reward, the poe.ninja card price, what a full set costs and what the reward is worth, sorted by best flip (reward − set cost). Search by card or reward. Rewards with conditions (corrupted, links, item level) show ≈, random rewards aren't priced. Card list in `renderer/public/data/div-cards.json` (`tools/gen-div-cards.mjs`). Drop weights and drop places are left out until their data source's licence is checked. Idea from the Codex of [Vlad-Linnik's loot filter fork](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) (MIT), our own rewrite with prices.
- **Divine re-roll odds** (Craft → Divine re-roll, PoE1 and PoE2): paste an item copied with Ctrl+Alt+C, tick the lines you care about and slide each to the value you want (at least / at most; two-value lines like "Adds X to Y" by each value or their average). Shows the chance per Divine Orb, divines on average, divines to be N % sure, the chance with the divines you have, and the cost at today's poe.ninja Divine price. More than one line: all of them, any one, or at least N. Fractured mods are locked, implicits and enchants ignored, corrupted and mirrored items flagged. In PoE2 the Craft tab now shows with only this part. Idea from the Codex of [Vlad-Linnik's loot filter fork](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) (MIT), our own rewrite.
- **Loot filter editor** (Ctrl+Shift+F on an item, PoE1 and PoE2): shows which rule of your filter catches the item (shown or hidden, its look, the file line, its NeverSink tier) and earlier rules that may catch it depending on area level or mods the item text doesn't show. **Hide** it, **Show** it again, or move it to another tier of the same kind from your filter (filters without tiers get Top / High / Mid / Low looks), for this rarity or any rarity of the base. **Undo** takes back the newest edit; each edit can be removed. Your filter is never changed: edits go at the top of *your filter + Orbhoarder.filter* (the loot filter add-on), written straight away; reload the filter in game. Pick your filter in Settings → Loot filter; hotkey in Settings → Hotkeys. Ideas from [Vlad-Linnik's loot filter fork](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) and woke-poe-trade (both MIT), written fresh.
- **Loot filter editor: edit the rule itself**: on the loot filter card, **Edit this rule** switches the rule that catches the item between Show and Hide and changes its look (style lines, or the look of another tier in one click) for everything it catches. The change goes into the add-on's copy of your filter; your own file is still never changed. A rule edit finds its rule by its text, so it follows the rule when a filter update moves it, and is skipped (with a note) when the rule is gone. Mod rules no longer show as "may catch it" for currency, cards and gems.
- **Mod tiers in price check**: hover a stat line (no need to turn on **Mods**) to see every tier of that mod for the item's base (best first), with the value range and the item level each tier needs. The item's own tier is marked and tiers its item level can't roll are greyed. Works in PoE1 and PoE2 (needs the advanced copy the overlay already uses). Idea from woke-poe-trade (MIT), our own rewrite; tier data from the game files via RePoE
- **Instant price card**: the price check key on currency, divination cards, fragments, scarabs, essences, captured beasts and other exchange items now shows a small poe.ninja card right beside the item instead of the window: price each (cheap items read as how many a chaos or exalted buys), what your stack and a full stack are worth, the 7-day change (click it for poe.ninja), and a yellow warning when poe.ninja's price looks fake (jumped 5× in a day, or 3× after days with no price). No trade search runs. Press the key again on the same item, or hold Ctrl, move onto the card and click **Live offers**, for the window with live offers; **Details** opens the window without a search. Works in PoE1 and PoE2 (exalted or chaos, your pick). Turn it off in Settings → Price check → Instant price card. The first check after starting the app still opens the window while prices load. Idea from [woke-poe-trade](https://github.com/guybnd/woke-poe-trade) (MIT), written fresh for Orbhoarder.
- **Jewel finders** (Build progress): **Megalomaniac** suggests cluster notables that fit your main skill (from its gems and saved PoB stats) or finds any by name or effect; **Watcher's Eye** lists the mods for the auras your build runs; **Forbidden pair** lists your class's ascendancy notables you don't have yet and opens Forbidden Flame / Flesh with that notable, or prices the pair (two trade searches). Pick up to 3, then **Trade** opens the search (online, cheapest first; "any 2" works too). PoE2: Megalomaniac (Diamond) by notable name. Searches only run when you click. Idea from woke-poe-trade (MIT). (#386)
- **Price check listings, better sorted and marked** (PoE1 and PoE2): listings are sorted by real value at the poe.ninja divine rate instead of the trade site's own rate (click **Price** for the site's order); a listing far under the ones above it, or a whisper-only one far under the instant buyouts, is dimmed with **bait?**; **Low ≈ High** from the cheapest loaded listings; a currency chip shows any / chaos (PoE2: your base currency) / divine only with "N of M"; **Listed** is green under an hour, yellow over a day, grey over a week; a seller with more than one row gets a small person icon with their row count, and hovering one of their rows lights up the others (the trade list already folds the same seller at the same price into one ×N row). All from the listings already loaded, no extra trade searches. Idea from [woke-poe-trade](https://github.com/guybnd/woke-poe-trade) (MIT), rewritten.
- **Cheat sheet on zone entry**: entering Delve, Heist (Rogue Harbour and jobs), the Temple of Atzoatl, the Labyrinth or the Sanctum shows the matching cheat sheet as a small card over the game (PoE2: the ascendancy trials sheet in the Trial of the Sekhemas / Chaos). It goes away when you leave; Shift+Space to move or hide it for that visit. Off switch and a **Preview card** button (shows that sheet's card over the game right away) at the bottom of any cheat sheet. It no longer vanishes when settings are saved in the Orbhoarder window, and sits on top of other cards. New **Temple** and **Lab** cheat sheets. (#382, #388)
- **Upgrade finder** (Build progress, replaces Next upgrades): every gear slot you haven't ticked, the build's item vs your character in Path of Building (DPS / eHP), ranked by gain per chaos (PoE2: exalted). Uniques priced from poe.ninja; rares and magic get **Price** on click (median of the 10 cheapest similar trade listings, normal rate limit, nothing in the background). Works in PoE1 and PoE2; rare **Price** in Market → Shopping now works in PoE2 too. (#381)
- **Loot split** (Profit → Loot split, overlay and Orbhoarder window): type a drop's value (div, chaos or in PoE2 exalted) and who was in the party, with a bigger share for whoever did more; each person's share in whole chaos/exalted plus divines, adding up to the drop exactly. **Copy split** puts one line on the clipboard to paste in party chat; nothing is typed into the game. The party list stays on this PC (#379)
- **Save diagnostics** (Settings → Tools): one .zip with the app log, system info, health check and settings to attach to a bug report. Windows user name, account / player / character names, sign-in tokens, the phone key, LAN and e-mail addresses are taken out first; nothing is sent, you pick where it's saved

- **Upgrade finder trade searches**: each slot now has two trade site buttons built from the build's item: the magnifier opens that base with at least the item's mods, the arrow any base of the same kind with at least those mods (uniques: any copy / at least the build's rolls). Same searches as Build → Gear → Trade / Upgrade; PoE2 opens trade2.
- **Jewel finders in Craft** (PoE1): Craft → Jewel finders, next to Timeless jewels. Still in Build progress too (and there only in PoE2, where Craft is hidden).

### Changed
- **Fewer hotkeys: one Check key and one Scan key** (PoE1 and PoE2): Ctrl+D is now the Check key. Gear, currency and gems get the price card as before; PoE1 maps, contracts, blueprints, invitations, charts and logbooks get the map check, with the price one click away. Every card has an **Open as…** switch for price check, map check, loot filter rule, friends' board post, wiki, poedb, Craft of Exile (PoE1) and find similar in stash, so those need no key. A new optional **Scan** key reads a hovered map / waystone's mods, or else the essence monster (Windows). Settings → Hotkeys is regrouped (Check, Scan, Panels, a collapsed Direct shortcuts section); keys you already set are kept and still work. New installs no longer get Ctrl+Shift+F for the loot filter. Wiki and poedb open the PoE2 sites in PoE2.
- **One name per panel**: the overlay menu, Settings → Panels and Hotkeys, the setup guide, Edit layout, the tour and Help now use the same panel names (Levelling guide, Build, Market, …), and the overlay menu lists panels in the order of the window's tabs. The tour and the setup guide's first page now say which game they are set up for, with PoE2 text where PoE2 differs.
- **Div cards** (Profit, PoE1): the tab now says its card prices are what Currency Exchange trades went through at (poe.ninja), and that the asking price in the in-game exchange can be higher, so check it before buying a set.
- **Tabs tidied up (app review)**: **Profit** now shows in PoE2 too (Currency counter, with its own list per game and counted in ex; the Market bar's wallet works in PoE2). Profit holds the currency tools (Currency counter, Gems, Div cards, Disenchant; PoE2: Currency counter only, no Div cards). **Loot split** moved to **Mapping → Loot split** and **Farming** has one home on Mapping (the Profit panel over the game still has both). **Crafting costs** moved to **Craft → Crafting costs**. The league planners **Viscera**, **Temple** and **Wombgifts** joined the Thread planner, Challenges, checklist and recap under **Reference → League** (was Tracking). **Bench recipes** are also a Levelling sub-tab.
- **Settings in five groups, with search** (Orbhoarder window and Shift+Space → Settings, PoE1 and PoE2): Game and builds · Look and panels · Checks over the game · Alerts and chat · Tools and about. Type in **Search settings** to find any option by the words on its page (Enter opens the first match). Settings → Maps links to Mapping → Map mods (the same list).
- The Path of Building (PoE2) card says it's now Orbhoarder's own fork of PoB for PoE2 (its window looks like the official PoE2 one, not PoE1's).
- **Path of Building for PoE2 now comes from our own fork** (Deathloom/PathOfBuilding-PoE2): same PoB-PoE2 0.23.1 (plus upstream's newer SimpleGraphic 2.5.6 files), with Orbhoarder's build tools files (build impact, build sharing, HeadlessWrapper.lua) shipped in its own file list instead of copied in from the PoE1 PoB fork. Existing PoE2 installs update once when PoB (PoE2) next opens.
- Path of Building (PoE1) moves to the PoB fork release c5ffa6f (PoB 2.69.0 + the headless servers report their capabilities on start; PoE2 build tools unchanged) (#377)
- **Price check data** refreshed from the trade site for PoE1 3.30.0e: legacy and league uniques, map and other stat lines and exchange tags that the last upstream data update dropped are back, so more items price check (#378).

### Fixed
- **Map scan and essence scan work out of the box** (PoE1 and PoE2): the screen-reading (OCR) files now come with Orbhoarder, so there's nothing to download or put in a folder. Only the Heist gem search still needs its own image file.
- **Drop info** now shows for every unique the wiki lists (e.g. Balefire): uniques without their own drop level use their base's, PoE2 Runemastered/Runeforged bases included.
- **PoE2 mode reads PoE2's own game log**: following your character, zones, the death recap and session tracking now always read PoE2's Client.txt in PoE2 mode, never PoE1's. Settings → General has separate Client.txt and game config paths for PoE2 (shown while PoE2 is active; a PoE2 path in the old shared setting moves over once). PoE2's log is now also found when the game was already running before the switch, in Steam libraries on other drives, and in an install folder with another name (by its "Path of Exile 2" window). Each game keeps its own read position, so switching games doesn't skip lines.
## [1.0.101] - 2026-11-29

**In short:** a new **Web tab** puts poe.ninja (stash tracker, builds, economy) inside the Orbhoarder window, and the PoE2 Build tab and Levelling panel no longer fail with "cannot open HeadlessWrapper.lua"; existing installs fix themselves.

### Added
- **Web tab** (Orbhoarder window): poe.ninja inside the window, with buttons for its **Stash tracker** (PoE1), **Builds**, **Economy** and **Account**; follows PoE1/PoE2. Sign in to poe.ninja there (through GGG's own sign-in page). Its own session, kept signed in; Orbhoarder never reads the page, its cookies or your stash, and links to other sites open in your browser.

### Fixed
- **PoE2 Build tab and Levelling panel**: "Path of Building exited (code 1): cannot open HeadlessWrapper.lua". Path of Building (PoE2)'s download left out a file Orbhoarder's build tools need; Orbhoarder now adds it (hash-checked) the next time you play PoE2, so existing installs fix themselves.

## [1.0.100] - 2026-11-29

**In short:** Orbhoarder now does nearly everything for Path of Exile 2 that it does for PoE1. Prices from poe.ninja in exalted (price check, Market, watchlist, price alerts, Shopping, Sell and Bulk sell, Farming), the PoE2 trade site in Trade and Market search, the friends' board per game, the trade companion and This session, a PoE2 campaign guide that follows your zones, the loot filter add-on, PoE2 cheat sheets, and the official Path of Building for PoE2 built in: Build tab, build impact in the price check, Boss readiness, build sharing with friends, Shopping from your build and waystone warnings. PoE1 works as before. Details per part below.

### Added (PoE2 wave 5): Closing the PoE2 build tool gaps
- **Build sharing in PoE2** (Friends → Build sharing, Build panel ⋯): Pull / Push / Sync now and "What changed" for your Path of Building (PoE2) builds. Same GitHub sign-in and repos as PoE1, in their own `poe2` folder, so PoE1 and PoE2 builds never mix; the first time it takes your PoE1 sharing settings. Orbhoarder adds the PoB fork's sync files (hash-checked) to its Path of Building (PoE2). PoB-PoE2 saves builds into its build folder, but only your own folder is uploaded: **Move into my folder** moves them there (nothing overwritten). This also makes the friends' board work again while playing PoE2.
- **Follows your PoE2 character**: like PoE1, the character levelling up in Client.txt picks the build you used with it last (PoE2 characters remember PoE2 builds). No pathofexile.com character data, same as PoE1 (GGG's rules).
- **Shopping from your PoE2 build**: Market → Shopping → **From build** adds the build's uniques you haven't ticked as got it, at poe.ninja PoE2 prices. Rares and gems stay manual.
- **Waystone warnings for your build**: price check a waystone; mods on your build's Notes list ("can't run", now with PoE2 waystone mods to tick) and mods that look dangerous for its PoB stats (extra elemental/chaos damage vs your resistances, less max resistances vs over-cap, Elemental Weakness, less recovery for regen/leech builds, less cooldown recovery, ES builds; a guess) are shown in red, with the spoken callout.
- **Trade and Upgrade with stat filters in PoE2** (Build → Gear, HUD): the item's mods as minimums through the PoE2 price check's own filters; Upgrade = any base of the same kind with those mods (uniques: better rolls). Falls back to the base-type search if the item can't be read.
- PoE1 is unchanged.

### Added (P4): Build tools in PoE2
- **Build tab in PoE2**: gear, gems, passive tree and tree map, build picker, loadouts, Compare builds, Manage builds and Notes now work with your Path of Building (PoE2) builds, using PoB-PoE2's own calculations. Orbhoarder adds its small headless helper (from its PoB fork, hash-checked) to the Path of Building (PoE2) it already downloads; builds are read from PoB-PoE2's build folder (Documents\Path of Building (PoE2)\Builds, or the save path set in it).
- **Build impact in the PoE2 price check**: what a weapon, armour piece, ring, amulet, belt, flask or charm does to your build (DPS, life, eHP, resistances), best slot first, like PoE1.
- **Boss readiness in PoE2** (Build → Progress): the PoE2 pinnacle bosses (Arbiter of Ash, Xesht, The King in the Mists, Zarokh, The Trialmaster, uber versions) against rule-of-thumb bars (a guess). Next upgrades shows prices in exalted.
- Gear panel in PoE2: Trade opens the PoE2 trade site (uniques by name, other items by base type, add the mods there); Import opens the build in Path of Building (PoE2).
- Not in PoE2: live character gear (same as PoE1, GGG's rules) and the craft buttons.
- PoE1 is unchanged: same PoB, same folders, same sharing.

### Added (P3): PoE2 campaign guide, loot filter add-on and cheat sheets
- **Campaign guide in PoE2**: acts 1 to 4 and the three interludes, zone by zone (Levelling tab, the overlay guide panel and the in-game guide window). It moves on by itself when you enter the next zone (from Client.txt); arrows and Go to act work by hand. ⋯ menu: optional steps on/off, Twink run (leaves out league-start vendor checks and town trips), whole act. Route text from Exile UI's PoE2 levelling guide (MIT, Lailloken); our own icons and colours, no images copied. The levelling planner and the Lab stay PoE1.
- **Loot filter add-on in PoE2**: Market → Shopping → **Loot filter…** writes "your filter + Orbhoarder.filter" in Documents\My Games\Path of Exile 2 with Show blocks for what's on your Shopping list (uniques by base type; currency, runes, omens and the like by name), then your filter unchanged. Keep it updated and Settings → Loot filter work too; PoE1 and PoE2 keep their own picked filter.
- **Cheat sheets in PoE2**: Reference → Cheat sheets (and the Cheat sheets panel) show PoE2 sheets: Ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss, Waystones and atlas. Our own short text.
- PoE1 is unchanged: its guide, planner, filter add-on and sheets work as before.

### Added (P2): Market tab in PoE2
- The Market tab and Market panel now work with Path of Exile 2, priced from poe.ninja's PoE2 lists in **exalted** (big values in divines): All prices (rising, falling, outlook, PoE2 groups), Watched items with their week of prices and % alerts, the divine ratio chip (exalted per divine), Sell list and Bulk sell (type Exchange ratios like 12ex, 8/div or 40:3; WTS lines and ~price notes in exalted).
- PoE2 **Shopping**: add what you want by hand (or From build, see wave 5): price now, a week of prices and "Rising: buy soon" / "Falling: can wait".
- **Price alerts** (above / below a price) work for PoE2 items, in exalted or divine; they are checked when the PoE2 price lists are downloaded anyway, no extra requests. PoE1 and PoE2 alerts never mix.
- Market search shows poe.ninja prices for PoE2 items too.
- PoE1 is unchanged: still chaos, the same lists and the same alerts.

### Added (P2): Farming and League recap in PoE2
- Mapping → **Farming** shows in PoE2: profit per map and per hour by strategy, the weekly card and the profit-drop nudge, from the waystones This session tracked, in exalted. This session gets **+1 div** in PoE2 too (exalted per divine from poe.ninja).
- Reference → Tracking shows the **League recap** in PoE2 (maps, hours, profit in exalted, best strategy, trades); characters, the league checklist and challenges stay PoE1.

### Added (B3): Path of Building for PoE2 (PoB lite)
- Settings → Path of Building → **Path of Building (PoE2)**: **Open** starts the official Path of Building for PoE2 (v0.23.1). Orbhoarder downloads it once (about 420 MB, hash-checked) the first time you open it and keeps it on that release; a newer release comes with an Orbhoarder update. Also in the tray menu, and the Open Path of Building hotkey opens it while you play PoE2.
- Paste a build link (pobb.in, poe.ninja, maxroll.gg, poe2db.tw, pastebin.com, rentry.co) and **Open build**: PoB opens with that build. A pasted PoB code is put on the clipboard for PoB's Import box.
- Your PoE2 builds stay in Documents\Path of Building (PoE2), shared with any PoB for PoE2 you already have.

### Fixed (C1 follow-up): icons for the PoE2 0.5.5 items
- Byrnabas, Eshtera's Path, Safrin's Resolve, Zaida's Longevity, Reverie, Splinter of Lorrata, the Verisiums, Starlit Ore and Lesser Charging Rune now show their icon in the PoE2 price check instead of "?". The icons load from GGG's image server (web.poecdn.com), as for every other item; nothing is bundled. The Road Warrior and Soul Core of Vizoma still have none (GGG's trade data and poe.ninja don't list an image yet).

### Added (B2): quick poe.ninja prices in PoE2
- PoE2 price check shows the poe.ninja price next to the trade listings again: currency, fragments, runes, soul cores, essences, omens, catalysts, liquid emotions, idols, Verisium, lineage gems and uniques (matched by base, so Runemastered and Runeforged bases get their own price), with the 7-day trend and a link to the item on poe.ninja. Prices show in exalted or chaos (your pick in the price check) and switch to divines for big values. Downloaded from poe.ninja only (about 22 small lists, at most every 30 minutes while you price check); nothing is sent.

### Added (P1): Market search in PoE2
- Trade → Search (and the Market search panel) now works with Path of Exile 2: PoE2 item names, the PoE2 trade site (trade2), max price in exalted, divine or chaos, and pasted PoE2 trade links.

### Changed (P1): Trade site tab follows the game
- With Path of Exile 2 active, Trade → Trade site opens the PoE2 trade site (trade2) for your PoE2 league; Home and Bulk exchange go there too. When the game switches, the tab moves to that game's trade site.

### Changed (P1): Friends' board per game
- The friends' board shows only listings for the game you are playing. New listings made while playing Path of Exile 2 are marked PoE2 ("[PoE2]" on GitHub) and can be priced in exalted, divine or chaos. Older listings stay PoE1. Board matches and their notifications are kept per game.

### Fixed (P1): Trade companion and This session in PoE2
- In Path of Exile 2, zone changes are also read from PoE2's "[SCENE] Set Source" log lines, so the trade companion knows who is in your hideout when "Trade accepted" comes. This session's map loot and cost per map are in exalted in PoE2 (no PoE1 divine rate), and the cost per map is kept per game. Trade whispers, the ledger and spoken whisper callouts already worked.

## [1.0.99] - 2026-11-27

### Changed (E3): PoE1 and PoE2 keep their own lists
- The trade ledger, This session and the last session, farming runs, watched items, the sell list, bulk sell and dismissed price alerts are kept per game. PoE1 keeps everything you have now; PoE2 starts empty. Open panels switch to the other game's lists when the game switches.

### Changed (E2): PoE1-only tabs hidden while playing PoE2
- With Path of Exile 2 active, the Orbhoarder window hides Levelling, Build, Craft, Market and Profit, and the PoE1-only sub-tabs (Mapping → Atlas tree, Map mods, Farming; Trade → Search; Friends → Build sharing; Reference → Cheat sheets, Recipes, Tracking). The same panels don't show in the overlay, in game or on the All tab. Switching back to PoE1 brings everything back where it was; no settings change.

### Added (E1): automatic PoE1 / PoE2 switch, no restart
- Settings → Game is now **Automatic** (the default): Orbhoarder watches both the "Path of Exile" and "Path of Exile 2" windows and follows whichever has focus. League, price check, Client.txt, game config and loot filter switch with it, and the overlay says "Switched to Path of Exile 2". Pick Path of Exile 1 or 2 to stay on one game. Only window titles are used: nothing is read from the game's memory.
- The overlay library's Windows part (electron-overlay-window, MIT) is patched (`main/build/electron-overlay-window+4.1.0.patch`) and rebuilt at install by `main/build/overlay-native.mjs`. If that build isn't there, Orbhoarder falls back to watching one game and relaunches itself (about 2 s) when the other game starts.
- Changing the window title or the game no longer needs a manual restart; Orbhoarder restarts by itself when it has to.

### Fixed (C1): PoE2 0.5.5 items the price check didn't know
- PoE2 price check now knows the 0.5.5 uniques Byrnabas, Eshtera's Path, Safrin's Resolve, Zaida's Longevity, Reverie, The Road Warrior and Splinter of Lorrata, plus Soul Core of Vizoma, Mutated, Corrupted and Founders Verisium, Starlit Ore and Lesser Charging Rune, and 7 new rune and Expedition mods. Exiled Exchange 2 hasn't shipped these yet; they live in `tools/poe2-additions/` and drop out on their own once EE2 has them (`node tools/poe2-additions.mjs` after each EE2 data refresh).

### Added (Q29): League recap card
- Reference → Tracking → **League recap**: one card for a league with what Orbhoarder kept on this PC: dates and days played, characters (level, deaths, campaign time), maps, hours and profit per hour, best farming strategy, most seen mechanic, trades sold/bought and what they sold for, bosses and voidstones ticked in the Checklist, and challenges done. Pick an earlier league in the list; **Copy** gives plain text to paste for friends.

### Added (Q28): spoken callouts (off until you turn them on)
- Settings → **Spoken callouts**: a Windows voice says incoming trade whispers (item and price), fired price alerts, maps you check that have mods bad for your build, and Path of Building crashes or timeouts. Pick the voice, speed and volume, and which callouts you want; Test plays a sample. Only voices installed on this PC are used, so the words never leave it. Nothing is read from the game or sent to it. At most one callout every few seconds, and the same words aren't repeated within 30 seconds.

### Added (Q26): crash and slowness watch
- Settings → Tools → **Speed and crashes**: how long Path of Building took to start and answer, how fast the trade site answered, and PoB crashes, over the last 7 days, with a fix hint when something is off (antivirus slowing PoB's start, PoB desktop app using the CPU, a slow trade site). Kept on this PC only (apt-data/health-watch.json); nothing is sent anywhere.
- A PoB crash, a PoB answer that times out or a very slow one shows a short notice over the game, at most once per kind every 30 minutes. Turn it off on the same page.

### Added (Q22): what changed in a friend's build after a Pull
- Build sharing (Build panel → ⋯ → Build sharing) lists the friends' builds that the last Pulls changed. **What changed** shows the difference from your previous copy: stats (old → new), gear, gems and passives. Works for Pulls started in Orbhoarder (also the automatic one at start); the last 30 changes are kept, **Clear** forgets them.

### Added (Q23): friends' board matches
- The friends' board marks friends' listings that match what you want (the Shopping list's uniques and gems, your Wanted listings) or what friends want that you give or sell, with a **For you** filter.
- Once you have used the board, Orbhoarder checks it every 15 minutes and sends one Windows notification per new match. Untick **Tell me about new matches** at the bottom of the board to stop it.

### Added (Q21): Boss readiness card
- Build → Progress (and the Build progress panel) has a **Boss readiness** card: for each pinnacle boss (Exarch, Eater, Maven, Shaper, Elder, Uber Elder, Sirus, Venarius; **Uber** switch for the uber versions) it says **Ready**, **Close** or **Not yet** from your build's DPS, resistances, chaos resistance and the biggest hit you survive of that boss's main damage types, with two or three lines on the fight. Click a boss for the numbers. Stats are the ones Path of Building saved in the build file (save in PoB, then ↻). Bosses ticked in Reference → Tracking → Checklist get a ✓. The bars are rules of thumb, not GGG numbers.

## [1.0.98] - 2026-11-27

### Added (layout follow-up): pin the friends' board, Market search and Build progress in game
- Settings → Panels → Show while playing now lists **Friends' trade board**, **Market search** and **Build progress** too. Pinned, the board and Market search open and close with their usual hotkeys; Build progress gets an optional hotkey in Settings → Hotkeys (unpinned, it opens Build → Progress in the window). Like other pinned panels, typing in them needs Shift+Space first.

### Added (layout follow-up): Map mods on the Mapping tab
- Mapping → **Map mods**: the map mod list from Settings → Maps (colour mods, Warn for my PoB build) right next to the atlas tree and This session, with its own Save.

### Changed (layout 6): Settings → Panels follows the tabs; help buttons in About
- Settings → Panels → Where panels show lists the panels in the order of the window's tabs, says which tab each one lives on, and now has the All tab switch for **Market search** and **Build progress** too. The in-game (pinned) list uses the same order.
- **Help**, **What's new**, **Take the tour** and **Run setup guide** moved from the bottom of the Orbhoarder window's Settings to Settings → **About** (a **Help and tour** button at the bottom takes you there).

### Changed (layout 5): Mapping tab, Lab in Levelling, new tab order
- The Orbhoarder window's tabs are now named after what you are doing: **All, Levelling, Mapping, Build, Craft, Market, Profit, Trade, Friends, Reference, Settings** (11 instead of 12).
- **Mapping** (new): Atlas tree, This session and Farming. It replaces the Atlas tab.
- **Levelling** now has **Guide** and **Lab**; the Lab tab is gone. The Lab page still stays open once loaded, and the guide's Lab button opens it.
- **Build** has a **Progress** part (Build progress was only an All tab panel).
- **Farming** moved from Market to the Profit panel (and the Mapping tab). Market keeps Watched, All prices, Shopping, Sell list, Bulk sell.
- A window left on an old tab opens in its new place; hotkeys of panels that aren't shown go there too. The tour and Help follow the new tabs.

### Changed (layout 4): Trade and Friends tabs
- The Trades, Board and Trade site tabs are now two: **Trade** (Whispers and ledger, **Search**, Trade site) and **Friends** (the friends' trade board and **Build sharing**). Market search finally has a place in the window (it was only a panel). The trade site still stays signed in and keeps its page once opened, and trade links from the price check or Market search still open it. Your old tab opens in its new place. Build sharing is still in the Build panel's ⋯ menu too; the phone link stays in Settings → Tools.

### Changed (layout 3): Profit tab; Money tools is now Profit
- New **Profit** tab in the Orbhoarder window, and the Money tools panel (overlay, in game, All tab) is renamed **Profit**: Gems, Crafting costs, Currency counter, Viscera, Temple, Wombgifts. **Gems** is the Market → Gems tool (profit per slot-day, Levelling now list); the older, simpler Gem levelling list is gone, so there is one gem-profit tool. **Gems** and **Crafting** are no longer Market tabs (Market keeps Watched, All prices, Shopping, Sell list, Bulk sell, Farming). The Money tools hotkey opens Profit.

### Changed (layout 2): Reference tab in the Orbhoarder window
- New **Reference** tab with four parts: **Cheat sheets** (league mechanics), **Recipes** (vendor and bench recipes), **Tracking** (Thread planner, Challenges, league checklist) and **Help**. It replaces the Help tab; Cheat sheets had no tab before (only a panel). The Cheat sheets panel in the overlay, in game and on the All tab is unchanged. If the window was on Help, it opens on Reference → Help; the overlay's Help button and the Cheat sheets hotkey go there too.

### Fixed (layout 1): Loot filter page in the Orbhoarder window's Settings
- The Orbhoarder window's Settings now has the Loot filter page (it was only in the overlay's Settings), and its pages are in the same order and groups as the overlay's: Hotkeys, Chat | General, Appearance, Panels | Price check, Maps, Item check, Loot filter, Path of Building | Tools, Debug, About.

### Added (Q27): first-run tour of the Orbhoarder window
- On a new install, once the setup guide closes, a one-minute tour points at each tab of the Orbhoarder window in turn (All, Build, Levelling, Atlas, Trades, Board, Market, Trade site, Help, Settings, Bug / Idea), opens it and says what it is for, then ends with the in-game price check and overlay hotkeys. Arrow keys move through it, Esc ends it. Existing installs don't get it by itself: Settings → **Take the tour** runs it any time. It loads only when it opens, so windows don't get bigger.

### Added (Q25): text size slider and colour-blind-safe colours
- Settings → Appearance: a Text size slider (12–24 px) that previews straight away and scales the overlay, the in-game panels and the Orbhoarder window, and a "Colour-blind-safe colours" switch that turns every green/red (good/bad, price up/down, warnings) into blue/orange for red-green colour blindness.

### Changed (S3): Market history watchlist kept small
- You can watch up to 50 items (the star says so when the list is full). Recorded prices older than 14 days keep one point a day; the last 14 days stay hourly. Prices are now saved once per refresh instead of once per item, and if saving ever fails the Market history panel says so instead of losing history silently.

### Changed (S7): price check for twice-corrupted items
- A twice-corrupted item is now compared with twice-corrupted items only (before, once-corrupted ones were mixed in). Clicking the corrupted label cycles Twice corrupted → Corrupted → Not corrupted. Atlas Drops % on maps and Heist Contract/Blueprint enchants were already preselected.

### Performance (S4): lighter windows, round 2
- The panel bodies (Build, Levelling, Trades, Trade board, Market history, Market overview, Market search, This session, Cheat sheets, Money tools, Craft, Help) load the first time they are shown instead of with every window, the phone QR code library loads when a QR code is shown, and the price check cache and the fade animations no longer need two extra libraries. Every window starts with about a third less code (main bundle 1,423 kB → 948 kB, CSS 204 kB → 177 kB). The first time a panel opens it may take a frame or two longer.

### Fixed (S5): other windows after renaming or deleting a build
- Renaming, moving, copying or deleting a build in Build manager now updates the build list, tree, tree map and gems in your other windows (overlay, desktop, HUD) too; before, they could keep showing the old build until you switched. New automatic checks cover which changes reach every window.

### Changed (S6): features your Path of Building can't do yet
- Orbhoarder now reads what its Path of Building copy can do when it starts. A feature that copy doesn't have yet is hidden (Craft → Timeless → Find seeds) or explained ("Your Path of Building is older than this feature…") instead of showing an error. Older copies are treated as the 22 Nov 2026 version.

### Security (F2b): phone key encrypted
- The phone link key is now kept with Windows' own encryption for your Windows user (it used to be a plain text file in the config folder). Your phone's saved link keeps working: the old file is moved over and deleted on the next start with phone access on.
- The Build checks on GitHub now also pin the upload/download steps to exact versions. Nothing changes in the app.

### Performance (F3): lighter windows
- The chart library (price check trend line, Market history sparklines) loads the first time a chart is shown instead of with every window: each panel and window starts with about a quarter less code to load (2.4 MB → 1.9 MB).

### Fixed (#287): ready-made atlas tree took other content's notables
- Picking **Threads** no longer takes "Threads are more likely to be of type …" notables (Dextral / Sinistral Threads) set to a type you didn't pick (e.g. Ultimatum): they're only taken, with your type chosen, when one of their options is a content you picked. "Cannot be of type" ones rule out a type you didn't pick.
- A notable that works inside another content (Trialmaster's Boon is Ultimatum even when it rewards Divination cards; Faith in Arms is Mercenaries) is only taken when that content is picked. Each stat line counts as the content it names first.

### Added: patch notes link and alert
- **Patch notes** link in Cheat sheets, Settings and What's new opens GGG's newest PC patch notes. When new notes (or a hotfix) are posted, Orbhoarder shows a Windows notification (click to read) and a yellow dot on the link until you open them. It reads GGG's public Patch Notes forum page every 30 minutes while it runs; turn it off in Settings → General. PoE1 only.

### Tests (Q1): data guards
- The automatic checks now fail if price check loses our added exchange items (Frayed Thread, Engineer's Orbs, the new Exalted Orbs, shards, Breach Blessings and others), if the atlas tree loses its 3.30.0c notables, or if the Threads cheat sheet or vendor recipes go missing. Nothing changes in the app.

### Performance (F4): even lighter windows
- Each panel and window starts with about a sixth less code to load (1.9 MB → 1.6 MB): the Atlas tree loads the first time you open it, and unused leftovers are gone. Nothing else changes.

### Performance (F4): one price download for all windows
- The poe.ninja price list (several MB) is now downloaded once and shared by the price check, Money tools, Market overview and Market history for up to 10 minutes, instead of each window downloading it on its own. Same prices, less waiting and less data.

### Performance (F4b): lighter windows, part 2
- Windows start with a little less code again (1.57 MB → 1.43 MB): the build panel's Gems, Tree, Tree map and Compare and the quest-gem data load the first time you open them, and the Lab and build-sync clocks rest while their window is hidden. Nothing else changes.

### Added (Q3): Thread planner
- **Cheat sheets → Thread planner**: pick a Thread (Abyss … Ultimatum) and how many you use (1–8) to see the guaranteed Thread mods, the 3 / 6 / 8 bonus you get and the next one, area-level notes, the cost per map at poe.ninja prices (chaos and divine, from the price list the app already downloads) and the atlas notables that help that Thread. The Map mechanics sheet and the planner now read the same Thread facts.

### Performance (F4c): lighter windows, part 3
- Windows start with a little less code again (1.44 MB → 1.35 MB): the campaign route, the campaign guide and the levelling planner load the first time one of them is shown; the level recorder waits for the route instead of needing it at start. If the route or the quest-gem data fails to load, it is tried once more; the guide then says "Couldn't load this panel" with a **Retry** button, and opening the panel again tries again, instead of staying empty. The levelling planner works without the route (act 1, no guide points). Nothing else changes.

### Added (Q2): Challenges
- **Cheat sheets → Challenges**: all 40 Covens of Umbra challenges with their steps, a tip and a link to the cheat sheet that helps (Vendor recipes, Thread planner, Map mechanics, Covens, Endgame bosses, Checklist). Tick challenges and steps yourself (x/40); saved on this PC per league, so a new league starts empty. Nothing is read from your account.

### Added (Q4): map check warns for your PoB build
- With a Path of Building build active, the map check marks mods dangerous for that build (red edge and hammer; hover for why: thorns/reflect for melee, no regen or less recovery for regen/leech builds, less max res when your over-cap is low, curses unless you're curse immune, ailment avoidance for ignite/poison builds, …) and greys mods that don't affect it, using the stats PoB saved in the build file; your own colours stay, **?** shows the legend, Settings → Maps → Warn for my PoB build turns it off. Mods dangerous for every build (more monster damage or crit, penetration, poison on hit, …) are never greyed. Security: reading a build file (map check, Compare builds) now checks the real path, so a link inside your builds folder can't point to a file outside it.

### Changed: Beasts / Syndicate atlas trees take Thread type notables
- Ready-made atlas tree: picking **Beasts** or **Syndicate** now also takes Sinistral Threads (set to Bestiary / Betrayal) and Unthreaded (ruling out another type), which were missed before.

### Added (Q5): Fate reward values
- **Cheat sheets → Covens → Fate reward values**: the Fate reward types with their poe.ninja price per item (from the price list the app already downloads), dearest first with a star, and how many copies of a Fate pay (2 for the single Divine Orb / Orb of Annulment outcomes, otherwise 1 or 3). Counts GGG hasn't stated are said so; random drops show no price. Closed until you open it.

### Added (Q6): price alerts on your phone
- **Market → Watched / Shopping → ⋯ → Price alert above / below…**: pick a price in chaos or divine; when Orbhoarder's normal poe.ninja refresh crosses it, a phone connected with the QR link (Settings → Tools) shows the alert at the top of the page, otherwise (or if the phone doesn't confirm within a few seconds, e.g. it's locked) you get a Windows notification. Prices are only checked when Orbhoarder refreshes them anyway (about every half hour while the price check, Market or Money tools is in use), so with nothing like that open no alert fires. Each alert fires once per crossing (at most once an hour); add and remove alerts on the PC, the phone can only dismiss them. No extra downloads, nothing leaves your PC except to your own phone. Security: a connected phone can no longer become the window that gets the price check's item text (it could take over the next price check); connections that stop answering (a locked phone) are closed after about a minute.

### Added (Q8): deaths and pace log
- **Levelling → Pace**: each character you follow from level 2 is saved as a run (act splits, your level and deaths per act, levels per hour of campaign time; Client.txt has no experience numbers, so it's levels per hour, not XP/h) and compared with your best or last earlier start (⋯ to pick another or forget a run; **?** explains the numbers). Only your own character's deaths count. Up to 10 runs (newest, and always your best) are kept on this PC only; Rebuild from game log fills in older characters (the last 20 characters the planner keeps). A character deleted and made again with the same name starts a new run. Security: a connected phone can no longer take the lines written while Orbhoarder was closed (the PC then missed those levels, deaths and splits), and reading the whole game log runs once at a time instead of once per request.

### Added (Q10): loot filter add-on
- **Market → Shopping → ⋯ → Make loot filter add-on…**: pick your loot filter (a .filter file in Documents\My Games\Path of Exile) and Orbhoarder writes a new file next to it, "your filter + Orbhoarder.filter": big, highlighted Show blocks for what the list still needs (uniques by base type, the rares' bases with every drop of that base highlighted, gems in PoE1; transfigured gems as their normal gem; names the app's item data doesn't know are left out, because the game won't load a filter with an unknown name), then your filter copied unchanged; pick it in game under Options → UI → Item filter. Your own filter file is never changed; make it again when the list changes. Security: only on the PC (not from a phone), only .filter files directly in that folder (links leading outside it are refused), at most 8 MB, and the only file ever written is the "+ Orbhoarder" one (a file of that name that Orbhoarder didn't make is left alone).

### Added (Q7): Lab helper while levelling
- **Levelling → Next steps → Labyrinth**: a checklist of the 12 Labyrinth trials (6 Normal, 3 Cruel, 3 Merciless), per character, ticked from your local Client.txt (a trial-completed message in that zone, or entering that lab) or by hand; labs done count from Izaro's "Triumphant at last" or entering a higher lab, or can be typed in; plus the next lab and the ascendancy notables your Path of Building levelling tree adds (not taken yet; PoB sets no order, so none is claimed). Replaces the "Ascendancy in this tree" box. The campaign guide ticks trials it knows are done, and in the Orbhoarder window its lab banner lists those notables too.

### Added (Q9): bench recipe checklist
- **Cheat sheets → Bench recipes**: the crafting bench recipes on the campaign route, by act and zone (the same places the campaign guide shows), with the next one ahead of the guide's step and a count of unticked ones in zones you're past. Click a recipe in the guide's "crafting recipe" line to tick it there; ticked ones are crossed out in both. Ticks are by hand (the game log doesn't say when you pick one up) and account-wide on this PC, like recipe unlocks in game.

### Security: Dependabot version updates
- `.github/dependabot.yml`: weekly update PRs (Mondays) for main and renderer npm packages and the pinned GitHub Actions, all to **dev**; minor and patch bumps grouped, at most 3 open per folder. Nothing changes in the app.

### Tidy-up (S8): fewer background timers, less dead code
- Market history (Farming) and price alerts stop their 30 s / 60 s refresh while their window is hidden and catch up when it is shown again. A stray Python package file was removed from the source and unused leftovers are gone. Nothing else changes.

### Security (S1): phone access is an allow-list
- A phone or other device may now only send the overlay requests that are listed as allowed; anything new or unlisted is refused (it used to be allowed unless listed as refused). Phone panels work as before. A test now fails if an overlay request is added without deciding whether phones may send it.

### Security (S2): Path of Building 2.69.0 with the open-request hardening
- Path of Building moves to the fork's 2.69.0 release (upstream 2.69.0: loadout manager, item type icons, 3.30 Imbue gems, Viscera, Wickerman and Covetous Dark fixes). It also brings PoB fork #44: when Orbhoarder asks PoB to open a build, PoB now only opens local drive paths to real PoB build files (no network share paths). Update in PoB works as before. (#309)

### Added (A1): PoE2 game data
- Orbhoarder now ships the PoE2 item and modifier lists (English) from Exiled Exchange 2, kept separate from the PoE1 lists. Nothing uses them yet: they are the groundwork for PoE2 price check. Credited in the README and LICENSE.

### Security: minimatch fix in the renderer lint tools
- Renderer dev tools: typescript-eslint 8.72.2 → 8.74.0, which moves minimatch 10.2.6 → 11.0.9 (GHSA-g3hv-75wg-m249, moderate, denial of service from crafted glob patterns). Lint only; nothing in the app changes. The same alert in main (electron-builder's build tools) has no fix in electron-builder 26 yet and stays open.

### Added (A2): PoE2 item reader
- Orbhoarder can now read PoE2 items copied with Ctrl+C (the item reader from Exiled Exchange 2, using the PoE2 lists from A1). Not switched on yet: PoE2 price check comes in the next steps. Automatic checks cover bows, armour, charms, gems, waystones and fractured items.

### Added (A3): PoE2 trade search and filters
- The PoE2 price check panel from Exiled Exchange 2 is now in Orbhoarder: trade2 search and bulk exchange, mod filters, rune/soul core editor and listing tooltips, with the same rate-limit handling. Not switched on yet (next step). Until poe.ninja PoE2 prices are added, PoE2 shows trade listings only, no quick price (EE2's own price server is not used).

### Added (A4): PoE2 price check is on
- With Settings → General → Game set to PoE2, the price check hotkey now checks PoE2 items: trade2 search and bulk exchange with filters, like Exiled Exchange 2. The "not ready yet" notice is gone. PoE1 price check is unchanged. Beta: English game client only, no quick poe.ninja price yet, and some item icons show a "?" (we don't ship GGG art). The PoE2 data loads the first time you check a PoE2 item.
- Settings → General → Game is shown again (it was hidden while PoE2 wasn't usable), so you can switch to Path of Exile 2.
- Fixed (1.0.98-beta.13): PoE2 price check stopped at "PoE2 data could not be loaded … could not be cloned".

### Changed (Q24): settings backup asks what to restore
- Settings → Tools → Restore… now shows what's in the file first (date, how many settings and panel data items) and lets you pick: settings and hotkeys, panel data (notes, ticks, watchlist), or both. When the backup has other folders than this PC (game files, Path of Building, builds), this PC's folders are kept unless you untick it, so moving to a new PC or using a friend's setup doesn't break Path of Building.
- Security: a hand-edited backup file can no longer change the settings object's internals (`__proto__` and similar keys are skipped) or replace a setting with a different kind of value.

### Added (Q11): loot filter add-on keeps itself up to date
- After making the add-on (Market → Shopping ⋯ → Make loot filter add-on…), tick **Keep it updated**: Orbhoarder writes it again a few seconds after the Shopping list changes (you tick something as got, or switch builds) while Market → Shopping is open in any window. When everything is ticked, the add-on is just your filter. Reload the filter in game (Options → UI → Item filter) to see changes. The file isn't touched when nothing changed.
- New **Settings → Loot filter** page: pick your filter, turn the automatic update on or off, **Update now**, and see when it was last written. PC only.

### Added (Q17): Build progress panel
- New panel for the All tab (Edit layout → Add panel → Build progress): where you are in the build in one view. Tree: the levelling step, passives taken of this step and the next 3 to take. Gems: the step's gems you have ticked (tick or untick right there). Gear: the build's items with the same "got it" ticks as Build → Gear. One percentage on top. Ticks are shared with Build → Gear, Build → Gems and Levelling, and now update in the same window straight away too.

### Added (Q18): next upgrades in Build progress
- Build progress has a Next upgrades box: click Rank and Path of Building compares each unique of the build you haven't ticked with your character file (Build → Gems → Your character), then shows the 3 with the most gain per chaos (DPS %, plus half the eHP %), with the cheapest poe.ninja price and a Copy button for the in-game market. Up to 8 items, one at a time; rare items aren't ranked (no poe.ninja price).

### Added (Q15): gem profit calculator
- New Market → **Gems** tab: for every skill gem poe.ninja lists, what it costs to buy at its lowest level, what it sells for at max level (same or more quality, not corrupted), how many Gemcutter's Prisms the quality needs, the profit and the **profit per slot-day** (days the gem sits in a spare socket; set the days at the top, Awakened gems count ×3 and Enlighten / Empower / Enhance ×5 as a rough guess). Sorted best first, with a search box. Press **+** on a gem you start levelling: **Levelling now** keeps what you paid, the day count and today's profit. Prices only; nothing is bought or sold for you.

### Added (Q16): bulk sell pricing
- New Market → **Bulk sell** tab for stacks (currency, fragments, essences, divination cards…): add a stack and how many you have, and it shows poe.ninja's price the way bulk is quoted (12 c each, 8 per div, 5 per chaos). Type the ratio the in-game Currency Exchange offers (12c, 0.5 div, 8/div or 40:3) to see which pays more and by how much. **Copy** puts a WTS line for trade chat on the clipboard (at the better price, with the total); **Copy all** does every stack in one line. Nothing is sent for you: paste it yourself.

### Added (Q12): Viscera planner
- Money tools → Viscera: your active build's Wickerman (from its Path of Building file) with what each planned Viscera costs on poe.ninja, cheaper Lesser/Greater versions of the same part, and "farm <boss> with a Fate" when it isn't listed; below, every Viscera from Path of Building 2.69 to search by mod or boss, cheapest first. Boss names come from PoB's data and may differ slightly from the game.

### Added (Q13): Temple planner
- Money tools → Temple: set each Temple of Atzoatl room's tier (or "not in temple") as you see it in game; it lists which room to upgrade next (best rooms first, the one closest to tier 3 first), good rooms you don't have yet, and what your temple is worth as an Itemised Temple from poe.ninja's temple prices (the dearest listing whose tier 3 rooms you all have). What some rooms give is marked (guess). Your temple stays on this PC.

### Added (Q19): weekly farming report and a nudge when profit drops
- Market → Farming now opens with a **Last 7 days** card: maps, hours, profit and profit per hour, the week before for comparison (▲/▼ % per hour), your strategies this week ranked by profit per hour, and a tip when one clearly earns less than another. When the last 5 maps of the strategy you're farming now make at least 30 % less per hour than its earlier maps (last 2 weeks, at least 10 of them), a yellow line says so in Farming and in This session, naming a strategy that did better if there is one. **Not now** hides it until the next day. Uses only the loot you type in This session, as before.

### Added (Q14): Wombgift value
- Money tools → Wombgifts: every Wombgift poe.ninja lists with its sell price. Click one, open it at the Genesis Tree, price check what came out and log what it was worth; after 3 openings of a kind it says Open (your openings are worth more than selling) or Sell. GGG doesn't publish what Wombgifts give, so the answer comes from your own openings (last 30 per kind, kept on this PC; Hiveblood not counted).

### Added (Q20): rare prices in Market → Shopping
- Rare rows have a **Price** button. One click looks up listings like your build's rare on the trade site (the stats the price check picks by default) and shows the median of the 10 cheapest, in chaos or divine; hover for the cheapest and how many were found, click the price to open those listings. Priced rares are added to "Still to buy" (shown with ~). Nothing is searched until you click, it uses the price check's normal rate limits, and a second click within 15 minutes reuses the answer. PoE1 builds only.

### Changed: no automatic tree tracking anywhere
- The passive tree map, the atlas tree map, Levelling → Next steps, Build progress and the ascendancy hints no longer follow the game log or your level. Where you are on a tree is only what you set with the ‹ › « » arrows (Next steps now has them too), and every panel and window shows the same step. A tree you haven't stepped on yet starts at 0; **My level** jumps once to where your level and quest points say you are, without following it afterwards. The atlas's old game-log matching is removed.

### Changed: levelling tree picked by hand
- Levelling → Next steps no longer picks the levelling tree from your level (it could stay on the old tree after you changed trees until you levelled up). Click a tree in the row at the top to use it; the choice is kept per build and shared by every window, and a build starts at its first tree. The "Passives taken" count from the game log is removed.

## [1.0.97] - 2026-11-20

### Fixed (#282): price check couldn't be clicked (1.0.96)
- A 1.0.96 security change dropped the overlay's own messages to the app (where the price check is on screen, and "back to the game"), so the price check window couldn't be clicked. They work again; phones still can't send them.

## [1.0.96] - 2026-11-20

### Security (F1 follow-up): Content-Security-Policy
- Orbhoarder's own pages only run scripts that ship with the app (no inline or injected scripts, no plugins) and can't be framed by other sites.

### Security (F1 follow-up): build folder checks
- **Copy builds** from another folder only copies from a folder you chose with **Choose folder…** (or the other PoB that was found).
- A player name that isn't a plain folder name (e.g. `..` or `a/b`) is ignored and the builds folder is used, so build backups and deleted builds can't land outside it.

### Security (F2 review): build pipeline and problem reports
- Problem reports and Bug button logs now also hide your Windows user folder when a log spells it in lower case, with / or doubled \\ (before only the exact spelling was hidden).
- Build checks on GitHub can no longer publish or write to the repo (read-only, pinned actions); the release job no longer leaves its token where install scripts could read it. Nothing changes in the app.

### Security (F1 follow-up): overlay browser and DevTools
- The overlay's web browser no longer downloads files (like the Trade site and Lab tabs); open the page in your own browser to download. Redirects are held to web links like normal links.
- DevTools (Ctrl+Shift+I) is off in the installed app; start Orbhoarder with `--devtools` if support needs it.

### Security (F1 follow-up): what a phone can do
- A phone or other device on the phone link can use the panels as before, but can no longer change settings, folders, PoB install, sign-in or phone access, or send anything to the game (chat commands, stash search). Those stay on this PC.
- Settings → Tools says the phone link isn't encrypted: home Wi-Fi only, turn it off or press New key on shared networks.

### Security (F1 review): phone access key can't be skipped
- With **Settings → Tools → Phone or other devices** on, another device on the network could reach the local server without the key by sending a made-up `Host: 127.0.0.1` header. The server now checks where the connection really comes from; this PC still needs no key, phones still use the QR link.
- A malformed message from a window is ignored instead of raising an error report.

### Security (F2 review): installed app and test releases
- The installed app can no longer be started as a plain Node.js runner or with a debug port (`ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS`, `--inspect`), so other programs can't use it to run their own code. The app itself works as before.
- Test releases can only be built from dev (or master), never from another branch.

### Changed (#278): ready-made atlas tree previews first
- Atlas → ⋯ → Ready-made atlas tree: **Generate** now only shows the tree on the atlas (with its stats), nothing is saved. Change the picks or points and **Generate again** as often as you like, then **Save** it once (or **Discard**). Closing the panel or picking another atlas build discards the preview.

### Changed (#279): cheat sheets for 3.30.0d
- Covens: outcomes that guarantee a single Divine Orb or Orb of Annulment need 2 Fate copies (not 3); Fate counter in the area; Abomination map's Nightmare of the Depraved Trinity is the only boss there with the Fate empowerment.
- Map mechanics: new Abyss and Incursion Thread mods, rarer Breach Wombgift mod, Hiveblood from the Breach Sapling, currency drop changes (rarity raises currency quality, Foulborn orbs drop anywhere, Originator's and Primordial Exalted Orbs), Blight Currency Lanes and Sacred Fauna lifeforce.
- The 3.30.0d hotfixes (Covetous Dark, Headhunter, Abyssal mods, Witch of the Woods, duplicate rares) change nothing in Orbhoarder.

## [1.0.95] - 2026-11-20

Hotfix: only this fix on top of 1.0.94 (the rest of dev ships later).

### Fixed (#272): tree map didn't follow a build switch
- Switching build, character, loadout or player in the Build panel (or making, copying or deleting a loadout) now reloads the tree map, passive tree and gems in every panel and window, e.g. the tree on the right of the Levelling layout. Before, only the panel you clicked in got the new build.

## [1.0.94] - 2026-11-20

### Changed (#264): Shopping list you can shop from
- **Market → Shopping**: every row has **Trade** (opens the trade site: uniques any copy, rares this base with these mods, gems cheapest first) and gear rows have **↑** (same unique with at least these rolls / any base with these mods), the same searches as the Build panel's Gear tab. Click a gear row to see its mods. Rares now get their own row (no price: it depends on the rolls).

### Added (#263): league challenge vendor recipes
- **Cheat sheets → Vendor recipes**: recipes that count for this league's vendor-recipe challenges (Peddler's Produce I and II, Covens of Umbra) carry a 🏆 line naming the challenge and item. New recipes for the challenge items the list didn't have: Ruby / Topaz / Sapphire ring, Agate / Turquoise / Citrine amulet, Tier 16 map, unique reroll, influenced Onyx Amulet. (#265: one list instead of separate challenge cards.)

### Changed (#262): 3.30.0c / 0d patch notes
- **Atlas tree data 3.30.0c** (GGG's export, 19 Nov): new Celestial Presence and Runic Distortion notables, Bountiful Harvest / Ancient Writings / Phantom Anomalies wording.
- **Price check data**: 25 exchange items the trade site has but our data lacked (upstream's 3.30 data replaced our earlier additions): the new **Originator's Exalted Orb** and **Primordial Exalted Orb** (3.30.0d), plus Frayed Thread, Engineer's / Infused Engineer's Orb, Cartographer's Chisel, Orb of Horizons, Harbinger's Orb, Dead Man's Sulphur, currency shards, Breach Blessings, Shaper / Elder / Uber Elder / Sirus fragment sets and four legacy Omens. English only. The two new orbs are in Market → Crafting too.
- **Cheat sheets → Threads**: guaranteed mods by Thread count, the 3 / 6 / 8 Thread bonus per league, new Thread and Viscera vendor recipes noted.

### Changed (#261): easier to read, less crowded; tree map starts at your level
- **Easier-to-read small print** (on by default) now also brightens greyed text: three text levels instead of six, faded rows (done steps, taken passives) less faded, a bit more space between lines, and the levelling section headers follow the theme.
- **Campaign guide** (window): the act's finished steps fold into one "N steps done" line (click to show); more space between steps; the colour legend moved to ⋯ → What the colours mean.
- **Next steps**: roomier sections; the long "one tree only" note is one line (hover for the rest).
- **Cheat sheets**: normal-size text, bold section titles, more space.
- **Tree map, levelling**: a tree you haven't stepped through yet starts where your level and quest points say you are (same number as Next steps), not at the game log's short run (switching to the next tree in PoB showed 5/88). New **My level** button jumps back there. The "live character is turned off" notice no longer sits over the levelling and switch maps.
- **Market → Outlook**: no more +60% on everything (that was a cap). The real 3-day projection is shown; items moving over 100% (thin markets, e.g. 1c gems bought out) say "too fast" and stay out of Outlook (see Rising). New line on top checks the outlook against this week's own prices: how many picks really rose and the typical miss. The sticky table header no longer lets the first row show through.
- **Levelling order** (PoB fork #43): finishes a branch before starting another, so the next 5 passives no longer jump across the tree.

### Changed (#260): Calmer panels part 3
- **Atlas**: header is now build picker, Edit, zoom, fit, Stats and one ⋯ menu (add from a link, ready-made tree, copy to mine, rename, copy link, open on pathofexile.com, taken all/nothing, delete). Rename has Save/Cancel; empty atlas shows Add buttons.
- **This session**: stopwatch play/pause stays; Reset stopwatch and Start a new session moved to ⋯. Loot buttons use the shared button look.
- **Craft**: main buttons, tabs and input focus use the theme accent like the rest of the app.
- **Settings**: Save/Cancel, Tools, Path of Building, Panels and Appearance buttons use the shared button look; the picked settings page is easier to read (accent mark). Theme touches (Potato, Comic, Vendor, Mirror) now apply to the shared buttons too.
- Help: Atlas entry updated (⋯ menu, step arrows instead of auto-ticking).

### Added (#259): Market tools
- **Shopping**: your followed build's uniques and gems with the cheapest poe.ninja price, a total of what's still to buy, and got-it ticks (uniques share the Build panel's tick).
- **Sell list**: add what you plan to sell; today's value, a week of prices, a sell-soon / can-wait hint, and a copy button for a `~price` note.
- **Farming**: name your strategy; maps with loot added in This session show profit per map and per hour by strategy or league mechanic (kept on this PC).
- **Crafting**: crafting currency prices with a week's trend, how many per divine, and a sum of what your craft costs.
- **Divine ratio and wallet**: the Market bar shows 1 div = … c with its trend; click for a chaos ↔ divine converter and your wallet total from the currency counter.

### Changed (#258): calmer Market, Trades, Board, Market search, Money and Cheat sheets
- Same tab look in every panel header as the Build panel (Market, Trades, Friends' board, Money tools, Cheat sheets).
- Market → Watched: each item keeps its Alert button; Open on poe.ninja and Stop watching moved into a ⋯ menu.
- Main actions stand out in the accent colour (Post, Post to the board, I want it / I have one, Search); everything else uses the normal or quiet button. Fewer one-off colours (blue, green); Remove turns red only while it asks to confirm.

### Changed (#257): calmer Levelling tab, one button look everywhere
- Campaign guide: ‹ › step arrows and one ⋯ menu (Show the whole act, Show optional quests, Start over) instead of five loose icons.
- Next steps: one header line (character · level · points) with a **Level** button that opens the character, level and quest-point boxes (they open by themselves while no level-up has been seen). Section buttons (Whole order, All acts, …) look like buttons.
- Every small icon or text button across the app (atlas, tree map, build tools, session, market, trades, board, settings, help) now uses the same quiet button style, so it's clear what's clickable.

### Changed (#256): overlay review, part 2
- Overlay panels have a drag bar on top (like the pinned panels): drag it to move the panel. Market search and Cheat sheets couldn't be moved before.
- Build panel: price check is in the ⋯ menu in the Orbhoarder window too (opens over the game). In the overlay and in game, ⋯ → "Compare, edit loadouts, manage builds" opens the Orbhoarder window on the Build tab.
- Help, setup guide and panel notes checked: Where panels show, Show while playing and Chat buttons are in Settings → Panels (not Path of Building); hotkeys in Settings → Hotkeys; the Build panel's buttons are in its ⋯ menu; build sharing is Build panel → ⋯ → Build sharing; any panel can be pinned in game.

### Fixed (#255): overlay panels move and open on their own
- A panel's hotkey pressed in game shows only that panel, not the menu bar and every other open panel (Shift+Space still shows everything). Closes as before: hotkey again, Esc or click the game.
- Overlay panels (build gear, guide, trade companion, market search/history, friends' board, tree, atlas, session, overview, cheat sheets, money) get a Move square on every corner; before, Move gave one tiny square at a single point.
- Help: how to move overlay panels, and that click-through pinned panels need Shift+Space before dragging.

### Fixed (#254): "vs character" said "equipped needs 'items'"
- Path of Building only updated at the next Orbhoarder start when its window was open, so the new character-file compare hit the old PoB. Orbhoarder now checks every minute and updates PoB as soon as its window is closed. Until then the price check says to close PoB instead of showing the raw error.
- Price check: "vs build gear" / "vs character" now look like buttons; when "vs character" can't be used, it's greyed out and its tooltip says why.

### Fixed (#253): Path of Building slow to start gave errors
- Orbhoarder now starts Path of Building in the background and loads your build a few seconds after it opens (and after PoB settings change), so the Build panel and price check don't hit a cold start. Loading or editing a build may take up to 2½ minutes before it counts as an error (was 30 seconds); other requests wait for it instead of failing.

### Added (#252): price check "vs character" is back
- The PoB part of the price check compares the item with **your character's gear** again ("vs character"), now from your character file (Path of Building's own Import character, the same file as Gems and Compare) instead of GGG's character pages. Uses the build's tree and gems; shows when the file was saved. Not set up yet: it says how (Build → Gems → Equipped from: my character). Needs the PoB fork from 19 Nov 2026 (comes with this version).

### Changed (#251): Update in PoB opens your character's file on the Import tab
- **Update in PoB** (Gems tab) and **Open Path of Building** in Compare now open your character's file in Path of Building straight on the Import tab. If PoB is already open it switches to that file (asking to save unsaved changes first) instead of starting a second PoB. You still pick the character and click Items and Skills yourself. Needs the PoB fork from 19 Nov 2026 (comes with this version); an older or separate PoB just opens as before.

### Changed (#250): one Gems view, and your character's file belongs to the character
- **Gems** is one view instead of "For my level" and "Whole build": a top bar (level, the build's stage, **Equipped from: my ticks / my character**), a **Change now** box only when there's something to do (take out, socket, level up, with counts), the gear pieces with each link group's gems marked ✓ have / ◐ lower / ○ missing / 🔒 at level X plus build and your sockets, and **Coming up** (next stage) collapsed at the bottom. With stages, only the current stage's groups show.
- **Your character's file** is now "My characters/<character name>.xml" (name from the game log, or typed in once), not "<build> (my character)". Any build you follow compares against it, so renaming or updating the build doesn't break it. Pick or change the file per character; an older "(my character)" copy is offered with **Use it**. Compare, the Gems tab and Help are updated.

### Added (#249): Gems tab compares with your character (optional)
- Gems → Whole build has a **Compare with my character** tickbox (off by default). It reads the "(my character)" copy that Path of Building imported and marks each gem ok / lower level or quality / missing, with your sockets per slot. Re-read after saving in PoB.
- Compare (Build → ⋯): shows whether it's set up, a clearer first-time guide (which file to open, account name with #1234, tick Delete equipment/skills, Items and Skills only), what to do when gear changes, and how to open Path of Building yourself (button, tray icon, Settings → Hotkeys).

### Changed (#248): calmer Build panel (first step of the UI clean-up)
- Header: the tabs, the build name, one **Build** button (pick build / loadout), reload, and one **⋯** menu with labelled entries (import, sharing, what changes, compare, edit loadouts, manage builds) instead of 8 loose icons.
- Gear rows: tick, item, defences, then **Trade** and **Upgrade** as labelled buttons and a **⋯** menu (copy name for the market, craft it, stash / vendor search, price check).
- The button legend moved behind a **?** (remembered); Show mods moved next to it.
- New shared button look (ui-btn) and menu (UiMenu) for the rest of the app to follow.

### Changed (#247)
- **Build → Gear:** a "got it" tickbox on every item (ticked items fade, per build and item set); uniques get ↑ too (the same unique with at least these rolls); the buttons line up in the same columns on every row.
- **Compare gear is clearer:** mods are matched by wording, so per slot you see ○ still need, ◐ have it but lower (your value → the build's), ✓ already have, and extras on yours, instead of a list of + and − lines.

### Added (#246)
- **What changes between stages** (Build panel → route icon): compare the loadout you play with any other loadout of the build (Early → Mid, Level 30 → 60, Elementalist → Occultist…). Lists gems to swap, passives to take and refund (notables by name), gear changes and Wickerman changes, and warns when the ascendancy or class changes. "Switch to" picks that loadout. Works with every kind of build: guide stages with their own gear, trees only, branching variants and placeholder gear ("any Vaal Regalia"); a single poe.ninja character simply has nothing to compare.
- **"Which loadout do you play in maps?"** Once the All tab switches to Mapping, builds with several loadouts ask once (Use it / Not now). Orbhoarder never picks one by itself.
- **Wickerman in Build → Gear:** the build's Viscera per slot with poe.ninja prices and a total. Hidden when the build has no Wickerman.
- Levelling guide: clearer note when a build has only its final tree.

## [1.0.93] - 2026-11-19

### Fixed (#243)
- **Automatic problem reports only for real bugs:** messages meant for you (timeless seed out of range, a base type PoB doesn't know, a loadout name that isn't in the build) and cancelled price downloads no longer open reports. The poe.ninja download that a newer one cancels no longer shows up as an error at all.

### Changed (#241)
- **Path of Building 2.68.1** (from PoB Community, 17 Nov): full 3.30 support: 3.30 uniques and changes, Wickerman equipment and Viscera mods (also on character import), Reliquarian mods, Putrid Seed jewel, 3.30 flask mods, and fixes (imbued support gem import crash, Excommunicate, ??? on pasted 3.30 items). 

### Changed (#240): merged upstream Awakened PoE Trade (3.30 updates, 17–19 Nov)
- Game data updated to 3.30.0.3 (items, mods, trade stats in all languages).
- Price check: Atlas Drops is its own map filter (next to Item Quantity), Twice Corrupted items show "Twice corrupted", Viscera and Threads supported, rare-only mods and 9-mod maps, new textual ranges, mod reminder text, "Not Catalysed" filter for jewellery, updated Chronicle of Atzoatl rooms. These replace Orbhoarder's own earlier stopgaps for Atlas Drops, Twice Corrupted and the temple rooms.

## [1.0.92] - 2026-11-19

### Fixed (#237)
- **Build → Gear → Trade** searches that item's base type (e.g. Profane Wand) with all its mods ticked (at least these values); before, the mods came through unticked and it searched any wand. **↑ upgrade** does the same for any base of that kind.

### Fixed (#236)
- **Compare:** your character is always on the left (blue) and the build you follow on the right (yellow), even if the pickers were the other way round.

### Fixed (#235)
- **"Failed to load leagues" / price check not working:** Orbhoarder now talks to pathofexile.com with exactly the same browser string as its Browser window, so passing GGG's Cloudflare check there works for the price check too (before, the check you passed never applied). The error now says why (browser check, maintenance, too many requests) instead of a list of headers.

### Changed (#234)
- **Compare builds is clearer:** names instead of A / B ("Your character", "Build you follow", or the build's name), left (blue) / right (yellow) pickers, "Difference" column. Your character is now on the left and the build you follow on the right, so green + lines are the upgrades you still need. Step-by-step how-to and tooltips for the character import; Help → FAQ explains it and the tree arrows.

### Added (#233)
- **Your character vs your build:** Build → Gear → ⚖ Compare has a "Your character vs this build" helper. Make a copy of the build ("… (my character)"), open Path of Building, import your character's Items and Skills into that copy and save, then Compare gear shows each slot side by side. Path of Building does the import when you click it (within GGG's rules); Orbhoarder only reads the saved file. Redo it whenever your gear changes.

## [1.0.91] - 2026-11-17

### Added (#230)
- **Build → Gear shows defences:** Armour, Evasion, Energy Shield, Ward and Block next to each item (e.g. "AR 520 · ES 80"), and as the first lines when you open the item's mods.

### Changed (#229)
- **Passive tree and atlas tree: step with arrows instead of automatic following** (Gerhard: much less complicated). « ‹ step/total › » next to "next": forward or back 1 or 5 passives along the build's order. Taken, next 5 and the zoom follow your step; the Levelling guide's passive list agrees with it. The same step shows in every panel and window. First time per build it starts where the old automatic tracking had you. Atlas ✓✓ jumps to the whole build or to nothing.

### Changed (#228): 3.30 patch notes and hotfixes check
- **Covens cheat sheet:** same Fate 3 times now triples the 1st and 3rd copy's reward (2 copies is a waste) (3.30.0b Hotfix 3).
- **Map mechanics sheet:** the strongest Thread effects need 2+ Threads and area level 73+/80+ (3.30.0b Hotfix 3).
- **Progress checklist:** atlas points per pinnacle boss (Exarch / Eater / Maven +2, each Maven Invitation +2, Uber Elder +4).
- **Vendor recipes:** 2 same-name rares → Chaos Orb, 3 → Exalted Orb; Vaal Orb from 5 Vaal gems.
- **Price check:** Twice Corrupted items count as corrupted; Chronicle of Atzoatl reads the renamed temple rooms (Cradle of Creation, Royal Forge, Grand Reactor).

### Fixed (#227)
- **Tree map in the Mapping layout now follows what you allocate** (it only did when the Levelling guide panel was also on screen).

### Fixed (#226)
- **Settings → Panels in the Orbhoarder window:** it was only in the in-game overlay's settings (Shift+Space → Settings). Now under Appearance in both.

### Fixed (#225)
- **Settings → Tools → Phone or other devices:** the tickbox was missing and the line did nothing when clicked (the page never loaded the tickbox). It works now.

### Fixed (#224)
- **Atlas tree "taken" count:** taking one passive could mark several as taken (many small atlas passives share a name, and it filled the path to a same-named one deeper in the build). Taken now grows out from the start through passives you've actually taken, like the game allows. If taken looks short after updating, use ✓✓ → "I have this build".

### Changed (#223)
- **Mapping layout default** (Gerhard's own arrangement): Build / Trades / Market | Atlas tree / Cheat sheets | Tree map / This session / Money tools. Edit layout → Reset gives you this one.
- **Atlas tree opens zoomed on its target** (next passives, else the build), also when you switch atlas build, like the passive tree.

### Fixed (#222)
- **Tickboxes instead of switch icons** everywhere in Settings: the switch icon didn't show on some PCs, so options looked like plain text.
- **Tree map always opens zoomed in** and always has the **target** button: next passives of the levelling plan, else the build's passives you haven't taken yet, else the whole build (before, without a levelling plan it showed the whole tree and no target).
- **Settings → Panels: "One window for all pinned panels"** is always listed (it only showed once a panel was pinned).

### Changed (#221)
- **Mapping layout has the Tree map** (you still level in maps): Tree map / Build / Money tools in the right column. Mapping layouts saved in 1.0.91-beta.1 to beta.3 get it added once, above Build.
- **Atlas tree: target button** (crosshairs, next to Fit) like the passive tree's: zooms to the next passives to take, or to the whole build when nothing is left. The atlas also follows the next passives as you take them in game (not while editing).
- **Switches easier to see:** off switches are light grey instead of near-invisible, on switches use the theme's accent (e.g. Settings → Tools → Phone or other devices).

### Changed (#220)
- **Clean look:** Settings **Save** is now the accent-coloured main button, and the picked theme in Settings → Appearance is tinted with the accent (no more plain grey row).

### Added (#219)
- **More poe.ninja prices:** Wombgifts, Scrying Orbs, Memories, Temples, Shrine Belts, Forbidden Jewels, Imbued Gems, Valdo Maps, Cluster Jewels and Flasks now load. Market gets a **League items** group (Threads, Viscera, Wombgifts, Scrying Orbs, Memories, Temples); Atlas value counts Wombgifts for Breach and Temples for Incursion. Price checks that worked before are unchanged.

### Added (#218)
- **All tab: Levelling and Mapping layouts.** Auto (default) switches to the Mapping layout when you enter your first atlas map, and back to Levelling when a new character starts in The Twilight Strand. Mapping layout: This session, Trade companion, Market | Atlas tree, Cheat sheets | Build, Money tools. Each layout has its own Edit layout; pick one by hand with the layout menu next to Edit layout.
- **Phone or other devices:** QR code to scan with your phone, a **Restart now** button after switching it on (the link appears after the restart), and a note when the PC has no network address.
- **Gear regex:** armour, evasion, energy shield, ward (at least this value) and the item's link count can be ticked too.

### Added (#217)
- **Build → Gear: regex button** next to each item. Tick the item's lines (base type or unique name, each mod with "at least this value" or any value) and get a stash / vendor search for items like it, with the 50-character count, Copy and Save (to Notes → Search strings, where it can get a hotkey).

## [1.0.90] - 2026-11-16

### Added (#214)
- **Timeless jewel: Find seeds.** Craft tab → Timeless jewel → Find seeds: pick the jewel and socket, then what you want (a passive or stat on a certain notable, or a stat on at least N notables anywhere in the radius). Orbhoarder lists the best seeds, what each one gives, a button to show all its passives and a trade search for that seed with any conqueror.

### Changed (#213)
- **Test builds** now get their Path of Building version from the testing branch, so testers get a new PoB (like the 3.30 one) before everyone else. Stable builds are unchanged.

### Fixed (#212)
- **Map price check (3.30):** Atlas Drops now searches the trade site's own Atlas Drops filter instead of the old Item Quantity one, so 3.30 maps find matching listings.
- The weekly data refresh now opens its pull requests against dev.
- **Prices (3.30):** Threads and Viscera now show poe.ninja prices (price check, market overview, profit tools).

### Added (#209)
- **Price check data for new leagues:** a new once-per-league job adds the trade site's new items, uniques, mod lines and bulk-exchange tags to the price check data in all four languages, without changing what's already there.

### Changed (#208)
Path of Building updated for league 3.30 (Covens): the 3.30 passive tree, new uniques, Wickerman gear and Viscera mods, Polaric Devastation and the new flask mods. It arrives the next time you start Orbhoarder.

### Added (#206)
- **Craft this** (flask button on rare and magic items in Build gear): opens the Craft tab with that base and item level, ticks its mods at the tier your item has, and shows **How to craft** in order: the base and item level to get, the cheapest way to roll the random mods (Chaos, Alteration/Regal or an Essence, compared on poe.ninja prices), the rarest mods first and Exalted Orbs (or bench) for the rest, bench crafts last, then Divine Orb. Mods it can't roll on that base (fractured, veiled, Eldritch, influence) are listed. Fossils and Harvest aren't covered yet.

### Added (#205)
- **Passive tree, switching builds:** pick **Switching from** above the tree (it fills in by itself when you change your active build in Path of Building) to see what to respec: passives only in the old build are red (**to remove**, with the list outermost first and how many Orbs of Regret), passives in both are green (keep), new ones orange (to take).

### Fixed (#205)
- **Passive tree showed small passives as taken that you hadn't taken** (e.g. a Strength or Intelligence node on a loop). The game log only names passives, so Orbhoarder guesses where each one is; a rule that filled in any build passive between two taken ones lit passives you had gone round. Now it only fills in the shortest path a taken passive needs to connect to your start.

### Fixed (#204)
- **Campaign guide follows your character:** each character keeps its own step, so switching characters no longer shows another one's act. A character you haven't used with the guide yet starts at the act it was last in.
- **Campaign done:** after Kitava in act 10 (or once the character has been in a map) the guide says the campaign is done instead of showing Act 1; **Show the route anyway** brings it back. The area level is only shown in campaign zones (a map's level next to "Act 1" was confusing).

### Fixed (#207)
- **Price check on 3.30 Threads** (Blight Thread, Breach Thread …), Frayed Thread, Threaded Delirium Orb, Maven's Chisel of Threads and Soul Cores: the item list didn't have them, so the price check didn't know them. Also added currencies the trade site lists again (Engineer's Orb, Cartographer's Chisel, Orb of Horizons, Harbinger's Orb, the orb shards, Breach Blessings). English game client only for now.

### Added (#202)
- **Atlas tree, switching builds:** pick **Switching from** (it fills in by itself when you change atlas build) to see what to respec: passives only in the old build are red (**to remove**, with the list outermost first and how many Orbs of Unmaking), passives in both are green (keep), new ones orange (to take). The next-5 steps start from what you keep.
- **Easier-to-read small print** (Settings → Appearance, on by default): hints, notes and counts are a bit bigger and brighter and use a plain font even when the theme uses Fontin.

### Changed (#202)
- **Atlas search** is much easier to spot: everything else dims, matches get a big yellow ring at any zoom, the box shows how many it found, and Enter (or clicking the count) zooms to each match in turn. Esc clears it.
- **Build gear buttons:** in the Orbhoarder window the magnifier only repeated **Trade**, so it's gone there (it opens the price check in the overlay, where it's still shown). The line above the gear now says what each button does.

### Fixed (#201)
- **Ctrl+T is free for skill 13 now.** The one-time move of the trade companion from Ctrl+T to Ctrl+B never ran on existing installs (it thought it had already run), so Ctrl+T still opened the trade companion. It runs on the next start; if you already use Ctrl+B for something else, Ctrl+T stays and its box is orange so you can pick another key.
- **Hotkey boxes:** the orange "the game uses this key" warning and the red "Not Set" now actually show; a general field style hid them in every theme.

### Changed (#200)
- **Clean look, step 3:** price check rows are calmer (lighter lines, a light band on hover), ticks use the accent colour, tags like *pseudo* and the min/max fields are easier to read, **Search** is the main (accent) button and **Collapse** is a quiet text button. Overlay menu bar: calmer icons, and open panels get an accent underline instead of a grey outline. Settings pages use the full window width and hotkey boxes use the normal font.
- **Settings title** says Orbhoarder (was Awakened PoE Trade).
- **What's new** shows one Changed / Added / Fixed heading per version instead of one per change.

### Fixed (#200)
- **Setup guide:** on a new install it no longer stops at "Checking build sharing…"; its first check ran before it was ready.
- A start-up error in the league list while the settings were still loading.

### Changed (#198)
- **Orbhoarder window top bar** stays on one line: smaller tabs, the active tab in the accent colour, icons only on narrow windows (hover for the name), and it scrolls instead of wrapping.
- **Clean look:** quieter borders on text fields and drop-downs (the focus ring stays); price check filter buttons that are on get an accent outline and tint instead of a bright grey line.

### Changed (#196)
- **New default look: Clean.** Flat panels, neutral greys with more contrast, the system font (Segoe UI), calmer top bar, slimmer scrollbars and clearer buttons, in the overlay, the in-game panels and the Orbhoarder window. If you were on the old default (Classic) you move to Clean once; any other theme you picked stays. Classic and the other themes are still in Settings → Appearance. First step of the look overhaul.

### Added (#195)
- **Craft tab** in the Orbhoarder window:
  - **Crafting simulator:** pick a base, item level and up to two influences, tick the mods you want (and the lowest tier you'd accept). Simulate shows the chance per try, the average number of tries and the average cost in chaos (poe.ninja prices) for Chaos Orb spam, Alteration + Augmentation, Alteration then Regal, and essence spam; **Compare all** sorts them by cost. Mod pool and spawn weights come from Path of Building's game data. Fossils, harvest and metacrafts aren't covered yet.
  - **Timeless jewels:** pick the jewel, its conqueror, the seed and a socket (your build's sockets first) to see every passive it changes, with new stats highlighted and the passives your build takes marked. **Find on trade** searches the trade site for that seed. Needs the updated Path of Building (it updates by itself).

### Changed (#194)
- **Trade companion hotkey is now Ctrl+B** (was Ctrl+T, which is PoE's key for skill 13 on the second skill bar; Orbhoarder caught it first so the skill never fired). If you still had Ctrl+T it moves to Ctrl+B, unless you already use Ctrl+B for something.
- **Game-key warning:** a hotkey box turns orange when the key is one PoE uses by default (skills, flasks, Ctrl+C, Ctrl+F and so on), with what the game uses it for.

### Changed (#193)
- **One Market panel:** Market overview (all poe.ninja prices) is now the **All prices** tab of the Market panel, next to **Watched** (your watched items and alerts). If you had Market overview pinned or on a hotkey, Market gets the pin and the hotkey. The Orbhoarder window's Market tab still shows both side by side.
- **Map mods:** Settings → Maps (every build, this PC) and Build panel → Notes (this build, shared) now say which is which; the map check uses both, as before.
- **Shorter ? help** on the overlay bar: the hotkeys, then a button to the full help.
- This session's Trades count points to the Trade companion's Ledger for the details.

### Added (#192)
- **Make your own vendor search:** Build panel → Notes → Search strings → **Make your own**: pick linked sockets and colours, movement speed, life, resistances, +1 gems, added physical damage or your own text, choose any / all, and Orbhoarder writes the search (checks the game's 50-character limit). Save it with a name and give it a hotkey that types it into the stash or vendor search.

### Changed (#192)
- **Stash search widget merged into Search strings:** your Stash search entries (and their hotkeys) moved to Build panel → Notes → **My search strings**; the separate Stash search widget is gone. Its example entries were left out.

### Changed (#191)
- **Item search folded into Market search:** the Item search icon is gone from the overlay menu; Market search now shows the poe.ninja price next to each suggestion as you type, and still finds who sells it.

### Changed (#190)
- **One checklist:** Help → League start is gone; its list is now the top part of Cheat sheets → **Checklist** (was Progress), followed by the endgame goals. Ticks you already made in either list are kept, per league.

### Changed (#189)
- **Stopwatch moved into This session:** the separate Stopwatch widget is gone (it did the same as part of This session). This session now has a stopwatch you start, pause and reset yourself, next to its automatic map timer. Existing Stopwatch widgets and their hotkeys are removed.

### Added (#188)
- **One window for all pinned panels (test):** Settings → Panels → Show while playing → "One window for all pinned panels". All pinned panels share one see-through window over the game instead of one window each (less memory with several pinned). Clicks outside a panel go to the game; per-panel "clicks go through" still works; drag, resize, hotkeys and Alt-to-hide work as before. Off by default while it is tested on Windows.

### Changed (#187)
- **Game switch hidden for now:** the PoE2 switch from #186 is not shown in Settings until PoE2 mode does more (the code stays). If PoE2 was already picked, the switch still shows so you can go back to PoE1.

### Added (#186)
- **Game switch (PoE2 mode, part 1):** Settings → General → Game: Path of Exile 1 or 2. In PoE2 mode Orbhoarder looks for the PoE2 window, Client.txt (from the running game too) and `poe2_production_Config.ini`, and lists PoE2 trade leagues; each game remembers its own league, and the default window title follows the switch. Price check, Path of Building and poe.ninja prices stay PoE1 only for now (the price check says so in PoE2 mode). PoE1 is unchanged.

### Fixed (#185)
- **Map price check in 3.30:** maps now show **Atlas Drops** instead of Item Quantity; the price check reads it again and uses it as the quantity filter (same values, GGG renamed it).

### Changed (#184)
- **Lighter pinned panels:** a pinned panel's window is now only made when you first open the panel, and is closed again 2 minutes after you close the panel with its hotkey (less memory and CPU when many panels are pinned). Trade companion, Market history (price alerts) and This session stay loaded so they keep working in the background.

### Added (#183)
- **Compare builds** (Orbhoarder window → Build gear → scales button): pick two builds from your folder or a friend's and see what's different: stats (DPS, life, EHP, resistances…), gear mods per slot, gems added, removed or levelled, and passives only in one of them. Reads the build files; nothing is changed.

### Added (#182)
- **Covens (3.30) cheat sheet** with a switch for **Levelling**, **Mapping profit** and **Bosses**: rituals and Fates, the Wickerman and Viscera, Grim Fates and the road to the Coven Queen, and what to do in each case. The choice is remembered.

### Changed (#181)
- **Up to date for 3.30 Covens of Umbra:** the Map mechanics cheat sheet now covers Threads of Creation (Scarabs are gone), Shaped Regions, the new atlas tree and the 3.30 changes to Delirium, Legion, Essence, Ritual, Expedition, Ultimatum, Harvest, Incursion and Mirage. Endgame bosses lists the new atlas points, Thread drops from altars and the Coven Queen; Progress gets the Coven Queen and Shaped Regions. Cost per map now says threads instead of scarabs and sextants, and the currency counter shows Cartographer's Chisel instead of Awakened Sextant.

### Changed (#180)
- **Automatic tests before releases:** every change is now tested (map profit, money tools, backups, search strings, the phone key) and type-checked and built before it can reach a test build.

### Added (#179)
- **Settings → Tools** (overlay settings and the Orbhoarder window's Settings):
  - **Health check:** one button checks the game log and game settings files, Path of Building, your GitHub sign-in, whether poe.ninja and GitHub can be reached, the app's port, updates, and hotkeys used twice, with what to do for each problem.
  - **Settings backup:** save all settings, hotkeys, panel layouts, notes, ticks and session data to one file, and restore it on a new PC or a friend's (no sign-ins or passwords in it).
  - **Phone or other devices:** turn it on, restart, and open the Orbhoarder window in your phone's browser on the same Wi-Fi with the link shown (it has a key; **New key** makes old links stop working).

### Added (#178)
- **Find an upgrade** (Build panel, gear: the ↑ button next to **Trade**): searches the trade site for any base of the same kind with at least your item's values on its main stats (life, resistances, …).
- **More search strings** (Build panel → Notes): flasks that remove bleed/freeze/shock/ignite/poison, flasks with quality, rings/amulets/belts with life, all elemental resistances, jewels with life.
- **Cheat sheets:** **Endgame bosses** (how to reach each pinnacle boss and what usually kills you) and **Map mechanics** (Breach, Legion, Delirium, Essence, Ritual, Expedition, Ultimatum, Blight, Harvest in one line each).
- **Progress** (Cheat sheets → Progress): tick off labs, voidstones, pinnacle bosses and character goals; saved per league.

### Added (#177)
- **Money tools** panel (overlay, in game, Orbhoarder window and the All tab; its own hotkey in Settings → Hotkeys):
  - **Gem levelling:** what a gem costs at level 1 and sells for at level 20 on poe.ninja, best profit first (tick **20% quality** for 1/20 → 20/20). Corrupted gems are left out.
  - **Currency counter:** type how many of each currency you have and see the total in chaos and divine at today's prices. Add other items (scarabs, fossils, essences…) by name.
- **Price alerts** in Market history: the **Alert** button on a starred item tells you (a Windows notification) when its price moves 10%, 20% or 50%.

### Added (#176)
- **Map profit:** the **This session** panel has **Loot** buttons (+5c, +20c, +50c, +1 div, or type an amount) for the map you're in (or the last one), and a **Cost/map** box. It shows profit per hour of map time, and each map's loot in **Last maps**.
- **Last session summary:** when a new session starts (after 2 hours without playing, or **New session**), the old one is kept as a short summary in the panel: time played, maps, deaths, trades, profit, levels gained, where the time went and league mechanics.
- **Deaths per act** in the act splits (Levelling → Next steps → **Campaign time**).

### Added (#175)
- **Bug / Idea button** at the top right of the Orbhoarder window: report a bug or suggest a feature in a few lines. It's sent to the group's builds repo on GitHub with your build-sync sign-in (bug reports can include the last log lines, without your Windows user name or passwords). Not signed in? **Open on GitHub** opens it as a new issue in your browser.

### Security (#174)
- **Other devices need a key with --listen:** when Orbhoarder is started with `--listen` (so another device on your network can open it), that device must now open the link with its key once (`?key=…`); without it, it's refused. Your own PC isn't affected.
- **Problem reports no longer contain your Path of Building settings** (folder paths, player name): the log only says whether each setting is the default or your own.

### Security (#173)
- **Every installer comes with a signed build record** showing it was built by this project's release workflow from this repo, so a download can be checked. Stable releases can only be built from the master branch; work goes to a dev branch and test builds first.

## [1.0.89] - 2026-11-15

### Security (#171)
Orbhoarder's Path of Building now comes from an approved version of the PoB fork instead of whatever is newest, so a change there only reaches players after it's approved here.

### Changed (#170)
Lighter and safer: the Orbhoarder window's moving background pauses while you play; quick price checks only calculate the newest item in Path of Building; the debug log no longer grows forever; reading your game log uses less memory. The overlay's built-in browser now has its own sign-in (sign in once more there), key logging (debug) only records keys while the game is active, and the app's local server refuses requests from other websites.

### Removed (#169)
Leftovers from the original app: the Patreon button and patron names, the Discord links in About, and the old help website. The credit to Awakened PoE Trade (MIT licence) stays in About.

### Changed (#168)
Settings sorted by topic: all panel hotkeys are under **Hotkeys**; startup, windows, updates and problem reports under **General**; a new **Panels** page has where panels show, pinning over the game, chat buttons and the trade site tab; **Path of Building** only has PoB things. Your settings stay as they were.

### Fixed (#167)
Passive tree: a notable further along the path no longer shows as taken before you allocate it.

### Fixed (#166)
Gems → For my level shows the gems again (it stayed empty below the level since the gem stages update).

### Added (#165)
- **Themes show in the Orbhoarder window:** **Glass panels** (on by default) make the panels see-through and lightly blurred, with an accent line on top and the theme's pattern in the corner, so the background shows. **Decoration strength** sets how visible the patterns are. The top bar takes the theme's colour.

### Added (#162)
- **Animations** (Settings → Appearance → **Animations**: Full, Subtle or Off): panels and tabs ease in, new rows slide in, buttons react when you hover and click, loading text shimmers, and theme backgrounds drift slowly in the Orbhoarder window (snow falls, leaves blow, sparkles rise). Windows' "reduce motion" setting turns them off.

### Changed (#161)
- **New logo:** a goblin hoarding glowing orbs, made for Orbhoarder. It replaces the old icon (app, tray, taskbar, installer) and the game's orb picture on About, the update notice and the loading animation.

### Changed (#159)
- **Loot Goblin is now Orbhoarder.** "Loot Goblin" turned out to be someone else's trademark. Windows, tray, settings, the Start menu shortcut and the installer use the new name. Your settings, builds and Path of Building stay where they are (the folders keep the old name), and updates keep working.

### Changed (#157)
- **Gems follow your build's own stages:** if the build's skill list in Path of Building has groups labelled with level ranges (like "1-27 Rolling Magma", "28-31 Firestorm", "31+ Storm Burst") separated by lines, Gems → For my level shows which stage you're in, only that stage's gems under Socket now, the earlier stages' gems under Take out, and what changes at the next stage's level.

### Fixed (#160)
- **The tree map fell behind** when you took passives in a different order than its numbers (e.g. several Intelligence passives on another path): taken passives are now followed along the paths you actually allocated.

### Fixed (#158)
- **Passives taken and unspent points are exact after /passives:** type **/passives** in game once and the Next steps panel uses the game's own count (masteries included), plus what you allocate after.

### Fixed (#157)
- **The build panel's Character follows the character you play again**, from the game log (the character levelling up; party members are ignored), and brings back the build you used with it. The Character list shows the characters from the game log.

### Fixed (#156)
- **Hold gem levels faded gems you already use:** a gem is now faded only until you can use it at all (its level-1 requirement), not until you can reach the level to hold it at. Hover still shows both.

### Fixed (#155)
- **The Loot Goblin window comes back after an update:** windows that were open when an update installed open again when Loot Goblin restarts.

### Fixed (#152)
- **What's new in a test version** lists the changes that version brings (they weren't shown before), and opens by itself after a test update.

### Fixed (#151, #154)
- **Masteries you allocate are ticked off:** the levelling plan (Levelling tab's Next steps, tree map) now reads the game log's mastery lines, also when you change a mastery's effect. Use **Rebuild from game log** once for masteries taken earlier.

### Added (#149)
- **Testing updates:** Settings → Path of Building → **Updates** → **Testing** also installs test versions (like 1.0.89-beta.1) before everyone else gets them, then the stable release when it's out. **Stable** (the default) works as before.

### Added (#146)
- **Cheat sheets** panel: short guides for Betrayal, Heist, Delve and Sanctum, plus the vendor recipes. Open it with its own hotkey (Settings → Path of Building), in the overlay, in game or on the All tab.

### Added (#145)
- **League-start checklist** (Help → **League start**): the steps for a new league, from patch notes and picking a build to loot filter, atlas plan and early selling, each with where to do it in Loot Goblin. Ticks are saved per league.

### Added (#144)
- **Act splits:** in the Levelling tab's **Next steps** panel, at the bottom under **From the game log**, click **Campaign time** to see when you reached each act, how long each act took, and your best split from your other characters (green when you're ahead). **Rebuild from game log** fills them in for characters you already played.
- **This session** shows **Where the time went** (the areas you spent the most time in) and levels per hour.

### Added (#143)
- **Lab run checklist:** the Lab tab has a bar above poelab's page to tick off Izaro 1–3 and the treasure key and count darkshrines, with a run timer. Entering Aspirants' Plaza starts a new run; ticking Izaro 3 stops the timer. Nothing is read from poelab.com.

### Added (#142)
- **Open a trade site link in Market search:** paste a pathofexile.com trade search (or bulk exchange) link into the Market search box and press **Open this search** (or Enter); it opens in the Trade site tab. It tells you when the link is for another league.

### Added (#141)
- **Your own chat buttons in the trade companion:** **Your own buttons…** under the whisper list adds up to 8 buttons with your text, for selling, buying or both. Use {name}, {item} and {price} in the text. Like the built-in buttons, each click copies or sends one message.

### Added (#140)
- **Search strings** (Build panel → Notes): copy a stash or vendor search for the build's gems, boots with movement speed, 3/4/5-linked sockets, and maps without the mods your build can't run. One click copies; in game click the search box (or Ctrl+F) and paste. Long lists are split to fit the game's 50-character limit.

### Added (#139)
- **Notes per build** (Build panel → **Notes**): notes and guide text, the **map mods this build can't run** (pick from common ones or type your own) and its **loot filter** (a FilterBlade link or a name). They're saved next to the build, so build sync shares them with friends; friends' notes are read-only.
- **Map check warns** about map mods your active build can't run (red box at the top when you price check a map).
- **Loot filter reminder:** the Build panel shows which loot filter the active build uses, so you remember to switch it in game.

### Added (#138)
- **Seasonal, fun and league themes** (Settings → Appearance): **Seasonal (changes by itself)** picks summer, autumn, winter or spring for today's date (southern hemisphere by default, northern for friends abroad), with holiday themes for a few days: Valentine's, Easter, Halloween, the festive season and New Year. It shows which theme is on and when it changes. **Just for fun:** Loot Goblin, Potato PC, Comic Exile, Vendor Trash and Mirror Tier. **Follow the current league** uses the league's theme (Covens for now; other leagues use your picked theme). Themes in the Loot Goblin window get small background decorations, drawn by us in CSS (can be turned off). No game artwork or logos are used.

## [1.0.88] - 2026-11-15

Released as 1.0.88: the 1.0.87 run was cancelled when GitHub paused Actions on the fork.

### Fixed (#136)
- **About page stuck on "Checking for updates… Please wait":** a window that briefly lost its connection to the app missed the result and kept showing the old state. Windows now get the current update state whenever they (re)connect; a check that gets no answer gives up after 60 s, and a newer check is no longer cut short by an older one finishing. If checking still shows after 20 s, a **Check again** button appears.

### Changed (#134)
- **Gem ticks are easy to tell apart:** gems you've ticked are a green chip with a tick; gems you haven't are a dashed, dimmed outline. Applies to the Next tab's **tick what you have** list and the Build panel's Gems → For my level → **Socket now**. The Next tab's **Missing** label now shows how many.
- **Take out explained:** with one skill set in the build there's nothing to take out, and the hint now says so and names the skill set. For take-out and swap steps, add skill sets in Path of Building named after a level ("Level 12", "Level 30", …).

## [1.0.86] - 2026-11-15

### Fixed (#133)
- **Market Rising, Falling and Outlook were empty in a new league:** poe.ninja only has a day or two of prices at league start, and Loot Goblin needed four. Changes and the week sparkline now show from two days (the column says how many days there are, with a note while the league is new); the 3-day outlook starts once there are four days.

## [1.0.85] - 2026-11-15

### Added (#132)
- **What pays, in the ready-made atlas tree picker:** each content shows what its drops sell for now (average of its 5 dearest drops on poe.ninja; hover for the list), with **Order by what pays** and a link to poe.ninja's atlas trees. It uses the poe.ninja economy prices Loot Goblin already downloads for price checks: no extra requests. It's a guide to what's valuable, not profit per map. Contents whose drops poe.ninja doesn't price (e.g. strongboxes, shrines) show no price.

### Changed (#131)
- **Mastery picks on the passive tree moved to the hover tooltip** ("Build: …") instead of a yellow box on the map, which covered nearby passives.

## [1.0.84] - 2026-11-15

### Added (#130)
- **Optional second Loot Goblin window (for a third screen):** Settings → Path of Building → **Second Loot Goblin window**. Off by default; when on, open it from the tray (**Open second Loot Goblin window**) or tick **Open it when the game starts too**. It has its own tabs, its own All-tab layout and split sizes (starting from the main window's), and remembers its own screen, position and size. In that window, Settings → Appearance → **This window has its own look** gives it its own theme, background and panel opacity. Trade pages, panel hotkeys and the guide's Lab button still go to the main window; the setup guide and What's new only show in the main window.

## [1.0.83] - 2026-11-15

### Added (#129)
- **Lab tab in the Loot Goblin window:** poelab.com (today's labyrinth layouts) opens inside Loot Goblin instead of your browser. The campaign guide's **Today's layout on poelab.com** button (overlay, in-game panel or window) opens the window on this tab without taking focus from the game. The site is shown as-is in its own session, ads included; links to other sites open in your browser (pop-up ads can't flood it). It stays loaded once opened, like the Trade site tab.

### Security (#129)
- In-app site tabs (Trade site, Lab) only hold the page itself to its allowed sites; redirects inside frames on the page (ads, captchas) no longer bounce out to your browser.

## [1.0.82] - 2026-11-15

### Added (#128)
- **Mastery picks written on the passive tree:** under each mastery in the build, the effect to pick (from the levelling tree, else the build), in a small yellow box. Always shown for masteries among the next 5 (cyan border), otherwise once you zoom in a little.

## [1.0.81] - 2026-11-15

### Fixed (#127)
- **Gems → For my level groups gems by link group again:** each group shows its skill (or PoB label) with "link these N", the skill first then its supports, under the gear piece it goes in. Before, gems without a PoB group label each showed on their own. Needs the Path of Building update that installs with it.

## [1.0.80] - 2026-11-15

### Fixed (#126)
- **Passive tree "taken" holes, properly this time:** the tree map now counts everything on the build's path from your class start to a passive you've taken as taken (1.0.79 only filled holes in the current plan's order, not next to passives kept from the previous levelling tree). The Next tab's list follows the map.

### Added (#125)
- **Tick gems as equipped** (Build panel → Gems → For my level): click a gem in **Socket now** to tick it; the header counts how many you have equipped, unticked ones are faded. In **Take out**, gems still ticked stand out in red until you click them once they're out. Ticks are per character and shared with the Next tab's "tick what you have", in every window.

## [1.0.79] - 2026-11-15

### Fixed (#124)
- **Taken passives no longer break when you take or refund an unrelated passive with the same name** (e.g. refunding an off-build +Intelligence node made an Intelligence node in the build's path show as not taken, and "next" pointed back at it). The game log only names passives, so: on the passive tree, a small passive before one you've taken in the plan counts as taken; on the atlas, everything on the build's path from the start to a taken passive counts as taken.

## [1.0.78] - 2026-11-15

### Added (#123)
- **Atlas: next 5 passives** (Atlas tab): the next passives to take in game are numbered 1–5 and coloured cyan on the atlas, following the path to the build's nearest notable you don't have yet (map sustain notables first when it's a tie). Uses what Loot Goblin saw you take (the ticks button sets it if you already have a tree). **next 5** in the toolbar zooms to them; hover lists them in order.

## [1.0.77] - 2026-11-15

### Added (#122)
- **Gems for your level** (Build panel → Gems → **For my level**, the new default; **Whole build** shows the full loadout as before). From your level (game log, or type it in) and the build's levelling skill sets in PoB ("Level 12", "Level 30", …):
  - **Take out:** gems the previous levelling step used that this step doesn't.
  - **Socket now:** gems you can use at your level, by gear piece and link group (new ones in this step underlined).
  - **Coming up:** the next gems by level and what to add / take out at the next step's level.
- Works in the overlay, the in-game Build panel and the Loot Goblin window. Builds with a single skill set show the endgame gems you can already use.

## [1.0.76] - 2026-11-14

### Fixed (#121)
- **Appearance in the Loot Goblin window:** Settings there now has the Appearance page too, and its preview shows in the window.
- **Saving settings in the overlay reaches the other windows straight away** (the Loot Goblin window and in-game panels used to update only after the overlay closed, e.g. when you switched windows). Applies to every setting, not just themes.

## [1.0.75] - 2026-11-14

### Added (#120)
- **Themes and look settings** (Settings → **Appearance**), shown straight away while you change them:
  - **Theme:** Classic (as before), Midnight (modern dark), Wraeclast (warm, PoE style), Abyss (deep purple), High contrast.
  - **Accent colour:** the theme's own, or any colour you pick (highlighted buttons, focused fields, links).
  - **Font** (Fontin Small Caps, Fontin, or System/Segoe UI), **font size** and **corners** (square, normal, round).
  - **Overlay panel opacity:** lower lets the game show through the overlay's panels.
  - **Loot Goblin window background:** the theme's, a colour, or your own picture (with a darken slider), plus **window panel opacity** so the background shows through.
- Applies to the overlay, the in-game panels and the Loot Goblin window. A few drawn things (atlas tree, charts) keep their own colours. Path of Building's own window isn't themed.

### Changed (#119)
- **Weekly data refresh** (GitHub Actions, Wednesdays): regenerates the atlas tree (GGG's official export, newest version), levelling route and quest gems (Exile Leveling, MIT) and opens a PR when anything changed. No more hand updates at league start.

## [1.0.74] - 2026-11-14

### Security (#117)
- **Web pages inside Loot Goblin are locked down further:** the overlay's built-in browser (wiki / trade site) now runs sandboxed with web security on and only opens web links, and pages shown inside the app can't ask for camera, microphone, notifications or location. The app's own windows state Electron's secure settings explicitly.
- **Security baseline** ([SECURITY-BASELINE.md](SECURITY-BASELINE.md)) with automatic checks on every change and weekly: dependency advisories, Electronegativity, OpenSSF Scorecard. The Release workflow no longer pastes the version text into scripts.

### Security (#116)
- **Build tools updated:** Vite 5 → 8, @vitejs/plugin-vue 4 → 6, vue-tsc 2 → 3, TypeScript 5.6 → 5.9, electron-builder 26.9 → 26.18. Clears the high-severity Vite dev-server advisory and the vue-tsc/esbuild ones. No change to what the app does. Remaining npm audit items are lint tools (no fix released yet) and a minimatch ReDoS inside the installer builder; none ship in the app.

## [1.0.73] - 2026-11-14

### Added (#115)
- **Atlas stats panel** (right of the atlas; list button in the atlas toolbar): every stat of the build's passives added up (e.g. 44 small passives → "88% increased Maps found in your Maps"), sorted by what they're about, with a filter. **Build** = the whole atlas build, **Taken** = the part you've taken in game. Click a line to highlight its passives on the atlas. Open by default in the Loot Goblin window, closed in the overlay.
- **Levelling guide, act 2 optional quests** the route skipped: **Einhar's Hunt** (Riverways: capture the beasts, unlocks the Menagerie) and **Safe and Sound** (Dread Thicket off the Northern Forest: claim your hideout, use the Crafting Bench). Hidden when Optional is off; no passive points.

## [1.0.72] - 2026-11-14

### Fixed (#114)
- **Ready-made atlas trees keep map sustain:** with Map sustain ticked, the sustain notables (Shaping the Mountains/Skies/World, Remnants of the Past, Conquered Conquerors, Emerging Realities) go in first, then the content you picked, so several contents no longer push sustain out. "Didn't fit" now lists content and map sustain separately, each name once.

## [1.0.71] - 2026-11-14

### Added (#113)
- **Ready-made atlas trees** (Atlas tab, magic wand): pick the content you farm (Strongboxes, Expedition, Shrines, Essence, Breach, … one or more), Map sustain on or off and the points (up to 150). Loot Goblin takes that content's notables (and multiple-choice notables set to that content) by the shortest path from the start, then map sustain, then small passives with the points left, and says which notables didn't fit. Uses only GGG's official atlas data. The result is a normal atlas build: edit it, copy the link.
- **Atlas builds sync with your builds:** they're saved as files in your builds folder (`<player>/Atlas/<name>.txt`, each holding the pathofexile.com link), so Push uploads them and friends who can see your builds see your atlas builds after Pull (under their name, read-only; Copy makes it yours). Atlas builds you had on this PC move into the folder once. Delete moves the file to Deleted builds like builds.

## [1.0.70] - 2026-11-14

### Changed (#112)
- **Atlas tree panel on the All tab (and in game / overlay) has the full toolbar:** Search atlas and Edit were only on the Atlas tab.

## [1.0.69] - 2026-11-14

### Added (#111)
- **Hotkeys for Market search and the friends' trade board** (Settings → Path of Building; none by default, so they can't clash with the game's keys). Press to open it in the overlay ready to type, press again to close. If the panel is switched off for the overlay (Where panels show), the hotkey opens its tab in the Loot Goblin window.

## [1.0.68] - 2026-11-14

### Fixed (#110)
- **Text fields are easy to see:** search boxes, inputs and dropdowns (atlas search, market search, board, settings, …) now have a dark background and a light outline that turns blue while you type, instead of the panel's own grey. Price check filters keep their look.

## [1.0.67] - 2026-11-14

### Changed (#109)
- **New default All tab layout**: Build, Trade companion and Market history | Levelling | Tree map and Atlas tree (This session moves off; Edit layout → Add panel brings it back). Only new installs and **Reset layout** get it; a layout you arranged yourself stays as it is.

## [1.0.66] - 2026-11-14

### Added (#108)
- **Friends' trade board** (Board tab in the window, overlay menu, All tab → Add panel): three tabs. **Give**: free items for the group; press **Claim** and the poster sees who wants it, with Whisper / Invite buttons. **Sell**: priced items for friends first; **Whisper** sends a buy message. **Wanted**: what someone needs; **I have one** tells them, **Whisper** contacts them.
- **Post** from the window or overlay: paste the item text (Ctrl+C on the item in game) or type a name, set a price for Sell, and the character friends should whisper. Or set the new **Post hovered item to the friends' trade board** hotkey (Settings → Path of Building, none by default) and press it on an item in game.
- Only your group sees it: listings are GitHub issues in the group's private builds repo, posted with your own GitHub sign-in (the same as build sync), so the poster's name can't be faked and only the poster can mark a listing done or remove it. Every chat button sends or copies one message per click; nothing happens by itself. Needs Path of Building fork PR #33 (updates itself).

## [1.0.65] - 2026-11-14

### Fixed (#107)
- **Campaign guide, act 1:** The Way Forward now shows when you get it (The Ledge, from Tarkleigh) and at Prisoner's Gate, instead of only at its act 2 hand-in.
- After killing Brutus the guide tells you to walk on into Prisoner's Gate and take its waypoint before logging out, so the "Waypoint → Prisoner's Gate" step works.

## [1.0.64] - 2026-11-14

### Fixed (#106)
- **Nothing missed while Loot Goblin was closed:** it remembers how far it read the game log, and on start it catches up on levels, passives, atlas passives and session events written meanwhile (an update, a restart). Old trade whispers aren't replayed. No more "Rebuild from log" after an update.
- "Rebuild from log" in the levelling planner no longer resets what's taken on the atlas (the log spans leagues).
- **Campaign guide vendor recipes say what to do and what you get**, e.g. sell white boots + Quicksilver Flask + Orb of Augmentation to any vendor together → magic boots with 10% movement speed (+5% more each time with movement speed boots, up to 30%).

## [1.0.63] - 2026-11-14

### Added (#105)
- **Every window panel now also works in game:** Tree map, Atlas tree, This session, Market history and Market overview can be pinned over the game (Settings → Path of Building → Show while playing) and shown in the overlay (Shift+Space menu), like the guide, trade companion and build panel.
- **Hotkeys for them:** set one per panel in Settings → Path of Building (none by default, so they can't clash with the game's keys). A pinned panel toggles over the game; otherwise the hotkey opens it in the overlay, or the Loot Goblin window's tab if it's switched off there.
- Settings → Where panels show lists the Atlas tree and Market overview too.

## [1.0.62] - 2026-11-14

### Fixed (#104)
- **Settings → About stuck on "Checking for updates":** a check that never got an answer kept that message on screen for good, and every later check waited on it. A check now gives up after 90 seconds and shows **Check again**.
- While an update is downloading or ready to install, checking again keeps showing that (and the **Install now** button) instead of "Checking for updates".
- The error button opened the original app's download page; it now checks again (Release notes links to Loot Goblin's releases).
- Updater messages now go to the app log, so problem reports show why a check failed.

## [1.0.61] - 2026-11-14

### Added (#103)
- **Atlas tab** in the Loot Goblin window (also an All tab panel: Edit layout → Add panel → Atlas tree): the whole atlas passive tree from GGG's official export (3.30.0), with pan, zoom, hover and search.
- **Atlas builds:** add one from a pathofexile.com atlas tree link or code, keep as many as you like, pick the active one, rename, delete, copy its link to share, or open it on pathofexile.com.
- **What you've taken:** atlas passives you allocate in game are ticked from the game log (green = taken, orange = to take). Set the starting point with "I have this whole build" or "I have nothing".
- **Edit:** click a passive to take it with the path to it, or refund it with what hangs off it. Notables with a choice let you pick the effect.

## [1.0.60] - 2026-11-14

### Added (#102)
- **Customisable All tab:** press **Edit layout** (top right of the Loot Goblin window) to arrange the All tab your way. Drag a panel by its bar to move it (drop it on a column's left or right edge for a new column, up to 5), × takes it off, **Add panel** puts it back. Market overview (poe.ninja) and Market search can now go on the All tab too. **Reset layout** goes back to the default. Your current sizes carry over.

### Changed (#102)
- Double-clicking a line between panels evens out just those panels instead of resetting the whole tab.
- Switching a panel back on for the window in Settings → Where panels show puts it back on the All tab if you had taken it off.

## [1.0.59] - 2026-11-14

### Added (#101)
- **Help tab in the Loot Goblin window:** how to use everything (hotkeys, every tab and button, market search, trade site, loadouts, build sharing, campaign guide), an **FAQ**, and **Get a build**: links to popular build guide sites (poe.ninja builds, Maxroll, Mobalytics, poebuilds.cc, pobb.in) and atlas tree guides. The ? on the overlay bar links to it.
- **Setup guide** updated for everything new: "No build yet? Get one" links on the Build step, the Trade site tab and market search on the Trades step, and where to choose where panels show.

### Changed (#101)
- README and in-app tips updated to match the current features.

## [1.0.58] - 2026-11-14

### Changed (#100)
- **All tab layout:** Trades and Market history moved to the left column, under the build panel (drag the lines to resize). The right column now has the tree map and This session, with room for the atlas tree that's coming next.

## [1.0.57] - 2026-11-14

### Fixed (#99)
- **Price check and Trade on a build item did nothing in the Loot Goblin window.** Both now open the item's exact search in the window's Trade site tab, cheapest first. (The full price check window with build impact is still in the overlay over the game.)

## [1.0.56] - 2026-11-14

### Added (#98)
- **Edit loadouts in the Loot Goblin window** (Build tab → pen button):
  - **New loadout** from the one you picked (copies its tree, item set and skill set under one name, e.g. "Level 30"; Path of Building shows them as one loadout).
  - Rename, copy and delete passive trees, item sets and skill sets.
  - Gems of the picked skill set: switch gems and skill groups on or off, change gem level and quality.
  - **Tree map → Edit:** click a passive to take it (with the path to it) or refund it (with what hangs off it). Masteries are still picked in Path of Building.
  - Path of Building makes the changes (the same way as its own buttons) and the build file is saved and synced. The old file is kept in **Build backups** next to your builds folder. Close the build in Path of Building first, or saving there would overwrite these changes.

## [1.0.55] - 2026-11-14

### Fixed (#97)
- **Market search failed with "s.replace is not a function".** Listings with mod data in an unexpected shape are now handled (that part is skipped, the listing still shows), and one odd listing no longer breaks the whole search.

## [1.0.54] - 2026-11-14

### Added (#95)
- **Manage builds in the Loot Goblin window** (Build tab → folder button): rename, move to a folder (new or existing, e.g. `3.30/Witch`), duplicate and delete your builds. The loadout you picked for a build moves with it, and so does the active build.
- **Deleting a build now syncs.** A deleted build is deleted on GitHub too and kept in **Deleted builds** next to your builds folder, so you can get it back. When a friend deletes one of theirs, your copy moves to Deleted builds as well (only if you hadn't changed it). Renames and moves sync the same way. If a lot of builds go missing at once (a moved or emptied folder), nothing is deleted and you get a warning instead.

### Fixed (#96)
- **Campaign guide showed only one reward for quests that give two.** Mercy Mission now shows the flask (item reward) and Nessa's support gem pick, and Breaking Some Eggs shows both gem picks. Picks come before what to buy, so a gem you can take for free is no longer listed as "buy".

### Added (#96)
- **Optional quests in the campaign guide**, marked "optional": A Fixture of Fate (the Library: Golden Pages, then Siosa's gem pick and shop), A Dirty Job (Fetid Pool, 2 respec points), The King's Feast (Utula), Bestel's Epic (Riptide), In Memory of Greust and The Wings of Vastiri, each with its hand-in and reward. The ➕ button at the top of the guide hides or shows them.

## [1.0.53] - 2026-11-14

### Changed (#94)
- **Hold gem levels folds away** (Levelling → Next). Collapsed by default with a count ("27 gems, 9 usable now"); click the header to open it. Open, it's a compact list (name + level to stop at); gems you can't use yet are faded, and hovering shows the details. Your choice is remembered.

### Added (#94)
- **Choose where each panel shows** (Settings → Path of Building → Where panels show): for build, campaign guide, trade companion, market history, market search, tree map and This session, tick **In game**, **Overlay** (Shift+Space) and/or **Loot Goblin window** (All tab). A panel that's in neither In game nor the overlay opens the Loot Goblin window on its tab when you press its hotkey, and the game keeps focus.
- **Trade site tab in the Loot Goblin window.** GGG's official trade site in its own tab, signed in separately from your browser. You sign in on GGG's own page; Loot Goblin never sees your login. Use GGG's own Whisper and Travel to Hideout buttons there. Back / forward / home / bulk exchange buttons on top; it keeps its page while you switch tabs.
- **Trade buttons open in that tab** (price check, build gear panel, market search). Prefer your browser? Settings → Path of Building → turn off "Open Trade buttons in the Loot Goblin window".
- **Market search** (overlay widget menu, magnifier-and-coin icon): type an item name (unique, base type, gem, card…), pick it, and see who's selling, cheapest first. Filters: online sellers or instant buyout, and a max price. Each listing has:
  - **Whisper:** GGG's own buy message for that listing.
  - **Hideout:** `/hideout name`. Works when the seller lets visitors in; most sellers invite you to their party first.
  - **Instant buyout listings:** opens the search in the Trade site tab, where you click GGG's "Travel to Hideout" yourself (needs your trade site sign-in).
  - Whisper and Hideout follow your Chat buttons setting (copy, or send one chat message per click). Nothing is ever sent by itself.

## [1.0.52] - 2026-11-14

### Fixed (#93)
- **Gems tab showed no gems for many levelling builds.** Link groups with no gear piece set in PoB were tucked away under "only for PoB's calculations". They now show in full in a **No slot set in PoB** card at the end (with levels and colours); only groups switched off in PoB stay folded away.

## [1.0.51] - 2026-11-14

### Fixed (#92)
- **Tree map no longer moves on by itself when you level up.** Its "next" passives now follow what you actually allocated (from the game log), like the Next passives list. For a character not followed from level 2, use **Rebuild from game log** in the levelling pane; until then it still guesses from your level.

## [1.0.50] - 2026-11-14

### Added (#90)
- **Market tab, now in two halves** (drag the line to resize): your watchlist on the left, and a poe.ninja market overview on the right:
  - **Prices:** everything poe.ninja prices for your league, most valuable first, with a 7-day mini graph.
  - **Rising / Falling:** the biggest moves over 7 days.
  - **Outlook:** items that climbed steadily all week, and where they'd be in 3 days if the trend holds. It's a projection from the last 7 days to help you plan, not a promise.
  - Filter by group (currency, scarabs, crafting, divination cards, uniques, gems, maps…), search, and a minimum price to hide cheap noise.
  - Star an item in the list to add it to your watchlist; open it on poe.ninja with one click.

## [1.0.49] - 2026-11-14

### Changed (#89)
- Market history: clear **Open on poe.ninja** and **Delete** buttons instead of small icons.

## [1.0.48] - 2026-11-14

### Fixed (#87)
- **Starring an item's poe.ninja price froze the overlay** (you had to restart Loot Goblin). The market history panel kept re-recording the price in a loop.

### Changed (#57)
- Updated Vue (3.5) and vue-i18n (11) under the hood. Nothing should look different.

## [1.0.47] - 2026-11-14

### Added (#86)
- **Use a friend's builds:** with builds shared with you, the build panel has a **Player** dropdown. Pick a player to use their builds (gear, gems, tree, levelling); pick yourself to go back. Their folder is never changed, and logging into one of your characters switches back to your own builds.
- Build sync warns when your folder isn't your GitHub name (private builds need that for Push) and sets it back in one click.

## [1.0.46] - 2026-11-14

### Changed (#85)
- **Private builds are now the default.** Your builds sync to your own private repo (builds-<your GitHub name>), and you get a friend's builds once they approve your **Request access**. Existing installs switch over once with this update; you can still untick **Private builds** in build sync.

## [1.0.45] - 2026-11-14

### Fixed (#84)
- **Guide no longer jumps when you visit another act's town** (e.g. back to Lioneye's Watch from act 2 to hand in a quest). It stays on your step; a town only moves the guide when the route goes there next.
- The session panel's map timer only runs while the Loot Goblin window is shown and you're in a map.

## [1.0.44] - 2026-11-14

### Added (#83)
- **This session panel** (All tab, bottom right; read from the game's log, nothing is sent anywhere):
  - Maps run, time per map (town/hideout trips not counted), average and maps per hour, a live timer for the map you're in, and your last maps.
  - League mechanics met, from the league NPC's voice lines: Bestiary, Incursion, Delve, Betrayal, Blight, Harvest, Delirium, Expedition, Ultimatum, the Envoy, the Maven, Sirus and the Conquerors.
  - Deaths (also per map), trades done, levelling pace (time per level), loading-screen times and disconnects.
  - Hints for slow loading screens, repeated disconnects or dying in many maps.
  - A new session starts by itself after 2 hours without playing, or with **New session**.

## [1.0.43] - 2026-11-14

### Fixed (#82)
- **New players no longer see "No active build: can't read …active.txt".** With no build picked yet, Loot Goblin uses the newest build in your folder (and remembers it). With no builds at all it says how to add one: save a build in Path of Building, or Settings → Path of Building → Copy builds. A renamed or deleted active build is handled the same way.

## [1.0.42] - 2026-11-14

### Added (#81)
- **Resize the panels in the Loot Goblin window:** drag the lines between panels. On the All tab: the three columns, and tree map / trades / market on the right. In the Levelling pane: guide vs. next steps (the guide now starts smaller). Sizes are remembered; double-click a line to reset.

### Changed (#60)
- **Electron 43 → 45.** Clipboard calls are now asynchronous (Electron 44+): item capture (Ctrl+C / price check), chat buttons, Copy buttons and the GitHub sign-in code wait for the clipboard before pressing keys.

## [1.0.41] - 2026-11-14

### Added (#80)
- **Update banner in the Loot Goblin window:** when a new version is downloaded, a green bar says so with **Install now** (Loot Goblin restarts; the game keeps running) and **Later** (it still installs by itself when the game isn't running).

## [1.0.40] - 2026-11-14

### Fixed (#79)
- The setup guide had two top-level elements, which made Vue warn ("Runtime directive used on component with non-element root node") every time the overlay redrew. No visible change.

## [1.0.39] - 2026-11-14

### Added (#78)
- **Hold gem levels:** the Levelling tab lists gems your build keeps below max level (e.g. Clarity at 5 to reserve less) with "stop at level N", from the gem levels in your Path of Building build.
- **Tick the gems you have:** under Gems, "tick what you have" (per character, saved on this PC). Gems you can use at your level but haven't ticked show as **Missing**. The game log has no gem info, so this is manual.
- **Labyrinth panel:** when you enter the lab, the guide shows the lab (Normal / Cruel / Merciless / Eternal) and a **Today's layout on poelab.com** button that opens poelab in your browser. It says "Labyrinth done" after Izaro and closes when you leave.

## [1.0.38] - 2026-11-14

### Changed (#77): easier to read
- **The guide shows what's what:** quests in yellow with a scroll icon, bosses in red with a skull, items and objects in green with a box, places in blue with a pin; plain text is what you do. Each task is a bullet, the current zone is bold, and a small legend sits under the list.
- **Levelling tab sections have proper headers** (small caps with an icon and a line under them): Next passives, Refund, Ascendancy, At level N, Quest gems, Gems, Vendor recipes, From the game log.

## [1.0.37] - 2026-11-14

### Added (#76)
- **The guide follows your build's bandit choice** (Path of Building → Configuration → Bandit quest): kill all three, or help Alira, Kraityn or Oak. Act 2 shows "Bandits: …" at the top and the route for that choice; quest points count 23 instead of 24 when you help a bandit.

## [1.0.36] - 2026-11-14

### Added (#75)
- **Quests worth skipping are marked.** Hand-ins that only give gems your build doesn't use say **skippable**; item rewards say **item reward**; quest items (keys and the like) are never marked, you need those. (In the in-game guide panel, gem-only hand-ins say **gems** – open the Loot Goblin window to see if your build takes one.)
- **Vendor recipes** in the Levelling tab: the useful ones for where you are in the campaign (movement speed boots, weapon damage recipes, +1 spell gem weapon, flask upgrades, chromatic / jeweller's / fusing, chaos resistance, full rare set), with what to sell and what you get. Checked against poedb's recipe list.
- The guide's crafting lines name the bench recipe you pick up there.

### Changed
- "Usable now" is now "Gems in this step usable at level N: x of y · next: <gem> at <level>", so it's clear why it only changes at certain levels.

## [1.0.35] - 2026-11-14

### Added (#74): more from the game log
- **/passives syncs your quests.** Type /passives in game once: the guide ticks exactly the quests listed there and the planner uses that number of quest points.
- **Passives you take are ticked in Next passives** (✓), and the next 5 skip what you already took. Shows unspent points too. Small passives with the same name ("Intelligence") are matched in order, so they can be slightly off.
- **Character stats** in the Levelling tab: deaths (and in this act), campaign time (hover for each act), Kitava's resistance penalty after acts 5 and 10, atlas points.
- **Rebuild from game log** button: reads your whole Client.txt and fills all of the above for every character made since the log started.
- The Loot Goblin window's top bar shows **AFK** when you're AFK in game.
- Fixed: single respec points (not from quests) no longer tick a quest.
- All of it only reads the game's own log file (Client.txt); nothing is sent to the game.

## [1.0.34] - 2026-11-14

### Added (#73)
- **The guide ticks things off from the game log.** When the game says "You have received a Passive Skill Point" (or respec points), the matching quest on the guide gets a ✓. When a boss starts talking (Brutus, Fairgraves, Merveil, …), its kill line gets a ✓. Quest hand-ins themselves aren't in the game log, so quests without a passive or respec reward aren't ticked.
- **Exact quest points in the levelling planner**: for characters followed from level 2, quest points come from those game-log lines instead of the guide's estimate.
- **Settings → Path of Building: Copy builds from another Path of Building**, right under the Path of Building status. Copies the builds of your normal PoB install (found in Documents) or of a folder you pick; originals stay, same-named builds are skipped.

## [1.0.33] - 2026-11-14

### Changed (#72): campaign guide
- **Every quest is in the guide now.** The guide follows a full route for acts 1–10 (from Exile Leveling): each zone lists what to do there — quests to hand in, bosses to kill, quest items to pick up, trials, waypoints, and which way to go (arrows). Waypoint and log-out trips are their own steps.
- **Passive points are shown on the quest**, not the zone: "Hand in The Marooned Mariner **+1 passive**". Respec-only quests say "respec · skippable".
- **In the Loot Goblin window, hand-in lines show your build's gems**: "take Clarity", "buy Flame Dash" (from your Path of Building build and class).
- Going back to town to sell no longer skips ahead in the guide.
- The guide starts from the beginning once after this update; it catches up by itself the next time you enter a zone.

## [1.0.32] - 2026-11-14

### Added (#71)
- **What's new after each update.** The first time you open the Loot Goblin window or the overlay (Shift+Space) after an update, a popup lists what changed since the version you had (this changelog). Shown once per update, in whichever window opens first. **Settings tab → What's new** shows it again. New installs skip it (the setup guide welcomes them).

## [1.0.31] - 2026-11-14

### Changed (#70): first run in the Loot Goblin window
- **A new install opens the Loot Goblin window with the setup guide**, so players can set everything up before starting the game; the overlay and in-game panels use it once they play. If the guide wasn't finished there, the overlay still shows it the first time it opens. Existing installs (guide done) are unchanged.
- **Settings tab → Run setup guide** opens it again in the window (Shift+Space → wand still works in game).

## [1.0.30] - 2026-11-14

### Changed (#69): Loot Goblin window
- **Guide and Next are one Levelling tab.** Campaign guide on top; under it the levelling planner with two new blocks: **Quest gems for this build** (per quest in this act and the next: which reward to *take* for your class and what to *buy* from the vendor afterwards; "All acts" shows the whole campaign) and **At level N** (gems to add and drop when you pass the current levelling tree's level, from the next tree's skill set). Quest/vendor data: Exile Leveling's game-data export (MIT, HeartofPhos), regenerated each league with `tools/gen-quest-gems.py`.
- **All tab:** build | levelling | tree map, trades, market. The tree map there shows the levelling plan: green = taken by now, cyan with numbers = next 5, orange = later in this tree, and zooms in on the next passives (crosshair button zooms back).
- **Tree map is brighter**: lighter background, unallocated nodes and links easier to see.
- Needs Path of Building with PoB fork PR #26 (`keptIds`, next step's gems).

## [1.0.29] - 2026-11-14

### Added (#68)
- **Settings in the Loot Goblin window.** New **Settings** tab with the same pages as Shift+Space → Settings (Path of Building first). Save applies to every window straight away; Cancel undoes unsaved changes. If settings change in another window while you're editing, you get a note.
- **Next on the All tab.** The levelling planner now also sits in the All grid (top right, next to the guide).

## [1.0.28] - 2026-11-14

### Added (#67)
- **Levelling planner: "Next" tab in the Loot Goblin window.** Shows the next 5 passives to take (or the whole order), the levelling tree you're on, passives to refund when you switch trees, new ascendancy notables, and gems: new in this step, coming up (with the level they need) and usable now. Uses trees named after a level in Path of Building ("Level 12", "Leveling lvl 30", "Lv. 60"; the loadout picked in the Build tab is the end goal). Level comes from Client.txt ("is now level", recorded by the overlay; party members' level-ups too, so pick your character if needed) or can be typed in; quest points come from the campaign guide or can be typed in. Points = level − 1 + quest points. No character data is fetched (GGG rules). Needs Path of Building with the `plan` command (PoB fork PR #25).

## [1.0.27] - 2026-11-14

### Added (#66)
- **Campaign guide shows quest passive points.** Zones where a quest gives passive skill points get a yellow **+1 passive** tag (hover: quest name, respec points, who to hand it in to); respec-only quests are marked **respec · skippable**. A line under the list counts quest points passed so far (24 on the route, one of them for killing all three bandits). Added act 10's Control Blocks (Vilenta). Fixed: act 6's Twilight Strand (Lilly) gives respec points only, not a passive point. Checked against poedb, poewiki and mobalytics quest lists.

## [1.0.26] - 2026-11-14

### Changed (#65)
- **Trade whispers are shared between windows.** Sold or ✕ in the Loot Goblin window closes the trade in the HUD too (and the other way round), and a window opened later still shows the open trades. Open trades older than 3 hours drop off.

### Changed (#64): GGG rules
- "Not affiliated with Grinding Gear Games" now also shows in the app (Settings → About, the setup guide's last step, the Loot Goblin window), not only in the README.
- Requests the app makes to pathofexile.com, poe.ninja and poeprices now say who they come from: the User-Agent ends in `LootGoblin/<version> (+github link)`.

## [1.0.25] - 2026-11-14

### Changed (#63)
- **Open the Loot Goblin window when the game starts** (was: when Loot Goblin starts). Opens without taking focus, once per game launch; if you close it while playing it stays closed until the next launch. Turning it on while the game runs opens it right away. Same setting, so it stays ticked.

## [1.0.24] - 2026-11-14

### Removed (#62): GGG rules
- **Stash tracker removed.** It needed your POESESSID login cookie, which GGG's rules don't allow in shared apps. The saved (encrypted) session and stash snapshot are deleted on start. Use PoE Overlay (a registered GGG app) for stash tracking.
- **Live character comparison turned off**: equipped gear, the character's tree/gems/level, following the character you play and the character list. They used pathofexile.com's character-window pages, which aren't part of GGG's official API. Build impact, gems, tree and the tree map compare with your PoB build only. Can return through GGG's official API if app registration reopens.

## [1.0.23] - 2026-11-14

### Added (#61)
- **Tree map in the Loot Goblin window.** Build → **Tree map** tab draws the whole passive tree for the build and loadout picked above: green = you have it, orange = to take, purple = on your character but not in the build (yellow when no character is compared). Drag to pan, wheel to zoom, double-click or ⛶ to fit, hover for the node's stats and mastery effects, search box highlights nodes by name or stat. Only the build's (and your character's) ascendancy is drawn; cluster jewel nodes are counted, not drawn. Needs the PoB fork with the `treeMap` command.

## [1.0.22] - 2026-11-14

### Added (#59)
- **Loot Goblin window for a second screen.** A normal window with every panel in one place: build (gear / gems / tree, build and loadout pickers, sync, import), campaign guide, trades + ledger, market history and stash tracker. Tabs for each panel or **All** at once. Open it from the tray (double-click the icon, or **Open Loot Goblin window**), by starting Loot Goblin again from the Start menu while it runs, or automatically (Settings → Path of Building → **Open the Loot Goblin window when it starts**; from 1.0.25: when the game starts). Remembers its screen, position, size and tab; if that screen is gone it opens on the main one. Panels follow the game live like the overlay; Trade and price check from the build panel open in the overlay.
- Guide step, trade ledger and market watchlist stay in step between the overlay, HUD and the desktop window (a trade is logged once).

## [1.0.21] - 2026-11-14

### Fixed (#58)
- **Trade ledger, campaign guide progress and market watchlist now survive a restart.** The installed app's local server used a new random port on every start, and the panels' saved data is tied to the port, so it started empty each time. It now uses a fixed port (47284, this PC only); if that's taken it falls back to a random one for that run. Data from earlier runs can't be recovered.

## [1.0.20] - 2026-11-14

### Security (#55)
- Electron 40 → **43.8.10** (clears the high-severity Electron advisories for ≤42.11.15). Electron 44's async clipboard rewrite and 45's safeStorage change are a later step. Dev runs: Electron now downloads its binary on the first `npm run dev` instead of during `npm ci`.
- Dev runs show version **0.0.0-dev** instead of upstream's 3.29.108 (releases still get their version from the Release workflow).

## [1.0.19] - 2026-11-14

### Added (#49)
- **Private builds (per player)** in the build sync box (needs the PoB fork's per-player repos): each player's builds live in their own private repo; **Request access** opens the GitHub form to ask a player to share theirs. Off by default until the group has switched.

### Security (#48)
- **No secrets in problem reports.** GitHub tokens, Authorization headers, POESESSID cookies and token/password values are blanked out of the error text, stack and log lines before a report is sent (home folder was already removed).
- **Safer build imports.** Links only download from the supported build sites over https, also after redirects; 15 s timeout and 2 MB limit; a PoB code that unpacks to more than 32 MB is refused (protects against "zip bomb" codes).
- Clipboard writes from the overlay pages are plain text up to 100 KB.
- Path of Building fork (PoB PRs #21, #22; installed copies update PoB on their own): Pull only writes safe build paths inside the builds folder (a crafted file name in the repo could otherwise write anywhere on the PC), https-only sync with size caps; per-player repo support.

## [1.0.18] - 2026-11-13

### Added (#47)
- **Start Loot Goblin with Windows** (Settings → Path of Building, and the setup guide's extras step). On by default: Loot Goblin starts in the tray when you sign in to Windows. Installed app only.

## [1.0.17] - 2026-11-13

### Fixed (#46)
- **Updates install without clicking through the installer.** The installer is the step-by-step kind, so an update opened the whole wizard and waited for Next. Updates now install silently (notice first), then Loot Goblin starts again by itself.

## [1.0.16] - 2026-11-13

### Security (#45)
- **Local server only answers Loot Goblin's own pages.** It already listened only on this PC, but a web page open in your browser (or a DNS-rebinding page) could connect to its WebSocket and send overlay commands (chat, build push, problem reports, clipboard). Now the Host must be this PC's loopback address (or the host given with `--listen`) and browser requests must come from the overlay's own address. Refused attempts are logged.
- Files served from URLs (app pages, `/uploads`) can't leave their folder; missing files answer 404 instead of an unhandled stream error.
- Links from pages open in the browser only if they're http(s); the overlay and HUD windows can't navigate away from the overlay's pages; the trade-site `<webview>` gets no preload or Node. The GitHub sign-in page only opens on github.com.
- Update check also runs 90 s after start even if the overlay page never connects, so a broken release can still be replaced automatically.
- Dependencies: electron-updater 6.8.11, ws 8.23.0, electron-builder 26.18 (with its tar / app-builder-lib fixes), esbuild 0.28.2 and other non-breaking audit fixes; AppImage patch regenerated for app-builder-lib 26.18. GitHub Actions in our workflows pinned by commit SHA.

### Changed (#44)
- **Path of Building is no longer inside the installer** (726 MB → overlay only, ~100 MB). On first run Loot Goblin downloads PoB from our PoB fork's `master` branch into `%LOCALAPPDATA%\Loot Goblin\PathOfBuilding`: file by file from PoB's own `manifest.xml`, every file hash-checked, progress bar in the setup guide (and Settings → Path of Building), a notification for people who already finished the guide, **Try again** on failure. After that PoB updates itself with its own updater (Check for Update works in the PoB window); Loot Goblin also checks master at start while the PoB window is closed, so build impact stays current.
- Updating from an older Loot Goblin: the installer moves the old `resources\PathOfBuilding` to the new folder first, so only changed files download (full download if that wasn't possible). A PoB-folder setting pointing at the old place is ignored. Settings, builds and the GitHub sign-in stay where they were.
- Uninstalling removes the downloaded PoB (settings and builds in Documents\Loot Goblin stay).
- Release workflow no longer bundles PoB; PoB is released with the PoB fork's **Release PoB (master)** workflow.

## [1.0.14] - 2026-11-13

### Fixed (#43)
- Updates found sooner: Loot Goblin checks for a new release every 30 minutes and when the PC wakes from sleep or is unlocked (was every 16 hours, so an update released while you were away waited until the app restarted). Installing still waits until the game is closed.

## [1.0.13] - 2026-11-13

### Added (#41)
- Setup guide: **copy builds from an earlier Path of Building** (Documents\Path of Building\Builds, or the build save path in its Settings.xml). Copies into your player folder (or the builds folder), keeps sub folders, never overwrites; uploaded by auto sync when signed in. Main only copies from the folder it found itself.

## [1.0.12] - 2026-11-13

### Added (#40)
- **First-run setup guide**: opens by itself the first time the overlay is opened (Shift+Space), then only from the wand button on the top bar. Seven skippable steps: build sharing (GitHub sign-in, player folder, **Request access** to POE-Builds), game log + PoB / builds / player folders (shows what was found, Browse…), character (account name with a Check button that reads the public character list once, follow character), panels (hotkeys, pin over the game, clicks go through, solid background, opacity), trade companion buttons (copy / send, auto-hide), extras (market history, problem reports, stash tracker) and a summary. Changes apply right away. Setting flag `pob.setupDone`.

## [1.0.11] - 2026-11-13

### Added (#39)
- **Automatic problem reports**: crashes and code errors (Loot Goblin, overlay pages, the bundled PoB) open a GitHub issue in the private POE-Builds/poe-builds repo with your GitHub sign-in (label `auto-report`; one issue per problem, repeats add a comment; at most 5 per run; Windows user folder removed). Needs PoB fork #18. Setting: Settings → Path of Building → Send problem reports automatically (on).
- Tray **Report a problem…** opens a new issue in POE-Builds/poe-builds with the version filled in.

## [1.0.10] - 2026-11-13

### Fixed (#38)
- Import button missing when the build panel is pinned over the game (HUD). It's there now: while the import box is open, that panel takes the keyboard so you can paste and type; the game gets focus back after Import (or when you click the game).

## [1.0.9] - 2026-11-13

### Changed (#36)
- Gems by gear piece: sockets no longer have to match gem colours (in PoE1 any gem fits any socket now; a socket of the gem's colour only adds 10% quality). Slots show sockets + links needed ("6S · 6L") and a "colour bonus x/y" note instead of "needs 3G more".

## [1.0.8] - 2026-11-13

### Added (#35)
- **Build sharing from the overlay** (cloud button in the build panel): Sign in with GitHub (code is copied, GitHub opens; finishes by itself), Pull / Push / Sync now with progress and results, player folder, Sync automatically. Uses the bundled PoB's sync (`src\SyncServer.lua`), so PoB and Loot Goblin share one sign-in and one sync state. Warns when Loot Goblin reads builds from another folder than PoB syncs.
- Auto sync: Pull when Loot Goblin starts; Push a few seconds after Loot Goblin changes your folder (import, active build).
- **Import a PoB code or link** (import button in the build panel): pobb.in, poe.ninja, pastebin, maxroll, pob.codes, rentry, poedb or the code itself. Pick name and folder, optionally make it the active build. No PoB window needed.
- **Ctrl+P** opens Path of Building (Settings → Path of Building → Open Path of Building hotkey).
- Empty Builds folder / Player settings now follow PoB's build sync (`BuildSync.json`), also for a PoB git clone.

### Fixed (#34)
- Build panel: the Gems tab also showed the Gear list underneath.

## [1.0.7] - 2026-11-13

### Fixed
- Tray **Open Path of Building** said "not found": the PoB repo and the bundled copy name the exe `Path{space}of{space}Building.exe` (#33).

## [1.0.6] - 2026-11-13

### Added
- A downloaded update installs by itself as soon as Path of Exile isn't running (checked once a minute, process list only), then Loot Goblin starts again. While you play it waits; the notification and tray item still let you update right away (#32).
- In-game notice (bottom of the screen) when an update starts downloading and when it's ready, because Windows hides its own notifications while a game runs full screen (#32).

## [1.0.5] - 2026-11-13

No changes (release to test updating from 1.0.4).

## [1.0.4] - 2026-11-12

### Added
- Windows notification when an update starts downloading and when it's ready (click it to restart and update) (#31).
- Tray menu shows **Restart to update to x.y.z** once an update is downloaded (#31).

### Changed
- Updating on quit now shows the installer's progress and starts Loot Goblin again afterwards (upstream installed silently and left it closed) (#31).

## [1.0.3] - 2026-11-12

### Fixed
- Bundled Path of Building takes the player folder from the GitHub sign-in it shares with PoB (PoB fork #16).

## [1.0.2] - 2026-11-12

### Added
- The installer includes the Path of Building fork (`resources\PathOfBuilding`); tray menu **Open Path of Building**. PoB updates come with each Loot Goblin release (PoB's own updater is off in this copy) (#29).
- Empty Path of Building settings now mean defaults: bundled PoB, builds in `Documents\Loot Goblin\Builds`, player from PoB's build sharing (or no player folder). Build impact is on by default for new installs (#29).

### Fixed
- Tree tab: ascendancy names in blue instead of yellow (yellow means "other mastery effect") (#30).
- Switching character (dropdown or in game) now refreshes gear, gems and tree: a fetch still running for the old character is dropped, the first fetch after a switch may come after 5 s instead of 30 s, and the panels ask again by themselves when the rate limit allowed nothing yet (#30).
- HUD panels can't be resized past the game window or screen any more (older oversized panels shrink to fit) (#30).

## [1.0.0] - 2026-11-12

First Loot Goblin release.

### Added
- Windows installer "Loot Goblin", with self-update from this repo's releases (#25, #28).
- Character dropdown in the build panel (#23).
- Tree tab: keystones, ascendancy, notables, masteries and jewel sockets compared with your character (#24).
- **Build impact** in the price check: shows what an item does to your PoB build, compared with the build's gear and with your current character (items, tree, gems and level from the public Characters tab) (#1, #4).
- **Build panel** with Gear and Gems tabs. Copy, Trade and Price check buttons per item; build and loadout picker (#5, #8).
- **Copy** button in the price check, for GGG's in-game market (#5).
- **Gems by gear piece**: one card per slot with socket colours, links and what's missing (#19, #20).
- **Follow the played character**: switches on login, remembers the build per character (#21, #22).
- **Campaign guide** for acts 1–10. It follows Client.txt and only moves forward (#8, #14).
- **Trade companion**: opens on trade whispers; chat buttons copy or send the command (#8, #17).
- **Ledger**, **Market history** and an optional **Stash tracker** (#8).
- **Show while playing**: pinned panels as separate windows over the game that you can drag and resize. Clicks can go through to the game, set per panel. Hotkeys Ctrl+G / Ctrl+H / Ctrl+T (#11–#18).
- Settings → Path of Building: Browse… pickers. Dev runs keep their settings in `config.dev.json` (#6).
- Upstream release check workflow (weekly PR when Awakened PoE Trade releases) (#8).

### Fixed
- Crash when price-checking build items with an Eater/Exarch implicit (#7).
- PoB colour codes and link IDs showing in loadout names (#9).
- PoE crashing while the guide was shown over the game. Pinned panels now use their own small windows (#10, #11).
- Pinned panels showing at the login screen or at game launch (#13, #15).
- Pinned panels no longer accepting clicks after alt-tabbing (#16).
- Guide jumping back to act 1 zones from act 6+ (#14).
- Campaign guide not finding Client.txt when both Steam and standalone PoE are installed (#12).
