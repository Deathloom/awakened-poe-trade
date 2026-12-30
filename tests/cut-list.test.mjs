// Deathloom fork (cut list, 22 Dec 2026, Gerhard): Loot split, Crafting costs, Recipes, and
// the Trade site and poe.ninja inside the window went. (Learn's Game basics, Tours and Glossary
// were Learning-mode only until 29 Dec 2026; they show for everyone now.)
import { test } from 'node:test'
import assert from 'node:assert/strict'

const tabs = await import('./.build/desktop-tabs.mjs')

const ids = (view, game = 'poe1') => tabs.subTabsFor(view, game).map(t => t.id)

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

test('Learn: every tab shows for everyone (Learning mode removed 29 Dec 2026)', () => {
  assert.deepEqual(ids('learn', 'poe1'), ['start', 'tips', 'basics', 'tours', 'glossary', 'guides', 'help'])
  assert.deepEqual(ids('learn', 'poe2'), ['start', 'tips', 'basics', 'tours', 'glossary', 'guides', 'help'])
  assert.ok(!tabs.LEARN_TABS.some(t => 'learnOnly' in t))
})
