#!/usr/bin/env node
// Deathloom fork: one-command release steps, so a release doesn't need a Claude session.
// Every command only prints its plan unless you add --yes.
//
//   node tools/release.mjs changelog <Added|Changed|Fixed|Security|Removed> "text" [--pr 123]
//       add a line at the end of that section under ## [Unreleased] (no --yes needed: local file only)
//   node tools/release.mjs beta <x.y.z> [--yes]
//       test build from dev, channel testing (Release workflow makes x.y.z-beta.N)
//   node tools/release.mjs stable-pr <x.y.z> [--yes]
//       only on Gerhard's "go": branch from the newest vx.y.z-beta.N commit, rename [Unreleased]
//       to [x.y.z] - today (+ new empty [Unreleased]), push and open the PR to master
//   node tools/release.mjs stable <x.y.z> [--yes]
//       only on Gerhard's "go", after the stable PR is merged: Release from master, channel stable,
//       from_tested (builds the tested beta commit)
// Needs git and gh (logged in). Nothing here deletes anything.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const REPO = 'Deathloom/awakened-poe-trade'
const SECTIONS = ['Security', 'Added', 'Changed', 'Fixed', 'Removed']

// ---------- pure helpers (tested in tests/release.test.mjs) ----------

export function parseVersion (v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(String(v).trim())
  if (!m) return null
  return { major: +m[1], minor: +m[2], patch: +m[3], beta: m[4] === undefined ? null : +m[4] }
}

// <0, 0, >0 like a sort compare; a beta sorts below its stable
export function compareVersions (a, b) {
  const x = parseVersion(a); const y = parseVersion(b)
  for (const k of ['major', 'minor', 'patch']) if (x[k] !== y[k]) return x[k] - y[k]
  const xb = x.beta === null ? Infinity : x.beta
  const yb = y.beta === null ? Infinity : y.beta
  return xb === yb ? 0 : (xb < yb ? -1 : 1)
}

// newest vX.Y.Z-beta.N tag for one version, from a list of tag names
export function newestBeta (tags, version) {
  const betas = tags.filter(t => { const p = parseVersion(t); return p && p.beta !== null && t.replace(/^v/, '').startsWith(version + '-beta.') })
  return betas.sort(compareVersions).pop() || null
}

// newest stable tag from a list of tag names
export function newestStable (tags) {
  return tags.filter(t => { const p = parseVersion(t); return p && p.beta === null }).sort(compareVersions).pop() || null
}

// add "- text (#pr)" at the end of ### <section> under ## [Unreleased]; creates the section if missing
export function addChangelogLine (text, section, line, pr) {
  if (!SECTIONS.includes(section)) throw new Error(`section must be one of ${SECTIONS.join(', ')}`)
  const entry = `- ${line.trim()}${pr ? ` (#${pr})` : ''}`
  const lines = text.split('\n')
  const start = lines.findIndex(l => /^## \[Unreleased\]/.test(l))
  if (start < 0) throw new Error('no "## [Unreleased]" heading in CHANGELOG.md')
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l))
  if (end < 0) end = lines.length
  const sec = lines.findIndex((l, i) => i > start && i < end && l.trim() === `### ${section}`)
  if (sec < 0) {
    // new section right before the next release heading, after one blank line
    let at = end
    while (at > start + 1 && lines[at - 1].trim() === '') at--
    lines.splice(at, 0, '', `### ${section}`, entry)
    return lines.join('\n')
  }
  let last = sec
  for (let i = sec + 1; i < end && !/^#{2,3} /.test(lines[i]); i++) if (/^- /.test(lines[i]) || /^\s+\S/.test(lines[i])) last = i
  lines.splice(last + 1, 0, entry)
  return lines.join('\n')
}

// rename ## [Unreleased] to ## [x.y.z] - date and put a new empty ## [Unreleased] above it
export function cutRelease (text, version, date) {
  if (!/^## \[Unreleased\]/m.test(text)) throw new Error('no "## [Unreleased]" heading in CHANGELOG.md')
  if (new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`, 'm').test(text)) throw new Error(`CHANGELOG.md already has [${version}]`)
  return text.replace(/^## \[Unreleased\][^\n]*/m, `## [Unreleased]\n\n## [${version}] - ${date}`)
}

// ---------- commands ----------

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], ...opts }).trim()
const run = (yes, cmd, args) => {
  console.log(`${yes ? '>' : 'would run:'} ${cmd} ${args.map(a => /\s/.test(a) ? JSON.stringify(a) : a).join(' ')}`)
  if (yes) execFileSync(cmd, args, { stdio: 'inherit' })
}
function die (msg) { console.error(`release: ${msg}`); process.exit(1) }

function tags () {
  return sh('gh', ['api', '--paginate', `repos/${REPO}/tags`, '--jq', '.[].name']).split('\n').filter(Boolean)
}

function checkVersion (version) {
  const p = parseVersion(version)
  if (!p || p.beta !== null) die(`version must look like 1.2.3, got "${version}"`)
  const stable = newestStable(tags())
  if (stable && compareVersions(version, stable) <= 0) die(`${version} is not above the latest stable ${stable} (a beta is never below stable)`)
  return stable
}

function cleanTree () {
  if (sh('git', ['status', '--porcelain'])) die('working tree has changes; commit or stash first')
}

function main (argv) {
  const yes = argv.includes('--yes')
  const args = argv.filter(a => a !== '--yes')
  const [cmd, ...rest] = args
  if (cmd === 'changelog') {
    const prAt = rest.indexOf('--pr'); let pr = null
    if (prAt >= 0) { pr = rest[prAt + 1]; rest.splice(prAt, 2) }
    const [section, ...words] = rest
    if (!section || !words.length) die('use: changelog <Section> "text" [--pr 123]')
    const file = 'CHANGELOG.md'
    writeFileSync(file, addChangelogLine(readFileSync(file, 'utf8'), section, words.join(' '), pr))
    console.log(`added to [Unreleased] → ${section}`)
  } else if (cmd === 'beta') {
    const version = rest[0]; const stable = checkVersion(version)
    console.log(`test build ${version}-beta.N from dev (latest stable ${stable || 'none'})`)
    run(yes, 'gh', ['workflow', 'run', 'release.yml', '-R', REPO, '--ref', 'dev', '-f', `version=${version}`, '-f', 'channel=testing'])
    if (yes) console.log(`watch: gh run list -R ${REPO} -w release.yml -L 1`)
  } else if (cmd === 'stable-pr') {
    const version = rest[0]; checkVersion(version); cleanTree()
    const beta = newestBeta(tags(), version)
    if (!beta) die(`no v${version}-beta.N tag: run a test build first`)
    const date = new Date().toLocaleDateString('en-CA') // local date, yyyy-mm-dd
    const branch = `release/${version}`
    console.log(`stable ${version} from tested ${beta}; CHANGELOG [Unreleased] → [${version}] - ${date}`)
    run(yes, 'git', ['fetch', 'origin', 'tag', beta, '--no-tags'])
    run(yes, 'git', ['switch', '-c', branch, beta])
    if (yes) writeFileSync('CHANGELOG.md', cutRelease(readFileSync('CHANGELOG.md', 'utf8'), version, date))
    else console.log(`would edit: CHANGELOG.md [Unreleased] → [${version}] - ${date}`)
    run(yes, 'git', ['commit', '-am', `Release ${version}`])
    run(yes, 'git', ['push', '-u', 'origin', branch])
    run(yes, 'gh', ['pr', 'create', '-R', REPO, '--base', 'master', '--head', branch, '--title', `Release ${version}`,
      '--body', `Stable ${version}, cut from the tested ${beta}. CHANGELOG [Unreleased] renamed to [${version}] - ${date}.\n\nAfter merge: \`node tools/release.mjs stable ${version} --yes\`, then sync master back into dev.`])
  } else if (cmd === 'stable') {
    const version = rest[0]; checkVersion(version)
    const beta = newestBeta(tags(), version)
    if (!beta) die(`no v${version}-beta.N tag to build from`)
    console.log(`stable ${version} from master, from_tested (${beta})`)
    run(yes, 'gh', ['workflow', 'run', 'release.yml', '-R', REPO, '--ref', 'master', '-f', `version=${version}`, '-f', 'channel=stable', '-f', 'from_tested=true'])
    if (yes) console.log(`then check latest.yml, beta.yml and the installer on the release, and open the master → dev sync PR`)
  } else {
    console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 17).map(l => l.replace(/^\/\/ ?/, '')).join('\n'))
    process.exit(cmd ? 2 : 0)
  }
  if (!yes && cmd !== 'changelog') console.log('(plan only; add --yes to do it)')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2))
