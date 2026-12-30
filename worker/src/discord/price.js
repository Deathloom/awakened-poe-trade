// Orbhoarder Discord bot: /price from poe.ninja (public lists, prices only, per the GGG rules).
// Pure parsing and matching are exported for tests/discord-bot.test.mjs; loadPrices does the
// fetching through the fetch function it is given, with a cache in front.

const NINJA = 'https://poe.ninja'
export const USER_AGENT = 'Orbhoarder-Discord-bot (+https://github.com/Deathloom/awakened-poe-trade)'

// challenge leagues only (same rule as the app's league-compare.ts)
export function isChallengeLeague (name) {
  return typeof name === 'string' && !!name &&
    !/hardcore|\bhc\b|ssf|solo self|ruthless|\(pl\d+\)|standard|qualifier|exilecon|event|race/i.test(name)
}

// poe.ninja's index-state → the current softcore challenge league, or the fallback
export function pickLeague (index, fallback) {
  const list = index && Array.isArray(index.economyLeagues) ? index.economyLeagues : []
  for (const l of list) {
    const name = l && typeof l.name === 'string' ? l.name : ''
    if (name.length <= 60 && isChallengeLeague(name)) return name
  }
  return fallback || ''
}

// PoE2 lists, as in the app's poe2/web/background/ninja-poe2.ts (checked there against poe.ninja)
export const POE2_CATEGORIES = [
  ['Currency', true], ['Fragments', true], ['Abyss', true], ['UncutGems', true],
  ['LineageSupportGems', true], ['Essences', true], ['SoulCores', true], ['Idols', true],
  ['Runes', true], ['Ritual', true], ['Expedition', true], ['Delirium', true], ['Breach', true],
  ['Verisium', true], ['Forgemarks', true],
  ['UniqueWeapons', false], ['UniqueArmours', false], ['UniqueAccessories', false],
  ['UniqueFlasks', false], ['UniqueCharms', false], ['UniqueJewels', false],
  ['UniqueSanctumRelics', false], ['UniqueTablets', false]
]

const isPrice = v => typeof v === 'number' && Number.isFinite(v) && v >= 0

// PoE1 dense overviews blob → [{ name, variant, chaos }]
export function poe1Items (blob) {
  const out = []
  if (typeof blob !== 'string') return out
  for (const m of blob.matchAll(/\{"name":[^{}]*\}/g)) {
    try {
      const it = JSON.parse(m[0])
      if (it && typeof it.name === 'string' && isPrice(it.chaos)) {
        out.push({ name: it.name, variant: typeof it.variant === 'string' ? it.variant : undefined, chaos: it.chaos })
      }
    } catch {}
  }
  return out
}

// one PoE2 list → [{ name, variant, divine }]; exchange lists name items through `items`
export function poe2Items (json, exchange) {
  const out = []
  if (!json || typeof json !== 'object') return out
  if (exchange) {
    const names = new Map((Array.isArray(json.items) ? json.items : []).map(i => [i && i.id, i && i.name]))
    for (const l of Array.isArray(json.lines) ? json.lines : []) {
      const name = names.get(l && l.id)
      if (typeof name === 'string' && isPrice(l.primaryValue)) out.push({ name, divine: l.primaryValue })
    }
  } else {
    const lines = (Array.isArray(json.lines) ? json.lines : [])
      .filter(l => l && typeof l.name === 'string' && isPrice(l.primaryValue) && !l.corrupted)
      .sort((a, b) => (b.listingCount ?? 0) - (a.listingCount ?? 0))
    for (const l of lines) out.push({ name: l.name, variant: typeof l.baseType === 'string' ? l.baseType : undefined, divine: l.primaryValue })
  }
  return out
}

// exalted per divine from a PoE2 list's core block
export function poe2ExaltedRate (json) {
  const c = json && json.core
  if (!c || c.primary !== 'divine') return undefined
  const r = c.rates && c.rates.exalted
  return isPrice(r) && r > 0 ? r : undefined
}

const norm = s => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

// best matches for what was typed: exact name, then starts with, then contains; one row per
// name + variant (the first, most listed one), at most `max`
export function findItems (items, query, max = 5) {
  const q = norm(query)
  if (q.length < 2) return []
  const rank = it => {
    const n = norm(it.name)
    return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3
  }
  const seen = new Set()
  const hits = []
  for (const it of items) {
    const r = rank(it)
    if (r === 3) continue
    const key = it.name + '\u0000' + (it.variant ?? '')
    if (seen.has(key)) continue
    seen.add(key)
    hits.push({ it, r })
  }
  hits.sort((a, b) => a.r - b.r || value(b.it) - value(a.it))
  return hits.slice(0, max).map(h => h.it)
}
const value = it => it.chaos ?? it.divine ?? 0

function round (n) {
  if (n >= 100) return String(Math.round(n))
  if (n >= 10) return n.toFixed(1).replace(/\.0$/, '')
  return n.toFixed(2).replace(/\.?0+$/, '')
}

// one result line, e.g. "Mageblood (Heavy Belt): 160 divine (≈ 41,000 chaos)"
export function priceLine (it, game, rate) {
  const name = it.variant ? `${it.name} (${it.variant})` : it.name
  if (game === 'poe1') {
    if (rate && it.chaos >= rate) return `${name}: ${round(it.chaos / rate)} divine (≈ ${Math.round(it.chaos).toLocaleString('en-US')} chaos)`
    return `${name}: ${round(it.chaos)} chaos`
  }
  if (rate && it.divine < 1) return `${name}: ${round(it.divine * rate)} exalted`
  return `${name}: ${round(it.divine)} divine${rate ? ` (≈ ${Math.round(it.divine * rate).toLocaleString('en-US')} exalted)` : ''}`
}

// what /price answers: plain text, no mentions
export function priceReply (game, league, query, items, rate) {
  const g = game === 'poe2' ? 'PoE2' : 'PoE1'
  if (!league) return `I couldn't find the current ${g} league on poe.ninja. Try again later.`
  const hits = findItems(items, query)
  if (!hits.length) return `No ${g} price on poe.ninja for "${query}" in ${league}. Check the spelling, or try part of the name. Rare items have no poe.ninja price.`
  const lines = hits.map(it => '- ' + priceLine(it, game, rate))
  return `**${g} prices in ${league}** (poe.ninja)\n${lines.join('\n')}`
}

// ---- cheap search: Cloudflare's free plan allows about 10 ms of CPU per request, and parsing
// every poe.ninja list in full takes longer. So the lists are searched as text and only the few
// objects whose name matches are parsed.

function escapeRegExp (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

// is the quote at `i` escaped (an odd number of backslashes before it)?
function escaped (text, i) {
  let n = 0
  while (i - 1 - n >= 0 && text.charCodeAt(i - 1 - n) === 92) n++
  return n % 2 === 1
}

// the JSON object around position `pos`, which must be outside a string (the start of a key).
// Braces inside strings (mod or flavour text) are skipped.
export function objectAround (text, pos) {
  let depth = 0
  let start = -1
  let inStr = false
  for (let i = pos - 1; i >= 0; i--) {
    const c = text.charCodeAt(i)
    if (c === 34 && !escaped(text, i)) { inStr = !inStr; continue } // "
    if (inStr) continue
    if (c === 125) depth++ // }
    else if (c === 123) { // {
      if (depth === 0) { start = i; break }
      depth--
    }
  }
  if (start < 0) return null
  depth = 0
  inStr = false
  for (let i = start; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c === 34 && !escaped(text, i)) { inStr = !inStr; continue }
    if (inStr) continue
    if (c === 123) depth++
    else if (c === 125 && --depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)) } catch { return null }
    }
  }
  return null
}

// where in `text` a "name" contains `query` (any case): [{ name, at }], names not parsed
export function nameHits (text, query, max = 400) {
  if (typeof text !== 'string' || !query) return []
  const re = new RegExp(`"name":("[^"]*${escapeRegExp(query.replace(/"/g, ''))}[^"]*")`, 'gi')
  const out = []
  for (const m of text.matchAll(re)) {
    let name
    try { name = JSON.parse(m[1]) } catch { continue }
    out.push({ name, at: m.index })
    if (out.length >= max) break
  }
  return out
}

const rankName = (name, q) => {
  const n = norm(name)
  return n === q ? 0 : n.startsWith(q) ? 1 : 2
}

// the best `max` hits (exact name, then starts with, then shorter names), still unparsed
export function bestHits (hits, query, max) {
  const q = norm(query)
  return hits
    .map(h => ({ ...h, r: rankName(h.name, q) }))
    .sort((a, b) => a.r - b.r || a.name.length - b.name.length)
    .slice(0, max)
}

// objects in `text` whose "name" contains `query`: only the best `max` are parsed
export function objectsNamed (text, query, max = 40) {
  return bestHits(nameHits(text, query), query, max).map(h => objectAround(text, h.at)).filter(Boolean)
}

// the object holding `"id":"<id>"` and a primaryValue (a PoE2 exchange list's price line)
export function lineWithId (text, id) {
  const needle = `"id":${JSON.stringify(id)}`
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) {
    const o = objectAround(text, at)
    if (o && isPrice(o.primaryValue)) return o
  }
  return null
}

// exalted per divine from a PoE2 list's "core" block, read as text
export function coreRateFromText (text) {
  const at = typeof text === 'string' ? text.indexOf('"core":{') : -1
  if (at < 0) return undefined
  return poe2ExaltedRate({ core: objectAround(text, at + 8) })
}

// PoE1 dense blob → matching { name, variant, chaos }
export function poe1Matches (blob, query) {
  return objectsNamed(blob, query).filter(o => typeof o.name === 'string' && isPrice(o.chaos))
    .map(o => ({ name: o.name, variant: typeof o.variant === 'string' ? o.variant : undefined, chaos: o.chaos }))
}

// the objects at these positions of one PoE2 list → { name, variant, divine }
export function poe2MatchesAt (text, exchange, positions) {
  const found = positions.map(at => objectAround(text, at)).filter(Boolean)
  if (exchange) {
    const out = []
    for (const it of found) {
      if (typeof it.name !== 'string' || typeof it.id !== 'string' || 'primaryValue' in it) continue
      const line = lineWithId(text, it.id)
      if (line) out.push({ name: it.name, divine: line.primaryValue })
    }
    return out
  }
  return found
    .filter(l => typeof l.name === 'string' && isPrice(l.primaryValue) && !l.corrupted)
    .sort((a, b) => (b.listingCount ?? 0) - (a.listingCount ?? 0))
    .map(l => ({ name: l.name, variant: typeof l.baseType === 'string' ? l.baseType : undefined, divine: l.primaryValue }))
}

// one PoE2 list (as text) → matching { name, variant, divine }
export function poe2Matches (text, exchange, query) {
  return poe2MatchesAt(text, exchange, bestHits(nameHits(text, query), query, 40).map(h => h.at))
}

// 30 Dec 2026 (idea B1): text already in the Workers cache, or null (never fetches)
async function cacheOnlyText (cache, url) {
  if (!cache) return null
  const hit = await cache.match(new Request(url))
  return hit ? await hit.text() : null
}

export function ninjaIndexUrl (game) { return `${NINJA}/${game}/api/data/index-state` }
export function poe1BlobUrl (league) { return `${NINJA}/poe1/api/economy/current/dense/overviews?league=${encodeURIComponent(league)}&language=en` }
export function poe2BundleKey (league) { return `${NINJA}/orbhoarder-bot/poe2-bundle?league=${encodeURIComponent(league)}` }

// item names for /price's autocomplete: only from lists /price already cached (no fetch, so
// Discord's 3-second limit holds); best 25, exact name first, then starts with, then shorter
export function suggestFromTexts (texts, query, max = 25) {
  const q = String(query ?? '').replace(/"/g, '').trim()
  if (q.length < 2) return []
  const hits = []
  for (const t of texts) if (t) hits.push(...nameHits(t, q, 200))
  const out = []
  for (const h of bestHits(hits, q, 200)) {
    if (!out.includes(h.name) && h.name.length <= 100) out.push(h.name)
    if (out.length >= max) break
  }
  return out
}

export async function suggestNames (game, env, cache, query) {
  const fallback = game === 'poe2' ? env.POE2_LEAGUE : env.POE1_LEAGUE
  let index = null
  try { index = JSON.parse(await cacheOnlyText(cache, ninjaIndexUrl(game)) ?? 'null') } catch {}
  const league = pickLeague(index, fallback)
  if (!league) return []
  if (game === 'poe1') return suggestFromTexts([await cacheOnlyText(cache, poe1BlobUrl(league))], query)
  const bundle = await cacheOnlyText(cache, poe2BundleKey(league))
  return bundle ? suggestFromTexts(bundle.split(SEP), query) : []
}

// fetch text through the Workers cache, kept `ttl` seconds
async function cachedText (doFetch, cache, url, ttl) {
  const req = new Request(url)
  if (cache) {
    const hit = await cache.match(req)
    if (hit) return await hit.text()
  }
  const res = await doFetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`poe.ninja answered ${res.status}`)
  const body = await res.text()
  if (cache) {
    await cache.put(req, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` } }))
  }
  return body
}

// Workers allow 50 subrequests per request and every Cache API call counts as one, so the 23
// PoE2 lists are cached together as one entry (cold: 23 fetches + 2 cache calls, warm: 1 call).
// Lists are joined with \u0001, which JSON text can't hold unescaped.
const SEP = '\u0001'
async function cachedBundle (doFetch, cache, key, urls, ttl) {
  const req = new Request(key)
  if (cache) {
    const hit = await cache.match(req)
    if (hit) {
      const parts = (await hit.text()).split(SEP)
      if (parts.length === urls.length) return parts.map(p => p || null)
    }
  }
  const parts = await Promise.all(urls.map(async url => {
    try {
      const res = await doFetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
      if (!res.ok) return null
      const t = await res.text()
      return t.includes(SEP) ? null : t
    } catch { return null }
  }))
  const got = parts.filter(Boolean).length
  // a partly failed set is kept only a minute, so it is fetched again soon
  if (cache && got) {
    await cache.put(req, new Response(parts.map(p => p ?? '').join(SEP), { headers: { 'Content-Type': 'text/plain', 'Cache-Control': `public, max-age=${got === urls.length ? ttl : 60}` } }))
  }
  return parts
}

// → { league, items, rate } for a game and what was typed; items are only the matches.
// rate: chaos per divine (PoE1) or exalted per divine (PoE2)
export async function loadPrices (game, env, doFetch, cache, query) {
  const fallback = game === 'poe2' ? env.POE2_LEAGUE : env.POE1_LEAGUE
  let index = null
  try { index = JSON.parse(await cachedText(doFetch, cache, `${NINJA}/${game}/api/data/index-state`, 3600)) } catch {}
  const league = pickLeague(index, fallback)
  if (!league) return { league: '', items: [], rate: undefined }
  const l = encodeURIComponent(league)
  if (game === 'poe1') {
    const blob = await cachedText(doFetch, cache, `${NINJA}/poe1/api/economy/current/dense/overviews?league=${l}&language=en`, 1200)
    const divine = poe1Matches(blob, 'Divine Orb').find(it => it.name === 'Divine Orb')
    return { league, items: poe1Matches(blob, query), rate: divine && divine.chaos >= 30 ? divine.chaos : undefined, lists: '1/1' }
  }
  const urls = POE2_CATEGORIES.map(([type, cx]) =>
    `${NINJA}/poe2/api/economy/${cx ? 'exchange/current/overview' : 'stash/current/item/overview'}?league=${l}&type=${type}`)
  const texts = await cachedBundle(doFetch, cache, `${NINJA}/orbhoarder-bot/poe2-bundle?league=${l}`, urls, 1200)
  const lists = texts.map((text, k) => text ? { cx: POE2_CATEGORIES[k][1], text } : null)
  const got = lists.filter(Boolean).length
  if (!got) throw new Error('poe.ninja lists unavailable')
  let rate
  const hits = []
  for (const x of lists) {
    if (!x) continue
    rate = rate ?? coreRateFromText(x.text)
    for (const h of nameHits(x.text, query)) hits.push({ ...h, x })
  }
  // parse only the best few across every list (each list's lines in one go)
  const items = []
  const byList = new Map()
  for (const h of bestHits(hits, query, 40)) {
    if (!byList.has(h.x)) byList.set(h.x, [])
    byList.get(h.x).push(h)
  }
  for (const [x, hs] of byList) {
    items.push(...poe2MatchesAt(x.text, x.cx, hs.map(h => h.at)))
  }
  return { league, items, rate, lists: `${got}/${lists.length}` }
}
