// backlog idea 7 (17 Dec 2026): PoE2 data in Korean, Russian and Chinese
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'renderer', 'public', 'data', 'poe2')
const lines = (p) => readFileSync(p, 'utf-8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l))

test('PoE2 ships ko, ru and cmn-Hant data that lines up with the English items', () => {
  const en = new Set(lines(join(DATA, 'en', 'items.ndjson')).map(r => `${r.namespace}::${r.refName}`))
  for (const lang of ['ko', 'ru', 'cmn-Hant']) {
    for (const f of ['items.ndjson', 'stats.ndjson', 'client_strings.js', 'app_i18n.json']) {
      assert.ok(existsSync(join(DATA, lang, f)), `${lang}/${f}`)
    }
    const items = lines(join(DATA, lang, 'items.ndjson'))
    const known = items.filter(r => en.has(`${r.namespace}::${r.refName}`)).length
    assert.ok(known / items.length > 0.98, `${lang}: ${known}/${items.length} items match English`)
    // translated names really are translated (not English copies)
    const translated = items.filter(r => r.name !== r.refName).length
    assert.ok(translated / items.length > 0.5, `${lang}: ${translated}/${items.length} names translated`)
  }
})
