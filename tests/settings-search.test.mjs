// Deathloom fork (app review wave R3): Settings search
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const s = await import('./.build/settings-search.mjs')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('page text: template words, labels and i18n keys, no expressions', () => {
  const src = `<template><div title="Pick a voice">Spoken <b>callouts</b> {{ secret }}<!-- hidden --> <span>{{ t('app.quit') }}</span></div></template><script>t('foo.bar')</script>`
  const text = s.pageText(src, k => k === 'app.quit' ? 'Quit Orbhoarder' : 'Foo bar')
  assert.ok(text.includes('pick a voice'))
  assert.ok(text.includes('spoken callouts'))
  assert.ok(text.includes('quit orbhoarder'))
  assert.ok(text.includes('foo bar'))
  assert.ok(!text.includes('secret'))
  assert.ok(!text.includes('hidden'))
})

test('page match: every word, snippet from the text', () => {
  assert.equal(s.pageMatches('', 'Maps', '', 'x'), '')
  assert.equal(s.pageMatches('nothing here', 'Maps', 'waystone', 'map mods list'), null)
  assert.equal(s.pageMatches('waystone', 'Maps', 'waystone', 'map mods list'), '')
  assert.match(s.pageMatches('Mods', 'Maps', '', 'colour map mods in the map check'), /map mods/)
})

test('real settings page: the spoken callouts page finds "voice"', () => {
  const src = readFileSync(join(root, 'renderer/src/web/settings/callouts.vue'), 'utf8')
  assert.notEqual(s.pageMatches('voice', 'Spoken callouts', '', s.pageText(src)), null)
})

// UI review 13 Dec 2026: every label a page shows can be found
test('page text: quoted words inside {{ }}, the page\'s own :keys and script labels', () => {
  const src = `<template><div>{{ poe2 ? 'Item info' : \`Wiki page\` }} {{ t(':language') }} {{ t('app.quit') }} {{ cond ? 'some.key' : '' }}</div></template>
<script>const { t } = useI18nNs('settings')
const rows = [{ label: 'Find in stash', help: 'Types the name in the stash search' }]</script>`
  const seen = []
  const text = s.pageText(src, k => { seen.push(k); return k === 'settings.language' ? 'Language' : k === 'app.quit' ? 'Quit Orbhoarder' : k })
  assert.ok(text.includes('item info'))
  assert.ok(text.includes('wiki page'))
  assert.ok(seen.includes('settings.language'))
  assert.ok(text.includes('language'))
  assert.ok(text.includes('quit orbhoarder'))
  assert.ok(text.includes('find in stash'))
  assert.ok(text.includes('types the name in the stash search'))
  // an i18n key in quotes is not shown text
  assert.ok(!text.includes('some.key'))
})

test('real settings page: Hotkeys finds its game-dependent labels', () => {
  const src = readFileSync(join(root, 'renderer/src/web/settings/hotkeys.vue'), 'utf8')
  const text = s.pageText(src)
  assert.notEqual(s.pageMatches('delve', 'Hotkeys', '', text), null)
  assert.notEqual(s.pageMatches('app keys', 'Hotkeys', '', text), null)
})
