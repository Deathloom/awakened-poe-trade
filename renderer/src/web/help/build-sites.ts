// Deathloom fork: where to get a build (Build → Get a build, the Build panel's
// empty state and import box, Help, setup guide). One list per game (app review
// wave R4, 1 Dec 2026). PoE1 sites checked 14 Nov 2026, PoE2 sites 1 Dec 2026.
// Links open in your browser; Orbhoarder doesn't read these sites.
// Pure (unit-tested in tests/app-review.test.mjs).
import type { Game } from '@ipc/game'

export interface BuildSite { name: string, url: string, what: string }

export const BUILD_SITES_POE1: BuildSite[] = [
  { name: 'poe.ninja builds', url: 'https://poe.ninja/builds', what: 'What the top ladder characters play right now. Open a character and copy its Path of Building code.' },
  { name: 'Maxroll', url: 'https://maxroll.gg/poe', what: 'Written build guides (league starters, endgame) with levelling steps and PoB links.' },
  { name: 'Mobalytics', url: 'https://mobalytics.gg/poe/builds', what: 'Build guides by experienced players, updated for each patch.' },
  { name: 'poebuilds.cc', url: 'https://www.poebuilds.cc', what: 'Build guide videos from streamers and sites, sorted by league, class and skill.' },
  { name: 'pobb.in', url: 'https://pobb.in', what: 'Shared Path of Building codes: paste a pobb.in link into Orbhoarder\'s import.' }
]

export const BUILD_SITES_POE2: BuildSite[] = [
  { name: 'poe.ninja PoE2 builds', url: 'https://poe.ninja/poe2/builds', what: 'What the top PoE2 ladder characters play right now. Open a character and copy its Path of Building code.' },
  { name: 'Maxroll PoE2', url: 'https://maxroll.gg/poe2/build-guides', what: 'Written PoE2 build guides (league starters, endgame) with levelling steps and PoB links.' },
  { name: 'Mobalytics PoE2', url: 'https://mobalytics.gg/poe-2/builds', what: 'PoE2 build guides by experienced players, updated for each patch.' },
  { name: 'pobb.in', url: 'https://pobb.in', what: 'Shared Path of Building codes (PoE1 and PoE2): open a pobb.in link in Path of Building (PoE2).' }
]

export function buildSitesFor (game: Game | undefined): BuildSite[] {
  return game === 'poe2' ? BUILD_SITES_POE2 : BUILD_SITES_POE1
}

// kept for older imports: the PoE1 list
export const BUILD_SITES = BUILD_SITES_POE1

// PoE1 only (the PoE2 atlas is different and has no guides here yet)
export const ATLAS_SITES: BuildSite[] = [
  { name: 'Maxroll: Atlas passive tree', url: 'https://maxroll.gg/poe/getting-started/atlas-passive-tree', what: 'How the atlas tree works and starter strategies.' },
  { name: 'Maxroll: Atlas progression', url: 'https://maxroll.gg/poe/getting-started/atlas-progression-guide', what: 'From your first map to the endgame bosses.' },
  { name: 'PoE-Vault: Atlas tree strategies', url: 'https://www.poe-vault.com/guides/atlas-passive-skill-tree-strategies', what: 'Atlas trees per farming strategy.' }
]
