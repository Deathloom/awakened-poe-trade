// Deathloom fork (backlog #14): resistances now and after the next campaign penalty.
import test from 'node:test'
import assert from 'node:assert/strict'

const m = await import('./.build/act-gaps.mjs')
const bx = await import('./.build/build-xml.mjs')

// saved in PoB at its default (-60): capped, some over the cap
const capped = { FireResist: 75, FireResistOverCap: 10, ColdResist: 75, ColdResistOverCap: 40, LightningResist: 75 }

test('penalty steps', () => {
  assert.equal(m.poe1Penalty(undefined), 0)
  assert.equal(m.poe1Penalty(['cruel']), -30)
  assert.equal(m.poe1Penalty(['cruel', 'merciless']), -60)
  assert.equal(m.poe2Penalty(1, false), 0)
  assert.equal(m.poe2Penalty(3, false), -20)
  assert.equal(m.poe2Penalty(9, false), -50)
  assert.equal(m.poe2Penalty(3, true), -60)
})

test('resistance at another penalty uses what is over the cap', () => {
  assert.equal(m.resAt(capped, 'Fire', -60, -60), 75)
  assert.equal(m.resAt(capped, 'Fire', -60, -30), 75)
  assert.equal(m.resAt({ FireResist: 40 }, 'Fire', -60, 0), 75)
  assert.equal(m.resAt({ FireResist: 40 }, 'Fire', -30, -60), 10)
  assert.equal(m.resAt({}, 'Fire', -60, 0), undefined)
})

test('PoE1 act 5 before Kitava: next penalty named, lowest first', () => {
  // saved at -30 (act 5 in PoB): fire 50, cold 75 (+5 over), lightning 60
  const s = { FireResist: 50, ColdResist: 75, ColdResistOverCap: 5, LightningResist: 60 }
  const g = m.actGaps(s, 'poe1', -30, 0, 5)
  assert.deepEqual(g.now, [])
  assert.equal(g.next.penalty, -30)
  assert.match(g.next.label, /Kitava in act 5/)
  assert.deepEqual(g.next.gaps.map(x => `${x.ele} ${x.value}`), ['Fire 50', 'Lightning 60'])
  assert.equal(g.first, 'Fire')
  assert.equal(m.fmtGaps(g.next.gaps), 'Fire 50%, Lightning 60%')
})

test('PoE1 early acts: no next penalty yet; after Kitava the gap is now', () => {
  const s = { FireResist: 20, ColdResist: 75, LightningResist: 75 }
  const early = m.actGaps(s, 'poe1', undefined, 0, 2)
  assert.equal(early.next, null)
  assert.deepEqual(early.now, [])
  assert.equal(m.hasGaps(early), false)
  const after = m.actGaps(s, 'poe1', undefined, -30, 6)
  assert.deepEqual(after.now, [{ ele: 'Fire', value: 50 }])
  assert.equal(after.next, null)
  assert.equal(after.first, 'Fire')
  assert.equal(m.actGaps(s, 'poe1', undefined, -30, 9).next.penalty, -60)
})

test('PoE2: next act, endgame has nothing next; no stats: null', () => {
  const s = { FireResist: 75, ColdResist: 70, LightningResist: 75 }
  const g = m.actGaps(s, 'poe2', -20, -20, 3)
  assert.equal(g.next.penalty, -30)
  assert.equal(g.next.label, 'in act 4 (-30%)')
  assert.deepEqual(g.now, [{ ele: 'Cold', value: 70 }])
  assert.deepEqual(g.next.gaps.map(x => `${x.ele} ${x.value}`), ['Cold 60', 'Fire 65', 'Lightning 65'])
  assert.equal(m.actGaps(s, 'poe2', -60, -60, null, true).next, null)
  assert.equal(m.actGaps(null, 'poe1', -60, 0, 5), null)
  assert.equal(m.actGaps({ Life: 100 }, 'poe1', -60, 0, 5), null)
})

test('PoB build file: the Configuration penalty is read (config sets and older files)', () => {
  const xml = (cfg) => `<PathOfBuilding><Build level="60" className="Witch"><PlayerStat stat="FireResist" value="40"/></Build>${cfg}</PathOfBuilding>`
  assert.equal(bx.parseBuildXml(xml('<Config><Input name="resistancePenalty" number="-30"/></Config>')).resPenalty, -30)
  assert.equal(bx.parseBuildXml(xml('<Config activeConfigSet="2"><ConfigSet id="1"><Input name="resistancePenalty" number="0"/></ConfigSet><ConfigSet id="2"><Input name="resistancePenalty" number="-30"/></ConfigSet></Config>')).resPenalty, -30)
  assert.equal(bx.parseBuildXml(xml('<Config></Config>')).resPenalty, undefined)
  assert.equal(bx.parseBuildXml(xml('<Config><Input name="resistancePenalty" number="40"/></Config>')).resPenalty, undefined)
  const sum = bx.parseBuildXml(xml('<Config><Input name="resistancePenalty" number="0"/></Config>'))
  assert.equal(bx.buildMapProfile(sum).resPenalty, 0)
})
