// Deathloom fork (1 Jan 2027, idea #45): testers can go back one version. Picks the newest
// published release older than the running one, and holds back the version rolled back
// from until a newer one comes out. Pure; tested in tests/update-rollback.test.mjs.

interface V { main: number[], pre: number | null }

function parse (v: string): V | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(String(v).trim())
  if (!m) return null
  return { main: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] != null ? Number(m[4]) : null }
}

// -1, 0 or 1; a test release comes before its stable release (1.0.115-beta.3 < 1.0.115)
export function compareVersions (a: string, b: string): number {
  const x = parse(a); const y = parse(b)
  if (!x || !y) return 0
  for (let i = 0; i < 3; i++) if (x.main[i] !== y.main[i]) return x.main[i] < y.main[i] ? -1 : 1
  if (x.pre === y.pre) return 0
  if (x.pre == null) return 1
  if (y.pre == null) return -1
  return x.pre < y.pre ? -1 : 1
}

export interface ReleaseLite { tag_name: string, draft?: boolean, prerelease?: boolean }

// the version to go back to: the newest published release older than the running one
export function previousVersion (current: string, releases: ReleaseLite[], withTests: boolean): string | null {
  let best: string | null = null
  for (const r of releases) {
    if (r.draft) continue
    const v = String(r.tag_name).replace(/^v/, '')
    if (!parse(v)) continue
    if (!withTests && (r.prerelease || /-beta\./.test(v))) continue
    if (compareVersions(v, current) >= 0) continue
    if (best == null || compareVersions(v, best) > 0) best = v
  }
  return best
}

// after going back from `held`, updates to `held` itself (or anything older) are skipped
export function isHeld (offered: string, held: string | null | undefined): boolean {
  return !!held && compareVersions(offered, held) <= 0
}
