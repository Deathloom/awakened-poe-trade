// Deathloom fork (B2): PoE2 poe.ninja lists → the line format the PoE2 price code searches
import test from 'node:test'
import assert from 'node:assert/strict'

const n = await import('./.build/ninja-poe2.mjs')
const cat = (type) => n.NINJA_CATEGORIES.find(c => c.type === type)

// same search the PoE2 Prices.ts findPriceByQuery does
function find (entry, name, variant) {
  const key = JSON.stringify({ name, variant, primaryValue: 0 }).replace(':0}', ':')
  const start = entry.lines.indexOf(key)
  if (start === -1) return null
  return JSON.parse(entry.lines.slice(start, entry.lines.indexOf('}}', start) + 2))
}

const exchange = {
  core: { items: [], rates: { exalted: 421.8, chaos: 13.51 }, primary: 'divine', secondary: 'chaos' },
  items: [
    { id: 'divine', name: 'Divine Orb', detailsId: 'divine-orb' },
    { id: 'alch', name: 'Orb of Alchemy', detailsId: 'orb-of-alchemy' }
  ],
  lines: [
    { id: 'alch', primaryValue: 0.008, volumePrimaryValue: 31.3, maxVolumeCurrency: 'divine', maxVolumeRate: 124.5, sparkline: { data: [-3, null, -5], totalChange: -5 } },
    { id: 'divine', primaryValue: 1, sparkline: { data: [], totalChange: 0 } },
    { id: 'unknown', primaryValue: 5 }
  ]
}

const stash = {
  core: { rates: { exalted: 377.4, chaos: 12.65 }, primary: 'divine' },
  lines: [
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 'temporalis-silk-robe', primaryValue: 6649, listingCount: 2, corrupted: false, sparkLine: { data: [1], totalChange: 1 } },
    { name: 'Temporalis', baseType: 'Silk Robe', detailsId: 'temporalis-silk-robe-x', primaryValue: 40, listingCount: 10, corrupted: false, sparkLine: { data: [1], totalChange: 1 } },
    { name: 'Temporalis', baseType: 'Runemastered Silk Robe', detailsId: 'temporalis-rm', primaryValue: 5360, listingCount: 9, corrupted: false },
    { name: 'Bad', baseType: 'Ring', detailsId: 'bad', primaryValue: 'x' }
  ]
}

test('poe2 prices: exchange list lines are found by name, sparkline last', () => {
  const e = n.toDbEntry(cat('Currency'), exchange)
  assert.equal(e.ns, 'ITEM'); assert.equal(e.cx, true); assert.equal(e.url, 'currency')
  const alch = find(e, 'Orb of Alchemy', undefined)
  assert.equal(alch.primaryValue, 0.008)
  assert.equal(alch.detailsId, 'orb-of-alchemy')
  assert.equal(alch.volumePrimaryValue, 31.3)
  assert.deepEqual(alch.sparkline, { totalChange: -5, data: [-3, null, -5] })
  assert.equal(find(e, 'Divine Orb', undefined).primaryValue, 1)
  assert.equal(e.lines.includes('unknown'), false)
})

test('poe2 prices: uniques match name + base, most listed first, bad values skipped', () => {
  const e = n.toDbEntry(cat('UniqueArmours'), stash)
  assert.equal(e.ns, 'UNIQUE')
  assert.equal(find(e, 'Temporalis', 'Silk Robe').primaryValue, 40)
  assert.equal(find(e, 'Temporalis', 'Runemastered Silk Robe').primaryValue, 5360)
  assert.equal(find(e, 'Temporalis', undefined), null)
  assert.equal(e.lines.includes('"Bad"'), false)
  // flasks have no base in the lookup, relics use "Relic"
  assert.equal(find(n.toDbEntry(cat('UniqueFlasks'), stash), 'Temporalis', undefined).primaryValue, 40)
  assert.equal(find(n.toDbEntry(cat('UniqueSanctumRelics'), stash), 'Temporalis', 'Relic').primaryValue, 40)
})

test('poe2 prices: rates, paths and empty input', () => {
  assert.equal(n.coreRate(exchange, 'exalted'), 421.8)
  assert.equal(n.coreRate(stash, 'chaos'), 12.65)
  assert.equal(n.coreRate({ core: { primary: 'exalted', rates: { chaos: 1 } } }, 'chaos'), undefined)
  assert.equal(n.coreRate(null, 'chaos'), undefined)
  assert.equal(n.toDbEntry(cat('Currency'), null), null)
  assert.equal(n.toDbEntry(cat('Currency'), { lines: [] }), null)
  assert.equal(n.ninjaListPath(cat('Currency'), 'HC Forbidden Rites'),
    'poe.ninja/poe2/api/economy/exchange/current/overview?league=HC%20Forbidden%20Rites&type=Currency')
  assert.equal(n.ninjaListPath(cat('UniqueWeapons'), 'Forbidden Rites'),
    'poe.ninja/poe2/api/economy/stash/current/item/overview?league=Forbidden%20Rites&type=UniqueWeapons')
  // every category has a page slug and a known namespace
  for (const c of n.NINJA_CATEGORIES) {
    assert.match(c.url, /^[a-z-]+$/)
    assert.ok(['ITEM', 'GEM', 'UNIQUE'].includes(c.ns))
  }
})

// review item 9: the PoE2 price check and the Market tools share one download per window
const sh = await import('./.build/ninja-poe2-lists.mjs')
const quiet = () => {}

// a fake poe.ninja: currency list = exchange, unique lists = stash, others empty
function fakeNinja ({ fail = new Set(), staleAt = {}, delay = 0 } = {}) {
  const calls = []
  const fetchList = async (path, category, signal) => {
    calls.push(path)
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    if (signal.aborted) { const e = new Error('aborted'); e.name = 'AbortError'; throw e }
    if (fail.has(category.type)) throw new Error(`poe.ninja ${category.type}: 503`)
    const json = category.type === 'Currency' ? exchange : category.cx ? { lines: [] } : stash
    return { json, staleAt: staleAt[category.type] ?? null }
  }
  return { calls, fetchList }
}

test('poe2 shared lists: every category once, rates for both core currencies, oldest stale time', async () => {
  const f = fakeNinja({ fail: new Set(['Runes']), staleAt: { Fragments: 500, UniqueWeapons: 300 } })
  const s = await sh.collectPoe2Lists('Forbidden Rites', f.fetchList, new AbortController().signal, () => 42, quiet)
  assert.equal(f.calls.length, n.NINJA_CATEGORIES.length)
  assert.equal(f.calls[0], n.ninjaListPath(cat('Currency'), 'Forbidden Rites'))
  // a failed non-currency list is skipped, the rest kept in order
  assert.equal(s.lists.length, n.NINJA_CATEGORIES.length - 1)
  assert.ok(!s.lists.some(l => l.category.type === 'Runes'))
  assert.deepEqual(s.rates, { exalted: 421.8, chaos: 13.51 })
  assert.equal(s.staleAt, 300)
  assert.equal(s.at, 42)
  assert.equal(s.league, 'Forbidden Rites')
  // what the price check searches: the same lines toDbEntry makes
  const cur = s.lists.find(l => l.category.type === 'Currency').entry
  assert.equal(find(cur, 'Orb of Alchemy', undefined).primaryValue, 0.008)
  // what the Market tools list: exalted prices from the same snapshot
  const ex = n.exaltedLine(cur)
  const listings = s.lists.flatMap(l => n.toListings(l.category, l.entry, s.rates.exalted, ex))
  assert.equal(listings.find(it => it.name === 'Orb of Alchemy').chaos, 0.008 * 421.8)
  // empty lists are kept as null entries (the price check skips them)
  assert.equal(s.lists.find(l => l.category.type === 'Fragments').entry, null)

  // no currency list: no rate, the whole load fails
  await assert.rejects(sh.collectPoe2Lists('X', fakeNinja({ fail: new Set(['Currency']) }).fetchList, new AbortController().signal, Date.now, quiet), /Currency/)
  // no core block anywhere: fails too
  const noRate = async () => ({ json: { lines: [] }, staleAt: null })
  await assert.rejects(sh.collectPoe2Lists('X', noRate, new AbortController().signal, Date.now, quiet), /no PoE2 exchange rate/)
})

test('poe2 shared lists: both stores get one download, kept while fresh, per league', async () => {
  let t = 1000
  const f = fakeNinja({ delay: 2 })
  const share = new sh.Poe2ListsShare(f.fetchList, () => t, 10_000, quiet)
  const per = n.NINJA_CATEGORIES.length
  // price check and Market tools asking at the same time: one download
  const [a, b] = await Promise.all([share.get('Forbidden Rites'), share.get('Forbidden Rites', new AbortController().signal)])
  assert.equal(a, b)
  assert.equal(f.calls.length, per)
  // later asks within 30 min: the same copy
  t += sh.POE2_LISTS_FRESH_MS - 1
  assert.equal(await share.get('Forbidden Rites'), a)
  assert.equal(f.calls.length, per)
  // after 30 min: downloaded again
  t += 1
  const c = await share.get('Forbidden Rites')
  assert.notEqual(c, a)
  assert.equal(f.calls.length, 2 * per)
  // another league is its own download
  await share.get('Standard')
  assert.equal(f.calls.length, 3 * per)
  assert.ok(f.calls.at(-1).includes('league=Standard'))
})

test('poe2 shared lists: old copies kept briefly, failures not kept, one caller giving up does not stop the other', async () => {
  let t = 0
  const f = fakeNinja({ staleAt: { Currency: 5 } })
  const share = new sh.Poe2ListsShare(f.fetchList, () => t, 10_000, quiet)
  const per = n.NINJA_CATEGORIES.length
  const s = await share.get('L')
  assert.equal(s.staleAt, 5)
  t = sh.POE2_LISTS_STALE_FRESH_MS - 1
  assert.equal(await share.get('L'), s)
  t = sh.POE2_LISTS_STALE_FRESH_MS
  await share.get('L')
  assert.equal(f.calls.length, 2 * per)

  // a failed download is not kept: the next ask tries again
  let failing = true
  const g = fakeNinja()
  const share2 = new sh.Poe2ListsShare((p, c, sig) => failing && c.type === 'Currency' ? Promise.reject(new Error('down')) : g.fetchList(p, c, sig), () => 0, 10_000, quiet)
  await assert.rejects(share2.get('L'), /down/)
  failing = false
  assert.equal((await share2.get('L')).rates.exalted, 421.8)

  // the Market tools switch away (abort) while the price check still waits
  const h = fakeNinja({ delay: 2 })
  const share3 = new sh.Poe2ListsShare(h.fetchList, () => 0, 10_000, quiet)
  const ctl = new AbortController()
  const gaveUp = share3.get('L', ctl.signal)
  const waits = share3.get('L')
  ctl.abort()
  await assert.rejects(gaveUp, (e) => e.name === 'AbortError')
  assert.equal((await waits).rates.exalted, 421.8)
  assert.equal(h.calls.length, n.NINJA_CATEGORIES.length)
  // an already aborted signal does not start anything
  const dead = new AbortController(); dead.abort()
  await assert.rejects(share3.get('M', dead.signal), (e) => e.name === 'AbortError')
  assert.equal(h.calls.length, n.NINJA_CATEGORIES.length)
})

test('poe2 shared lists: a stuck download is given up and the next ask starts a new one', async () => {
  let calls = 0
  const stuck = (path, category, signal) => {
    calls++
    if (calls > 1) return fakeNinja().fetchList(path, category, signal)
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e) })
    })
  }
  const share = new sh.Poe2ListsShare(stuck, () => 0, 20, quiet)
  await assert.rejects(share.get('L'), (e) => e.name === 'AbortError')
  assert.equal((await share.get('L')).rates.chaos, 13.51)
})
