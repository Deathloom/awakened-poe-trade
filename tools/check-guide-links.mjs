// Deathloom fork (17 Dec 2026, backlog item 45): checks that every guide link in
// the Strategy advisor and the Conquerors guides and Advisor still loads.
// Run weekly by .github/workflows/guide-links.yml, or by hand:
//   node tools/check-guide-links.mjs [--out report.md]
// Exit code is always 0 unless the files can't be read: a broken link is
// reported (job summary and one issue), not a failed run, so no failure emails.
// Sites that turn away scripts (403, 429, Cloudflare) are listed as "couldn't
// check", not as broken: only "gone" answers (404, 410, no such host) count.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const FILES = [
  'renderer/src/web/money/strategy-table.ts',
  'renderer/src/web/cheats/conquerors-guides.ts',
  'renderer/src/web/cheats/conquerors-advisor.ts'
]

// https URLs inside quotes or backticks, each once, in file order
export function extractUrls (text) {
  const out = []
  for (const m of text.matchAll(/['"`](https:\/\/[^'"`\s]+)['"`]/g)) {
    // a template like `https://www.youtube.com/watch?v=${id}` is checked through its filled-in uses
    if (!m[1].includes('${') && !out.includes(m[1])) out.push(m[1])
  }
  return out
}

// status (number) or error code (string) -> 'ok' | 'broken' | 'unknown'
export function classify (result) {
  if (typeof result === 'number') {
    if (result >= 200 && result < 400) return 'ok'
    if (result === 404 || result === 410) return 'broken'
    return 'unknown'
  }
  return result === 'ENOTFOUND' ? 'broken' : 'unknown'
}

async function check (url) {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 20_000)
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (Orbhoarder guide link check)' } })
    await res.body?.cancel().catch(() => {})
    return res.status
  } catch (e) {
    return e?.cause?.code ?? (e?.name === 'AbortError' ? 'timeout' : 'error')
  } finally {
    clearTimeout(timer)
  }
}

export function report (rows) {
  const broken = rows.filter(r => r.kind === 'broken')
  const unknown = rows.filter(r => r.kind === 'unknown')
  const lines = [`Checked ${rows.length} guide links: ${broken.length} broken, ${unknown.length} couldn't check.`, '']
  if (broken.length) {
    lines.push('### Broken (the site says the page is gone)', '')
    for (const r of broken) lines.push(`- ${r.url} (${r.result}) in \`${r.file}\``)
    lines.push('')
  }
  if (unknown.length) {
    lines.push("### Couldn't check (the site turned the script away or didn't answer; open by hand)", '')
    for (const r of unknown) lines.push(`- ${r.url} (${r.result}) in \`${r.file}\``)
    lines.push('')
  }
  return { text: lines.join('\n'), broken: broken.length }
}

async function main () {
  const urls = []
  for (const file of FILES) {
    for (const url of extractUrls(readFileSync(join(root, file), 'utf8'))) {
      if (!urls.some(u => u.url === url)) urls.push({ url, file })
    }
  }
  const rows = []
  const queue = [...urls]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      const result = await check(u.url)
      rows.push({ ...u, result, kind: classify(result) })
    }
  }))
  rows.sort((a, b) => urls.indexOf(urls.find(u => u.url === a.url)) - urls.indexOf(urls.find(u => u.url === b.url)))
  const r = report(rows)
  console.log(r.text)
  const i = process.argv.indexOf('--out')
  if (i > 0 && process.argv[i + 1]) writeFileSync(process.argv[i + 1], r.text)
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `broken=${r.broken}\n`, { flag: 'a' })
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
