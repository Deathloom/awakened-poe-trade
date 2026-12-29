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

// fetch JSON or text through the Workers cache, kept `ttl` seconds
async function cachedGet (doFetch, cache, url, ttl, asText) {
  const req = new Request(url)
  if (cache) {
    const hit = await cache.match(req)
    if (hit) return asText ? await hit.text() : await hit.json()
  }
  const res = await doFetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } })
  if (!res.ok) throw new Error(`poe.ninja answered ${res.status}`)
  const body = await res.text()
  if (cache) {
    await cache.put(req, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` } }))
  }
  return asText ? body : JSON.parse(body)
}

// → { league, items, rate } for a game. rate: chaos per divine (PoE1) or exalted per divine (PoE2)
export async function loadPrices (game, env, doFetch, cache) {
  const fallback = game === 'poe2' ? env.POE2_LEAGUE : env.POE1_LEAGUE
  let index = null
  try { index = await cachedGet(doFetch, cache, `${NINJA}/${game}/api/data/index-state`, 3600) } catch {}
  const league = pickLeague(index, fallback)
  if (!league) return { league: '', items: [], rate: undefined }
  const l = encodeURIComponent(league)
  if (game === 'poe1') {
    const blob = await cachedGet(doFetch, cache, `${NINJA}/poe1/api/economy/current/dense/overviews?league=${l}&language=en`, 1200, true)
    const items = poe1Items(blob)
    const divine = items.find(it => it.name === 'Divine Orb')
    return { league, items, rate: divine && divine.chaos >= 30 ? divine.chaos : undefined }
  }
  const lists = await Promise.all(POE2_CATEGORIES.map(async ([type, cx]) => {
    const path = cx ? 'exchange/current/overview' : 'stash/current/item/overview'
    try { return { cx, json: await cachedGet(doFetch, cache, `${NINJA}/poe2/api/economy/${path}?league=${l}&type=${type}`, 1200) } } catch { return null }
  }))
  const items = []
  let rate
  for (const x of lists) {
    if (!x) continue
    rate = rate ?? poe2ExaltedRate(x.json)
    items.push(...poe2Items(x.json, x.cx))
  }
  return { league, items, rate }
}
