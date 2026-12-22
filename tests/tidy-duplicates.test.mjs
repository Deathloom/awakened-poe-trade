// Deathloom fork (review 12 Dec 2026): duplicates merged and menus moved. A place
// that went away still opens where the same thing is now (no blank view).
import test from 'node:test'
import assert from 'node:assert/strict'

const tabs = await import('./.build/desktop-tabs.mjs')
const search = await import('./.build/settings-search.mjs')

test('Levelling → Bench recipes went; a link to it opens Reference → Recipes', () => {
  assert.ok(!tabs.LEVELLING_TABS.some(t => t.id === 'bench'))
  assert.deepEqual(tabs.movedSubTab('levelling', 'bench'), { view: 'levelling', sub: 'recipes' })
  assert.ok(tabs.allSubTabs('levelling').some(t => t.id === 'recipes'), 'Levelling → Recipes there (was Reference, 22 Dec)')
  // a saved Levelling sub-tab of "bench" falls back to the first one (the guide)
  assert.equal(tabs.LEVELLING_TABS[0].id, 'guide')
  // everything else goes where it was asked
  assert.deepEqual(tabs.movedSubTab('levelling', 'guide'), { view: 'levelling', sub: 'guide' })
  assert.deepEqual(tabs.movedSubTab('mapping', undefined), { view: 'mapping', sub: undefined })
  for (const [from, [view, sub]] of Object.entries(tabs.MOVED_SUBS)) {
    const [v, s] = from.split('/')
    assert.ok(!tabs.allSubTabs(v).some(t => t.id === s), `${from} is gone`)
    // 'alerts' (22 Dec 2026): Recent alerts is the bell on the top bar, not a tab
    if (view === 'alerts') continue
    assert.ok(tabs.allSubTabs(view).some(t => t.id === sub), `${view}/${sub} exists`)
  }
})

// layout review 22 Dec 2026, step 5: jewel tools are Build → Jewels (both games)
test('Jewels: Build → Jewels in both games; Craft keeps crafting tools', () => {
  assert.deepEqual(tabs.subTabsFor('craft', 'poe2').map(t => t.id), ['craft', 'divine'])
  assert.ok(tabs.subTabsFor('build', 'poe2').some(t => t.id === 'jewels'))
  assert.ok(tabs.subTabsFor('build', 'poe1').some(t => t.id === 'jewels'))
  assert.deepEqual(tabs.movedSubTab('craft', 'timeless'), { view: 'build', sub: 'jewels' })
  assert.deepEqual(tabs.movedSubTab('craft', 'jewels'), { view: 'build', sub: 'jewels' })
})

test('Mapping → Farming says it also has the advisor', () => {
  const farm = tabs.MAPPING_TABS.find(t => t.id === 'farm')
  // UI review 13 Dec 2026: one name, Farming (like the Profit panel and the Dashboard);
  // its hover text says the Strategy advisor's Top 3 is there too
  assert.equal(farm.label, 'Farming')
  assert.match(farm.title, /advisor/i)
})

test('Settings → Item info went; asking for it opens Hotkeys', () => {
  assert.equal(search.movedSettingsPage('item'), 'hotkeys')
  assert.equal(search.movedSettingsPage('general'), 'general')
  assert.equal(search.movedSettingsPage('constructor'), 'constructor')
})

// layout review 22 Dec 2026, step 1: Tab usage stats and Key press log joined Your data / Troubleshooting
test('Settings regroup: old page ids open their new page', () => {
  assert.equal(search.movedSettingsPage('usage'), 'data')
  assert.equal(search.movedSettingsPage('debug'), 'tools')
  assert.equal(search.movedSettingsPage('tools'), 'tools')
})

// layout review 22 Dec 2026, step 2: the League tab
test('League tab: old cheat sheet, This league and Content value places open there', () => {
  assert.deepEqual(tabs.movedSubTab('reference', 'sheets'), { view: 'league', sub: 'mechanics' })
  assert.deepEqual(tabs.movedSubTab('reference', 'tracking'), { view: 'league', sub: 'this' })
  assert.deepEqual(tabs.movedSubTab('profit', 'content'), { view: 'league', sub: 'rewards' })
  assert.deepEqual(tabs.allSubTabs('league').map(t => t.id), ['this', 'mechanics', 'rewards', 'recap'])
  assert.ok(!tabs.allSubTabs('profit').some(t => t.id === 'content'))
})

// layout review 22 Dec 2026, step 3: Learn replaces Reference
test('Learn tab: Reference places open where they are now', () => {
  assert.ok(!tabs.VIEWS.some(v => v.key === 'reference'))
  assert.deepEqual(tabs.allSubTabs('learn').map(t => t.id), ['start', 'basics', 'tours', 'glossary', 'guides', 'help'])
  assert.deepEqual(tabs.movedSubTab('reference', 'help'), { view: 'learn', sub: 'help' })
  assert.deepEqual(tabs.movedSubTab('reference', 'recipes'), { view: 'levelling', sub: 'recipes' })
  assert.deepEqual(tabs.movedSubTab('reference', 'alerts'), { view: 'alerts', sub: 'list' })
  assert.deepEqual(tabs.movedSubTab('levelling', 'lab'), { view: 'levelling', sub: 'trials' })
  assert.deepEqual(tabs.allSubTabs('levelling').map(t => t.id), ['guide', 'trials', 'recipes'])
})

// layout review 22 Dec 2026, step 4: Profit and the poe.ninja tab are gone
test('Profit out: its tools open on Mapping, Market and Trade', () => {
  assert.ok(!tabs.VIEWS.some(v => v.key === 'profit' || v.key === 'web'))
  assert.deepEqual(tabs.movedSubTab('profit', 'advisor'), { view: 'mapping', sub: 'advisor' })
  assert.deepEqual(tabs.movedSubTab('profit', 'counter'), { view: 'market', sub: 'counter' })
  assert.deepEqual(tabs.movedSubTab('profit', 'cards'), { view: 'market', sub: 'flips' })
  assert.deepEqual(tabs.movedSubTab('market', 'bulk'), { view: 'trade', sub: 'bulk' })
  assert.ok(tabs.allSubTabs('mapping').some(t => t.id === 'advisor'))
  assert.deepEqual(tabs.subTabsFor('market', 'poe2').map(t => t.id), ['watched', 'shop', 'sell', 'checked', 'counter', 'ninja'], '100 ideas #1: Checked after Sell list')
  assert.ok(tabs.allSubTabs('trade').some(t => t.id === 'bulk'))
})
