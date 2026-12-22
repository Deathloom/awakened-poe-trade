// Deathloom fork (app review wave S, 1 Dec 2026): Help can't go stale. Every tab,
// sub-tab and All tab panel has a Help entry; tools point at tabs that exist;
// the ready-made All layouts are valid for each game; one name per panel.
import test from 'node:test'
import assert from 'node:assert/strict'

const tabs = await import('./.build/desktop-tabs.mjs')
const help = await import('./.build/help-index.mjs')
const panels = await import('./.build/all-panels.mjs')
const names = await import('./.build/panel-names.mjs')

const GAMES = ['poe1', 'poe2']
const known = new Set()
for (const v of tabs.VIEWS) {
  known.add(v.key)
  for (const t of tabs.allSubTabs(v.key)) known.add(`${v.key}/${t.id}`)
}

test('every tab and sub-tab has a Help entry and a tour line', () => {
  for (const v of tabs.VIEWS) {
    assert.ok(help.TAB_HELP[v.key]?.text, `Help for tab ${v.key}`)
    assert.ok(help.TOUR_TEXT[v.key]?.text, `tour line for ${v.key}`)
    for (const t of tabs.allSubTabs(v.key)) {
      assert.ok(help.TAB_HELP[`${v.key}/${t.id}`]?.text, `Help for ${v.key} → ${t.id}`)
    }
  }
})

test('no Help entry for a tab that no longer exists', () => {
  for (const k of Object.keys(help.TAB_HELP)) assert.ok(known.has(k), `stale Help entry ${k}`)
  for (const k of Object.keys(help.TOUR_TEXT)) assert.ok(tabs.VIEWS.some(v => v.key === k), `stale tour line ${k}`)
})

test('PoE2 text never mentions a PoE1-only sub-tab as if it were there', () => {
  for (const v of tabs.VIEWS) {
    for (const t of tabs.allSubTabs(v.key)) {
      if (!t.poe1Only) continue
      assert.equal(tabs.subTabsFor(v.key, 'poe2').some(x => x.id === t.id), false, `${v.key}/${t.id} hidden in PoE2`)
    }
  }
})

test('tools: required ones listed, each points at a real place', () => {
  const ids = new Set(help.TOOL_HELP.map(t => t.id))
  assert.equal(ids.size, help.TOOL_HELP.length, 'no duplicate tools')
  for (const id of ['loot-filter-editor', 'divine-reroll', 'loot-split', 'div-cards', 'disenchant', 'death-recap', 'upgrade-finder',
    'jewel-finders', 'zone-card', 'get-a-build', 'jewel-sockets', 'instant-card', 'listing-quality', 'mod-tiers', 'unid-gamble',
    'divine-font', 'diagnostics']) {
    assert.ok(ids.has(id), `Help lists tool ${id}`)
  }
  for (const t of help.TOOL_HELP) {
    assert.ok(t.where === 'game' || known.has(t.where), `${t.id}: where ${t.where}`)
    assert.ok(t.name && t.text, t.id)
    // a tool that works in PoE2 can't live on a PoE1-only sub-tab
    const [view, sub] = t.where.split('/')
    if (sub && !t.poe1Only) assert.ok(tabs.subTabsFor(view, 'poe2').some(x => x.id === sub), `${t.id} reachable in PoE2`)
  }
})

test('every All tab panel has a Help line and a name', () => {
  for (const p of panels.ALL_PANELS) {
    assert.ok(help.PANEL_HELP[p.id]?.text, `Help for panel ${p.id}`)
    assert.ok(p.label && p.icon, p.id)
  }
  for (const k of Object.keys(help.PANEL_HELP)) assert.ok(panels.ALL_PANEL_IDS.has(k), `stale panel Help ${k}`)
  // shared panels use the one name from panel-names.ts
  for (const p of panels.ALL_PANELS) {
    if (p.id in names.PANEL_NAMES) assert.equal(p.label, names.PANEL_NAMES[p.id], p.id)
  }
  assert.equal(new Set(panels.ALL_PANELS.map(p => p.label)).size, panels.ALL_PANELS.length, 'panel names are unique')
})

test('ready-made layouts: valid, per game, no PoE1-only panels in PoE2', () => {
  for (const game of GAMES) {
    for (const preset of panels.PRESETS) {
      const l = panels.presetLayout(preset.id, game)
      assert.ok(l.cols.length >= 1 && l.cols.length <= 5, `${preset.id} ${game} columns`)
      const seen = new Set()
      for (const c of l.cols) {
        assert.ok(c.w > 0 && c.items.length, `${preset.id} ${game} column`)
        for (const it of c.items) {
          assert.ok(panels.ALL_PANEL_IDS.has(it.id), it.id)
          assert.ok(!seen.has(it.id), `${preset.id} ${game}: ${it.id} once`)
          seen.add(it.id)
          assert.ok(it.h > 0)
          assert.ok(panels.panelForGame(it.id, game), `${preset.id} ${game}: ${it.id} works in this game`)
        }
      }
      const tw = l.cols.reduce((a, c) => a + c.w, 0)
      assert.ok(Math.abs(tw - 1) < 0.01, `${preset.id} ${game} widths add up`)
    }
  }
  // the proposal: no Market or Atlas tree in Levelling; a Trader preset with trades, search, market, bulk
  const lev = panels.presetLayout('levelling', 'poe1').cols.flatMap(c => c.items.map(i => i.id))
  assert.ok(!lev.includes('market') && !lev.includes('atlas'))
  assert.ok(lev[0] === 'guide')
  // Mapping keeps Build (gear, gems, tree) in both games (lost on 1 Dec, back 4 Dec)
  for (const game of GAMES) assert.ok(panels.presetLayout('mapping', game).cols.some(c => c.items.some(i => i.id === 'gear')), `mapping ${game} has Build`)
  // Mapping (Gerhard 10 Dec): left Build + tree map, middle This session + 2, right atlas tree (PoE1) + cheat sheets
  for (const game of GAMES) {
    const cols = panels.presetLayout('mapping', game).cols.map(c => c.items.map(i => i.id))
    assert.deepEqual(cols[0], ['gear', 'tree'], `mapping ${game} left`)
    assert.equal(cols[1][0], 'session', `mapping ${game} middle`)
    assert.equal(cols[1].length, 3, `mapping ${game} middle has two more`)
    assert.deepEqual(cols[2], game === 'poe1' ? ['atlas', 'cheats', 'alerts'] : ['progress', 'cheats', 'alerts'], `mapping ${game} right`)
  }
  // PoE2 Mapping matches PoE1's (Gerhard 11 Dec): same columns, sizes and order;
  // only the PoE1-only panels swap (Map mods -> Boss readiness, Atlas tree -> Build progress)
  const swap = { mods: 'boss', atlas: 'progress' }
  const p1 = panels.presetLayout('mapping', 'poe1')
  const p2 = panels.presetLayout('mapping', 'poe2')
  assert.deepEqual(p2.cols.map(c => c.w), p1.cols.map(c => c.w), 'mapping widths match')
  assert.deepEqual(p2.cols.map(c => c.items.map(i => i.h)), p1.cols.map(c => c.items.map(i => i.h)), 'mapping heights match')
  assert.deepEqual(p2.cols.map(c => c.items.map(i => i.id)), p1.cols.map(c => c.items.map(i => swap[i.id] ?? i.id)), 'mapping panels match')
  for (const game of GAMES) {
    for (const c of panels.presetLayout('mapping', game).cols) {
      for (const i of c.items) assert.ok(panels.panelForGame(i.id, game), `mapping ${game}: ${i.id} shown`)
    }
  }
  const trader = panels.presetLayout('trader', 'poe2').cols.flatMap(c => c.items.map(i => i.id))
  for (const id of ['trades', 'search', 'market', 'bulk']) assert.ok(trader.includes(id), id)
})

test('overlay menu follows the window tab order', () => {
  assert.deepEqual([...names.PANEL_ORDER].sort(), Object.keys(names.PANEL_NAMES).sort())
  assert.ok(names.widgetOrder('campaign-guide') < names.widgetOrder('pob-gear'))
  assert.ok(names.widgetOrder('pob-gear') < names.widgetOrder('trade-companion'))
  assert.ok(names.widgetOrder('trade-companion') < names.widgetOrder('cheat-sheets'))
  assert.equal(names.widgetOrder('settings'), names.PANEL_ORDER.length)
  for (const p of Object.values(names.WIDGET_PANEL)) assert.ok(p in names.PANEL_NAMES)
})

// Gerhard 12 Dec 2026: the PoE2 tree map stopped stepping along the levelling
// order in the Levelling layout. PoE2's guide panel has no levelling planner, so
// the All tab must run it hidden there (PoE1's guide panel has it built in).
test('All tab: the levelling planner runs for the tree map in both games', () => {
  const shows = ids => id => ids.includes(id)
  for (const game of ['poe1', 'poe2']) {
    const lev = panels.presetLayout('levelling', game)
    const inLev = lev.cols.flatMap(c => c.items.map(it => it.id))
    assert.ok(inLev.includes('tree'), `${game} Levelling has the tree map`)
    const hidden = panels.needsHiddenPlanner(shows(inLev), game)
    const guideHasIt = inLev.includes('guide') && panels.guideRunsPlanner(game)
    assert.ok(hidden || guideHasIt, `${game} Levelling layout: the tree map gets the plan`)
  }
  assert.equal(panels.needsHiddenPlanner(shows(['guide', 'tree', 'progress']), 'poe2'), true)
  assert.equal(panels.needsHiddenPlanner(shows(['guide', 'tree', 'progress']), 'poe1'), false)
  assert.equal(panels.needsHiddenPlanner(shows(['gear', 'tree']), 'poe1'), true)
  assert.equal(panels.needsHiddenPlanner(shows(['gear', 'lab']), 'poe2'), true)
  assert.equal(panels.needsHiddenPlanner(shows(['guide', 'cheats']), 'poe2'), false)
})

// UI review 13 Dec 2026: a panel and its window sub-tab share one name
test('panels and their sub-tabs share one name', () => {
  for (const [panel, place] of Object.entries(names.PANEL_SUB_TAB)) {
    const [view, sub] = place.split('/')
    const t = tabs.allSubTabs(view).find(x => x.id === sub)
    assert.ok(t, `${panel}: ${place} exists`)
    assert.equal(t.label, names.PANEL_NAMES[panel], `${panel} named like ${place}`)
  }
  // each game's own hover text
  assert.notEqual(names.panelHint('money', 'poe2'), names.panelHint('money', 'poe1'))
  assert.ok(!/Gem levelling|Div card|Disenchant/.test(names.panelHint('money', 'poe2')))
  assert.equal(names.panelHint('trades', 'poe2'), names.PANEL_HINTS.trades)
})

test('sub-tab hover text per game, and the sub-tab actually shown', () => {
  const craft = tabs.allSubTabs('craft').find(t => t.id === 'craft')
  assert.notEqual(tabs.titleFor(craft, 'poe2'), tabs.titleFor(craft, 'poe1'))
  assert.equal(tabs.titleFor({ title: 'a' }, 'poe2'), 'a')
  // a saved PoE1-only sub-tab shows the first PoE2 one
  assert.equal(tabs.shownSubTab('levelling', 'recipes', 'poe2'), 'guide')
  assert.equal(tabs.shownSubTab('levelling', 'recipes', 'poe1'), 'recipes')
  // layout review 22 Dec 2026: Trials is in both games (PoE2: the ascendancy trials sheet)
  assert.equal(tabs.shownSubTab('levelling', 'trials', 'poe2'), 'trials')
  assert.equal(tabs.shownSubTab('craft', 'costs', 'poe2'), 'craft')
  // layout review 22 Dec 2026 (step 4): Flips (PoE1) under Market; PoE2 shows Watched
  assert.equal(tabs.shownSubTab('market', 'flips', 'poe2'), 'watched')
  assert.equal(tabs.shownSubTab('market', undefined, 'poe1'), 'watched')
  // All prices sits beside Market in the window: not a window sub-tab
  assert.ok(!tabs.allSubTabs('market').some(t => t.id === 'all'))
  // canonical names
  const label = (v) => tabs.VIEWS.find(x => x.key === v).label
  assert.equal(label('overview'), 'Dashboard')
  assert.ok(tabs.allSubTabs('market').some(t => t.label === 'poe.ninja'))
  // 22 Dec 2026: the Friends tab went; build sync is Build → Build sync
  assert.ok(!tabs.VIEWS.some(v => v.key === 'friends'))
  assert.ok(tabs.allSubTabs('build').some(t => t.id === 'sync' && t.label === 'Build sync'))
  assert.deepEqual(tabs.movedSubTab('friends', 'sharing'), { view: 'build', sub: 'sync' })
  assert.ok(tabs.allSubTabs('market').some(t => t.label === 'Flips'))
})

// 22 Dec ideas #36: the ? on a Dashboard panel
test('panel help text: plain text, per game, empty for an unknown panel', () => {
  assert.match(help.panelHelpText('session', 'poe2'), /waystone timer/)
  assert.match(help.panelHelpText('session', 'poe1'), /map timer/)
  assert.doesNotMatch(help.panelHelpText('session', 'poe1'), /</)
  assert.equal(help.panelHelpText('nope', 'poe1'), '')
})
