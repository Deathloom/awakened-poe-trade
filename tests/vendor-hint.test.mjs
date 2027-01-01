// Deathloom fork (1 Jan 2027, idea D4): vendor recipe hint (renderer/src/web/price-check/vendor-hint)
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { vendorHint } = await import('./.build/vendor-hint.mjs')

const prices = { 'Orb of Fusing': 0.6, "Gemcutter's Prism": 1.5, "Glassblower's Bauble": 0.3, 'Tabula Rasa': 30, 'Rich Body': 5 }
const priceOf = n => prices[n]

test('a 6-link gives 20 fusings when that beats what poe.ninja says it is worth', () => {
  const h = vendorHint({ name: 'Astral Plate', linked: 6 }, priceOf)
  assert.equal(h.get, '20 Orbs of Fusing')
  assert.equal(Math.round(h.value), 12)
  assert.equal(vendorHint({ name: 'Rich Body', linked: 6 }, priceOf).count, 20)
})

test('no hint when the item is worth more, the recipe is worth little, it is mirrored or has no price', () => {
  assert.equal(vendorHint({ name: 'Tabula Rasa', linked: 6 }, priceOf), null)
  assert.equal(vendorHint({ name: 'Cleave', category: 'Gem', quality: 20 }, priceOf), null) // 1.5c < 2c
  assert.equal(vendorHint({ name: 'Astral Plate', linked: 6, isMirrored: true }, priceOf), null)
  assert.equal(vendorHint({ name: 'Astral Plate', linked: 6 }, () => undefined), null)
  assert.equal(vendorHint({ name: 'Astral Plate', linked: 5 }, priceOf), null)
})

test('20% gems (not corrupted) and 20% flasks', () => {
  const rich = n => ({ "Gemcutter's Prism": 3, "Glassblower's Bauble": 2.5 })[n]
  assert.equal(vendorHint({ name: 'Cleave', category: 'Gem', quality: 20 }, rich).currency, "Gemcutter's Prism")
  assert.equal(vendorHint({ name: 'Cleave', category: 'Gem', quality: 20, isCorrupted: true }, rich), null)
  assert.equal(vendorHint({ name: 'Divine Life Flask', category: 'Flask', quality: 20 }, rich).get, "1 Glassblower's Bauble")
})
