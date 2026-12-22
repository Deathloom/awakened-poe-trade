// Deathloom fork (layout review 22 Dec 2026, step 3): Learn → Guides and sites. Picked
// sites per game, grouped; opened in your browser. Build sites come from Get a build's
// list (build-sites.ts), so there is one list of them. Videos: GGG's own channel and a few
// long-running creators only (Gerhard said yes to video links, 22 Dec 2026). Pure data.
import type { Game } from '@ipc/game'
import { buildSitesFor } from '../help/build-sites'

export interface GuideSite { name: string, url: string, what: string }
export interface GuideGroup { title: string, sites: GuideSite[] }

const OFFICIAL: Record<Game, GuideSite[]> = {
  poe1: [
    { name: 'Path of Exile', url: 'https://www.pathofexile.com/', what: "GGG's site: news, the current league and your account" },
    { name: 'Patch notes', url: 'https://www.pathofexile.com/forum/view-forum/patch-notes', what: 'Every patch and hotfix, newest first' },
    { name: 'Trade site', url: 'https://www.pathofexile.com/trade', what: "GGG's official trade site (also Trade → Trade site here)" }
  ],
  poe2: [
    { name: 'Path of Exile 2', url: 'https://pathofexile2.com/', what: "GGG's site for PoE2: news and the current league" },
    { name: 'Patch notes', url: 'https://www.pathofexile.com/forum/view-forum/2212', what: 'Every PoE2 patch and hotfix, newest first' },
    { name: 'Trade site', url: 'https://www.pathofexile.com/trade2', what: "GGG's official PoE2 trade site (also Trade → Trade site here)" }
  ]
}

const LEARNING: Record<Game, GuideSite[]> = {
  poe1: [
    { name: 'PoE Wiki', url: 'https://www.poewiki.net/', what: 'The community wiki: every item, skill and mechanic' },
    { name: 'Path of Building', url: 'https://pathofbuilding.community/', what: 'Plan and test a build (Orbhoarder ships it too: Build tab)' },
    { name: 'poelab.com', url: 'https://www.poelab.com/', what: "Today's labyrinth layouts (also Levelling → Trials here)" }
  ],
  poe2: [
    { name: 'PoE2 Wiki', url: 'https://www.poe2wiki.net/', what: 'The community wiki for PoE2' },
    { name: 'Path of Building (PoE2)', url: 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2', what: 'Plan and test a PoE2 build (Orbhoarder ships it too: Build tab)' }
  ]
}

const TOOLS: Record<Game, GuideSite[]> = {
  poe1: [
    { name: 'poe.ninja', url: 'https://poe.ninja/', what: 'Prices and popular builds (prices are what Orbhoarder uses)' },
    { name: 'FilterBlade', url: 'https://www.filterblade.xyz/', what: 'Make a loot filter (NeverSink); see Settings → Loot filter' },
    { name: 'Craft of Exile', url: 'https://www.craftofexile.com/', what: 'Crafting odds and mod tiers' }
  ],
  poe2: [
    { name: 'poe.ninja (PoE2)', url: 'https://poe.ninja/poe2/builds', what: 'Popular PoE2 builds and prices' },
    { name: 'FilterBlade', url: 'https://www.filterblade.xyz/?game=Poe2', what: 'Make a PoE2 loot filter (NeverSink); see Settings → Loot filter' },
    { name: 'Craft of Exile', url: 'https://www.craftofexile.com/?game=poe2', what: 'PoE2 crafting odds and mod tiers' }
  ]
}

// channels checked on YouTube on 22 Dec 2026 (handles and addresses as YouTube lists them)
const VIDEOS: Record<Game, GuideSite[]> = {
  poe1: [
    { name: 'Path of Exile (GGG)', url: 'https://www.youtube.com/user/grindinggear', what: 'Official channel: league reveals, trailers and ExileCon' },
    { name: 'Zizaran', url: 'https://www.youtube.com/@Zizaran', what: 'Long-running beginner series, league starters and levelling guides' },
    { name: 'Palsteron', url: 'https://www.youtube.com/@Palsteron', what: 'Build guides and league start picks, every league' }
  ],
  poe2: [
    { name: 'Path of Exile (GGG)', url: 'https://www.youtube.com/user/grindinggear', what: 'Official channel: PoE2 reveals, trailers and ExileCon' },
    { name: 'Zizaran', url: 'https://www.youtube.com/@Zizaran', what: 'Beginner guides and builds for PoE2 too' }
  ]
}

export function guideGroups (game: Game | undefined): GuideGroup[] {
  const g: Game = game === 'poe2' ? 'poe2' : 'poe1'
  return [
    { title: 'Official', sites: OFFICIAL[g] },
    { title: 'Learn the game', sites: LEARNING[g] },
    { title: 'Prices, filters and crafting', sites: TOOLS[g] },
    { title: 'Builds', sites: buildSitesFor(g).map(s => ({ name: s.name, url: s.url, what: s.what })) },
    { title: 'Videos (YouTube)', sites: VIDEOS[g] }
  ]
}
