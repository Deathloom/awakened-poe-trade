// Release notes and the Discord release post from CHANGELOG.md (tools/release-notes.mjs).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { changelogSection, splitItem, shortText, githubNotes, discordEmbed, testChecklist, EMBED_COLOR } from '../tools/release-notes.mjs'

const CL = `# Changelog

## [Unreleased]

### Fixed
- Discord bot: /price works (#682)

## [1.2.3] - 2026-12-29

### Fixed
- Price check, PoE2 1.0.1: anoints search the right notable. More text here (#672)
- A plain line with no area (#673)

### Added
- Learn → Tips and guides, PoE1 and PoE2: twelve guides
  that wrap onto a second line (#674)

### Changed
- Tools: node tools/patch-day.mjs checks data (#678)

## [1.2.2] - 2026-12-24

### Fixed
- Old thing (#600)
`

test('the right section, with groups and wrapped lines', () => {
  const s = changelogSection(CL, '1.2.3')
  assert.equal(s.date, '2026-12-29')
  assert.deepEqual(s.groups.map(g => g.title), ['Fixed', 'Added', 'Changed'])
  assert.equal(s.groups[1].items[0], 'Learn → Tips and guides, PoE1 and PoE2: twelve guides that wrap onto a second line (#674)')
  assert.equal(changelogSection(CL, 'Unreleased').groups[0].items.length, 1)
  assert.equal(changelogSection(CL, '9.9.9'), null)
  // "1.2.3" must not match "1x2x3" or "1.2.30"
  assert.equal(changelogSection('## [1.2.30] - x\n### Fixed\n- a\n', '1.2.3'), null)
})

test('items split into area and text, PR numbers dropped', () => {
  assert.deepEqual(splitItem('Price check, PoE2 1.0.1: anoints work (#672)'), { area: 'Price check, PoE2 1.0.1', text: 'anoints work' })
  assert.deepEqual(splitItem('A plain line (#1, #2)'), { area: '', text: 'A plain line' })
  assert.equal(shortText('One. Two.'), 'One.')
  const long = 'word '.repeat(60).trim()
  const s = shortText(long)
  assert.ok(s.length <= 110 && s.endsWith('…'))
})

test('GitHub notes: new first, every item, download line, no PR numbers', () => {
  const md = githubNotes('1.2.3', 'stable', changelogSection(CL, '1.2.3'))
  assert.match(md, /^\*\*Orbhoarder 1\.2\.3\*\* for Path of Exile 1 and 2/)
  assert.match(md, /Orbhoarder-Setup-1\.2\.3\.exe/)
  assert.ok(md.indexOf('### Added') < md.indexOf('### Changed') && md.indexOf('### Changed') < md.indexOf('### Fixed'))
  assert.match(md, /- \*\*Price check, PoE2 1\.0\.1:\*\* anoints search the right notable\. More text here/)
  assert.match(md, /- A plain line with no area/)
  assert.ok(!/\(#6\d\d\)/.test(md))
  assert.match(githubNotes('1.2.4-beta.1', 'testing', changelogSection(CL, 'Unreleased')), /test build/)
  assert.match(githubNotes('1.2.3', 'stable', null), /No changes listed/)
})

test('Discord embed: title, link, colour, icon, short lines, no developer lines', () => {
  const e = discordEmbed('1.2.3', 'stable', changelogSection(CL, '1.2.3'), new Date('2026-12-29T10:00:00Z'))
  assert.equal(e.title, 'Orbhoarder 1.2.3 is out')
  assert.equal(e.url, 'https://github.com/Deathloom/awakened-poe-trade/releases/tag/v1.2.3')
  assert.equal(e.color, EMBED_COLOR)
  assert.match(e.thumbnail.url, /^https:\/\/raw\.githubusercontent\.com\/Deathloom\/awakened-poe-trade\/master\//)
  assert.match(e.description, /^\*\*New · Learn → Tips and guides, PoE1 and PoE2:\*\* twelve guides/)
  assert.match(e.description, /\*\*Fixed · Price check, PoE2 1\.0\.1:\*\* anoints search the right notable\./)
  assert.ok(!e.description.includes('patch-day'), 'Tools lines stay out')
  assert.ok(!e.description.includes('More text here'), 'first sentence only')
  assert.equal(e.timestamp, '2026-12-29T10:00:00.000Z')
  assert.ok(e.description.length <= 4096 && e.title.length <= 256)
})

test('Discord embed: at most 8 lines plus a count', () => {
  const many = '## [2.0.0] - x\n### Fixed\n' + Array.from({ length: 12 }, (_, i) => `- Area ${i}: thing ${i} (#${i})`).join('\n') + '\n'
  const e = discordEmbed('2.0.0', 'stable', changelogSection(many, '2.0.0'))
  assert.equal(e.description.split('\n').length, 9)
  assert.match(e.description, /…and 4 more in the release notes\.$/)
})

test('the real CHANGELOG has a section the tool can read', () => {
  const text = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  const s = changelogSection(text, '1.0.114')
  assert.ok(s && s.groups.length >= 2)
  const e = discordEmbed('1.0.114', 'stable', s)
  assert.ok(e.description.length > 50 && e.description.length <= 4096)
})

test('test checklist: one tick line per player change, developer lines left out', () => {
  const section = changelogSection(`## [Unreleased]

### Added
- Price check, PoE1 and PoE2: new thing. More words (#700)
- Tools: a script only developers use (#701)

### Fixed
- Map check, PoE2: a fix (#702)
`, 'Unreleased')
  const md = testChecklist(section)
  assert.match(md, /^### What to test/)
  assert.match(md, /- \[ \] \*\*Price check, PoE1 and PoE2:\*\* new thing\./)
  assert.match(md, /- \[ \] \*\*Map check, PoE2:\*\* a fix/)
  assert.ok(!/Tools/.test(md))
  assert.equal(testChecklist({ groups: [] }), '')
})
