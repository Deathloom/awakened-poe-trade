// Deathloom fork (19 Dec 2026): build gear Trade leaves Miscellaneous yes/no filters at Any
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clearMiscChoices } from './.build/build-trade-query.mjs'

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
