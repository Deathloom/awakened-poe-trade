// Deathloom fork (11 Dec 2026, maxroll Poisonburst Pathfinder thread): a pasted build
// *guide* or *planner* page is not a build link: neither PoB nor the import box can
// download a build from it. Say where the build link is on that page instead of
// "Unknown build site" (Maxroll guide/planner pages, Mobalytics PoE2 guides).
// Pure, used by PobImport.ts (PoE1) and pob2-pin.ts (PoE2);
// tests/guide-link.test.mjs.

// game: the import box it was pasted in (a page for the other game is said so)
export function guidePageHint (raw: string, game: 'poe1' | 'poe2'): string | null {
  const text = (raw ?? '').trim()
  // Mobalytics PoE2 guides have no PoB code: "Download Build File" gives a .zip of
  // .build files for the game's own Build Planner (GGG's 1.0 format)
  if (/^https?:\/\/(?:www\.)?mobalytics\.gg\/poe-2\/(?:builds|profile)\//i.test(text)) {
    return game === 'poe2'
      ? 'Mobalytics guides have no Path of Building code. Use the guide\'s "Download Build File" and open that .zip with "Open Build Planner file…" below (it also loads in the game\'s own Build Planner: Documents\\My Games\\Path of Exile 2\\BuildPlanner).'
      : 'That Mobalytics page is for PoE2. Open that game (or set Settings → General → Game), or pick a PoE1 guide.'
  }
  const m = /^https?:\/\/(?:www\.)?maxroll\.gg\/(poe2?)\/(build-guides|planner)(?:\/|$)/i.exec(text)
  if (!m) return null
  const pageGame = m[1].toLowerCase() === 'poe2' ? 'poe2' : 'poe1'
  if (pageGame !== game) {
    return `That Maxroll page is for ${pageGame === 'poe2' ? 'PoE2' : 'PoE1'}. Open that game (or set Settings → General → Game), or pick a ${game === 'poe2' ? 'PoE2' : 'PoE1'} guide.`
  }
  const pob = `maxroll.gg/${m[1].toLowerCase()}/pob/…`
  return m[2].toLowerCase() === 'planner'
    ? `That is a Maxroll planner page, not a build link. In the planner use its Path of Building export (a ${pob} link or a PoB code) and paste that.`
    : `That is a Maxroll guide page, not a build link. On the guide, right-click "Open in PoB" → Copy link address (${pob}) and paste that.`
}
