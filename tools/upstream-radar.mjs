#!/usr/bin/env node
// Deathloom fork (22 Dec ideas, #50): upstream radar. Lists commits in the projects we
// take fixes from (upstream Awakened PoE Trade and Exiled Exchange 2) since a date, so
// fixes worth porting are easy to spot. Read-only: public GitHub API, no token, nothing
// written. Run it by hand (on any PC with Node) when looking for work to port:
//   node tools/upstream-radar.mjs            last 30 days
//   node tools/upstream-radar.mjs 2026-12-01 since that day
// Fixes are worth a look first (titles with fix, crash, parse, price, trade, poe2).
export const SOURCES = [
  { name: 'Awakened PoE Trade (upstream)', repo: 'SnosMe/awakened-poe-trade', branch: 'master' },
  { name: 'Exiled Exchange 2', repo: 'Kvan7/Exiled-Exchange-2', branch: 'master' }
]
const HINT = /\b(fix|fixes|fixed|crash|parse|parser|price|trade|poe2|stat|mod|bug)\b/i

/** GitHub commit list -> lines, fixes first, merge commits left out. */
export function radarLines (commits) {
  const rows = []
  for (const c of Array.isArray(commits) ? commits : []) {
    const msg = String(c?.commit?.message ?? '').split('\n')[0].trim()
    if (!msg || /^Merge (pull request|branch)/.test(msg)) continue
    rows.push({ fix: HINT.test(msg), line: `${String(c.sha ?? '').slice(0, 7)} ${String(c?.commit?.author?.date ?? '').slice(0, 10)} ${msg.slice(0, 120)}` })
  }
  return [...rows.filter(r => r.fix), ...rows.filter(r => !r.fix)].map(r => (r.fix ? '* ' : '  ') + r.line)
}

async function main () {
  const arg = process.argv[2]
  const since = arg && /^\d{4}-\d{2}-\d{2}$/.test(arg) ? new Date(arg + 'T00:00:00Z') : new Date(Date.now() - 30 * 86400_000)
  for (const s of SOURCES) {
    const url = `https://api.github.com/repos/${s.repo}/commits?sha=${s.branch}&since=${since.toISOString()}&per_page=100`
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'orbhoarder-upstream-radar' } })
    console.log(`\n${s.name} (${s.repo}, since ${since.toISOString().slice(0, 10)})`)
    if (!res.ok) { console.log(`  could not read it: HTTP ${res.status}`); continue }
    const lines = radarLines(await res.json())
    console.log(lines.length ? lines.join('\n') : '  nothing new')
  }
  console.log('\n* = title looks like a fix worth a look. Port by rewriting, keep the credit (CREDITS.md).')
}

if (process.argv[1] && (await import('node:url')).fileURLToPath(import.meta.url) === process.argv[1]) await main()
