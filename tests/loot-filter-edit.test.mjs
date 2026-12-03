// Deathloom fork (W8): loot filter editor (parser, matcher, edits, add-on with edits)
import { test } from 'node:test'
import assert from 'node:assert/strict'

const ed = await import('./.build/loot-filter-edit.mjs')
const lootFiles = await import('./.build/loot-filter-files.mjs')

const FILTER = [
  '# NeverSink-like',
  'Show # %D8 $type->currency $tier->t1',
  '  BaseType == "Mirror of Kalandra" "Divine Orb"',
  '  SetFontSize 45',
  '  SetTextColor 255 0 0 255',
  '  PlayEffect Red',
  '',
  'Show # $type->currency $tier->t3',
  '  BaseType == "Chaos Orb" "Orb of Fusing"',
  '  SetFontSize 40',
  '',
  'Hide # $type->currency $tier->t6',
  '  BaseType == "Scroll of Wisdom" # comment "not a value"',
  '  SetFontSize 18',
  '',
  'Show # $type->rare $tier->any',
  '  Rarity Rare',
  '  ItemLevel >= 75',
  '  AreaLevel >=68',
  '  Class "Body Armours"',
  '  SetBorderColor 255 255 255',
  'Continue',
  '',
  'Show # $type->rare $tier->exalt',
  '  HasExplicitMod "of Haast"',
  '  Rarity Rare',
  '',
  'Show # $type->rare $tier->sockets',
  '  SocketGroup "RGB"',
  '  Width <= 2',
  '  Height <= 4',
  '',
  'Show # $type->rare $tier->rest',
  '  Rarity <= Rare',
  '  SetFontSize 30',
  ''
].join('\r\n')

test('loot filter editor: parse blocks, tags, conditions and style lines', () => {
  const b = ed.parseFilter(FILTER)
  assert.equal(b.length, 7)
  assert.deepEqual([b[0].vis, b[0].type, b[0].tier, b[0].line], ['Show', 'currency', 't1', 2])
  assert.deepEqual(b[0].conds[0], { key: 'BaseType', op: '==', values: ['Mirror of Kalandra', 'Divine Orb'] })
  assert.deepEqual(b[0].actions, ['SetFontSize 45', 'SetTextColor 255 0 0 255', 'PlayEffect Red'])
  assert.deepEqual(b[2].conds[0].values, ['Scroll of Wisdom'])
  assert.deepEqual(b[3].conds[2], { key: 'AreaLevel', op: '>=', values: ['68'] })
  assert.equal(b[3].cont, true)
})

test('loot filter editor: first sure match, maybes before it, Continue styles', () => {
  const b = ed.parseFilter(FILTER)
  const orb = ed.matchItem(b, { base: 'Chaos Orb', rarity: 'Normal' })
  assert.equal(orb.hit, 1)
  assert.equal(ed.matchItem(b, { base: 'Divine Orb' }).hit, 0)
  // exact == : "Divine" alone is not "Divine Orb"
  assert.notEqual(ed.matchItem(b, { base: 'Divine' }).hit, 0)
  assert.equal(ed.matchItem(b, { base: 'Scroll of Wisdom' }).hit, 2)

  const facts = { base: 'Vaal Regalia', cls: 'Body Armours', rarity: 'Rare', ilvl: 84, socketGroups: ['RGB'], width: 2, height: 3 }
  // no area level: the Continue block is a maybe, the mod rule too; sockets rule hits
  let m = ed.matchItem(b, facts)
  assert.equal(m.hit, 5)
  assert.deepEqual(m.maybe.map(x => [x.index, x.unknown]), [[3, ['AreaLevel']], [4, ['HasExplicitMod']]])
  m = ed.matchItem(b, { ...facts, areaLevel: 83 })
  assert.deepEqual(m.styled, [3])
  assert.deepEqual(ed.lookOf([...b[3].actions, ...b[5].actions]).border, [255, 255, 255, 255])
  // sockets don't fit
  assert.equal(ed.matchItem(b, { ...facts, socketGroups: ['RG', 'B'], areaLevel: 60 }).hit, 6)
  assert.equal(ed.evalCond({ key: 'SocketGroup', op: '>=', values: ['5RRR'] }, { base: 'x', socketGroups: ['RRRGB'] }), 'yes')
  assert.equal(ed.evalCond({ key: 'Rarity', op: '<=', values: ['Magic'] }, { base: 'x', rarity: 'Rare' }), 'no')
  assert.equal(ed.evalCond({ key: 'HasInfluence', op: '', values: ['None'] }, { base: 'x', influences: [] }), 'yes')
  assert.equal(ed.evalCond({ key: 'Corrupted', op: '', values: ['False'] }, { base: 'x', corrupted: true }), 'no')
  assert.equal(ed.evalCond({ key: 'DropLevel', op: '>=', values: ['60'] }, { base: 'x' }), 'maybe')
  assert.equal(ed.evalCond({ key: 'HasExplicitMod', op: '', values: ['of Haast'] }, { base: 'x' }), 'maybe')
  assert.equal(ed.evalCond({ key: 'HasExplicitMod', op: '>=', values: ['2', 'of Haast'] }, { base: 'x', noMods: true }), 'no')
  assert.equal(ed.evalCond({ key: 'HasExplicitMod', op: '', values: ['0', 'of Haast'] }, { base: 'x', noMods: true }), 'maybe')
  assert.equal(ed.evalCond({ key: 'AnyEnchantment', op: '', values: ['True'] }, { base: 'x', noMods: true }), 'no')
  assert.equal(ed.evalCond({ key: 'MemoryStrands', op: '>=', values: ['1'] }, { base: 'x' }), 'no')
})

test('loot filter editor: other tiers of the same type', () => {
  const b = ed.parseFilter(FILTER)
  assert.deepEqual(ed.sameTypeTiers(b, b[1]).map(t => t.tier), ['t1', 't3', 't6'])
  assert.deepEqual(ed.sameTypeTiers(b, b[6]).map(t => t.tier), ['exalt', 'sockets', 'rest'])
})

test('loot filter editor: facts from the item text', () => {
  const raw = 'Item Class: Body Armours\nRarity: Rare\nGale Shell\nVaal Regalia\n--------\nSockets: R-G-B B \n--------'
  assert.deepEqual(ed.factsFromText(raw, 'Vaal Regalia', true), { cls: 'Body Armours', socketGroups: ['RGB', 'B'], sockets: 4, links: 3 })
  assert.equal(ed.factsFromText(raw, 'Vaal Regalia', false).cls, undefined)
  assert.deepEqual(ed.factsFromText('Item Class: Stackable Currency\nRarity: Currency\nChaos Orb', 'Chaos Orb', true).sockets, 0)
})

test('loot filter editor: edits are checked, nothing can break out of a line', () => {
  const ok = { id: 'e1', at: '2026-12-01T10:00:00.000Z', show: false, base: 'Chaos Orb', style: ['DisableDropSound'], label: 'Hide' }
  assert.deepEqual(ed.cleanEdit(ok), ok)
  assert.equal(ed.cleanEdit({ ...ok, base: 'Chaos"\nShow' }), null)
  assert.equal(ed.cleanEdit({ ...ok, style: ['SetFontSize 45\nShow'] }), null)
  assert.equal(ed.cleanEdit({ ...ok, style: ['Import "x"'] }), null)
  assert.equal(ed.cleanEdit({ ...ok, style: ['CustomAlertSound "../../x.mp3"'] }), null)
  assert.equal(ed.isSafeActionLine('CustomAlertSound "Sounds/top.mp3" 300'), true)
  assert.equal(ed.isSafeActionLine('MinimapIcon 0 Red Star'), true)
  assert.equal(ed.cleanEdit({ ...ok, rarity: 'Legendary' }), null)
  assert.equal(ed.cleanEdit({ ...ok, id: 'X Y' }), null)
  assert.equal(ed.cleanEdit({ ...ok, label: 'bad\nlabel' }).label, 'Edit')
  assert.equal(ed.cleanEdits([ok, ok, { ...ok, id: 'e2' }]).length, 2)
  assert.equal(ed.parseLfEdits('nonsense').length, 0)

  const lines = ed.editBlocks([ok, { ...ok, id: 'e2', show: true, rarity: 'Rare', base: 'Vaal Regalia', style: ['SetFontSize 45'], label: 'Tier t1' }])
  const text = lines.join('\n')
  // newest first, so it wins
  assert.ok(text.indexOf('[e2]') < text.indexOf('[e1]'))
  assert.match(text, /Show\n {2}Rarity == Rare\n {2}BaseType == "Vaal Regalia"\n {2}SetFontSize 45/)
  assert.match(text, /Hide\n {2}BaseType == "Chaos Orb"\n {2}DisableDropSound/)
  // the blocks parse back with their edit id
  const parsed = ed.parseFilter(text, 'orbhoarder')
  assert.deepEqual(parsed.map(b => b.editId), ['e2', 'e1'])
  assert.equal(ed.matchItem(parsed, { base: 'Chaos Orb' }).hit, 1)
})

test('loot filter editor: main reads his filter and writes edits first in the add-on', async () => {
  const { mkdtempSync, writeFileSync, readFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'lfe-'))
  writeFileSync(join(dir, 'Mine.filter'), FILTER)
  const r = await lootFiles.readFilter(dir, 'Mine.filter')
  assert.equal(r.ok, true)
  assert.equal(r.text, FILTER)
  assert.equal((await lootFiles.readFilter(dir, 'Mine.filter', r.mtimeMs)).same, true)
  assert.equal((await lootFiles.readFilter(dir, '../Mine.filter')).ok, false)
  assert.equal((await lootFiles.readFilter(dir, 'Mine + Orbhoarder.filter')).ok, false)

  const empty = { bases: [], uniqueBases: [], gems: [] }
  // nothing on the Shopping list but an edit: still written
  const edit = { id: 'e1', at: '2026-12-01T10:00:00.000Z', show: false, base: 'Chaos Orb', style: [], label: 'Hide' }
  const res = await lootFiles.makeAddon(dir, 'Mine.filter', empty, 'poe1', '2026-12-01', { edits: [edit, { id: 'bad', base: 'x"y' }] })
  assert.equal(res.ok, true)
  assert.equal(res.edits, 1)
  const out = readFileSync(join(dir, 'Mine + Orbhoarder.filter'), 'utf8')
  assert.ok(out.indexOf('Orbhoarder edit: Hide [e1]') < out.indexOf('Mirror of Kalandra'))
  assert.ok(out.endsWith(FILTER))
  assert.equal(readFileSync(join(dir, 'Mine.filter'), 'utf8'), FILTER)
  // no edits, nothing to buy, not automatic: refused as before
  assert.equal((await lootFiles.makeAddon(dir, 'Mine.filter', empty, 'poe1')).ok, false)
})

test('loot filter editor part 2: rule edits change the rule in the add-on copy only', async () => {
  const b = ed.parseFilter(FILTER)
  assert.match(b[1].hash, /^[0-9a-f]{8}$/)
  // comments don't change a rule's hash; text does
  assert.equal(ed.parseFilter(FILTER.replace('$tier->t3', '$tier->t3x'))[1].hash, b[1].hash)
  assert.notEqual(ed.parseFilter(FILTER.replace('SetFontSize 40', 'SetFontSize 41'))[1].hash, b[1].hash)

  const rule = { id: 'r1', at: '2026-12-01T10:00:00.000Z', show: false, base: '', rule: { line: 8, hash: b[1].hash }, style: ['SetFontSize 20', 'SetTextColor 1 2 3'], label: 'Rule line 8' }
  assert.deepEqual(ed.cleanEdit(rule), rule)
  assert.equal(ed.cleanEdit({ ...rule, base: 'Chaos Orb' }), null)
  assert.equal(ed.cleanEdit({ ...rule, rule: { line: 8, hash: 'zz' } }), null)
  assert.equal(ed.editBlocks([rule]).length, 0)
  assert.equal(ed.editTarget(rule), 'rule at line 8')

  const { text, applied, missing } = ed.applyRuleEdits(FILTER, [rule])
  assert.equal(applied, 1)
  assert.equal(missing, 0)
  assert.match(text, /\r\nHide # \$type->currency \$tier->t3\r\n {2}BaseType == "Chaos Orb" "Orb of Fusing"\r\n {2}SetFontSize 20\r\n {2}SetTextColor 1 2 3\r\n\r\nHide # \$type->currency \$tier->t6/)
  assert.equal(text.split('\r\n').length, FILTER.split('\r\n').length + 1)
  assert.equal(ed.matchItem(ed.parseFilter(text), { base: 'Chaos Orb' }).hit, 1)
  assert.equal(ed.parseFilter(text)[1].vis, 'Hide')
  // the renderer's view says the same
  const view = ed.applyRuleEditsToBlocks(b, [rule])
  assert.deepEqual([view[1].vis, view[1].actions, view[1].ruleEditId], ['Hide', ['SetFontSize 20', 'SetTextColor 1 2 3'], 'r1'])
  // style goes before Continue
  const b3 = { ...rule, id: 'r2', show: true, rule: { line: 16, hash: b[3].hash }, style: ['SetFontSize 33'] }
  const t3 = ed.applyRuleEdits(FILTER, [b3]).text
  assert.match(t3, /Class "Body Armours"\r\n {2}SetFontSize 33\r\nContinue/)
  // the rule moved (filter updated): found by its text; gone: skipped
  const moved = ed.applyRuleEdits('# new line\r\n' + FILTER, [rule])
  assert.equal(moved.applied, 1)
  assert.equal(ed.applyRuleEdits(FILTER.replace('Orb of Fusing', 'Jeweller'), [rule]).missing, 1)
  assert.equal(ed.missingRuleEdits(ed.parseFilter(FILTER.replace('Orb of Fusing', 'Jeweller')), [rule]).length, 1)
  // nothing to do: same text back
  assert.equal(ed.applyRuleEdits(FILTER, []).text, FILTER)

  // main: his file unchanged, add-on copy edited
  const { mkdtempSync, writeFileSync, readFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'lfr-'))
  writeFileSync(join(dir, 'Mine.filter'), FILTER)
  const res = await lootFiles.makeAddon(dir, 'Mine.filter', { bases: [], uniqueBases: [], gems: [] }, 'poe1', undefined, { edits: [rule] })
  assert.equal(res.ok, true)
  assert.equal(res.missing, 0)
  assert.ok(readFileSync(join(dir, 'Mine + Orbhoarder.filter'), 'utf8').endsWith(text))
  assert.equal(readFileSync(join(dir, 'Mine.filter'), 'utf8'), FILTER)
})
