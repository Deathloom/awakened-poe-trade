// Deathloom fork (app review wave T): theme tokens and the Hoard default
import test from 'node:test'
import assert from 'node:assert/strict'

const a = await import('./.build/appearance.mjs')

test('Hoard is the default theme and a standard (non-fun) theme', () => {
  assert.equal(a.defaultAppearance().theme, 'hoard')
  assert.equal(a.themeGroup('hoard'), 'standard')
  assert.equal(a.resolveTheme(undefined).id, 'hoard')
})

test('an unknown theme falls back to the default, Clean stays selectable', () => {
  assert.equal(a.resolveTheme({ theme: 'gone' }).id, 'hoard')
  assert.equal(a.resolveTheme({ theme: 'clean' }).id, 'clean')
  assert.ok(a.THEMES.clean)
})

test('every theme fills every token', () => {
  for (const [id, t] of Object.entries(a.THEMES)) {
    const tok = a.themeTokens(t, t.accent, t.font ?? 'poe-sc')
    for (const k of ['--t-line', '--t-alt', '--t-glint', '--t-ground', '--t-heading']) {
      assert.ok(tok[k], `${id} ${k}`)
    }
    assert.match(tok['--t-line'], /^\d+ \d+ \d+$/, id)
  }
})

test('Hoard tokens: gold line, verdigris alt, Fontin headings', () => {
  const t = a.THEMES.hoard
  const tok = a.themeTokens(t, t.accent, 'system')
  assert.equal(tok['--t-line'], '184 146 63')
  assert.equal(tok['--t-alt'], '79 160 138')
  assert.match(tok['--t-heading'], /FontinSmallCaps/)
  // untokened themes derive from the accent
  const c = a.themeTokens(a.THEMES.clean, '#4f8cff', 'system')
  assert.equal(c['--t-line'], '79 140 255')
  assert.equal(c['--t-alt'], '79 140 255')
})

test('Hoard builds on Clean (both style classes)', () => {
  assert.deepEqual(a.THEMES.hoard.style.split(' '), ['clean', 'hoard'])
})
