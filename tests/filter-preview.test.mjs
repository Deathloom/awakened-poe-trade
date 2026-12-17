import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseFilter } from './.build/loot-filter-edit.mjs'
import { previewChange, previewText, rememberItem, parseRecent, visOf, MAX_RECENT } from './.build/filter-preview.mjs'

const before = parseFilter(`Show
  BaseType == "Chaos Orb"

Show
  Class == "Rings"
`)
const after = parseFilter(`Hide
  Class == "Rings"

Show
  BaseType == "Chaos Orb"
`)

const ring = { label: 'Iron Ring', facts: { cls: 'Rings', base: 'Iron Ring', rarity: 'Normal' }, at: 1 }
const ruby = { label: 'Ruby Ring', facts: { cls: 'Rings', base: 'Ruby Ring', rarity: 'Rare' }, at: 2 }
const chaos = { label: 'Chaos Orb', facts: { cls: 'Stackable Currency', base: 'Chaos Orb' }, at: 3 }

test('filter preview: lists recent items a change would hide (idea 18)', () => {
  assert.equal(visOf(before, ring.facts), 'Show')
  assert.equal(visOf(after, ring.facts), 'Hide')
  const ch = previewChange(before, after, [ring, ruby, chaos])
  assert.deepEqual(ch.map(c => c.label), ['Iron Ring', 'Ruby Ring'])
  assert.equal(previewText(ch), 'Of your recent items, this also hides Iron Ring, Ruby Ring.')
  // the item on screen is left out, it's the one being changed
  assert.deepEqual(previewChange(before, after, [ring, ruby], ring).map(c => c.label), ['Ruby Ring'])
  assert.equal(previewText(previewChange(before, before, [ring, ruby, chaos])), '')
})

test('filter preview: shows, long lists and the recent list', () => {
  const ch = previewChange(after, before, [ring])
  assert.equal(previewText(ch), 'Of your recent items, this also shows Iron Ring.')
  const many = Array.from({ length: 6 }, (_, i) => ({ label: `R${i}`, from: 'Show', to: 'Hide' }))
  assert.equal(previewText(many), 'Of your recent items, this also hides R0, R1, R2, R3 and 2 more.')
  let list = []
  for (let i = 0; i < MAX_RECENT + 5; i++) list = rememberItem(list, { ...ring, label: `I${i}` })
  assert.equal(list.length, MAX_RECENT)
  list = rememberItem(list, { ...ring, label: 'I10' })
  assert.equal(list[list.length - 1].label, 'I10')
  assert.equal(list.filter(x => x.label === 'I10').length, 1)
  assert.deepEqual(parseRecent('nope'), [])
  assert.deepEqual(parseRecent(JSON.stringify([ring, { label: 3 }])), [ring])
})
