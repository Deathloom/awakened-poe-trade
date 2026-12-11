// Deathloom fork (11 Dec 2026, maxroll Poisonburst Pathfinder thread): a pasted build
// *guide* or *planner* page is not a build link: neither PoB nor the import box can
// download a build from it. Say where the build link is on that page instead of
// "Unknown build site". Pure, used by PobImport.ts (PoE1) and pob2-pin.ts (PoE2);
// tests/guide-link.test.mjs.

export function guidePageHint (raw: string): string | null {
  const text = (raw ?? '').trim()
  const m = /^https?:\/\/(?:www\.)?maxroll\.gg\/(poe2?)\/(build-guides|planner)(?:\/|$)/i.exec(text)
  if (!m) return null
  const pob = `maxroll.gg/${m[1].toLowerCase()}/pob/…`
  return m[2].toLowerCase() === 'planner'
    ? `That is a Maxroll planner page, not a build link. In the planner use its Path of Building export (a ${pob} link or a PoB code) and paste that.`
    : `That is a Maxroll guide page, not a build link. On the guide, right-click "Open in PoB" → Copy link address (${pob}) and paste that.`
}
