# Credits and licences

Everything Orbhoarder uses that needs or deserves credit, with its licence. The same list is in the app under **Settings → Credits and licences** (PoE1 and PoE2); it comes from `renderer/src/web/settings/credits.ts`, and `tests/credits.test.mjs` checks that every entry there is named here. Orbhoarder is free, for friends; nothing is sold.

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.

Orbhoarder's own code is MIT, same as upstream; see [LICENSE](./LICENSE).

## Grinding Gear Games

| Name | Used for | Licence |
|---|---|---|
| [Path of Exile and Path of Exile 2](https://www.pathofexile.com/) | Game names, game data, item and currency icons and tree art are © Grinding Gear Games. Icons are loaded at run time from GGG's image server and tree art from the player's own Path of Building copy; none of it is bundled or committed. | © Grinding Gear Games |
| [GGG tree data exports](https://github.com/grindinggear/skilltree-export) | Passive tree (PoE1 and PoE2) and Atlas tree data, JSON only, no art; fetched at most once a day. | GGG data export |
| [Official trade site](https://www.pathofexile.com/trade) | Price check searches and the Trade site tab (PoE1 and PoE2). | © Grinding Gear Games |

## Orbhoarder's own art

| Name | Used for | Licence |
|---|---|---|
| [Orbhoarder original art](https://github.com/Deathloom/awakened-poe-trade/tree/dev/renderer/public/icons) | The logo and the icon set (mod tags, influences, league mechanics, maps, tabs, badges, empty states) are original art drawn for Orbhoarder, never traced from or based on GGG's art. Made by `tools/gen-icons.mjs`; see `renderer/public/icons/README.md`. No GGG art is bundled or committed. | MIT |

## Apps Orbhoarder is built on

| Name | Used for | Licence |
|---|---|---|
| [Awakened PoE Trade](https://github.com/SnosMe/awakened-poe-trade) | The app Orbhoarder is a fork of. © Alexander Drozdov (SnosMe) and contributors. | MIT |
| [Exiled Exchange 2](https://github.com/Kvan7/exiled-exchange-2) | PoE2 price check code and data, kept apart in `renderer/src/poe2/` and `renderer/public/data/poe2/`. © Alexander Drozdov and the Exiled Exchange 2 contributors. | MIT |
| [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding) | Build stats, gear, gems, tree and crafting data (PoE1), from the fork [Deathloom/PathOfBuilding](https://github.com/Deathloom/PathOfBuilding). | MIT |
| [Path of Building Community (PoE2)](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) | The same for PoE2, from the fork [Deathloom/PathOfBuilding-PoE2](https://github.com/Deathloom/PathOfBuilding-PoE2), at the release pinned in `main/src/pob/pob2-pin.ts`. | MIT |
| [woke-poe-trade](https://github.com/guybnd/woke-poe-trade) | Ideas, rewritten without copying code: instant price card, mod tier list, listing sort/bait marks/Low ≈ High, jewel finders, drop data, loot filter editor. © Alexander Drozdov and contributors. | MIT |
| [awakened-poe-trade-loot-filter](https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter) | Ideas, rewritten: loot filter editor, Divine re-roll odds, Div cards and Disenchant; the first divination card list snapshot. © Alexander Drozdov and contributors. | MIT |

## Data sources

| Name | Used for | Licence |
|---|---|---|
| [RePoE (repoe-fork)](https://github.com/repoe-fork) | Mod tiers and spawn weights, refreshed by the app after a patch (`tools/gen-mod-tiers.mjs`). © 2016 brather1ng; notice in `renderer/public/data/LICENSE-RePoE.md`. | MIT |
| [pathofexile-dat and dat-schema](https://github.com/poe-tool-dev/dat-schema) ([pathofexile-dat](https://www.npmjs.com/package/pathofexile-dat)) | Read the PoE2 Conquerors of Wraeclast tables from the game files for the Conquerors helper, offline in GitHub Actions (`tools/gen-conquerors.mjs`, `.github/workflows/conquerors-data.yml`); the app ships the result as `renderer/public/data/poe2/conquerors.json`. © SnosMe and the poe-tool-dev contributors. | MIT |
| [NeverSink's Indepth Loot Filter](https://github.com/NeverSinkDev/NeverSink-Filter) and its [PoE2 version](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) | Item value tiers ("worth picking up?"), read at most once a day per game (`tools/gen-neversink-tiers.mjs`). © NeverSink; notice in `renderer/public/data/NEVERSINK-LICENSE.txt`. | MIT |
| [PoE Wiki](https://www.poewiki.net/) | Drop levels and drop sources, Harvest craft costs, Expedition and Betrayal rewards, via the Cargo API; text shortened (markup removed). Orbhoarder is free and non-commercial; `renderer/public/data/wiki-drops.json` and `wiki-content.json` stay under this licence. | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| [PoE2 Wiki](https://www.poe2wiki.net/) | The same for PoE2 (`renderer/public/data/poe2/wiki-drops.json`). | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) |
| [poe.ninja](https://poe.ninja/) | Prices and price history (PoE1 and PoE2); build site links. | Used with thanks |
| [poeprices.info](https://www.poeprices.info/) | Rare item price prediction in the price check, when switched on. | Used with thanks |

## Guides and sites linked

| Name | Used for | Licence |
|---|---|---|
| [Atlas tree and strategy authors](https://poeatlasplanner.com/) | Advisor links to their trees and guides, never copied: Fubgun, bLut, Sanavixx, Path of Chigurh, rhino9192, POEGuy, Kassadus, HurricaneGaming94, FGKorbyn21 and others on poeatlasplanner.com, Maxroll and Mobalytics (incl. Fubgun's PoE2 trees). | Linked only |
| [poelab.com](https://www.poelab.com/) | Today's labyrinth layouts, shown as-is in the Lab page. | Linked only |
| [Build and guide sites](https://maxroll.gg/poe) | Opened or imported from on request: Maxroll, Mobalytics, pobb.in, pob.codes, pastebin, Craft of Exile, timesaver.gg and the other sites in Help → Get a build; the PoE2 Conquerors Guides and Strategy advisor link the guides they summarise (conquestcapped, metaroad, AOEAH, pathofexile.gg, poe-vault, outputlag, EGamersWorld, Dving, Destructoid, Instant Carry, RankedBoost, farmofexile, poeatlasplanner, and YouTube guides by Fubgun, DropGrifter, SaVeQ, DEADRABB1T, BawLoch, Moxsy, ronarray, Duleblade, Path of Evening, Sheepishly, Redviles, Allie, Yangmal, Fridgely and Warlug). | Linked only |

## Open-source libraries

| Name | Used for | Licence |
|---|---|---|
| [Electron](https://www.electronjs.org/) | App shell. | MIT |
| [electron-overlay-window](https://github.com/SnosMe/electron-overlay-window) | Overlay on top of the game. | MIT |
| [uiohook-napi and libuiohook](https://github.com/SnosMe/uiohook-napi) | Global hotkeys. | MIT / LGPL-3.0 |
| [Vue, vue-i18n and VueUse](https://vuejs.org/) | User interface. | MIT |
| [Tailwind CSS](https://tailwindcss.com/) | Styles. | MIT |
| [Font Awesome Free](https://fontawesome.com/) | Icons. | [Icons CC BY 4.0, fonts OFL 1.1, code MIT](https://fontawesome.com/license/free) |
| [ApexCharts](https://apexcharts.com/) | Price charts. | MIT |
| [Small libraries](https://github.com/Deathloom/awakened-poe-trade/blob/dev/renderer/package.json) | tippy.js, luxon, vuedraggable, qrcode-generator, sockette, neverthrow, fastest-levenshtein, dot-prop, fast-deep-equal, @sindresorhus/fnv1a. | MIT |

<!-- Original art: Orbhoarder's own art set doesn't exist yet. When it does, add its line here and in credits.ts. -->
