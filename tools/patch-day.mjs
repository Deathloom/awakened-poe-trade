#!/usr/bin/env node
// Deathloom fork (backlog P1, 29 Dec 2026): patch-day check. One command that says
// which of Orbhoarder's game data is behind its source after a PoE1 or PoE2 patch,
// then prints the checklist for the parts that need a person (trade lists in Chrome,
// Path of Building forks, smoke test). Read-only: public git and raw GitHub reads,
// no token, nothing written. Run it on patch day, on any PC with Node and git:
//   node tools/patch-day.mjs           both games
//   node tools/patch-day.mjs poe2      one game
//   node tools/patch-day.mjs guides poe2 notes.txt   which Learn guides, lessons and glossary
//                                                    words name things the patch notes change
// The weekly jobs (Data refresh, Conquerors data) open PRs by themselves; this also
// lists the ones still open, because their data reaches players only once merged.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RAW = 'https://raw.githubusercontent.com'
const lines = (text) => String(text ?? '').split('\n').filter(l => l.trim())

/** "Exile UI ... commit e4f40d3" -> "e4f40d3" */
export function routeCommit (source) {
  const m = /commit ([0-9a-f]{7,40})\b/.exec(String(source ?? ''))
  return m ? m[1] : null
}

/** "RePoE 3.30.0.6" -> "3.30.0.6" */
export function repoeVersion (source) {
  const m = /RePoE ([0-9][0-9.]*[0-9])/.exec(String(source ?? ''))
  return m ? m[1] : null
}

/** same commit if one is a prefix of the other (short and full hashes) */
export function sameCommit (a, b) {
  if (!a || !b) return false
  const x = a.toLowerCase(); const y = b.toLowerCase()
  return x.startsWith(y) || y.startsWith(x)
}

/**
 * One row per data source: { game, what, have, latest, behind, fix }.
 * behind: true (refresh it), false (current), null (couldn't check).
 */
export function freshnessRows (local, remote) {
  const rows = []
  const row = (game, what, have, latest, same, fix) => rows.push({
    game, what, have: have ?? '?', latest: latest ?? '?', behind: have && latest ? !same(have, latest) : null, fix
  })
  row('poe2', 'PoE2 campaign guide route (Exile UI)', local.poe2Route, remote.exileUi, sameCommit,
    'Regenerate with tools/gen-poe2-route.mjs (commands at the top of that file), run the tests, PR to dev.')
  row('poe1', 'PoE1 mod tiers, bundled copy (RePoE)', local.repoe1, remote.repoe1, (a, b) => a === b,
    'Merge the open Data refresh PR, or run Actions → Data refresh on dev. Installs also refresh this by themselves.')
  row('poe2', 'PoE2 mod tiers, bundled copy (RePoE)', local.repoe2, remote.repoe2, (a, b) => a === b,
    'Merge the open Data refresh PR, or run Actions → Data refresh on dev. Installs also refresh this by themselves.')
  row('poe1', 'Path of Building pin (POB_PIN) vs fork master', local.pobPin, remote.pobMaster, sameCommit,
    'Only with a stable release and Gerhard\'s go: pob-pin.yml or a pin PR. A README-only fork release needs no move.')
  row('poe2', 'Path of Building PoE2 pin (POB2_PIN) vs fork master', local.pob2Pin, remote.pob2Master, sameCommit,
    'Only with Gerhard\'s go: move POB2_PIN, POB2_VERSION and the POB2_HELPER hashes in main/src/pob/pob2-pin.ts.')
  if (local.poe2Keys != null) {
    const newer = remote.ee2Newer
    rows.push({
      game: 'poe2',
      what: 'PoE2 price check data vs Exiled Exchange 2 (items and stats EE2 has that our copy lacks)',
      have: `${local.poe2Keys} entries`,
      latest: newer == null ? '?' : `${newer} newer in EE2`,
      behind: newer == null ? null : newer > 0,
      fix: 'Copy EE2\'s data into renderer/public/data/poe2 (all four languages), then run node tools/poe2-additions.mjs: our extra lines drop out once EE2 has them.'
    })
  }
  return rows
}

/** Lines for the console: behind first, then unknown, then current. */
export function formatRows (rows, game) {
  const pick = rows.filter(r => !game || r.game === game)
  const order = (r) => r.behind === true ? 0 : r.behind == null ? 1 : 2
  return [...pick].sort((a, b) => order(a) - order(b)).map(r => {
    const mark = r.behind === true ? 'BEHIND ' : r.behind == null ? 'CHECK  ' : 'ok     '
    const head = `${mark}${r.game.toUpperCase()} ${r.what}: have ${r.have}, latest ${r.latest}`
    return r.behind === false ? head : `${head}\n        → ${r.fix}`
  })
}

// the steps no script can do, per game (kept short; details on the Notion setup page)
export const MANUAL = {
  poe1: [
    'Read the PC patch notes (pathofexile.com forum, Patch Notes) and note new uniques, bases, currency and mods.',
    'Mod tiers: when the patch number changes (3.31), raise GAME_PATCH.poe1 in renderer/src/web/price-check/filters/mod-tiers.ts so older tier data shows in yellow.',
    'Guides: save the patch notes as a .txt and run node tools/patch-day.mjs guides poe1 notes.txt to list Learn guides, lessons and glossary words that name what changed.',
    'Trade lists: run the Trade data refresh steps (Notion setup page) for PoE1, then python3 -I tools/gen-trade-data.py.',
    'New league: add the league theme (DEVELOPING.md "Adding a league theme"), the League tab rows and cheat sheets.',
    'New league (3.31 next): update the atlas tree layout test in tests/data-guards.test.mjs ("atlas tree: 3.30.0c layout") to the new atlas version, refresh the Challenges list (renderer/src/web/cheats/challenges.ts) and the Thread planner facts (threads.ts: GGG said Thread mods and counts will change), and add a patch-notes chip (web/price-check/patch-notes-chips) for items whose value the patch changed.',
    'Path of Building: merge the upstream release into the fork dev (busted, headless, ModCache checks), fork release only on Gerhard\'s go.',
    'Strategy advisor and Learn text: check rows and facts that the patch changed; bump "rev" in learn-poe1.json if text changed.'
  ],
  poe2: [
    'Read the patch notes and the hotfix list; note new uniques, bases, supports, essences and changed notables.',
    'Mod tiers: when the patch number changes (1.1), raise GAME_PATCH.poe2 in renderer/src/web/price-check/filters/mod-tiers.ts so older tier data shows in yellow; merge the mod-tier data PR once it is current.',
    'Guides: save the patch notes as a .txt and run node tools/patch-day.mjs guides poe2 notes.txt to list Learn guides, lessons and glossary words that name what changed.',
    'Trade lists: on the PoE2 trade site (in Chrome) compare /api/trade2/data/items, /stats and /static with our data; add what EE2 lacks to tools/poe2-additions (items.ndjson, stats.ndjson, tags.json, matchers.json), then node tools/poe2-additions.mjs.',
    'Path of Building PoE2: merge the upstream release into the fork dev (LuaJIT 2460b3ff build, busted per spec file, smoke), fork release and pin only on Gerhard\'s go.',
    'Campaign guide: if Exile UI changed, regenerate the route (row above); check the act list in tests/poe2-content.test.mjs.',
    'Strategy advisor, Conquerors guides and Learn text: check what the patch changed; bump "rev" in learn-poe2.json if text changed.'
  ],
  both: [
    'Smoke test in a test build: price check a unique, a currency item and an essence; open a build in Path of Building; the campaign guide moves on a zone change; the passive tree opens.',
    'Local checks before each push (Node 24 tests, tsc, eslint, vue-tsc, vite build), one PR per group into dev, then a test build.'
  ]
}

function lsRemote (repo, ref = 'HEAD') {
  try {
    const out = execFileSync('git', ['ls-remote', `https://github.com/${repo}`, ref], { encoding: 'utf8', timeout: 30_000 })
    return out.split(/\s/)[0] || null
  } catch { return null }
}

async function rawText (path) {
  try {
    const res = await fetch(`${RAW}/${path}`, { headers: { 'User-Agent': 'orbhoarder-patch-day' } })
    return res.ok ? await res.text() : null
  } catch { return null }
}

function readJson (rel) {
  try { return JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) } catch { return null }
}

function readText (rel) {
  try { return readFileSync(join(ROOT, rel), 'utf8') } catch { return '' }
}

const itemKey = (j) => `${j.namespace}::${j.refName ?? j.name}`
const statRefs = (e) => (e.stats ?? [e]).map(s => s.ref)

/** item keys (namespace + refName) and stat refs in an items + stats ndjson pair */
export function dataKeys (items, stats) {
  const keys = new Set()
  for (const l of lines(items)) { try { keys.add('i:' + itemKey(JSON.parse(l))) } catch {} }
  for (const l of lines(stats)) { try { for (const r of statRefs(JSON.parse(l))) keys.add('s:' + r) } catch {} }
  return keys
}

/** how many of EE2's keys our data doesn't have */
export function countNewer (ours, theirs) {
  let n = 0
  for (const k of theirs) if (!ours.has(k)) n++
  return n
}

// ---- 100 ideas I2 (30 Dec 2026): guides that may be stale after a patch ----------------------
// Names in patch notes: runs of capitalised words ("Edge of Confluence", "Blackblooded"), with
// small joining words allowed inside; sentence starters and common words are dropped.
const SMALL = new Set(['of', 'the', 'and', 'to', 'in', 'on'])
const COMMON = new Set(['The', 'This', 'These', 'That', 'Those', 'It', 'Its', 'A', 'An', 'We', 'You', 'Your', 'If', 'When', 'Now', 'Fixed', 'Added', 'Removed', 'Changed', 'Increased', 'Reduced', 'Updated', 'Some', 'All', 'For', 'With', 'Players', 'Previously', 'Patch', 'Notes', 'Bug', 'Fixes', 'Improvements', 'Note'])
export function patchNames (text) {
  const out = new Set()
  for (const line of String(text ?? '').split(/\n/)) {
    const words = line.replace(/[^\p{L}\p{N}'’ -]/gu, ' ').split(/\s+/).filter(Boolean)
    let run = []
    const flush = () => {
      while (run.length && SMALL.has(run[run.length - 1])) run.pop()
      while (run.length && COMMON.has(run[0])) run.shift()
      const name = run.join(' ')
      if (name.length >= 4 && !/^\d/.test(name)) out.add(name)
      run = []
    }
    for (const w of words) {
      if (/^\p{Lu}/u.test(w)) run.push(w)
      else if (run.length && SMALL.has(w)) run.push(w)
      else flush()
    }
    flush()
  }
  return [...out]
}

// which guide, lesson or glossary entry names one of those (whole words, any case)
export function staleLearn (learn, names) {
  const hits = []
  const look = (where, text) => {
    const found = names.filter(n => new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(text))
    if (found.length) hits.push({ where, names: found })
  }
  for (const g of learn?.guides ?? []) look(`guide "${g.title}"`, JSON.stringify(g.parts))
  for (const l of learn?.lessons ?? []) look(`lesson "${l.title}"`, JSON.stringify(l.parts))
  for (const t of learn?.glossary ?? []) look(`glossary "${t.term}"`, `${t.term} ${(t.also ?? []).join(' ')} ${t.meaning}`)
  return hits
}

function guidesCheck (game, file) {
  const names = patchNames(readFileSync(file, 'utf8'))
  const hits = staleLearn(readJson(`renderer/public/data/learn/learn-${game}.json`), names)
  console.log(`${names.length} names in the patch notes; ${hits.length} Learn entries name one of them:`)
  for (const h of hits) console.log(`  ${h.where}: ${h.names.slice(0, 6).join(', ')}`)
  if (hits.length) console.log('Check each one still says the right thing, then raise "rev" in the Learn file.')
}

async function main () {
  if (process.argv[2] === 'guides') {
    const [game, file] = process.argv.slice(3)
    if (!['poe1', 'poe2'].includes(game) || !file) { console.error('Use: node tools/patch-day.mjs guides poe1|poe2 <patch notes .txt>'); process.exit(2) }
    guidesCheck(game, file)
    return
  }
  const game = ['poe1', 'poe2'].includes(process.argv[2]) ? process.argv[2] : null
  const pin = (file, name) => (new RegExp(`${name} = '([0-9a-f]{40})'`).exec(readText(file)) ?? [])[1] ?? null
  const ours = dataKeys(readText('renderer/public/data/poe2/en/items.ndjson'), readText('renderer/public/data/poe2/en/stats.ndjson'))
  const local = {
    poe2Route: routeCommit(readJson('renderer/src/web/companion/poe2-route.json')?.source),
    repoe1: repoeVersion(readJson('renderer/public/data/mod-tiers.json')?.source),
    repoe2: repoeVersion(readJson('renderer/public/data/poe2/mod-tiers.json')?.source),
    pobPin: pin('main/src/pob/pob-pin.ts', 'POB_PIN'),
    pob2Pin: pin('main/src/pob/pob2-pin.ts', 'POB2_PIN'),
    poe2Keys: ours.size || null
  }
  console.log('Checking sources (public GitHub)…')
  const [repoe1, repoe2, ee2Items, ee2Stats] = await Promise.all([
    rawText('repoe-fork/repoe-fork.github.io/master/version.txt'),
    rawText('repoe-fork/poe2/master/version.txt'),
    rawText('Kvan7/Exiled-Exchange-2/master/renderer/public/data/en/items.ndjson'),
    rawText('Kvan7/Exiled-Exchange-2/master/renderer/public/data/en/stats.ndjson')
  ])
  const remote = {
    exileUi: lsRemote('Lailloken/Exile-UI'),
    repoe1: repoe1?.trim() || null,
    repoe2: repoe2?.trim() || null,
    pobMaster: lsRemote('Deathloom/PathOfBuilding', 'refs/heads/master'),
    pob2Master: lsRemote('Deathloom/PathOfBuilding-PoE2', 'refs/heads/master'),
    ee2Newer: ee2Items && ee2Stats ? countNewer(ours, dataKeys(ee2Items, ee2Stats)) : null
  }
  console.log('\nData sources')
  for (const l of formatRows(freshnessRows(local, remote), game)) console.log('  ' + l)
  console.log('\nAlso check: open Data refresh and Conquerors data PRs on GitHub (their data reaches players once merged).')
  for (const g of game ? [game] : ['poe1', 'poe2']) {
    console.log(`\n${g.toUpperCase()} patch-day steps`)
    MANUAL[g].forEach((s, i) => console.log(`  ${i + 1}. ${s}`))
  }
  console.log('\nBoth games')
  MANUAL.both.forEach((s, i) => console.log(`  ${i + 1}. ${s}`))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
