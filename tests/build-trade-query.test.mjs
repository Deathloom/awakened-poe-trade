// Deathloom fork (19 Dec 2026): build gear Trade leaves Miscellaneous yes/no filters at Any
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as mod from './.build/build-trade-query.mjs'
const { clearMiscChoices } = mod

test('clearMiscChoices: drops yes/no choices, keeps numbers and other groups', () => {
  const body = {
    query: {
      status: { option: 'securable' },
      filters: {
        misc_filters: {
          filters: {
            corrupted: { option: 'false' },
            mirrored: { option: 'false' },
            sanctified: { option: 'false' },
            gem_level: { min: 20 }
          }
        },
        type_filters: { filters: { category: { option: 'accessory.ring' } } }
      }
    }
  }
  const out = clearMiscChoices(body)
  assert.equal(out, body)
  assert.deepEqual(body.query.filters.misc_filters.filters, { gem_level: { min: 20 } })
  assert.equal(body.query.filters.type_filters.filters.category.option, 'accessory.ring')
})

test('clearMiscChoices: removes an emptied Miscellaneous group; no filters is fine', () => {
  const body = { query: { filters: { misc_filters: { filters: { corrupted: { option: 'false' } } } } } }
  clearMiscChoices(body)
  assert.equal(body.query.filters.misc_filters, undefined)
  assert.doesNotThrow(() => clearMiscChoices({ query: {} }))
})

test('standInBaseText: swaps a rare base line for the picked base, passing class and defences', () => {
  const text = ['Item Class: Body Armour', 'Rarity: Rare', 'Torment Jack', 'Torment Jacket', '--------', 'Evasion Rating: 942', 'Energy Shield: 312', '--------', '+214 to maximum Life'].join('\n')
  const { standInBaseText } = mod
  let seen
  const out = standInBaseText(text, (cls, def) => { seen = [cls, def]; return 'Sleek Jacket' })
  assert.deepEqual(seen, ['Body Armour', ['ev', 'es']])
  assert.equal(out.split('\n')[3], 'Sleek Jacket')
  assert.equal(out.split('\n')[2], 'Torment Jack', 'the rare name stays')
  assert.equal(standInBaseText(text, () => undefined), null, 'no stand-in: null')
})

test('standInBaseText: normal items swap the line after Rarity; magic and unique items are left alone', () => {
  const { standInBaseText } = mod
  const normal = standInBaseText('Item Class: Rings\nRarity: Normal\nOld Ring\n--------', () => 'Iron Ring')
  assert.equal(normal, 'Item Class: Rings\nRarity: Normal\nIron Ring\n--------')
  assert.equal(standInBaseText('Item Class: Rings\nRarity: Magic\nOld Ring of Life\n--------', () => 'Iron Ring'), null)
  assert.equal(standInBaseText('Item Class: Rings\nRarity: Unique\nGift\nOld Ring\n--------', () => 'Iron Ring'), null)
})
