// Deathloom fork (22 Dec ideas, #45): parser canary. Every saved PoE2 item text (the
// parser fixtures and tests/fixtures/item-texts/poe2/*.txt) must parse with no mod line
// left unrecognised, so a data refresh that breaks mod matching fails Tests instead of
// reaching players. The PoE2 parser bundle is built by tests/run.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const pub = join(here, '..', 'renderer', 'public')
globalThis.fetch = async (url) => {
  const buf = readFileSync(join(pub, String(url).replace(/^\//, '')))
  return { ok: true, text: async () => buf.toString('utf8'), json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }
}
const realSetInterval = globalThis.setInterval
globalThis.setInterval = (...a) => realSetInterval(...a).unref()
const quiet = console.error
console.error = () => {}
const poe2 = await import('./.build/poe2-parser.mjs')
await poe2.init('en')
console.error = quiet

const texts = []
for (const [name, v] of Object.entries(poe2.fixtures)) {
  if (v && typeof v.rawText === 'string') texts.push({ name: `fixture ${name}`, text: v.rawText })
}
const dir = join(here, 'fixtures', 'item-texts', 'poe2')
if (existsSync(dir)) {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.txt'))) texts.push({ name: f, text: readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n') })
}

test('PoE2 canary: there are item texts to check', () => {
  assert.ok(texts.length >= 10, `only ${texts.length} item texts`)
})

// Known on 22 Dec 2026 (first canary run, PoE2 data 1.0.0c): lines the current data
// doesn't match. They're listed so the canary catches new breaks; fix the data and take
// a line out when it's matched again (the last test says so).
const KNOWN = new Set([
  'fixture CharmQuality: "51(47-54)% increased Charges" not recognised',
  'fixture RareMap: "+26(26-30)% to Monster Critical Damage Bonus" not recognised',
  'fixture TwoLineOneImplicitItem: does not parse (item.unknown)'
])

function problemsNow () {
  const problems = []
  for (const t of texts) {
    const res = poe2.parseClipboard(t.text)
    if (!res.isOk()) { problems.push(`${t.name}: does not parse (${res.error})`); continue }
    for (const m of res.value.unknownModifiers ?? []) problems.push(`${t.name}: "${m.text}" not recognised`)
  }
  return problems
}
const now = problemsNow()

test('PoE2 canary: every saved item text parses with every mod line recognised', () => {
  const fresh = now.filter(p => !KNOWN.has(p))
  assert.deepEqual(fresh, [], 'Mod lines the PoE2 data no longer matches:\n' + fresh.join('\n'))
})

test('PoE2 canary: known gaps still listed are still gaps', () => {
  const fixed = [...KNOWN].filter(k => !now.includes(k))
  assert.deepEqual(fixed, [], 'These now parse; take them out of KNOWN in tests/parser-canary.test.mjs:\n' + fixed.join('\n'))
})
