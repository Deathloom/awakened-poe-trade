// Deathloom fork (W4): the drop line in the price check (wiki drop data).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const m = await import('./.build/drop-info.mjs')
const gen = await import('../tools/gen-wiki-drops.mjs')

const data = {
  v: 1,
  source: 'test',
  licence: 'test',
  uniques: {
    'Headhunter': { l: 40 },
    "Atziri's Promise": { l: 1, r: 1, t: 'Drops from Atziri, Queen of the Vaal. Also from the Uber version in the Alluring Abyss.' },
    'Odd Unique': { r: 1 },
    'Balefire': {},
    'Old Unique': { d: 1, t: 'Legacy item.' }
  },
  bases: { 'Leather Belt': { l: 8 }, 'Old Base': { l: 30, d: 1 } }
}

test('drop info: uniques say where they drop', () => {
  assert.deepEqual(m.dropLine(data, 'poe1', { unique: true, name: 'Headhunter' }),
    { text: 'World drop from area level 40', tone: 'plain', wiki: 'https://www.poewiki.net/wiki/Headhunter' })
  const a = m.dropLine(data, 'poe1', { unique: true, name: "Atziri's Promise" })
  assert.equal(a.text, 'Drops from Atziri, Queen of the Vaal.')
  assert.equal(a.tone, 'restricted')
  assert.match(a.detail, /Uber version/)
  assert.equal(a.wiki, "https://www.poewiki.net/wiki/Atziri's_Promise")
  assert.match(m.dropLine(data, 'poe1', { unique: true, name: 'Odd Unique' }).text, /does not say/)
  assert.equal(m.dropLine(data, 'poe2', { unique: true, name: 'Old Unique' }).tone, 'gone')
  assert.match(m.dropLine(data, 'poe2', { unique: true, name: 'Old Unique' }).wiki, /poe2wiki\.net\/wiki\/Old_Unique$/)
  assert.equal(m.dropLine(data, 'poe1', { unique: true, name: 'Balefire', base: 'Leather Belt' }).text, 'World drop from area level 8')
  assert.equal(m.dropLine(data, 'poe2', { unique: true, name: 'Balefire', base: 'Runemastered Leather Belt' }).text, 'World drop from area level 8')
  assert.equal(m.dropLine(data, 'poe1', { unique: true, name: 'Balefire', base: 'Nope' }).text, 'World drop')
  assert.equal(m.dropLine(data, 'poe1', { unique: true, name: 'Unknown' }), null)
  assert.equal(m.dropLine(null, 'poe1', { unique: true, name: 'Headhunter' }), null)
})

test('drop info: bases give their drop level', () => {
  assert.equal(m.dropLine(data, 'poe1', { unique: false, base: 'Leather Belt' }).text, 'Base drops from area level 8')
  assert.equal(m.dropLine(data, 'poe1', { unique: false, base: 'Old Base' }).tone, 'gone')
  assert.equal(m.dropLine(data, 'poe1', { unique: false, base: 'Chaos Orb' }), null)
})

test('drop info: long wiki text is cut to one short sentence', () => {
  assert.equal(m.shortText('Short. Second.'), 'Short.')
  const long = m.shortText('a '.repeat(80) + 'end.')
  assert.ok(long.length <= 90 && long.endsWith('…'))
})

test('wiki drops generator: rows merge as the price check expects', () => {
  assert.equal(gen.plainText('[[Oshabi, Avatar of the Grove|Oshabi]]&lt;br&gt;x &lt;span class=&quot;c-item-hoverbox__display&quot;&gt;&lt;span&gt;junk&lt;/span&gt;&lt;/span&gt;y'), 'Oshabi x y')
  const { uniques } = gen.mergeUniqueRows([
    { name: 'A', 'drop level': '68', 'drop enabled': '1', 'is drop restricted': '1', 'drop text': 'Boss.' },
    { name: 'A', 'drop level': '1', 'drop enabled': '0' },
    { name: 'B', 'drop level': '5', 'drop enabled': '1', 'is drop restricted': '0' },
    { name: 'B', 'drop enabled': '0', 'drop text': 'old' },
    { name: 'C', 'drop enabled': '0', 'drop text': 'Legacy.' }
  ])
  assert.deepEqual(uniques, { A: { r: 1, t: 'Boss.', l: 68 }, B: { l: 5 }, C: { d: 1, t: 'Legacy.' } })
  assert.deepEqual(gen.mergeBaseRows([
    { name: 'X', 'drop level': '10', 'drop enabled': '0' },
    { name: 'X', 'drop level': '20', 'drop enabled': '1' },
    { name: 'Y', 'drop level': '0' }
  ]), { X: { l: 20 } })
})

test('wiki drops data files: shape and credit (when present)', () => {
  for (const f of ['renderer/public/data/wiki-drops.json', 'renderer/public/data/poe2/wiki-drops.json']) {
    const p = join(root, f)
    if (!existsSync(p)) continue
    const d = JSON.parse(readFileSync(p, 'utf8'))
    assert.equal(d.v, 1)
    assert.match(d.licence, /CC BY-NC-SA/)
    assert.ok(Object.keys(d.uniques).length > 100, f)
    assert.ok(Object.keys(d.bases).length > 100, f)
    for (const e of Object.values(d.uniques)) assert.ok(!e.t || e.t.length <= 300)
  }
})
