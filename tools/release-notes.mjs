// Release notes from CHANGELOG.md, for the GitHub release page and the Discord post.
//   node tools/release-notes.mjs github <version> <testing|stable>     → Markdown on stdout
//   node tools/release-notes.mjs discord <version> <testing|stable>    → Discord embed JSON on stdout
//   node tools/release-notes.mjs checklist <version> <testing|stable>  → "What to test" list (Markdown) on stdout
// Stable versions read their own "## [x.y.z]" section; test builds read "## [Unreleased]".
// Pure functions are tested in tests/release-notes.test.mjs.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const REPO = 'https://github.com/Deathloom/awakened-poe-trade'
const ICON = 'https://raw.githubusercontent.com/Deathloom/awakened-poe-trade/master/main/build/icons/256x256.png'
// Orbhoarder gold, as in the app's default theme accent
export const EMBED_COLOR = 0xd1a04a

// "## [1.0.114] - 2026-12-29" or "## [Unreleased]" → { date, groups: [{ title, items }] } or null
export function changelogSection (text, version) {
  const lines = String(text).split('\n')
  const head = version === 'Unreleased' ? /^## \[Unreleased\]/ : new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`)
  const start = lines.findIndex(l => head.test(l))
  if (start < 0) return null
  const date = (/ - (\d{4}-\d{2}-\d{2})/.exec(lines[start]) ?? [])[1] ?? ''
  const groups = []
  let cur = null
  for (const l of lines.slice(start + 1)) {
    if (/^## /.test(l)) break
    const h = /^### (.+)/.exec(l)
    if (h) { cur = { title: h[1].trim(), items: [] }; groups.push(cur); continue }
    if (/^- \S/.test(l) && cur) cur.items.push(l.slice(2).trim())
    else if (/^\s+\S/.test(l) && cur?.items.length) cur.items[cur.items.length - 1] += ' ' + l.trim()
  }
  return { date, groups: groups.filter(g => g.items.length) }
}

// lines only developers care about stay out of player-facing posts
const devOnly = item => /^(Tools|Developers?|CI|Build|Tests?)\b[^:]{0,40}:/i.test(item)

// "Area, PoE1: long text … (#123)" → { area, text } with the PR numbers taken off
export function splitItem (item) {
  const clean = item.replace(/\s*\((#\d+(, ?#\d+)*)\)\s*$/, '').trim()
  const m = /^([^:]{2,80}):\s+(.+)$/.exec(clean)
  return m ? { area: m[1].trim(), text: m[2].trim() } : { area: '', text: clean }
}

// the first sentence, at most `max` characters
export function shortText (text, max = 110) {
  const first = (/^(.+?[.!?])(\s|$)/.exec(text) ?? [null, text])[1]
  if (first.length <= max) return first
  const cut = first.slice(0, max - 1)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[,;:\s]+$/, '') + '…'
}

const GROUP_ORDER = ['Added', 'Changed', 'Fixed', 'Security', 'Removed', 'Deprecated']
const ordered = groups => [...groups].sort((a, b) => (GROUP_ORDER.indexOf(a.title) + 1 || 99) - (GROUP_ORDER.indexOf(b.title) + 1 || 99))

export function githubNotes (version, channel, section) {
  const out = []
  if (channel === 'testing') {
    out.push(`**Orbhoarder ${version} (test build).** Only copies with Settings → General → Updates = Testing install it.`)
  } else {
    out.push(`**Orbhoarder ${version}** for Path of Exile 1 and 2. Installed copies update themselves; new installs: download **Orbhoarder-Setup-${version}.exe** below.`)
  }
  const groups = section ? ordered(section.groups) : []
  if (!groups.length) out.push('', '_No changes listed._')
  for (const g of groups) {
    out.push('', `### ${g.title}`)
    for (const item of g.items) {
      const { area, text } = splitItem(item)
      out.push(area ? `- **${area}:** ${text}` : `- ${text}`)
    }
  }
  out.push('', `Full history: [CHANGELOG.md](${REPO}/blob/master/CHANGELOG.md) · Problems or ideas: [issues](${REPO}/issues)`)
  return out.join('\n')
}

// Deathloom fork (30 Dec 2026, idea J3): a tick list of what to test in a test build, one line
// per player-facing change (developer lines left out), so every beta comes with its checklist.
export function testChecklist (section) {
  const items = []
  for (const g of ordered(section?.groups ?? [])) {
    for (const item of g.items) {
      if (devOnly(item)) continue
      const { area, text } = splitItem(item)
      items.push(`- [ ] ${area ? `**${area}:** ` : ''}${shortText(text, 160)}`)
    }
  }
  if (!items.length) return ''
  return ['### What to test', ...items].join('\n')
}

// a Discord embed for the release: icon, colour, the main changes, download link
export function discordEmbed (version, channel, section, now = new Date()) {
  const url = `${REPO}/releases/tag/v${version}`
  const lines = []
  const label = { Added: 'New', Changed: 'Changed', Fixed: 'Fixed', Security: 'Security', Removed: 'Removed' }
  let shown = 0
  let total = 0
  for (const g of ordered(section?.groups ?? [])) {
    for (const item of g.items) {
      if (devOnly(item)) continue
      total++
      if (shown >= 8) continue
      const { area, text } = splitItem(item)
      lines.push(`**${label[g.title] ?? g.title}${area ? ` · ${area}` : ''}:** ${shortText(text)}`)
      shown++
    }
  }
  if (total > shown) lines.push(`…and ${total - shown} more in the release notes.`)
  let description = lines.join('\n') || 'Small fixes and updates.'
  if (description.length > 3900) description = description.slice(0, 3899) + '…'
  return {
    title: channel === 'testing' ? `Orbhoarder ${version} (test build)` : `Orbhoarder ${version} is out`,
    url,
    color: EMBED_COLOR,
    thumbnail: { url: ICON },
    description,
    fields: [
      { name: 'Get it', value: channel === 'testing' ? `[Release page](${url}) · Testing copies update themselves` : `[Download](${url}) · Installed copies update themselves`, inline: false }
    ],
    footer: { text: 'Orbhoarder · Path of Exile 1 and 2' },
    timestamp: now.toISOString()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [kind, version, channel] = process.argv.slice(2)
  if (!['github', 'discord', 'checklist'].includes(kind) || !/^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(version ?? '') || !['testing', 'stable'].includes(channel)) {
    console.error('Use: node tools/release-notes.mjs <github|discord|checklist> <version> <testing|stable>')
    process.exit(2)
  }
  const text = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  const section = changelogSection(text, channel === 'testing' ? 'Unreleased' : version)
  if (kind === 'checklist') process.stdout.write(testChecklist(section) + '\n')
  else process.stdout.write(kind === 'github' ? githubNotes(version, channel, section) + '\n' : JSON.stringify(discordEmbed(version, channel, section)))
}
