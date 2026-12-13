// Deathloom fork (B3): PoB lite for PoE2, pasted build links and codes
import test from 'node:test'
import assert from 'node:assert/strict'

const p = await import('./.build/pob2-lite.mjs')

test('pob2 lite: build links become pob2:// arguments PoB-PoE2 understands', () => {
  const link = (t) => p.parsePob2Paste(t)
  assert.deepEqual(link('https://pobb.in/abc-DEF_1'), { kind: 'link', uri: 'pob2://pobbin/abc-DEF_1', site: 'pobbin' })
  assert.equal(link('  https://poe.ninja/poe2/pob/1a2b  ').uri, 'pob2://poeninja/1a2b')
  assert.equal(link('https://poe2.ninja/pob/1a2b').uri, 'pob2://poeninja/1a2b')
  assert.equal(link('https://maxroll.gg/poe2/pob/xyz12/').uri, 'pob2://maxroll/xyz12')
  assert.equal(link('https://poe2db.tw/pob/Q9').uri, 'pob2://poe2db/Q9')
  assert.equal(link('https://pastebin.com/AbC123').uri, 'pob2://pastebin/AbC123')
  assert.equal(link('https://rentry.co/mybuild').uri, 'pob2://rentry/mybuild')
})

test('pob2 lite: PoE1 links, odd links and injection attempts are refused', () => {
  const kind = (t) => p.parsePob2Paste(t).kind
  assert.equal(kind('https://poe.ninja/poe1/pob/1a2b'), 'bad')
  assert.equal(kind('https://maxroll.gg/poe/pob/xyz'), 'bad')
  assert.equal(kind('https://pobb.in/abc def'), 'bad')
  assert.equal(kind('https://pobb.in/abc/../x'), 'bad')
  assert.equal(kind('https://pobb.in/abc" --x'), 'bad')
  assert.equal(kind('https://evil.example/pobb.in/abc'), 'bad')
  assert.equal(kind('file:///C:/x'), 'bad')
  assert.equal(kind(''), 'bad')
  assert.equal(kind('hello'), 'bad')
})

test('pob2 lite: PoB-PoE2 comes from the Deathloom fork at a commit; HeadlessWrapper.lua with it', () => {
  assert.equal(p.POB2_RAW_BASE, 'https://raw.githubusercontent.com/Deathloom/PathOfBuilding-PoE2/')
  assert.equal(p.POB2_HELPER_REF, p.POB2_PIN)
  const hw = p.POB2_HELPER_FILES.find(f => f.path === 'src/HeadlessWrapper.lua')
  assert.equal(p.pob2HelperUrl(hw), `${p.POB2_RAW_BASE}${p.POB2_PIN}/src/HeadlessWrapper.lua`)
})

test('pob2 lite: a PoB code is passed on for the clipboard, whitespace removed', () => {
  const code = 'eNrtfWtz2kqy8Of9FSq'.repeat(5)
  assert.deepEqual(p.parsePob2Paste(code.slice(0, 40) + '\n ' + code.slice(40)), { kind: 'code', code })
  assert.equal(p.parsePob2Paste('x'.repeat(200_001)).kind, 'bad')
  assert.match(p.POB2_PIN, /^[0-9a-f]{40}$/)
  assert.ok(p.POB2_RAW_BASE.endsWith('/PathOfBuilding-PoE2/'))
})

test('pob2 lite (P4): build tools server files pinned to the PoB-PoE2 fork commit, hash-checked', () => {
  assert.match(p.POB2_HELPER_REF, /^[0-9a-f]{40}$/)
  assert.deepEqual(p.POB2_HELPER_FILES.map(f => f.path), [
    // 1.0.100 hotfix: HeadlessWrapper.lua (now also in the fork's manifest)
    'src/HeadlessWrapper.lua',
    'src/ImpactServer.lua', 'runtime/PoBHeadless.exe',
    // wave 5: build sharing in PoE2
    'src/SyncServer.lua', 'src/Modules/BuildSync.lua', 'src/Modules/BuildSyncCore.lua', 'src/Modules/BuildSyncAuth.lua', 'src/Modules/BuildSyncWorker.lua',
    // 11 Dec: Build Planner import (ImpactServer buildPlanner)
    'src/Modules/BuildImportPoE2.lua',
    // 13 Dec: Build Planner export
    'src/Modules/BuildExportPoE2.lua', 'src/Classes/SkillsTab.lua', 'src/Classes/ImportTab.lua'])
  for (const f of p.POB2_HELPER_FILES) {
    assert.match(f.sha256, /^[0-9a-f]{64}$/)
    assert.ok(f.bytes > 1000)
    assert.equal(p.pob2HelperUrl(f), `https://raw.githubusercontent.com/Deathloom/PathOfBuilding-PoE2/${p.POB2_PIN}/${f.path}`)
  }
})

test('pob2 lite (P4): PoB-PoE2 build folder, default or its Settings.xml build path', () => {
  const join = (...a) => a.join('\\')
  assert.equal(p.pob2BuildsDir('C:\\Docs', '', join), 'C:\\Docs\\Path of Building (PoE2)\\Builds')
  assert.equal(p.pob2BuildsDir('C:\\Docs', '<Settings><Misc buildSortMode="NAME" buildPath="D:/PoE2 builds/"/></Settings>', join), 'D:/PoE2 builds')
  assert.equal(p.pob2BuildsDir('C:\\Docs', '<Misc buildPath="D:\\B &amp; C\\"/>', join), 'D:\\B & C')
  // relative or odd values are ignored
  assert.equal(p.pob2BuildsDir('C:\\Docs', '<Misc buildPath="../x"/>', join), 'C:\\Docs\\Path of Building (PoE2)\\Builds')
})

// PoE2 wave 5: build sharing in PoE2 (own BuildSync.json, root "poe2", PoE1's settings the first time)
const ps = await import('./.build/poe2-sync.mjs')

test('poe2 sync: first PoE2 file takes PoE1 settings, root poe2, PoB-PoE2 build folder', () => {
  const poe1 = JSON.stringify({ settings: { owner: 'POE-Builds', repo: 'poe-builds', branch: 'main', root: 'poe1', player: 'Gerhard', repoPrefix: 'builds-' }, prefs: { autoSync: true, setupAsked: true }, state: { k: { a: 1 } }, buildPath: 'C:/Docs/Loot Goblin/Builds/' })
  const out = JSON.parse(ps.poe2SyncFile(poe1, null, 'C:\\Docs\\Path of Building (PoE2)\\Builds'))
  assert.deepEqual(out.settings, { owner: 'POE-Builds', repo: 'poe-builds', branch: 'main', player: 'Gerhard', repoPrefix: 'builds-', root: 'poe2' })
  assert.deepEqual(out.prefs, { autoSync: true, setupAsked: true })
  // PoE1's sync state and build folder are not taken over
  assert.deepEqual(out.state, {})
  assert.equal(out.buildPath, 'C:\\Docs\\Path of Building (PoE2)\\Builds/')
  // no PoE1 file: defaults (PoB's own) + root poe2
  assert.deepEqual(JSON.parse(ps.poe2SyncFile(null, null, 'D:/B/')).settings, { root: 'poe2' })
  assert.deepEqual(JSON.parse(ps.poe2SyncFile('{bad', null, 'D:/B')).settings, { root: 'poe2' })
})

test('poe2 sync: an existing PoE2 file keeps its settings; root and build folder are put right', () => {
  const ok = ps.poe2SyncFile(null, null, 'D:/B')
  assert.equal(ps.poe2SyncFile('{}', ok, 'D:/B'), null)
  const moved = JSON.parse(ps.poe2SyncFile(null, ok, 'E:/Other'))
  assert.equal(moved.buildPath, 'E:/Other/')
  const tampered = JSON.stringify({ settings: { root: 'poe1', player: 'Me' }, state: { x: 1 }, buildPath: 'D:/B/' })
  const fixed = JSON.parse(ps.poe2SyncFile('{"settings":{"player":"Other"}}', tampered, 'D:/B'))
  assert.deepEqual(fixed.settings, { root: 'poe2', player: 'Me' })
  assert.deepEqual(fixed.state, { x: 1 })
})

test('poe2 sync: player folder and loose builds to move', () => {
  assert.equal(ps.poe2SyncPlayer('{"settings":{"player":"Me.2"}}'), 'Me.2')
  assert.equal(ps.poe2SyncPlayer('{"settings":{"player":".."}}'), '')
  assert.equal(ps.poe2SyncPlayer('{"settings":{"player":"a/b"}}'), '')
  assert.equal(ps.poe2SyncPlayer(null), '')
  assert.deepEqual(ps.looseBuildMoves(['b.xml', 'A.XML', 'notes.txt', '.hidden.xml', 'Settings.xml2'], ['a.xml']),
    [{ name: 'A.XML', skip: 'exists' }, { name: 'b.xml' }])
})
