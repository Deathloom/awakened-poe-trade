// Deathloom fork (17 Dec 2026): weekly guide link checker (tools/check-guide-links.mjs)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const g = await import('../tools/check-guide-links.mjs')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('finds quoted https links once each', () => {
  const t = "const a = 'https://a.example/x'\nsources: [\"https://b.example/y?z=1\", 'https://a.example/x']\n// see https://not-quoted.example\nconst c = `https://c.example/`\nconst d = `https://d.example/${id}`"
  assert.deepEqual(g.extractUrls(t), ['https://a.example/x', 'https://b.example/y?z=1', 'https://c.example/'])
})

test('only "gone" answers count as broken', () => {
  assert.equal(g.classify(200), 'ok')
  assert.equal(g.classify(301), 'ok')
  assert.equal(g.classify(404), 'broken')
  assert.equal(g.classify(410), 'broken')
  assert.equal(g.classify('ENOTFOUND'), 'broken')
  assert.equal(g.classify(403), 'unknown')
  assert.equal(g.classify(429), 'unknown')
  assert.equal(g.classify(500), 'unknown')
  assert.equal(g.classify('timeout'), 'unknown')
})

test('report lists broken and unchecked links', () => {
  const r = g.report([
    { url: 'https://a/', file: 'f.ts', result: 200, kind: 'ok' },
    { url: 'https://b/', file: 'f.ts', result: 404, kind: 'broken' },
    { url: 'https://c/', file: 'g.ts', result: 403, kind: 'unknown' }
  ])
  assert.equal(r.broken, 1)
  assert.match(r.text, /Checked 3 guide links: 1 broken, 1 couldn't check/)
  assert.match(r.text, /https:\/\/b\/ \(404\)/)
})

test('every checked file exists and has links', () => {
  for (const f of g.FILES) assert.ok(g.extractUrls(readFileSync(join(root, f), 'utf8')).length > 0, f)
})

// 100 ideas #92: Learn links too
test('lesson wiki pages per game, each once', () => {
  const urls = g.lessonWikiUrls({ game: 'poe2', lessons: [{ wiki: 'Item filter' }, { wiki: 'Item filter' }, { wiki: '' }, {}] })
  assert.deepEqual(urls, ['https://www.poe2wiki.net/wiki/Item_filter'])
  assert.deepEqual(g.lessonWikiUrls({ game: 'poe1', lessons: [{ wiki: "Jeweller's Orb" }] }), ["https://www.poewiki.net/wiki/Jeweller's_Orb"])
  assert.ok(g.FILES.includes('renderer/src/web/learn/guide-sites.ts'))
  for (const f of g.LEARN_FILES) assert.ok(g.lessonWikiUrls(JSON.parse(readFileSync(join(root, f), 'utf8'))).length >= 12, f)
})
