// Deathloom fork (idea 28): league terms explained on hover
import test from 'node:test'
import assert from 'node:assert/strict'
const g = await import('./.build/glossary.mjs')

test('marks each known term once, plurals included', () => {
  const parts = g.glossaryParts('Clear war caches for Supplies. Supplies pay for Trading Posts.')
  const terms = parts.filter(p => p.meaning).map(p => p.text)
  assert.deepEqual(terms, ['Supplies', 'Trading Posts'])
  assert.equal(parts.map(p => p.text).join(''), 'Clear war caches for Supplies. Supplies pay for Trading Posts.')
})

test('the longer name wins and plain text stays plain', () => {
  const parts = g.glossaryParts('Greater Forgemarks give higher modifiers.')
  assert.equal(parts[0].text, 'Greater Forgemarks')
  assert.equal(parts[0].term, 'Forgemark')
  assert.deepEqual(g.glossaryParts('Nothing to explain here.'), [{ text: 'Nothing to explain here.' }])
})

test('every entry has a short meaning', () => {
  for (const e of g.GLOSSARY) assert.ok(e.meaning.length > 10 && e.meaning.length < 120, e.term)
})
