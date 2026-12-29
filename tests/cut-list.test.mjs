// Deathloom fork (cut list, 22 Dec 2026, Gerhard): Loot split, Crafting costs, Recipes, and
// the Trade site and poe.ninja inside the window went; Learn's Game basics, Tours and Glossary
// show only in Learning mode.
import { test } from 'node:test'
import assert from 'node:assert/strict'

const tabs = await import('./.build/desktop-tabs.mjs')

const ids = (view, game = 'poe1', learning = true) => tabs.subTabsFor(view, game, learning).map(t => t.id)

test('cut list: the removed sub-tabs are gone and their old places open the nearest one', () => {
  assert.ok(!ids('levelling').includes('recipes'))
  assert.ok(!ids('mapping').includes('split'))
  assert.ok(!ids('craft').includes('costs'))
  assert.ok(!ids('market').includes('ninja'))
  assert.ok(!ids('trade').includes('site'))
  assert.deepEqual(tabs.movedSubTab('trade', 'site'), { view: 'trade', sub: 'search' })
  assert.deepEqual(tabs.movedSubTab('market', 'ninja'), { view: 'market', sub: 'watched' })
  assert.deepEqual(tabs.movedSubTab('mapping', 'split'), { view: 'mapping', sub: 'session' })
  assert.deepEqual(tabs.movedSubTab('craft', 'costs'), { view: 'craft', sub: 'craft' })
  assert.deepEqual(tabs.movedSubTab('levelling', 'recipes'), { view: 'league', sub: 'mechanics' })
  assert.deepEqual(tabs.movedSubTab('reference', 'recipes'), { view: 'league', sub: 'mechanics' })
  // every moved place points at a sub-tab that exists
  for (const [from, [view, sub]] of Object.entries(tabs.MOVED_SUBS)) {
    if (view === 'alerts') continue
    assert.ok(tabs.allSubTabs(view).some(t => t.id === sub), `${from} → ${view}/${sub}`)
  }
})

test('cut list: Game basics, Tours and Glossary only in Learning mode (or while open)', () => {
  assert.deepEqual(ids('learn', 'poe1', true), ['start', 'tips', 'basics', 'tours', 'glossary', 'guides', 'help'])
  assert.deepEqual(ids('learn', 'poe1', false), ['start', 'tips', 'guides', 'help'])
  assert.deepEqual(ids('learn', 'poe2', false), ['start', 'tips', 'guides', 'help'])
  // a link to one keeps it on the bar while it is open
  assert.deepEqual(tabs.shownSubTabs(tabs.LEARN_TABS, 'poe1', false, 'tours').map(t => t.id), ['start', 'tips', 'tours', 'guides', 'help'])
  // other tabs are not touched by Learning mode
  assert.deepEqual(ids('market', 'poe1', false), ids('market', 'poe1', true))
})
