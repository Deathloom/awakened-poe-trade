// Deathloom fork (app review wave S1, 1 Dec 2026): Help's "Where is what", the
// tool list, the All tab panel list and the tour all come from here, keyed by the
// same tab and sub-tab ids the window uses (desktop/tabs.ts). tests/help-index.test.mjs
// fails when a tab, sub-tab or All panel has no entry, or a tool points at a tab that
// doesn't exist. Text is our own simple HTML (<b>, <i>), shown with v-html.
// Pure (no Vue, no Config).
import type { Game } from '@ipc/game'

// text: both games; poe2: replaces it while PoE2 is the active game
export interface HelpText { text: string, poe2?: string }

export function helpText (h: HelpText, game: Game): string {
  return game === 'poe2' && h.poe2 != null ? h.poe2 : h.text
}

// key: a top tab ('mapping') or a sub-tab ('mapping/split')
export const TAB_HELP: Record<string, HelpText> = {
  'overview': {
    text: 'Everything at once. Three ready-made layouts: <b>Levelling</b> (guide, tree map, build progress, pace, Lab, bench recipes, trades, cheat sheets), <b>Mapping</b> (atlas tree, tree map, This session, Farming, Map mods, Boss readiness, price alerts, cheat sheets, trades) and <b>Trader</b> (trades, price alerts, Market search, Market, Bulk sell). The drop-down at the top right picks Levelling or Mapping; <b>Auto</b> switches to Mapping on your first map and back to Levelling for a new character. <b>Edit layout</b>: drag panels by their bar (onto a column\'s edge for a new column), × takes one off, <b>Add panel</b> adds any panel below, <b>Ready-made layout</b> swaps in a preset, <b>Reset layout</b> goes back to the default. Drag the lines between panels to resize; double-click a line to even them out.',
    poe2: 'Everything at once. Three ready-made layouts, made for PoE2: <b>Levelling</b> (guide, tree map, build progress, trades, cheat sheets), <b>Mapping</b> (tree map, This session, Farming, Boss readiness, Loot split, price alerts, cheat sheets, trades) and <b>Trader</b> (trades, price alerts, Market search, Market, Bulk sell). The drop-down at the top right picks Levelling or Mapping; <b>Auto</b> follows the game. <b>Edit layout</b>: drag panels by their bar, × takes one off, <b>Add panel</b> adds one, <b>Ready-made layout</b> swaps in a preset, <b>Reset layout</b> goes back to the default. PoE1-only panels (Atlas tree, Map mods, Lab, Pace log, Bench recipes) are hidden while you play PoE2.'
  },
  'levelling': { text: 'The campaign: guide, the next passives, quest gems and gem swaps, and the Lab. Bench recipes are in Reference → Recipes.', poe2: 'The PoE2 campaign guide (acts and interludes), moving on by itself as you enter zones.' },
  'levelling/guide': {
    text: 'Campaign guide above, levelling planner below (drag the line between them). The guide moves on by itself when you enter the next zone on the route (from the game log); the arrows fix it by hand. Hand-ins show what to pick for your build and what to buy after. The planner shows the <b>next passives</b> (‹ › one, « » five), <b>quest gems</b> to take or buy, <b>gem swaps</b> per level, gems to hold back, vendor recipes for your act, stats from the game log and <b>Pace</b> (act splits and levels per hour against an earlier fresh start). Name PoB trees after a level ("Level 12", "Level 30") and the planner uses them as steps.',
    poe2: 'The PoE2 campaign guide: acts and interludes, moving on by itself as you enter the next zone (Client.txt). The arrows fix it by hand. The levelling planner (next passives, quest gems, gem swaps) needs a Path of Building (PoE2) build and is not in PoE2 yet.'
  },
  'levelling/lab': { text: "Today's labyrinth layouts on poelab.com (community site, shown as-is) next to your run checklist. Trials tick from the game log; labs done from Izaro's last words." },

  'mapping': { text: 'Everything for a map session.', poe2: 'Everything for a waystone session.' },
  'mapping/atlas': {
    text: 'Atlas tree builds. The drop-down picks one; ⋯ adds one from a pathofexile.com atlas link or makes a <b>ready-made tree</b> for the content you farm, copies the share link, renames or deletes. Green = taken, orange = still to take; step along with the arrows. <b>Edit</b>: click a passive to take or refund it. <b>Stats</b> adds up what the passives give. Atlas builds sync with your builds, so friends can see (and copy) them.'
  },
  'mapping/session': { text: 'This session: map timer, maps run, and the loot you add per map, and a <b>drop counter</b> (pick an item: count +1 and its poe.ninja price goes on the map\'s loot; right-click a chip for one less). Death recap is switched on or off here.', poe2: 'This session: waystone timer, maps run, and the loot you add per map (exalted prices), and a <b>drop counter</b> (pick an item: count +1 and its poe.ninja price goes on the map\'s loot; right-click a chip for one less). Death recap is switched on or off here.' },
  'mapping/mods': { text: 'Map mods to colour in the map check: the same list as Settings → Maps, with its own Save.' },
  'mapping/farm': { text: 'Farming and advisor: the Strategy advisor\'s Top 3 right now (from Profit → Advisor) at the top; ▶ starts farming one. Name what you\'re farming; maps with loot added in This session then show profit per map and per hour, by strategy or league mechanic, with a weekly card and a nudge when a strategy drops off. <b>Cost per map</b>: add the scarabs, fragments or map you put in each map of a strategy (poe.ninja priced, plus a typed extra); the table then shows cost per map and the return (loot per 1 spent), so you see which setups really pay. <b>Break-even</b> under it says how much loot a map must bring and whether your own maps of that strategy pay off; a new strategy can start from another one\'s saved set.' },
  'mapping/split': { text: 'Party loot split: type the drop value (div or chaos; ex in PoE2), add players and shares, and copy one line for party chat. The party list is kept.' },

  'build': { text: 'Your Path of Building build. <b>Build</b> (top right) picks the build and loadout; <b>⋯</b> has Import, Build sharing, What changes between stages, Compare, Edit loadouts and Manage builds (with earlier versions to restore).' },
  'build/build': { text: 'Gear, gems and tree of the active build. Compare your character file with the build (Gear → ⚖ Compare). Tree map: jewel sockets show hollow when empty and filled in the jewel\'s colour; hover one for what fits it.', poe2: 'Gear, gems and tree of the active Path of Building (PoE2) build. Tree map: jewel sockets show hollow when empty and filled in the jewel\'s colour.' },
  'build/progress': { text: 'Build progress: tree step, gem and gear ticks, <b>Upgrade finder</b> (best gain per chaos for every slot you haven\'t ticked), <b>Best mods per slot</b> (what each mod the base can roll adds), <b>Jewel finders</b> (Megalomaniac, Watcher\'s Eye, Forbidden pair) and <b>Boss readiness</b>.', poe2: 'Build progress: tree step, gem and gear ticks, <b>Upgrade finder</b> (best gain per exalted), <b>Best mods per slot</b>, <b>Jewel finders</b> (Megalomaniac by name) and <b>Boss readiness</b>.' },
  'build/get': { text: 'No build yet? Paste a Path of Building code or pobb.in link, or open one of the build sites for the game you play. Friends\' builds are listed too.' },

  'craft': { text: 'Crafting tools.', poe2: 'Divine Orb re-roll odds and jewel finders (the other crafting tools use PoE1 data).' },
  'craft/craft': { text: 'Crafting simulator: try a craft on an item step by step before you spend the currency. "Craft this" on a build gear row opens it here.' },
  'craft/divine': { text: 'Divine re-roll: paste the item (Ctrl+Alt+C in game), set the rolls you want and see the odds per Divine Orb and how many you need on average.' },
  'craft/costs': { text: 'Crafting costs: crafting currency prices with a week\'s trend, and a sum of what your craft costs.' },
  'craft/timeless': { text: 'Timeless jewel explorer: what each seed gives in your build\'s sockets.' },
  'craft/jewels': { text: "Jewel finders (also Build → Progress): Megalomaniac (suggested cluster notables for your main skill), Watcher's Eye (your auras) and Forbidden Flame/Flesh pairs for your ascendancy, each opening a trade search.", poe2: 'Jewel finders (also Build → Progress): Megalomaniac (Diamond) by notable name, opening a PoE2 trade search.' },

  'market': { text: 'Prices from poe.ninja. The <b>1 div = … c</b> button shows the divine trend, a converter, a ratio alert (ping when 1 div crosses a level you set) and your wallet.', poe2: 'Prices from poe.ninja (PoE2). The divine chip shows the divine price in exalted, a converter, a ratio alert (ping when 1 div crosses a level you set) and your wallet.' },
  'market/watched': { text: 'Items you watch (star them in the market list or a price check): a week of prices, and a <b>price alert</b> (the bell on the row): above / below a price, or a ±% move from now. It fires once when the price crosses the line, on your phone (Settings → Tools) or as a Windows notification, even with the Market closed.' },
  'market/all': { text: 'Every poe.ninja price: risers, fallers and outlook. In the window it sits to the right of Market.' },
  'market/shop': { text: 'Shopping: what your build still needs (uniques and gems at the cheapest poe.ninja price, rares priced on click). Tick what you have. <b>Budget plan</b> lists what to buy first when money is short (cheapest first, by total spent: league-start gear plan). ⋯ → <b>Make loot filter add-on…</b> writes "your filter + Orbhoarder.filter" next to your filter with what\'s still to buy highlighted.', poe2: 'Shopping: a buy list you fill in (no PoB-PoE2 build to read yet), with poe.ninja prices and a PoE2 loot filter view of what you want.' },
  'market/sell': { text: 'Sell list: value now, a week of prices, "Falling: sell soon" or "Rising: can wait", and a copy button for a ~price note.' },
  'market/bulk': { text: 'Bulk sell: type the Currency Exchange ratio you see and compare it with poe.ninja; Copy makes a WTS line.' },

  'profit': { text: 'Currency tools.', poe2: 'Advisor and Currency counter (gems, div cards and disenchanting are PoE1 only).' },
  'profit/content': { text: 'Content value: what each reward of a content is worth today and how to farm it. Inscribed Ultimatums first: rewards by tier (doubled Divine Orbs, uniques, mirrored rare), priced with poe.ninja and sorted by profit; click a row for how to get it, <b>How to farm</b> for the steps. Blight: oil prices, the most valuable Blighted / Blight-ravaged maps and what popular amulet anoints cost in oils (pick it in the content list). <b>Essences</b>: Deafening drops, the 3 Shrieking → 1 Deafening vendor upgrade and corrupt-only essences. <b>Bestiary</b>: the most valuable beasts and beastcraft costs. <b>Harvest</b>: lifeforce per 1,000 and which fossil / catalyst / Delirium Orb / essence swaps pay. <b>Betrayal</b>: Veiled Chaos Orb, Syndicate cards and the Research bench crafts. <b>Abyss</b>, <b>Delve</b> (fossils, resonators), <b>Incursion</b> (Vial upgrades of Temple uniques) and <b>Strongboxes</b> (their cards). Price check an Inscribed Ultimatum for its own reward minus sacrifice, a Worth it / Skip verdict and modifiers risky for your build.', poe2: 'Content value: what each reward of a content is worth today and how to farm it. <b>Essences</b>: Greater, Perfect, corrupted and Abyss essences, priced with poe.ninja and sorted by profit; click a row for how to get it, <b>How to farm</b> for the steps. <b>Abyss</b>: Abyssal bones and the Abyss omens. Inscribed Ultimatum rewards, Blight, Bestiary, Harvest, Betrayal, Delve, Incursion and Strongboxes are PoE1 only (in PoE2 the Inscribed Ultimatum is the Trial of Chaos key).' },
  'profit/advisor': { text: 'Advisor: which farming strategy makes the most currency now. A strategy list from public guides priced with poe.ninja, labelled Highest profit, Easiest good option and Cheapest to start; filter by what your build can run. After 10 maps of a strategy in Farming your own numbers replace the estimate. <b>Start run</b> sets Farming to that strategy and its cost per map. <b>Mechanic drops</b>: every league mechanic by its most valuable drop, with how to get it, key drops and the divination cards only it drops, priced with poe.ninja.', poe2: 'Advisor: your own Farming strategies ranked by profit per hour (after 10 maps each). <b>Mechanic drops</b>: each league mechanic by its most valuable drop, with how to get it, priced with poe.ninja. The PoE2 strategy list comes after the 11 Dec league start.' },
  'profit/gems': { text: 'Gem levelling profit: buy level 1, sell levelled, per slot-day; + tracks the gems you are levelling now.' },
  'profit/counter': { text: "Currency counter: what your typed stash counts are worth at today's poe.ninja prices (one list per game)." },
  'profit/cards': { text: 'Div cards: divination card sets vs their reward at poe.ninja prices, best flips first.' },
  'profit/dust': { text: 'Disenchant: uniques by Thaumaturgic Dust per chaos.' },

  'trade': { text: 'Trading right now.' },
  'trade/whispers': { text: 'Incoming and outgoing trade whispers with buttons for the usual chat commands, and a ledger of what you bought and sold.' },
  'trade/search': { text: 'Market search: type an item, pick it, see who sells it cheapest first. <b>Whisper</b> uses GGG\'s own buy message; <b>Hideout</b> is /hideout name. Instant buyout listings open in Trade site.' },
  'trade/site': { text: "GGG's official trade site inside the window. Sign in on GGG's own page; Orbhoarder never sees your login. The <b>★</b> button saves the search you are on under a name and lists your saved searches (per game, this PC)." },

  'friends': { text: 'Your group (POE-Builds members).' },
  'friends/board': { text: "Friends' trade board: <b>Give</b> (Claim), <b>Sell</b> (Whisper), <b>Wanted</b> (I have one). Post with the item text (Ctrl+C in game) or a name; matches with your Shopping list show in yellow." },
  'friends/goals': { text: 'League goals for your group (PoE1 and PoE2 keep their own board, per league). Add goals (a tick, or a count such as 50 divines), then set your own progress <b>by hand</b>: nothing is read from the game. Everyone\'s progress shows under each goal. Share it with your build-sharing group (opt-in, travels with Push / Pull) or <b>copy a share string</b> into chat: a friend pastes it under Import to get the same goals and see your progress.' },
  'friends/group': { text: 'Opt-in sharing with your build-sharing group: your <b>league race card</b> (character, level, campaign time, deaths from the game\'s log) and your <b>Shopping list</b>. Shows the race for this game and league, and what friends still need (yellow when it is on your Sell list). Travels with Push / Pull; turning it off removes your file.' },
  'friends/activity': { text: "One line per thing your group did, newest first: posts and replies on the friends' trade board, and builds a Pull brought in new or changed (with when). Uses what Orbhoarder already has; sign in under Build sharing to see your group." },
  'friends/sharing': { text: 'Build sharing: sign in with GitHub and builds sync by themselves. Nobody sees your builds until you let them. Pull shows what changed in a friend\'s build since your copy.' },

  'web': { text: 'poe.ninja in the window: Stash tracker (PoE1), Builds, Economy and Account. Signed in separately from your browser; Orbhoarder never reads the page.', poe2: 'poe.ninja (PoE2) in the window: Builds, Economy and Account. Signed in separately from your browser; Orbhoarder never reads the page.' },

  'reference': { text: 'Things you look up.' },
  'reference/sheets': { text: 'Cheat sheets for league mechanics: Covens (with Fate reward values), Betrayal, Heist, Delve, Sanctum, Temple, Lab and map mechanics. The <b>zone card</b> pops the matching sheet over the game when you enter such a zone.', poe2: 'Cheat sheets for PoE2: ascendancy trials, Ritual, Breach, Delirium, Expedition, Abyss and the atlas. The <b>zone card</b> pops the trials sheet over the game when you enter a trial.' },
  'reference/recipes': { text: 'Vendor recipes and the campaign bench recipes to pick up, by act, with the next one on your route. Click one in the guide when you have it; ticks count for all your characters.' },
  'reference/tracking': { text: 'This league: <b>Thread planner</b>, <b>Viscera</b>, <b>Temple</b>, <b>Wombgifts</b>, <b>Challenges</b> (tick them yourself), a league checklist and the <b>league recap</b>.', poe2: 'This league: the league recap (the PoE1 planners have no PoE2 counterpart).' },
  'reference/alerts': { text: 'Every alert of the last 7 days in one list, newest first, so a missed toast or callout is not lost: trade whispers, price alerts, map warnings for your build, Path of Building problems, friends\' board matches and new patch notes. Filter by kind, Clear empties it. Kept on this PC only.' },
  'reference/help': { text: 'This page: where everything is, the tools, hotkeys, where to get a build and the FAQ. The <b>?</b> at the top right of every tab opens its part here.' },

  'settings': { text: 'Every setting, in five groups with a search box. <b>Appearance</b>: theme, text size, colour-blind-safe colours. <b>Panels</b>: where each panel shows. <b>Tools</b>: phone link, Save diagnostics, the error log. <b>About</b>: Help, What\'s new, the tour and the setup guide.' }
}

// tools that live inside a tab (or over the game): Help lists them with a link
// to their place. where: a tab or sub-tab key from TAB_HELP, or 'game' (over the game)
export interface ToolHelp extends HelpText {
  id: string
  name: string
  where: string
  // where to click, when it isn't the tab itself
  how?: string
  poe1Only?: boolean
}

export const TOOL_HELP: ToolHelp[] = [
  { id: 'jump-to', name: 'Jump to anything', where: 'game', how: 'Ctrl+K over the game or in the Orbhoarder window (the 🔍 at the top); change it in Settings → Hotkeys', text: 'Type a few letters of any tab, sub-tab, tool or setting and press Enter to go there. Over the game it opens the Orbhoarder window on that place. Tools you switched off in the Switchboard are left out.' },
  { id: 'price-check', name: 'Price check', where: 'game', how: 'Check key (Ctrl+D) over an item', text: 'Prices, and what the item does to your Path of Building build ("vs build gear" and "vs character").' },
  { id: 'instant-card', name: 'Instant price card', where: 'game', how: 'price check on a currency, scarab or rune stack', text: 'A small card beside the pointer: price each, your stack, 7-day change and a warning when the poe.ninja price looks fake. Press the hotkey again for the full window. Off in Settings → Price check.' },
  { id: 'listing-quality', name: 'Listing quality', where: 'game', how: 'price check any rare', text: 'Listings sorted by real value, "bait?" on far-too-cheap rows, a Low ≈ High line, a currency chip, same-seller highlight, and a "Thin market, slow sell" or "Few listings" chip when few listings match (hover it for why).' },
  { id: 'claude-link', name: 'Copy for Claude', where: 'game', how: 'Settings → Price check → Copy for Claude (off by default), then price check an item', text: 'A Copy for Claude… button under the price check shows a preview, then copies the item text, trade prices and search link (and, if you tick it, your earlier checks this session) to paste into Claude. Orbhoarder sends nothing itself; what you paste goes to Anthropic under your Claude settings.' },
  { id: 'map-scan', name: 'Map scan', where: 'game', how: 'Scan key (set it in Settings → Hotkeys) over a map', text: 'Reads the hovered map\'s mod lines from the screen and checks them like a copied map: your colours, mods your build can\'t run and mods dangerous for it. A misread line can be fixed in one click (pick the right mod; the fix is remembered on this PC). Nothing is copied: the clipboard stays as it is. Display only; the picture stays on this PC. Windows only.', poe2: 'Reads the hovered waystone\'s mod lines from the screen and shows the waystone warnings for your build. A misread line can be fixed in one click (pick the right mod; the fix is remembered on this PC). Display only; the picture stays on this PC. Windows only.' },
  { id: 'mod-tiers', name: 'Mod tiers', where: 'game', how: 'hover a stat line in a price check', text: 'Every tier of that mod for the base, best first, with its range and item level; your tier in yellow. PoE1 also shows how rare each tier is (1 in N new affixes). Updates itself after game patches.' },
  { id: 'drop-info', name: 'Drop info', where: 'game', how: 'price check a unique or a base', text: 'Where a unique drops (boss, league mechanic, no longer drops) or the area level a base starts dropping at, from the PoE / PoE2 community wiki (CC BY-NC-SA). Hover for the full wiki text; "wiki" opens the page.' },
  { id: 'unid-gamble', name: 'Unidentified unique gamble', where: 'game', how: 'price check an unidentified unique', text: 'Every unique it can be, priced: worst, average and best case.' },
  { id: 'divine-font', name: 'Divine Font versions', where: 'game', how: 'price check a gem', poe1Only: true, text: 'The Lab\'s Divine Font versions of the gem with their prices.' },
  { id: 'map-check', name: 'Map check', where: 'game', how: 'Check key (Ctrl+D) twice over a map, waystone, contract, blueprint or logbook (first press prices it)', text: 'Your coloured mods, and mods dangerous for your build with a red edge (hover for why). "Your log" shows the profit per hour and per map your Farming log says this map earns you (your runs of this map, else your strategy or recent maps).', poe2: 'Waystone check: your coloured mods, the mods dangerous for your build, and "Your log": profit per hour and per map from your Farming log (your strategy or recent maps).' },
  { id: 'zone-card', name: 'Zone cheat card', where: 'reference/sheets', how: 'enter a Delve, Heist, Temple, Sanctum or Lab zone', text: 'The matching cheat sheet pinned over the game until you leave; Shift+Space → Hide for this visit, untick the box at the bottom of a sheet to stop it.', poe2: 'Entering a Trial of the Sekhemas or Trial of Chaos pins the ascendancy trials sheet over the game until you leave.' },
  { id: 'level-ping', name: 'Level-up card', where: 'levelling', how: 'level up while you play (switch: Levelling tab, top right)', text: 'A short card over the game when your character levels up and there is something to do: passive points still to spend (with the next passives of your levelling tree), gems of your Path of Building build you can use from this level and where to get them, and the next levelling tree with its gem swap. It never moves the planner by itself. PoE2: points to spend until the PoE2 levelling planner exists.' },
  { id: 'death-recap', name: 'Death recap', where: 'mapping/session', how: 'die in a map', text: 'A card over the game: the zone, deaths this map and session, the flagged mods of the map you checked before it, up to three likely fixes from your Path of Building build (uncapped resistances, chaos resistance, the smallest hit you survive; the map\'s mods move the matching one to the top) and tips. Off switch in This session.' },
  { id: 'essence-scan', name: 'Essence scan', where: 'game', how: 'hover an essence monster, press your Scan key (set it in Settings → Hotkeys)', text: 'Reads the essences of the monster off the screen and shows their poe.ninja prices, the total, and each one a tier up (PoE1: what a corruption upgrade could make it, plus the corruption-only essences). Windows only. Screen reading only: nothing is sent to the game.' },
  { id: 'value-bag', name: 'Value bag', where: 'game', how: 'check an item, then Open as… → Add to value bag (or set its Direct shortcut in Settings → Hotkeys)', text: 'A running list of the items you add, each with its poe.ninja price, and the total (rares and magic gear: type your own price). Change a count, remove a row, Copy as text, Clear with Undo. Kept until you close Orbhoarder; nothing is read from your stash.' },
  { id: 'loot-filter-editor', name: 'Loot filter editor', where: 'game', how: 'check an item, then Open as… → Loot filter rule', text: 'Shows the rule of your loot filter that matches the item: Hide it, move it to another tier, edit the rule, Undo. Then reload the filter in game. Only your local .filter file is changed.' },
  { id: 'loot-filter-addon', name: 'Loot filter add-on', where: 'market/shop', how: '⋯ → Make loot filter add-on…', text: 'Writes "your filter + Orbhoarder.filter" with what your build still needs highlighted; your own filter is never changed.', poe1Only: true },
  { id: 'get-a-build', name: 'Get a build', where: 'build/get', text: 'Import box and build sites for the game you play, also as the empty Build panel and the import button beside the build picker.' },
  { id: 'upgrade-finder', name: 'Upgrade finder', where: 'build/progress', how: 'Find upgrades', text: 'Path of Building checks every slot you haven\'t ticked against your character file, best gain per chaos first (rares: Price on click).', poe2: 'Path of Building (PoE2) checks every slot you haven\'t ticked, best gain per exalted first.' },
  { id: 'best-mods', name: 'Best mods per slot', where: 'build/progress', how: 'pick a slot, Rank mods', text: 'Path of Building adds each mod the slot\'s base can roll (best tier for its item level) to the build\'s item, one at a time, and ranks them by what they add (DPS %, eHP %). Mods the item already has are skipped. PoE1 and PoE2.' },
  { id: 'jewel-finders', name: 'Jewel finders', where: 'build/progress', text: "Megalomaniac, Watcher's Eye and Forbidden pair searches for your build (also Craft → Jewel finders).", poe2: 'Megalomaniac (Diamond) by name (also Craft → Jewel finders); the other finders are PoE1 jewels.' },
  { id: 'tree-overlay', name: 'Tree over the game', where: 'game', how: 'overlay menu (Shift+Space), or set a hotkey in Settings → Hotkeys', text: 'Your build\'s passives still to take (orange) and the next 5 of your levelling step (cyan, numbered) drawn over the game\'s own passive tree. Open the tree in game (P), then Line up: drag and turn the wheel until the rings sit on the passives, or 2 points (click a ring, then the same passive in game, twice). Kept per screen size; move the game\'s tree and you drag again. Screen only: nothing is read from the game.' },
  { id: 'jewel-sockets', name: 'Jewel sockets on the tree map', where: 'build/build', text: 'The tree map marks jewel sockets: hollow when empty, filled in the jewel\'s colour; cluster sockets say what fits.' },
  { id: 'boss-readiness', name: 'Boss readiness', where: 'build/progress', text: 'The build\'s saved PoB stats (max hit, resistances, DPS) against a rule of thumb per pinnacle boss.' },
  { id: 'divine-reroll', name: 'Divine re-roll', where: 'craft/divine', text: 'Odds of the rolls you want per Divine Orb.' },
  { id: 'loot-split', name: 'Loot split', where: 'mapping/split', text: 'Who gets what of a party drop, as one line for party chat.' },
  { id: 'content-value', name: 'Content value', where: 'profit/content', text: 'Inscribed Ultimatum rewards by tier, priced with poe.ninja and sorted by profit, with how to farm them; the price check shows one inscription\'s reward minus sacrifice. Blight oils, Blighted maps and anoint costs too.' },
  { id: 'strategy-advisor', name: 'Strategy advisor', where: 'profit/advisor', text: 'Which farming strategy makes the most currency now: guide estimates priced with poe.ninja, replaced by your own runs after 10 maps. Top 3 also on Mapping → Farming and advisor.' },
  { id: 'div-cards', name: 'Div cards', where: 'profit/cards', poe1Only: true, text: 'Card sets vs their reward, best flips first.' },
  { id: 'disenchant', name: 'Disenchant', where: 'profit/dust', poe1Only: true, text: 'Uniques by Thaumaturgic Dust per chaos.' },
  { id: 'price-lines', name: 'Price alerts', where: 'market/watched', how: 'the bell on a watched row', text: 'An alert when an item\'s price crosses your line or moves by a %, on your phone or as a Windows notification.' },
  { id: 'spoken-callouts', name: 'Spoken callouts', where: 'settings', how: 'Settings → Callouts', text: 'Your PC reads trade whispers and dangerous map mods out loud (off by default).' },
  { id: 'recent-alerts', name: 'Recent alerts', where: 'reference/alerts', text: 'Missed a toast? The last 7 days of whispers, price alerts, map warnings and other alerts in one list.' },
  { id: 'diagnostics', name: 'Save diagnostics', where: 'settings', how: 'Settings → Tools → Save diagnostics…', text: 'One zip of logs and versions for a bug report, with your names and paths taken out.' },
  { id: 'problem-dot', name: 'Problem dot', where: 'settings', how: 'The small dot on the top bar (next to 🔍) and on the overlay bar', text: 'Dim when all is well. Lights up amber when prices are an old copy (poe.ninja down) or a map, waystone or essence scan missed lines, and red when prices couldn\'t be downloaded, Path of Building isn\'t found or errors were written to the error log. Hover for what is wrong and what to do; click (or Run checks) opens Settings → Tools, which runs the health check and has the Error log. Mark errors as seen clears the errors. PoE1 and PoE2; problems about one game show only while you play it.' },
  { id: 'before-update', name: 'Settings from before an update', where: 'settings', how: 'Settings → Tools → Settings backup → Before each update', text: 'When an update has downloaded, Orbhoarder keeps a copy of your settings and panel data (the last 3 updates, on this PC only). If an update lost or broke something, Restore… the copy from before it and pick what to take. PoE1 and PoE2 data are both in it.' },
  { id: 'hotkey-card', name: 'Hold to show all hotkeys', where: 'settings', how: 'Settings → Hotkeys → Hold to show all hotkeys over the game (pick a key, Off by default)', text: 'Hold the key you picked (F1 to F12, ` or Scroll Lock) for a moment while the game is in front: a card over the game lists every hotkey you set, grouped into items, panels, overlay and chat. Let go to close it. Only that key is watched, and nothing is sent to the game. PoE1 and PoE2 show their own keys.' },
  { id: 'session-discord', name: 'Copy session for Discord', where: 'mapping/session', how: 'Session panel → ⋯ → Copy for Discord (or Last session → Copy for Discord)', text: 'Copies a few lines to paste in Discord: maps (waystones in PoE2) and average time, deaths, trades, profit and per hour, best map, levels gained, counted drops, most time and content. Only what the Session panel already shows; nothing is sent anywhere.' },
  { id: 'undo', name: 'Undo after clearing', where: 'settings', how: 'The bar at the bottom after you clear something', text: 'For 10 seconds after you clear the sell, bulk or crafting list, the currency counts, the temple plan, recent alerts, bench recipe or challenge ticks, your tab counts or start a new session, an Undo button puts it back. PoE1 and PoE2; switching game drops the offer.' },
  { id: 'tab-use', name: 'Your tab use', where: 'settings', how: 'Settings → Your tab use', text: 'How often you open each tab and sub-tab, per game, most used first, and which ones you never opened. Counted on this PC only and never sent anywhere (not in diagnostics or a backup). Copy as text to share it if you want; switch counting off or clear it there.' },
  { id: 'error-log', name: 'Error log', where: 'settings', how: 'Settings → Tools → Error log → Open log folder', text: 'Errors and lines a map, waystone or essence scan couldn\'t read are written to orbhoarder.log (capped at about 3 MB) for bug review. Stays on this PC.' }
]

// every All tab panel (desktop/all-panels.ts ids)
export const PANEL_HELP: Record<string, HelpText> = {
  guide: { text: 'Campaign guide and, in the window, the levelling planner (next passives, quest gems, gem swaps).', poe2: 'Campaign guide.' },
  pace: { text: 'Act splits, deaths and levels per hour against an earlier fresh start (PoE1 campaign).' },
  lab: { text: 'Lab trials ticked from the game log, the next lab and this tree\'s ascendancy notables.' },
  bench: { text: 'Campaign bench recipes by act, next one on your route.' },
  atlas: { text: 'Atlas tree builds, step along one.' },
  session: { text: 'Map timer, maps run and loot.' },
  mods: { text: 'Map mods to colour in the map check.' },
  farm: { text: 'Profit per map and per hour.' },
  split: { text: 'Party loot split.' },
  gear: { text: 'Gear, gems and tree of the active build; Get a build when you have none.' },
  tree: { text: 'Passive tree with the next passives and jewel sockets.' },
  progress: { text: 'Tree step, ticks, Upgrade finder, Best mods per slot, Jewel finders, Boss readiness.' },
  boss: { text: 'Boss readiness: your build against each pinnacle boss.' },
  divine: { text: 'Divine re-roll odds.' },
  market: { text: 'Watched items, shopping and sell lists, bulk sell.' },
  alerts: { text: 'Your price alerts and the ones that fired.' },
  bulk: { text: 'Bulk sell ratios vs poe.ninja.' },
  money: { text: 'Currency counter, gems, div cards, disenchant, Loot split, Farming.', poe2: 'Currency counter, Loot split, Farming.' },
  trades: { text: 'Trade whispers and your ledger.' },
  search: { text: 'Who sells an item, cheapest first.' },
  board: { text: "Friends' trade board." },
  cheats: { text: 'Cheat sheets, recipes and league planners.', poe2: 'PoE2 cheat sheets.' }
}

// the tour's line per top tab (the tour opens each tab as it goes)
export const TOUR_TEXT: Record<string, HelpText> = {
  overview: { text: 'Everything at once. <b>Edit layout</b> adds, moves and resizes panels, or swaps in a ready-made Levelling, Mapping or Trader layout. It switches between Levelling and Mapping by itself.' },
  levelling: { text: "Campaign guide, quest gems, gem swaps and the next passives; it follows the game log, so it moves on as you do. <b>Lab</b> has today's labyrinth layouts.", poe2: 'The PoE2 campaign guide; it follows the game log, so it moves on as you do.' },
  mapping: { text: 'Your atlas tree builds, <b>This session</b> (map timer and loot), <b>Map mods</b>, <b>Farming and advisor</b> (profit per hour, best strategies now) and <b>Loot split</b> for parties.', poe2: '<b>This session</b> (waystone timer and loot), <b>Farming and advisor</b> (profit per hour, best strategies now) and <b>Loot split</b> for parties.' },
  build: { text: 'Gear, gems and tree of your Path of Building build. <b>Progress</b> shows how far along you are, with the Upgrade finder; <b>Get a build</b> has build sites if you need one.' },
  craft: { text: 'A crafting simulator, Divine Orb re-roll odds, crafting costs, the timeless jewel explorer and jewel finders.', poe2: 'Divine Orb re-roll odds and jewel finders.' },
  market: { text: 'Prices of items you watch next to all poe.ninja prices, your Shopping and Sell lists, Bulk sell and price alerts.' },
  profit: { text: 'Currency tools: a currency counter for your stash, gem levelling, divination card flips and disenchanting.', poe2: 'A currency counter for your stash at poe.ninja prices.' },
  trade: { text: "Trading right now: whispers and a ledger, <b>Search</b> (who sells an item, cheapest first) and GGG's own <b>Trade site</b>. You sign in on GGG's page; Orbhoarder never sees your login." },
  friends: { text: "The friends' trade board <b>Build sharing</b> (your group's builds through GitHub), <b>Group</b> (league race, friends' Shopping lists) and <b>Activity</b> (what your group did lately)." },
  web: { text: 'poe.ninja in the window: Stash tracker (PoE1), builds and economy. Orbhoarder never sees the page or your stash.', poe2: 'poe.ninja (PoE2) in the window: builds and economy. Orbhoarder never sees the page.' },
  reference: { text: 'Cheat sheets, vendor and bench recipes, <b>League</b> (planners, Challenges, recap), <b>Recent alerts</b> and <b>Help</b>. Every tab has a <b>?</b> at the top right that opens its Help.', poe2: 'Cheat sheets, <b>League</b> (recap), <b>Recent alerts</b> and <b>Help</b>. Every tab has a <b>?</b> at the top right that opens its Help.' },
  settings: { text: "Everything you can change, in five groups with a search box. <b>About</b> has Help, What's new and <b>Take the tour</b>." }
}

// tools must point at a real tab; 'game' and 'settings' are fine too
export function helpKeyOf (view: string, sub?: string): string {
  return sub ? `${view}/${sub}` : view
}
