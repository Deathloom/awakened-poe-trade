// Deathloom fork: wiki drop sources for Content value and Advisor → Mechanic drops
// (tools/wiki-data.mjs builds them, the app refreshes them daily).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const gen = await import('../tools/wiki-data.mjs')
const w = await import('./.build/wiki-content.mjs')
const cv = await import('./.build/content-value.mjs')
const ex = await import('./.build/expedition.mjs')
const bt = await import('./.build/betrayal.mjs')
const hv = await import('./.build/harvest.mjs')
const md = await import('./.build/mechanic-drops.mjs')

test('contentDropRows: wiki text, else monsters/areas by name; unrestricted rows skipped', () => {
  const rows = [
    { name: 'A Chilling Wind', 'class id': 'DivinationCard', 'drop text': null, 'drop monsters': null, 'drop areas': 'MapA,MapB', 'drop enabled': '1', 'is drop restricted': '1' },
    { name: 'A Familiar Call', 'class id': 'DivinationCard', 'drop text': null, 'drop monsters': 'M/Chimera', 'drop areas': 'MapC', 'drop enabled': '1', 'is drop restricted': '1' },
    { name: 'Allflame Ember of Toads', 'class id': 'StackableCurrency', 'drop text': 'Can be obtained from a specific [[Immortal Syndicate]] [[Safehouse]].', 'drop enabled': '1', 'is drop restricted': '1' },
    { name: 'Global Card', 'class id': 'DivinationCard', 'drop enabled': '1', 'is drop restricted': '0', 'drop text': 'Anywhere' },
    { name: 'No Source', 'class id': 'DivinationCard', 'drop enabled': '1', 'is drop restricted': '1' }
  ]
  const names = { 'M/Chimera': 'Guardian of the Chimera', MapA: 'Cold River Map', MapB: 'Summit Map', MapC: 'Chimera Map' }
  const out = gen.contentDropRows(rows, id => names[id], id => names[id])
  assert.deepEqual(out, {
    'A Chilling Wind': { c: 'DivinationCard', t: 'Drops in Cold River Map, Summit Map.' },
    'A Familiar Call': { c: 'DivinationCard', t: 'Drops from Guardian of the Chimera in Chimera Map.' },
    'Allflame Ember of Toads': { c: 'StackableCurrency', t: 'Can be obtained from a specific Immortal Syndicate Safehouse.' }
  })
})

test('harvestRows: costs per lifeforce, Ruthless and duplicates left out', () => {
  assert.deepEqual(gen.harvestRows([
    { effect: 'Change a Fossil into a different Fossil', 'cost wild': '50', 'cost vivid': '0', 'game mode': '1' },
    { effect: 'Change a Fossil into a different Fossil', 'cost wild': '10', 'game mode': '1' },
    { effect: 'Ruthless only', 'cost primal': '5', 'game mode': '2' },
    { effect: 'Exchange for a random Divination Card', 'cost wild': '1000', 'cost vivid': '1000', 'cost primal': '1000' }
  ]), [
    { e: 'Change a Fossil into a different Fossil', w: 50 },
    { e: 'Exchange for a random Divination Card', w: 1000, v: 1000, p: 1000 }
  ])
})

const WIKI = {
  game: 'poe1',
  drops: {
    v: 1, source: 't', licence: 'CC BY-NC-SA',
    uniques: {
      'Heroic Tragedy': { r: 1, t: 'Drops from Olroth, Origin of the Fall.' },
      Nightgrip: { r: 1, t: 'Can drop from Runic monsters in Expeditions or Logbooks. Cannot drop from Expedition bosses.' },
      "Expedition's End": { r: 1, t: 'Can be obtained from Curio Displays in the final reward rooms of any Grand Heist.' },
      'Cloak of Tawm\'r Isley': { r: 1, t: 'Can be obtained randomly from Riker\'s Rank 3 reward room chest in Transportation Syndicate Hideouts.' },
      Manastorm: { r: 1, t: 'Drops from Nightmare of Uhtred in Citadel Map.' },
      Headhunter: { l: 60 }
    },
    bases: {}
  },
  content: {
    v: 1, source: 't', licence: 'CC BY-NC-SA',
    drops: {
      'Altered Perception': { c: 'DivinationCard', t: 'Drops from Olroth, Origin of the Fall.' },
      'Allflame Ember of Toads': { c: 'StackableCurrency', t: 'Can be obtained as a reward from a specific Immortal Syndicate Safehouse as a reward.' },
      'The Fool': { c: 'DivinationCard', t: 'Drops from Immortal Syndicate members.' },
      'The Aspirant': { c: 'DivinationCard', t: 'Drops from Oshabi, Avatar of the Grove.' }
    },
    harvest: [
      { e: 'Change a Fossil into a different Fossil', w: 50 },
      { e: 'Change a Divination Card into another random Divination Card', v: 75 },
      { e: 'Sacrifice up to half a stack of Divination Cards to receive between 0 and twice that amount of the same Card', w: 1000, v: 1000, p: 1000 }
    ]
  }
}

test('wikiSourceOf / wikiItemsMatching', () => {
  assert.equal(w.wikiSourceOf(WIKI, 'Altered Perception'), 'Drops from Olroth, Origin of the Fall.')
  assert.equal(w.wikiSourceOf(WIKI, 'Headhunter'), null, 'world drop: no source line')
  assert.equal(w.wikiSourceOf(null, 'Altered Perception'), null)
  const ex1 = w.wikiItemsMatching(WIKI, /Olroth|Expedition/, { classes: ['DivinationCard'] }).map(x => x.name)
  assert.deepEqual(ex1, ['Altered Perception', 'Heroic Tragedy', 'Nightgrip'])
  assert.ok(w.WIKI_CREDIT.includes('CC BY-NC-SA'))
})

test('Expedition: uniques and cards from the wiki, with their boss', () => {
  const rows = cv.valueRows(ex.EXPEDITION_CONTENT_POE1, [{ ns: 'ITEM', name: 'Heroic Tragedy', chaos: 50 }], WIKI)
  const ht = rows.find(r => r.label === 'Heroic Tragedy')
  assert.equal(ht.rewardValue, 50)
  assert.match(ht.howTo, /Olroth/)
  assert.equal(ht.wiki, undefined, 'text already in the row, not repeated')
  assert.ok(rows.some(r => r.label === 'Altered Perception' && r.kind === 'card'))
  assert.ok(!rows.some(r => r.label === "Expedition's End"), 'Heist unique left out (name only)')
  assert.ok(!rows.some(r => r.label === 'Manastorm'), 'Citadel Nightmare boss left out')
  // no wiki: the guide rows only
  assert.equal(cv.valueRows(ex.EXPEDITION_CONTENT_POE1, [], null).filter(r => r.tier === 'Expedition unique').length, 0)
  assert.ok(!JSON.stringify(ex.EXPEDITION_CONTENT_POE1.sources).includes('poedb'))
})

test('Betrayal: safehouse items from the wiki, existing rows not repeated', () => {
  const rows = cv.valueRows(bt.BETRAYAL_CONTENT, [], WIKI)
  assert.ok(rows.some(r => r.label === 'Allflame Ember of Toads' && r.tier === 'Safehouse'))
  assert.ok(rows.some(r => r.label === 'Cloak of Tawm\'r Isley' && r.kind === 'unique'))
  assert.equal(rows.filter(r => r.reward[0]?.name === 'The Fool').length, 1)
  assert.equal(rows.find(r => r.id === 'card:The Fool').wiki, 'Drops from Immortal Syndicate members.')
})

test('Harvest: wiki craft costs counted as lifeforce', () => {
  const I = [
    { ns: 'ITEM', name: 'Wild Crystallised Lifeforce', chaos: 0.01, category: 'currency' },
    { ns: 'ITEM', name: 'Vivid Crystallised Lifeforce', chaos: 0.02, category: 'currency' },
    { ns: 'ITEM', name: 'Primal Crystallised Lifeforce', chaos: 0.01, category: 'currency' },
    { ns: 'ITEM', name: 'Dense Fossil', chaos: 2, category: 'fossils' },
    { ns: 'ITEM', name: 'Fractured Fossil', chaos: 40, category: 'fossils' },
    { ns: 'ITEM', name: 'Pristine Fossil', chaos: 8, category: 'fossils' }
  ]
  const rows = cv.valueRows(hv.HARVEST_CONTENT, I, WIKI)
  const swap = rows.find(r => r.id === 'swap:fossil')
  assert.ok(Math.abs(swap.costValue - (2 + 0.5)) < 1e-9)
  assert.match(swap.costNote, /50 Wild/)
  const gamble = rows.find(r => r.id === 'craft:card-gamble')
  assert.ok(Math.abs(gamble.costValue - 40) < 1e-9)
  assert.match(gamble.rewardNote, /Wiki: "Sacrifice/)
  assert.doesNotMatch(gamble.rewardNote, /Unsure/)
  assert.ok(Math.abs(rows.find(r => r.id === 'craft:card-change').costValue - 1.5) < 1e-9)
  // no wiki: guide cost, still unsure, lifeforce not counted on swaps
  const plain = cv.valueRows(hv.HARVEST_CONTENT, I, null)
  assert.match(plain.find(r => r.id === 'craft:card-gamble').rewardNote, /Unsure/)
  assert.equal(plain.find(r => r.id === 'swap:fossil').costValue, 2)
})

test('Advisor mechanic drops: wiki source on cards', () => {
  const harvest = md.mechanicTable('poe1').find(d => d.id === 'harvest')
  const row = md.mechanicRow(harvest, [], WIKI)
  assert.equal(row.cards.find(c => c.name === 'The Aspirant').wiki, 'Drops from Oshabi, Avatar of the Grove.')
  assert.equal(md.mechanicRow(harvest, []).cards.find(c => c.name === 'The Aspirant').wiki, undefined)
})

test('wiki content data files: shape and credit (when present)', () => {
  for (const f of ['renderer/public/data/wiki-content.json', 'renderer/public/data/poe2/wiki-content.json']) {
    const p = join(root, f)
    if (!existsSync(p)) continue
    const d = JSON.parse(readFileSync(p, 'utf8'))
    assert.equal(d.v, 1)
    assert.match(d.licence, /CC BY-NC-SA/)
    for (const e of Object.values(d.drops)) assert.ok(e.t && e.t.length <= 300)
  }
})
