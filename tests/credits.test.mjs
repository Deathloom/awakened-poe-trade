// Deathloom fork (4 Dec 2026): one Credits page (Settings → Credits and licences)
// and CREDITS.md list the same sources
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const credits = await import('./.build/credits.mjs')
const md = readFileSync(new URL('../CREDITS.md', import.meta.url), 'utf8')

test('every credit in the app is in CREDITS.md', () => {
  for (const c of credits.ALL_CREDITS) {
    assert.ok(md.includes(c.name), `CREDITS.md misses ${c.name}`)
    assert.ok(md.includes(c.url), `CREDITS.md misses the link for ${c.name}`)
  }
})

test('credits are complete and link over https', () => {
  for (const c of credits.ALL_CREDITS) {
    assert.ok(c.name && c.what && c.licence, c.name)
    assert.match(c.url, /^https:\/\//, c.name)
    if (c.licenceUrl) assert.match(c.licenceUrl, /^https:\/\//, c.name)
    assert.ok(['both', 'poe1', 'poe2'].includes(c.game), c.name)
  }
})

test('required credits are there', () => {
  const names = credits.ALL_CREDITS.map(c => c.name).join('\n')
  for (const n of ['Awakened PoE Trade', 'Exiled Exchange 2', 'Path of Building Community', 'Path of Building Community (PoE2)',
    'RePoE', 'NeverSink', 'PoE Wiki', 'PoE2 Wiki', 'poe.ninja', 'GGG tree data exports', 'Font Awesome']) {
    assert.ok(names.includes(n), n)
  }
  const wiki = credits.ALL_CREDITS.filter(c => /Wiki/.test(c.name))
  for (const w of wiki) assert.equal(w.licence, 'CC BY-NC-SA 3.0')
  assert.match(credits.GGG_NOTICE, /isn't affiliated with or endorsed by Grinding Gear Games/)
  assert.ok(md.includes(credits.GGG_NOTICE))
})

test('no source GGG or Gerhard ruled out', () => {
  const all = JSON.stringify(credits.ALL_CREDITS) + md
  assert.doesNotMatch(all, /poedb|poe2db|prohibited library/i)
})
