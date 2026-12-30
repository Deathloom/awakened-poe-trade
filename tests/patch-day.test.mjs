// Deathloom fork (backlog P1): patch-day check (tools/patch-day.mjs)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const pd = await import('../tools/patch-day.mjs')

test('patch day: versions read from the bundled files', () => {
  const route = JSON.parse(readFileSync(new URL('../renderer/src/web/companion/poe2-route.json', import.meta.url), 'utf8'))
  assert.match(pd.routeCommit(route.source), /^[0-9a-f]{7}$/)
  assert.equal(pd.routeCommit('no commit here'), null)
  const tiers = JSON.parse(readFileSync(new URL('../renderer/public/data/mod-tiers.json', import.meta.url), 'utf8'))
  assert.match(pd.repoeVersion(tiers.source), /^\d+(\.\d+)+$/)
  assert.equal(pd.repoeVersion('RePoE 1.0.1.2.2'), '1.0.1.2.2')
  assert.ok(pd.sameCommit('7070974', '70709745a98eb0388ba963413ddf69607ef3586b'))
  assert.ok(!pd.sameCommit('7070974', 'e4f40d3'))
  assert.ok(!pd.sameCommit(null, 'e4f40d3'))
})

test('patch day: rows say what is behind, current or unknown', () => {
  const rows = pd.freshnessRows(
    { poe2Route: 'e4f40d3', repoe1: '3.30.0.6', repoe2: '1.0.1.2.2', pobPin: 'a'.repeat(40), pob2Pin: 'b'.repeat(40), poe2Keys: 100 },
    { exileUi: '7070974aaaa', repoe1: '3.30.0.9.2', repoe2: '1.0.1.2.2', pobMaster: 'a'.repeat(40), pob2Master: null, ee2Newer: 3 }
  )
  const by = Object.fromEntries(rows.map(r => [r.what.split(' (')[0], r.behind]))
  assert.equal(by['PoE2 campaign guide route'], true)
  assert.equal(by['PoE1 mod tiers, bundled copy'], true)
  assert.equal(by['PoE2 mod tiers, bundled copy'], false)
  assert.equal(by['Path of Building pin'], false)
  assert.equal(by['Path of Building PoE2 pin'], null)
  assert.equal(rows.find(r => /Exiled Exchange 2/.test(r.what)).behind, true)
  for (const r of rows) assert.ok(r.fix.length > 20, r.what)
  // behind first, current last; a game filter keeps one game
  const out = pd.formatRows(rows)
  assert.match(out[0], /^BEHIND/)
  assert.match(out.at(-1), /^ok/)
  assert.ok(pd.formatRows(rows, 'poe1').every(l => /POE1/.test(l)))
})

test('patch day: EE2 entries our copy lacks', () => {
  const ours = pd.dataKeys('{"namespace":"ITEM","refName":"A"}\n', '{"ref":"x"}\n{"stats":[{"ref":"y"}]}\n')
  const theirs = pd.dataKeys('{"namespace":"ITEM","refName":"A"}\n{"namespace":"UNIQUE","refName":"B"}\nbroken\n', '{"ref":"x"}\n{"ref":"z"}\n')
  assert.equal(pd.countNewer(ours, theirs), 2)
  assert.equal(pd.countNewer(theirs, theirs), 0)
})

test('patch day: manual steps for both games', () => {
  assert.ok(pd.MANUAL.poe1.length >= 4 && pd.MANUAL.poe2.length >= 4 && pd.MANUAL.both.length >= 1)
  assert.ok(pd.MANUAL.poe2.some(s => /poe2-additions/.test(s)))
})

test('patch day guides check (I2): names in patch notes, and the Learn entries that mention them', () => {
  const names = pd.patchNames('Fixed a bug where Omen of Blackblooded did not work on Swords.\nThe Edge of Confluence can now be upgraded with Verisium.\nIncreased the damage of Cyclone.')
  assert.ok(names.includes('Omen of Blackblooded'))
  assert.ok(names.includes('Edge of Confluence'))
  assert.ok(names.includes('Verisium'))
  assert.ok(names.includes('Cyclone'))
  assert.ok(!names.some(n => /^(Fixed|The|Increased)\b/.test(n)), names.join('|'))
  const learn = {
    guides: [{ title: 'Patch', parts: [{ tips: ['Upgrade with verisium.'] }] }],
    lessons: [{ title: 'Skills', parts: [{ p: 'Cyclones spin.' }] }],
    glossary: [{ term: 'Edge of Confluence', meaning: 'A unique.' }]
  }
  const hits = pd.staleLearn(learn, names)
  assert.deepEqual(hits.map(h => h.where), ['guide "Patch"', 'glossary "Edge of Confluence"'])
})
