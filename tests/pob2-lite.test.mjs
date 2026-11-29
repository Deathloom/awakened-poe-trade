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

test('pob2 lite: a PoB code is passed on for the clipboard, whitespace removed', () => {
  const code = 'eNrtfWtz2kqy8Of9FSq'.repeat(5)
  assert.deepEqual(p.parsePob2Paste(code.slice(0, 40) + '\n ' + code.slice(40)), { kind: 'code', code })
  assert.equal(p.parsePob2Paste('x'.repeat(200_001)).kind, 'bad')
  assert.match(p.POB2_PIN, /^[0-9a-f]{40}$/)
  assert.ok(p.POB2_RAW_BASE.endsWith('/PathOfBuilding-PoE2/'))
})

test('pob2 lite (P4): build tools server files pinned to a PoB fork commit, hash-checked', () => {
  assert.match(p.POB2_HELPER_REF, /^[0-9a-f]{40}$/)
  assert.deepEqual(p.POB2_HELPER_FILES.map(f => f.path), ['src/ImpactServer.lua', 'runtime/PoBHeadless.exe'])
  for (const f of p.POB2_HELPER_FILES) {
    assert.match(f.sha256, /^[0-9a-f]{64}$/)
    assert.ok(f.bytes > 1000)
    assert.equal(p.pob2HelperUrl(f), `https://raw.githubusercontent.com/Deathloom/PathOfBuilding/${p.POB2_HELPER_REF}/${f.path}`)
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
