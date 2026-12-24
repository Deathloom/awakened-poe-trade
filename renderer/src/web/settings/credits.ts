// Deathloom fork (4 Dec 2026): every source, project and library Orbhoarder uses
// that needs or deserves credit, in one list. Shown in Settings → Credits and
// licences (same page in PoE1 and PoE2) and mirrored in CREDITS.md at the repo
// root (tests/credits.test.mjs checks the two stay in step). Small credits where
// a licence asks for them in place (the wiki drop line, NeverSink tier hover,
// tree maps) stay where they are and point here.

export type CreditGame = 'both' | 'poe1' | 'poe2'

export interface Credit {
  name: string
  // what Orbhoarder uses it for
  what: string
  licence: string
  url: string
  licenceUrl?: string
  // copyright holder, when the licence asks for the notice
  by?: string
  game: CreditGame
}

export interface CreditGroup {
  title: string
  items: Credit[]
}

const MIT = 'https://opensource.org/license/mit'
const CC_BY_NC_SA = 'https://creativecommons.org/licenses/by-nc-sa/3.0/'

export const GGG_NOTICE = "This product isn't affiliated with or endorsed by Grinding Gear Games in any way."

export const CREDIT_GROUPS: CreditGroup[] = [
  {
    title: 'Grinding Gear Games',
    items: [
      {
        name: 'Path of Exile and Path of Exile 2',
        what: 'Game names, game data, item and currency icons and tree art are © Grinding Gear Games. Icons are loaded at run time from GGG\'s image server and tree art from your own Path of Building copy; none of it is bundled with Orbhoarder. Path of Exile is a trademark of Grinding Gear Games.',
        licence: '© Grinding Gear Games',
        url: 'https://www.pathofexile.com/',
        by: 'Grinding Gear Games',
        game: 'both'
      },
      {
        name: 'GGG tree data exports',
        what: 'Passive tree (PoE1 and PoE2) and Atlas tree data (JSON only, no art), fetched at most once a day.',
        licence: 'GGG data export',
        url: 'https://github.com/grindinggear/skilltree-export',
        by: 'Grinding Gear Games',
        game: 'both'
      },
      {
        name: 'Official trade site',
        what: 'Price check searches and the Trade site tab use GGG\'s own trade site (PoE1 and PoE2).',
        licence: '© Grinding Gear Games',
        url: 'https://www.pathofexile.com/trade',
        by: 'Grinding Gear Games',
        game: 'both'
      }
    ]
  },
  {
    title: 'Orbhoarder\'s own art',
    items: [
      {
        name: 'Orbhoarder original art',
        what: 'The logo and the icon set (mod tags, influences, league mechanics, maps, tabs, badges, empty states) are original art drawn for Orbhoarder, never traced from or based on GGG\'s art. Made by tools/gen-icons.mjs.',
        licence: 'MIT',
        url: 'https://github.com/Deathloom/awakened-poe-trade/tree/dev/renderer/public/icons',
        licenceUrl: MIT,
        by: 'Orbhoarder',
        game: 'both'
      }
    ]
  },
  {
    title: 'Apps Orbhoarder is built on',
    items: [
      {
        name: 'Awakened PoE Trade',
        what: 'The app Orbhoarder is a fork of: price check, overlay, hotkeys.',
        licence: 'MIT',
        licenceUrl: 'https://github.com/SnosMe/awakened-poe-trade/blob/master/LICENSE',
        url: 'https://github.com/SnosMe/awakened-poe-trade',
        by: 'Alexander Drozdov (SnosMe) and contributors',
        game: 'both'
      },
      {
        name: 'Exiled Exchange 2',
        what: 'PoE2 price check code and data (kept apart in renderer/src/poe2).',
        licence: 'MIT',
        licenceUrl: 'https://github.com/Kvan7/exiled-exchange-2/blob/master/LICENSE',
        url: 'https://github.com/Kvan7/exiled-exchange-2',
        by: 'Alexander Drozdov and the Exiled Exchange 2 contributors',
        game: 'poe2'
      },
      {
        name: 'Path of Building Community',
        what: 'Build stats, gear, gems, tree and crafting data (PoE1), run from Orbhoarder\'s fork Deathloom/PathOfBuilding.',
        licence: 'MIT',
        licenceUrl: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding/blob/dev/LICENSE.md',
        url: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding',
        by: 'Path of Building Community',
        game: 'poe1'
      },
      {
        name: 'Path of Building Community (PoE2)',
        what: 'The same for PoE2, run from Orbhoarder\'s fork Deathloom/PathOfBuilding-PoE2.',
        licence: 'MIT',
        licenceUrl: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/dev/LICENSE.md',
        url: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2',
        by: 'Path of Building Community',
        game: 'poe2'
      },
      {
        name: 'woke-poe-trade',
        what: 'Ideas (rewritten, no code copied): instant price card, mod tier list, listing marks, jewel finders, drop data, loot filter editor.',
        licence: 'MIT',
        url: 'https://github.com/guybnd/woke-poe-trade',
        by: 'Alexander Drozdov and contributors',
        game: 'both'
      },
      {
        name: 'awakened-poe-trade-loot-filter',
        what: 'Ideas (rewritten): loot filter editor, Divine re-roll odds, Div cards and Disenchant; first divination card list snapshot.',
        licence: 'MIT',
        url: 'https://github.com/Vlad-Linnik/awakened-poe-trade-loot-filter',
        by: 'Alexander Drozdov and contributors',
        game: 'both'
      }
    ]
  },
  {
    title: 'Data sources',
    items: [
      {
        name: 'RePoE (repoe-fork)',
        what: 'Mod tiers and spawn weights, refreshed by the app after a patch. Notice in data/LICENSE-RePoE.md.',
        licence: 'MIT',
        licenceUrl: MIT,
        url: 'https://github.com/repoe-fork',
        by: '2016 brather1ng',
        game: 'both'
      },
      {
        name: 'pathofexile-dat and dat-schema',
        what: 'Read the PoE2 Conquerors of Wraeclast tables from the game files for the Conquerors helper (troops, battles, castle buildings). Done offline on GitHub, not in the app.',
        licence: 'MIT',
        licenceUrl: MIT,
        url: 'https://github.com/poe-tool-dev/dat-schema',
        by: 'SnosMe and the poe-tool-dev contributors',
        game: 'poe2'
      },
      {
        name: 'NeverSink\'s Indepth Loot Filter',
        what: 'Item value tiers ("worth picking up?") for PoE1 and PoE2, read once a day. Notice in data/NEVERSINK-LICENSE.txt.',
        licence: 'MIT',
        licenceUrl: MIT,
        url: 'https://github.com/NeverSinkDev/NeverSink-Filter',
        by: 'NeverSink',
        game: 'both'
      },
      {
        name: 'PoE Wiki',
        what: 'Drop levels and drop sources, Harvest craft costs, Expedition and Betrayal rewards, via its Cargo API; text shortened. Free and non-commercial.',
        licence: 'CC BY-NC-SA 3.0',
        licenceUrl: CC_BY_NC_SA,
        url: 'https://www.poewiki.net/',
        by: 'PoE Wiki contributors',
        game: 'poe1'
      },
      {
        name: 'PoE2 Wiki',
        what: 'The same for PoE2, via its Cargo API; text shortened. Free and non-commercial.',
        licence: 'CC BY-NC-SA 3.0',
        licenceUrl: CC_BY_NC_SA,
        url: 'https://www.poe2wiki.net/',
        by: 'PoE2 Wiki contributors',
        game: 'poe2'
      },
      {
        name: 'poe.ninja',
        what: 'Prices and price history (PoE1 and PoE2); build site links.',
        licence: 'Used with thanks',
        url: 'https://poe.ninja/',
        game: 'both'
      },
      {
        name: 'poeprices.info',
        what: 'Rare item price prediction in the price check (when switched on).',
        licence: 'Used with thanks',
        url: 'https://www.poeprices.info/',
        game: 'both'
      }
    ]
  },
  {
    title: 'Guides and sites linked',
    items: [
      {
        name: 'Atlas tree and strategy authors',
        what: 'Advisor links to their trees and guides, never copied: Fubgun, bLut, Sanavixx, Path of Chigurh, rhino9192, POEGuy, Kassadus, HurricaneGaming94, FGKorbyn21 and others on poeatlasplanner.com, Maxroll and Mobalytics (incl. Fubgun\'s PoE2 trees).',
        licence: 'Linked only',
        url: 'https://poeatlasplanner.com/',
        game: 'both'
      },
      {
        name: 'poelab.com',
        what: 'Today\'s labyrinth layouts, shown as-is in the Lab page.',
        licence: 'Linked only',
        url: 'https://www.poelab.com/',
        game: 'poe1'
      },
      {
        name: 'Build and guide sites',
        what: 'Opened or imported from on request: Maxroll, Mobalytics, pobb.in, pob.codes, pastebin, Craft of Exile, timesaver.gg and the other sites in Help → Get a build; the PoE2 Conquerors Guides and Strategy advisor link the guides they summarise (conquestcapped, metaroad, AOEAH, pathofexile.gg, poe-vault, outputlag, EGamersWorld, Dving, Destructoid, Instant Carry, RankedBoost, farmofexile, poeatlasplanner, and YouTube guides by Fubgun, DropGrifter, SaVeQ, DEADRABB1T, BawLoch, Moxsy, ronarray, Duleblade, Path of Evening, Sheepishly, Redviles, Allie, Yangmal, Fridgely and Warlug).',
        licence: 'Linked only',
        url: 'https://maxroll.gg/poe',
        game: 'both'
      }
    ]
  },
  {
    title: 'Open-source libraries',
    items: [
      { name: 'Electron', what: 'App shell.', licence: 'MIT', url: 'https://www.electronjs.org/', by: 'GitHub Inc. and contributors', game: 'both' },
      { name: 'electron-overlay-window', what: 'Overlay on top of the game.', licence: 'MIT', url: 'https://github.com/SnosMe/electron-overlay-window', by: 'Alexander Drozdov', game: 'both' },
      { name: 'uiohook-napi and libuiohook', what: 'Global hotkeys.', licence: 'MIT / LGPL-3.0', url: 'https://github.com/SnosMe/uiohook-napi', by: 'Alexander Drozdov; Alexander Barker (libuiohook)', game: 'both' },
      { name: 'Vue, vue-i18n and VueUse', what: 'User interface.', licence: 'MIT', url: 'https://vuejs.org/', by: 'Evan You and contributors', game: 'both' },
      { name: 'Tailwind CSS', what: 'Styles.', licence: 'MIT', url: 'https://tailwindcss.com/', by: 'Tailwind Labs', game: 'both' },
      { name: 'Font Awesome Free', what: 'Icons.', licence: 'Icons CC BY 4.0, fonts OFL 1.1, code MIT', licenceUrl: 'https://fontawesome.com/license/free', url: 'https://fontawesome.com/', by: 'Fonticons, Inc.', game: 'both' },
      { name: 'ApexCharts', what: 'Price charts.', licence: 'MIT', url: 'https://apexcharts.com/', by: 'ApexCharts', game: 'both' },
      { name: 'Small libraries', what: 'tippy.js, luxon, vuedraggable, qrcode-generator, sockette, neverthrow, fastest-levenshtein, dot-prop, fast-deep-equal, @sindresorhus/fnv1a.', licence: 'MIT', url: 'https://github.com/Deathloom/awakened-poe-trade/blob/dev/renderer/package.json', game: 'both' }
    ]
  }
]

export const ALL_CREDITS: Credit[] = CREDIT_GROUPS.flatMap(g => g.items)
