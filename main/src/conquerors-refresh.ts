// Deathloom fork (13 Dec 2026): pure helpers for ConquerorsData (the PoE2 Conquerors
// helper's data file, refreshed without a new release). No Electron here, so tests can
// load it.

const RAW = 'https://raw.githubusercontent.com/Deathloom/awakened-poe-trade/'
const FILE = 'renderer/public/data/poe2/conquerors.json'

// Stable builds read the copy on master (released data); test builds x.y.z-beta.N read
// dev, like the PoB pin, so testers see new data first.
export function cqDataUrl (appVersion: string): string {
  return RAW + (/-beta\.\d+$/.test(appVersion) ? 'dev/' : 'master/') + FILE
}

export function comparePatch (a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return d
  }
  return 0
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)

// The same checks the helper makes (renderer/src/web/cheats/conquerors.ts isCqData):
// a copy that fails them is never kept.
export function looksLikeCq (x: unknown): x is { v: 1, patch: string } {
  const d = x as Record<string, unknown> | null
  if (!d || typeof d !== 'object' || d.v !== 1 || typeof d.patch !== 'string' || !/^\d+(\.\d+){2,5}$/.test(d.patch)) return false
  for (const k of ['properties', 'tags', 'battles', 'buildings', 'factions', 'currencies']) if (!Array.isArray(d[k])) return false
  const troops = d.troops
  if (!Array.isArray(troops) || troops.length < 10) return false
  return troops.every((t: Record<string, unknown> | null) => t != null && typeof t.name === 'string' && num(t.power) &&
    (t.life == null || num(t.life)) && (t.damage == null || num(t.damage)) &&
    Array.isArray(t.tags) && Array.isArray(t.props) && Array.isArray(t.resist) && Array.isArray(t.vuln)) &&
    (d.buildings as Array<Record<string, unknown> | null>).every(b => b != null && typeof b.name === 'string' && num(b.cost))
}

// keep the downloaded copy only when it's for the same patch as the bundled one or newer
export function keepRemote (remotePatch: string, bundledPatch: string | undefined): boolean {
  return bundledPatch == null || comparePatch(remotePatch, bundledPatch) >= 0
}
