// Deathloom fork: in-game Build Planner files (.build, Mobalytics .zip of them)
import test from 'node:test'
import assert from 'node:assert/strict'
import * as zlib from 'node:zlib'

const b = await import('./.build/build-planner.mjs')

// minimal zip writer (stored or deflated entries), like Mobalytics' download
function zip (entries) {
  const locals = []
  const centrals = []
  let off = 0
  for (const e of entries) {
    const raw = Buffer.from(e.text, 'utf8')
    const data = e.store ? raw : zlib.deflateRawSync(raw)
    const name = Buffer.from(e.name, 'utf8')
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(e.flags ?? 0, 6); lh.writeUInt16LE(e.store ? 0 : 8, 8)
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(e.usize ?? raw.length, 22); lh.writeUInt16LE(name.length, 26)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(e.flags ?? 0, 8); ch.writeUInt16LE(e.store ? 0 : 8, 10)
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(e.usize ?? raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42)
    locals.push(lh, name, data)
    centrals.push(ch, name)
    off += 30 + name.length + data.length
  }
  const cd = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cd, end])
}

const build = (name) => JSON.stringify({ name, passives: [{ id: 'projectiles18' }], skills: [], inventory_slots: [] })

test('build planner: a Mobalytics-style zip gives its .build files', () => {
  const z = zip([
    { name: 'Endgame - Cyclone.build', text: build('Endgame - Cyclone') },
    { name: 'Lvl 1-23 - Cyclone.build', text: build('Lvl 1-23 - Cyclone'), store: true },
    { name: '__MACOSX/._Endgame.build', text: 'junk' },
    { name: 'readme.txt', text: 'hi' }
  ])
  const files = b.readBuildPlannerFiles('Cyclone Guide.zip', z)
  assert.deepEqual(files.map(f => f.name), ['Endgame - Cyclone.build', 'Lvl 1-23 - Cyclone.build'])
  assert.equal(JSON.parse(files[1].text).name, 'Lvl 1-23 - Cyclone')
})

test('build planner: one .build file, and files that are not', () => {
  const one = b.readBuildPlannerFiles('x.build', Buffer.from('﻿' + build('Endgame - X')))
  assert.equal(one.length, 1)
  assert.throws(() => b.readBuildPlannerFiles('x.build', Buffer.from('<PathOfBuilding2/>')), /not a Build Planner file/)
  assert.throws(() => b.readBuildPlannerFiles('x.zip', zip([{ name: 'a.txt', text: 'x' }])), /No \.build files/)
  assert.throws(() => b.readBuildPlannerFiles('x.zip', zip([{ name: 'a.build', text: build('a'), flags: 1 }])), /password/)
  assert.throws(() => b.readBuildPlannerFiles('x.zip', Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.alloc(40)])), /damaged/)
})

test('build planner: a zip bomb or too many files is refused', () => {
  const big = 'x'.repeat(2 * 1024 * 1024)
  assert.throws(() => b.readBuildPlannerFiles('x.zip', zip([{ name: 'a.build', text: big }])), /too large/)
  // the size in the file list lies: inflate still stops at the limit
  assert.throws(() => b.readBuildPlannerFiles('x.zip', zip([{ name: 'a.build', text: big, usize: 10 }])))
  const many = Array.from({ length: 21 }, (_, i) => ({ name: `f${i}.build`, text: build('f') }))
  assert.throws(() => b.readBuildPlannerFiles('x.zip', zip(many)), /more than 20/)
})

test('build planner: saved build names', () => {
  assert.equal(b.importedBuildName('[1.0] Trinity Cyclone - Duelist Build.zip', []), '[1.0] Trinity Cyclone - Duelist Build')
  assert.equal(b.importedBuildName('Lvl 1-23 - My Build.build', [{ name: 'x', text: build('Lvl 1-23 - My Build') }]), 'My Build')
  assert.equal(b.importedBuildName('Endgame - A/B.build', [{ name: 'x', text: build('Endgame - A/B') }]), 'A-B')
  assert.equal(b.importedBuildName('con.zip', []), 'Imported build')
  assert.equal(b.importedBuildName('...zip', []), 'Imported build')
})

test('build planner: PoB reply is checked', () => {
  assert.throws(() => b.parseBuildPlannerReply({ xml: '<html/>' }), /did not return a build/)
  const r = b.parseBuildPlannerReply({
    xml: '<?xml version="1.0" encoding="UTF-8"?>\n<PathOfBuilding2><Build/></PathOfBuilding2>',
    report: { className: 'Duelist', ascendancy: 'Master at Arms', loadouts: [{ title: 'Endgame', passives: 140 }], missingGems: ['Metadata/Items/Gem/SkillGemCyclone', 5] }
  })
  assert.equal(r.report.loadouts[0].passives, 140)
  assert.deepEqual(r.report.missingGems, ['Metadata/Items/Gem/SkillGemCyclone'])
  const line = b.importSummary('Imported\\X.xml', r.report)
  assert.match(line, /Master at Arms, 1 loadout\)/)
  assert.match(line, /Cyclone/)
  assert.match(line, /and opened it/)
  assert.match(b.importSummary('Imported\\X.xml', r.report, false), /open it from Path of Building/)
  assert.equal(b.gemLabel('Metadata/Items/Gems/SupportGemRageThree'), 'Rage III')
})

test('build planner export: PoB reply checked, file names made safe', () => {
  assert.equal(b.plannerFileName('..\\..\\Windows\\evil.build'), 'evil.build')
  assert.equal(b.plannerFileName('Cyclone: Lvl 1-23?'), 'Cyclone- Lvl 1-23-.build')
  assert.equal(b.plannerFileName('CON'), 'Build.build')
  assert.equal(b.plannerFileName('...'), 'Build.build')
  assert.equal(b.plannerFileName('x'.repeat(300)).length, 126)
  const files = b.parseBuildPlannerExportReply({
    files: [
      { fileName: 'Cyclone - Endgame.build', text: build('Cyclone - Endgame') },
      { fileName: 'bad.build', text: 'not json' },
      { fileName: 'array.build', text: '[1]' },
      { fileName: '../up.build', text: build('Up') },
    ]
  })
  assert.deepEqual(files.map(f => f.fileName), ['Cyclone - Endgame.build', 'up.build'])
  assert.throws(() => b.parseBuildPlannerExportReply({ files: [] }), /did not return/)
  assert.throws(() => b.parseBuildPlannerExportReply(null), /did not return/)
  const line = b.exportSummary('Documents\\My Games\\Path of Exile 2\\BuildPlanner', ['A.build', 'B (2).build'])
  assert.match(line, /Saved 2 Build Planner files/)
  assert.match(line, /A, B \(2\)/)
})
