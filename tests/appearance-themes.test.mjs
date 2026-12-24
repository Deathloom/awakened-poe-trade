// Deathloom fork (themes overhaul, Dec 2026): PoE1 and PoE2 theme sets, one league
// theme per league per game, the move to "Match the current league", and a WCAG
// contrast check over every theme so a new theme can't ship unreadable.
import test from 'node:test'
import assert from 'node:assert/strict'

const a = await import('./.build/appearance.mjs')

const HEX = /^#[0-9a-f]{6}$/i
const ids = Object.keys(a.THEMES)

test('contrast maths: WCAG relative luminance and ratio', () => {
  assert.equal(a.contrastRatio('#000000', '#ffffff'), 21)
  assert.equal(a.contrastRatio('#ffffff', '#000000'), 21)
  assert.equal(a.contrastRatio('#777777', '#777777'), 1)
  // WCAG's own example: #767676 on white is just over 4.5:1
  assert.ok(Math.abs(a.contrastRatio('#767676', '#ffffff') - 4.54) < 0.01)
  assert.equal(a.blend('#ffffff', 0.5, '#000000'), '#808080')
  assert.equal(a.blend('#123456', 1, '#000000'), '#123456')
})

test('every theme record has every field it needs', () => {
  for (const id of ids) {
    const t = a.THEMES[id]
    assert.ok(t.name && typeof t.name === 'string', `${id} name`)
    assert.equal(t.gray.length, 9, `${id} gray has 9 shades`)
    for (const c of t.gray) assert.match(c, HEX, `${id} gray ${c}`)
    assert.match(t.accent, HEX, `${id} accent`)
    assert.match(t.windowBg, HEX, `${id} windowBg`)
    assert.ok(['poe1', 'poe2', 'league', 'standard', 'season', 'holiday', 'fun'].includes(a.themeGroup(id)), `${id} group`)
    if (t.tokens) for (const k of ['line', 'alt', 'glint']) if (t.tokens[k]) assert.match(t.tokens[k], HEX, `${id} tokens.${k}`)
    const tok = a.themeTokens(t, t.accent, t.font ?? 'poe-sc')
    assert.match(tok['--t-on-accent'], /^\d+ \d+ \d+$/, `${id} on-accent`)
  }
})

test('each game has its own set of 3 to 5 themes, all fully framed', () => {
  for (const game of ['poe1', 'poe2']) {
    const set = ids.filter(id => a.themeGroup(id) === game)
    assert.ok(set.length >= 3 && set.length <= 5, `${game} has ${set.length}`)
    for (const id of set) {
      const t = a.THEMES[id]
      assert.equal(t.game, game, `${id} game`)
      assert.equal(a.themeGame(id), game)
      assert.ok(t.decor, `${id} decor`)
      assert.ok(t.tokens?.line && t.tokens?.alt && t.tokens?.glint, `${id} tokens`)
      const style = t.style.split(' ')
      assert.ok(style.includes('relic') && style.includes(game === 'poe1' ? 'g1' : 'g2'), `${id} style ${t.style}`)
    }
  }
})

test('Classic themes stay, for both games', () => {
  for (const id of ['hoard', 'clean', 'classic', 'midnight', 'ember', 'abyss', 'contrast', 'summer', 'festive', 'goblin', 'potato', 'mirror']) {
    assert.ok(a.THEMES[id], id)
    assert.equal(a.themeGame(id), 'both', id)
  }
})

test('every theme passes the reading clarity checks (body 4.5:1, muted and edges 3:1)', () => {
  const fails = []
  for (const id of ids) {
    for (const c of a.themeContrast(a.THEMES[id])) {
      if (!(c.ratio >= c.min)) fails.push(`${id}: ${c.what} ${c.ratio.toFixed(2)} < ${c.min}`)
    }
  }
  assert.deepEqual(fails, [])
  // the framed checks really run for the framed themes
  const checks = a.themeContrast(a.THEMES.reliquary).map(c => c.what)
  assert.ok(checks.includes('Headings') && checks.includes('Framed button edge on panels'))
})

test('Hoard buttons: the gold edge (70%, theme-decor.css) shows against the panel', () => {
  const t = a.THEMES.hoard
  const edge = a.blend(t.tokens.line, 0.7, t.gray[7])
  assert.ok(a.contrastRatio(edge, t.gray[8]) >= 3)
})

test('text on accent-filled buttons always reads (4.5:1), even with your own accent', () => {
  for (const accent of ['#ffd400', '#e0393e', '#4f8cff', '#7f7f7f', '#3fc0ad', '#000080', '#ff00ff']) {
    const on = a.onAccent(accent, '#0d0b08')
    assert.ok(a.contrastRatio(on, accent) >= 4.5, `${accent} → ${on}`)
  }
})

test('league themes: one per league, per game, never across games', () => {
  for (const l of a.LEAGUE_THEMES) {
    assert.ok(a.THEMES[l.theme], l.theme)
    assert.equal(a.themeGroup(l.theme), 'league')
    assert.equal(a.THEMES[l.theme].game, l.game, `${l.theme} is a ${l.game} theme`)
    assert.ok(l.league && l.version, l.theme)
  }
  // every league theme record is listed (so league mode can find it)
  for (const id of ids.filter(id => a.themeGroup(id) === 'league')) {
    assert.ok(a.LEAGUE_THEMES.some(l => l.theme === id), `${id} has a LEAGUE_THEMES line`)
  }
  for (const id of ['Covens', 'HC Covens', 'SSF Covens', 'Hardcore Covens', 'HC SSF Covens']) {
    assert.equal(a.leagueTheme(id, 'poe1'), 'covens', id)
    assert.equal(a.leagueTheme(id, 'poe2'), null, `${id} in PoE2`)
  }
  for (const id of ['Conquerors of Wraeclast', 'HC SSF Conquerors', 'Hardcore Conquerors', 'SSF Conquerors', 'Conquerors']) {
    assert.equal(a.leagueTheme(id, 'poe2'), 'conquerors', id)
    assert.equal(a.leagueTheme(id, 'poe1'), null, `${id} in PoE1`)
  }
  for (const id of ['Standard', 'Hardcore', 'My League (PL12345)', '', undefined]) {
    assert.equal(a.leagueTheme(id, 'poe1'), null, String(id))
    assert.equal(a.leagueTheme(id, 'poe2'), null, String(id))
  }
  assert.equal(a.currentLeagueTheme('poe1').theme, 'covens')
  assert.equal(a.currentLeagueTheme('poe2').theme, 'conquerors')
})

test('league mode follows the game being played', () => {
  const look = { themeMode: 'league', theme: 'hoard' }
  assert.equal(a.resolveTheme(look, 'SSF Covens', 'poe1').id, 'covens')
  assert.equal(a.resolveTheme(look, 'HC SSF Conquerors', 'poe2').id, 'conquerors')
  // a PoE1 league id while playing PoE2 (and the reverse): no cross-game match, the picked theme
  assert.equal(a.resolveTheme(look, 'Covens', 'poe2').id, 'hoard')
  assert.equal(a.resolveTheme(look, 'Conquerors of Wraeclast', 'poe1').id, 'hoard')
  assert.equal(a.resolveTheme({ ...look, theme: 'ogham' }, 'Standard', 'poe2').id, 'ogham')
  assert.match(a.resolveTheme(look, 'Covens', 'poe2').why, /No PoE2 theme/)
  // other modes ignore the league
  assert.equal(a.resolveTheme({ themeMode: 'fixed', theme: 'bonechapel' }, 'Covens', 'poe1').id, 'bonechapel')
})

test('picker: the game being played first, every theme listed once, Classic last', () => {
  for (const game of ['poe1', 'poe2']) {
    const s = a.themeSections(game)
    assert.equal(s[0].id, game)
    assert.equal(s[1].id, game === 'poe1' ? 'poe2' : 'poe1')
    assert.equal(s[2].id, 'league')
    // this game's current league theme leads the league list
    assert.equal(s[2].themes[0], game === 'poe1' ? 'covens' : 'conquerors')
    const firstClassic = s.findIndex(x => x.classic)
    assert.ok(firstClassic > 2 && s.slice(firstClassic).every(x => x.classic))
    const listed = s.flatMap(x => x.themes)
    assert.deepEqual([...listed].sort(), [...ids].sort())
    assert.equal(new Set(listed).size, listed.length)
  }
})

test('new default: Match the current league; untouched defaults move once, picks stay', () => {
  assert.equal(a.defaultAppearance().themeMode, 'league')
  assert.equal(a.defaultAppearance().theme, 'hoard')
  // still on the old default (Hoard, picked, own accent): moves to league mode, Hoard kept as fallback
  const moved = a.upgradeAppearance({ theme: 'hoard', themeMode: 'fixed', accent: '', cleanV1: true, hoardV1: true })
  assert.equal(moved.themeMode, 'league')
  assert.equal(moved.theme, 'hoard')
  assert.equal(moved.leagueV1, true)
  // the whole chain from the oldest default
  assert.equal(a.upgradeAppearance({ theme: 'classic', themeMode: 'fixed', accent: '' }).themeMode, 'league')
  // a picked theme, a colour of your own, or another mode stays as it is
  assert.deepEqual(pick(a.upgradeAppearance({ theme: 'midnight', themeMode: 'fixed', accent: '', hoardV1: true })), ['midnight', 'fixed'])
  assert.deepEqual(pick(a.upgradeAppearance({ theme: 'hoard', themeMode: 'fixed', accent: '#ff0000', hoardV1: true })), ['hoard', 'fixed'])
  assert.deepEqual(pick(a.upgradeAppearance({ theme: 'hoard', themeMode: 'seasonal', accent: '', hoardV1: true })), ['hoard', 'seasonal'])
  // a look saved before theme modes existed was a picked theme
  assert.deepEqual(pick(a.upgradeAppearance({ theme: 'abyss' })), ['abyss', 'fixed'])
  // runs once: switching back to Pick a theme later sticks
  assert.deepEqual(pick(a.upgradeAppearance({ ...moved, themeMode: 'fixed' })), ['hoard', 'fixed'])
  // new settings
  assert.equal(a.upgradeAppearance(undefined).themeMode, 'league')
})

function pick (look) { return [look.theme, look.themeMode] }

// 22 Dec ideas #39: game colour strip
test('game colour strip: on by default, Orbhoarder window only, one switch turns it off', () => {
  assert.equal(a.defaultAppearance().gameStrip, true)
  assert.equal(a.gameStripOn(a.defaultAppearance(), 'desktop'), true)
  assert.equal(a.gameStripOn(undefined, 'desktop'), true)
  assert.equal(a.gameStripOn(a.defaultAppearance(), 'overlay'), false)
  assert.equal(a.gameStripOn(a.defaultAppearance(), 'hud'), false)
  assert.equal(a.gameStripOn({ ...a.defaultAppearance(), gameStrip: false }, 'desktop'), false)
})

// 22 Dec ideas #40: large screens, side by side is off unless picked
test('large screens: side by side off by default', () => {
  assert.equal(a.defaultAppearance().sideBySide, 'off')
})
